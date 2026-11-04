// "Healing POV" slideshows, adapted from @gymwithlevin's Upwell posts (2026-11-03): 7 images, text
// only on the hook, then text-free photos of one girl's hopeful life, and the app as a phone in the
// scene on slide 4 (a finished photo with the App Store sticker, picked in the browser). The photos
// come from the hand-filled category folders under "Healing Posts/Assets".
//
// The hook comes from a fixed bank (server/data/healing_hooks.json), not from the model (user's
// choice, 2026-11-04). Levin's hooks are short, generic TikTok phrases ("cleaning your fyp...") and
// his winners run again and again; model-written hooks came out as small poems instead. The model
// only writes the caption, title, hashtags and pinned comment.
import path from 'path';
import { readFileSync } from 'fs';
import { buildDescription, buildTitle, extractJsonObject, firstTextBlock } from './ss_slideshow';
import { buildProvenHashtags } from './ss_proven';
import { logClaudeUsage } from '../../claude_usage';
import { drawBag } from '../../common/draw_bag';

const s = (v: any, fallback = ''): string => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
const BANK_FILE = path.join(path.resolve(import.meta.dir, '../../../..'), 'server/data/healing_hooks.json');

export type HealingHook = { hook: string; weight: number };
// Read on every request, so an edited bank counts without a server restart.
export function loadHookBank(): HealingHook[] {
    const data = JSON.parse(readFileSync(BANK_FILE, 'utf8'));
    return (Array.isArray(data?.hooks) ? data.hooks : [])
        .map((h: any) => ({ hook: s(h?.hook), weight: Math.max(1, Math.min(3, Number(h?.weight) || 1)) }))
        .filter((h: HealingHook) => h.hook);
}

// The caption has no history to dodge, so it rotates: without this every caption opened the same
// way ("bpd, eight months into dbt, and ...", then "living with bpd, and ...").
const CAPTION_SHAPES = [
    'something she noticed about herself this week, with bpd somewhere in the middle of the sentence',
    'a soft note to whoever needs to read this tonight, mentioning bpd in passing',
    'a quiet thank-you to the version of her who kept going, naming bpd once',
    'what today felt like, in one breath, with bpd woven into the sentence (never tacked on at the end)',
    'a gentle question to the people reading, about their own bpd',
    'a small truth about getting better that nobody told her, naming bpd once',
] as const;
const nextCaption = drawBag(CAPTION_SHAPES);

// Fixed slide plan (user's choice, 2026-11-04): hook, two photos, the app photo on slide 4, three
// photos. The browser fills every photo slide from a different category folder.
const ROLES = ['hook', 'photo', 'photo', 'app', 'photo', 'photo', 'photo'] as const;

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
// Behaviours and labels that turn bpd into a stereotype. A healing hook never names one, not even
// as something she no longer does ("pov: you didn't text back angry" was rejected, 2026-11-04).
const STIGMA = /\b(angry|anger|rage|yell(ed|ing)?|scream(ed|ing)?|shout(ed|ing)?|lash(ed|ing)? out|fight(s|ing)?|fought|text(ed|ing|s)?( back)?|double text|reply|replied|ex|exes|abandon(ed|ment)?|split(ting)?|toxic|crazy|psycho|clingy|jealous|manipulat\w*|drama|meltdown|explod\w*|outburst|relapse\w*|self[- ]harm|cut(ting)?|stopped|quit|no more|didn'?t (cry|scream|snap|spiral))\b/i;

// Checks one bank entry; the bank test runs it on every hook.
export function lintHook(hook: string): string[] {
    const failures: string[] = [];
    const words = hook.split(/\s+/).filter(Boolean);
    if (words.length < 2 || words.length > 8) failures.push(`"${hook}" has ${words.length} words; keep it to 2 to 8.`);
    if (hook !== hook.toLowerCase()) failures.push(`"${hook}" must be lowercase.`);
    if (EMOJI.test(hook) || hook.includes('#')) failures.push(`"${hook}" must not contain emoji or hashtags.`);
    if (STIGMA.test(hook)) failures.push(`"${hook}" names a bpd behaviour ("${hook.match(STIGMA)?.[0]}").`);
    if (/dbt-?mind/i.test(hook)) failures.push(`"${hook}" must not name the app.`);
    return failures;
}

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

// Hooks this server handed out in the last half hour: the batch writes two posts at once, so the
// second one starts before the first one's hook reaches the history the browser sends.
const HANDED_OUT_MS = 30 * 60 * 1000;
const handedOut = new Map<string, number>();

// A weighted draw from the bank. A hook rests while it is in the account's last few posts (about
// a third of the bank), then comes back, the way Levin reruns his best hooks.
export function pickHook(bank: HealingHook[], previousHooks: string[], exclude: Set<string> = new Set()): string {
    const rest = Math.max(1, Math.floor(bank.length / 3));
    const recent = new Set(previousHooks.slice(-rest).map(norm));
    const pool = bank.filter((h) => !recent.has(norm(h.hook)) && !exclude.has(norm(h.hook)));
    const from = pool.length ? pool : bank.filter((h) => !recent.has(norm(h.hook))).length ? bank.filter((h) => !recent.has(norm(h.hook))) : bank;
    const weighted = from.flatMap((h) => Array(h.weight).fill(h.hook) as string[]);
    return weighted[Math.floor(Math.random() * weighted.length)]!;
}

function buildPrompt(hook: string, caption: string): string {
    return `You write the text around one TikTok photo carousel. You're 22, diagnosed with bpd a year ago, eight months into DBT, and things are slowly getting better. The carousel is 7 photos of your ordinary hopeful life (sun on the grass, a cat, breakfast, a sunset walk, friends). The only text on it is the hook on photo 1: "${hook}". Photo 4 shows your phone with your mood chart going up in the dbt-mind app.

WHO READS IT: a girl with bpd who is still in the hard part, tired of being talked about as a problem. Everything you write is gentle and hopeful, names feelings and never bpd behaviours, and would not teach a stranger a single stereotype about bpd.

WRITE:
- caption: one short lowercase line under the post: ${caption}. Same gentle feeling as the hook, in your own words. Never say how long you have been diagnosed or in dbt, and do not open with the word bpd. No app name, no emoji, max 14 words.
- pinned_comment: the answer to "what app is that?", casual, lowercase, names "dbt-mind" once, max 14 words.
- title: the TikTok post text, max 8 words, lowercase, close to the hook's idea.
- hashtags: 5 tags, lowercase.
- Never: journey, thrive, glow up, healing era, deserve, warrior, manifest, therapy-speak, motivational-poster lines.

Return ONLY this JSON:
{"caption": "...", "pinned_comment": "...", "title": "...", "hashtags": ["#...", "#...", "#...", "#...", "#..."]}`;
}

export function validateHealing(candidate: any): string[] {
    const failures: string[] = [];
    const caption = s(candidate?.caption);
    if (!caption) failures.push('caption is missing.');
    else if (!/\b(bpd|borderline)\b/i.test(caption)) failures.push('caption must name bpd.');
    else if (/^\s*(living with )?bpd\b/i.test(caption)) failures.push('caption must not open with bpd; put it later in the sentence.');
    if (STIGMA.test(caption)) failures.push(`caption names a bpd behaviour ("${caption.match(STIGMA)?.[0]}"); name a feeling instead.`);
    if (/dbt-?mind/i.test(caption)) failures.push('caption must not name the app.');
    if (!/dbt-?mind/i.test(s(candidate?.pinned_comment))) failures.push('pinned_comment must name dbt-mind.');
    return failures;
}

export async function generateHealingSlideshow(params: { model?: string; previousHooks?: string[]; effort?: 'low' | 'medium' | 'high'; ANTHROPIC_API_KEY: string }) {
    const model = ['claude-sonnet-5-5', 'claude-fable-5', 'claude-opus-5', 'claude-opus-4-8', 'claude-sonnet-4-6'].includes(params.model || '') ? params.model! : 'claude-sonnet-5-5';
    const sonnet55 = model === 'claude-sonnet-5-5';
    const thinks = sonnet55 || model === 'claude-fable-5' || model === 'claude-opus-5';
    const previousHooks = (params.previousHooks || []).filter((t) => typeof t === 'string' && t.trim()).slice(-120);
    const now = Date.now();
    for (const [h, at] of handedOut) if (now - at > HANDED_OUT_MS) handedOut.delete(h);
    const hook = pickHook(loadHookBank(), previousHooks, new Set(handedOut.keys()));
    handedOut.set(norm(hook), now);
    const caption = nextCaption();
    console.log(`[SS Healing] hook: ${hook}`);
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: 'Write it now.' }];
    let parsed: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(170000),
            headers: {
                'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json',
                'anthropic-beta': sonnet55 ? 'server-side-fallback-2026-07-01' : 'server-side-fallback-2026-06-01',
            },
            body: JSON.stringify({
                model, max_tokens: thinks ? 8000 : 1500, system: buildPrompt(hook, caption), messages,
                ...(params.effort || sonnet55 ? { output_config: { effort: params.effort || 'low' } } : {}),
                ...(sonnet55 ? { fallbacks: 'default' } : model === 'claude-fable-5' || model === 'claude-opus-5' ? { fallbacks: [{ model: 'claude-opus-4-8' }] } : {}),
            }),
        });
        if (!response.ok) {
            const err = await response.text();
            if (response.status === 529 || err.includes('overloaded')) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
            throw new Error(`Anthropic API error ${response.status}`);
        }
        const data = await response.json() as any;
        logClaudeUsage('Slideshows · healing', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validateHealing(candidate) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) { parsed = candidate; break; }
        console.warn(`[SS Healing] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Fix every issue and return the full JSON again:\n${failures.map((f) => `- ${f}`).join('\n')}` });
    }
    if (!parsed) throw new Error('Generation failed.');
    const slides = ROLES.map((role, index) => ({ n: index + 1, role, text: role === 'hook' ? hook : '' }));
    return {
        slides,
        variety: { archetype: { id: 'healing_pov', label: 'hook bank' }, domain: { id: 'healing', label: 'healing pov' } },
        title: buildTitle(parsed.title, slides),
        hashtags: buildProvenHashtags(parsed.hashtags),
        caption: s(parsed.caption),
        description: buildDescription(parsed.caption),
        pinned_comment: s(parsed.pinned_comment),
        language: 'en',
    };
}
