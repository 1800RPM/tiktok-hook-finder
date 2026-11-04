// "Healing POV" slideshows, adapted from @gymwithlevin's Upwell posts (2026-11-03): 7 images, text
// only on the hook (2 to 6 words), then text-free photos of one girl's hopeful life, and the app
// as a phone in the scene on slide 4 (a finished photo with the App Store sticker, picked in the
// browser). The model only writes the hook and the post metadata; the photos come from the
// hand-filled category folders under "Healing Posts/Assets".
import { buildDescription, buildTitle, extractJsonObject, firstTextBlock } from './ss_slideshow';
import { buildProvenHashtags } from './ss_proven';
import { logClaudeUsage } from '../../claude_usage';
import { drawBag } from '../../common/draw_bag';

const s = (v: any, fallback = ''): string => (typeof v === 'string' && v.trim() ? v.trim() : fallback);

// Hook shapes, drawn from a bag so a batch does not open five posts the same way. Each one is a
// description, never a sentence to copy: example sentences in a prompt end up in every post (the
// user, 2026-11-04). Every shape is about how it feels inside now, never about something she did:
// shapes about "what she stopped doing" or "a small win" gave "pov: you didn't text back angry",
// which makes a bpd behaviour the punchline.
const HOOK_SHAPES = [
    { id: 'pov_bpd_feels', shape: 'a "pov:" line about how bpd itself feels different now, lighter or softer or calmer (the word bpd belongs in it)' },
    { id: 'quiet_head', shape: 'a line about the noise inside her head finally easing' },
    { id: 'to_viewer', shape: 'a gentle line spoken straight to the person watching, who is still in the hard part' },
    { id: 'safe_inside', shape: 'a line about feeling safe or at home in her own head or body' },
    { id: 'ordinary_calm', shape: 'a line about an ordinary moment that finally feels calm, named as a feeling, not as an event' },
    { id: 'slowly', shape: 'a line about it getting better slowly, so slowly she almost missed it' },
    { id: 'permission', shape: 'a line that gives the viewer permission to feel okay, or to believe it can feel okay' },
    { id: 'pov_soft_day', shape: 'a "pov:" line about a day that feels soft or easy from the inside' },
] as const;
const nextShape = drawBag(HOOK_SHAPES);
// The caption has no history to dodge, so it rotates too: without this every caption opened the
// same way ("bpd, eight months into dbt, and ...", then "living with bpd, and ...").
const CAPTION_SHAPES = [
    'something she noticed about herself this week, with bpd somewhere in the middle of the sentence',
    'a soft note to whoever needs to read this tonight, mentioning bpd in passing',
    'a quiet thank-you to the version of her who kept going, naming bpd once',
    'what today felt like, in one breath, with bpd near the end',
    'a gentle question to the people reading, about their own bpd',
    'a small truth about getting better that nobody told her, naming bpd once',
] as const;
const nextCaption = drawBag(CAPTION_SHAPES);

// Fixed slide plan (user's choice, 2026-11-04): hook, two photos, the app photo on slide 4, three
// photos. The browser fills every photo slide from a different category folder.
const ROLES = ['hook', 'photo', 'photo', 'app', 'photo', 'photo', 'photo'] as const;

const BANNED = /\b(journey|thrive|thriving|glow ?up|self[- ]love journey|manifest|era of|unlock|empower|warrior|survivor|healing era|you('| a)re not alone|deserve)\b/i;
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
// Behaviours and labels that turn bpd into a stereotype. A healing hook names a feeling, so none
// of these belongs in it, not even as something she no longer does.
const STIGMA = /\b(angry|anger|rage|yell(ed|ing)?|scream(ed|ing)?|shout(ed|ing)?|lash(ed|ing)? out|fight(s|ing)?|fought|text(ed|ing|s)?( back)?|double text|reply|replied|ex|exes|abandon(ed|ment)?|split(ting)?|toxic|crazy|psycho|clingy|jealous|manipulat\w*|drama|meltdown|explod\w*|outburst|relapse\w*|self[- ]harm|cut(ting)?|stopped|quit|no more|didn'?t (cry|scream|snap|spiral))\b/i;

function buildPrompt(shape: string, caption: string): string {
    return `You write the hook for one TikTok photo carousel. You're 22, diagnosed with bpd a year ago, eight months into DBT, and things are slowly getting better. The carousel is 7 photos of your ordinary hopeful life (sun on the grass, a cat, breakfast, a sunset walk, friends) with NO text except the hook on photo 1. Photo 4 shows your phone with your mood chart going up in the dbt-mind app.

THE HOOK is the whole post. It sets a feeling, it promises nothing, it never explains.
- WHO READS IT: a girl with bpd who is still in the hard part, scrolling late, tired of being talked about as a problem. The hook should feel like a warm hand on her shoulder: soft, hopeful, quietly comforting, something she wants to save and send to her best friend.
- IT NAMES A FEELING, NEVER A BEHAVIOUR. It is about what it feels like inside now: quieter, softer, lighter, safer, calmer. It never mentions anything a person with bpd does or did (no anger, no texting, no fights, no exes, no crying, no "stopped doing x"). If a stranger read it, they must not learn a single stereotype about bpd from it.
- Shape for this post: ${shape}.
- 2 to 6 words, all lowercase, no full stop at the end (a trailing "..." is fine), no emoji, no hashtags.
- Plain gen-z words a 19-year-old understands in two seconds. Gentle, never dramatic. True before clever.
- Never: journey, thrive, glow up, healing era, deserve, warrior, manifest, "you're not alone", therapy-speak, motivational-poster lines.
- The app is never named in the hook.
- Before you answer, read your hook as that tired girl: if any word in it could sting or make her feel judged, write a softer one.

ALSO WRITE:
- caption: one short lowercase line under the post: ${caption}. Same gentle feeling as the hook, said differently. Never say how long you have been diagnosed or in dbt, and do not open with the word bpd. No app name, no emoji, max 14 words.
- pinned_comment: the answer to "what app is that?", casual, lowercase, names "dbt-mind" once, max 14 words.
- title: the TikTok post text, max 8 words, may repeat the hook idea in other words.
- hashtags: 5 tags, lowercase.

Return ONLY this JSON:
{"hook": "...", "caption": "...", "pinned_comment": "...", "title": "...", "hashtags": ["#...", "#...", "#...", "#...", "#..."]}`;
}

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

export function validateHealing(candidate: any, previousHooks: string[]): string[] {
    const failures: string[] = [];
    const hook = s(candidate?.hook);
    const words = hook.split(/\s+/).filter(Boolean);
    if (!hook) failures.push('hook is missing.');
    if (words.length < 2 || words.length > 6) failures.push(`hook has ${words.length} words; it must have 2 to 6.`);
    if (hook !== hook.toLowerCase()) failures.push('hook must be all lowercase.');
    if (/[.!?]$/.test(hook) && !hook.endsWith('...')) failures.push('hook must not end with a full stop or exclamation mark.');
    if (EMOJI.test(hook) || hook.includes('#')) failures.push('hook must not contain emoji or hashtags.');
    if (BANNED.test(hook)) failures.push(`hook uses a banned phrase: "${hook.match(BANNED)?.[0]}".`);
    if (STIGMA.test(hook)) failures.push(`hook names a behaviour ("${hook.match(STIGMA)?.[0]}"); it must name a feeling inside her now, never something a person with bpd does or did.`);
    if (/dbt-?mind/i.test(hook)) failures.push('hook must not name the app.');
    if (previousHooks.some((p) => norm(p) === norm(hook))) failures.push('hook was already used on this account; write a different one.');
    const caption = s(candidate?.caption);
    if (!caption) failures.push('caption is missing.');
    else if (!/\b(bpd|borderline)\b/i.test(caption)) failures.push('caption must name bpd.');
    else if (/^\s*(living with )?bpd\b/i.test(caption)) failures.push('caption must not open with bpd; put it later in the sentence.');
    if (/dbt-?mind/i.test(caption)) failures.push('caption must not name the app.');
    if (!/dbt-?mind/i.test(s(candidate?.pinned_comment))) failures.push('pinned_comment must name dbt-mind.');
    return failures;
}

export async function generateHealingSlideshow(params: { model?: string; previousHooks?: string[]; effort?: 'low' | 'medium' | 'high'; ANTHROPIC_API_KEY: string }) {
    const model = ['claude-sonnet-5-5', 'claude-fable-5', 'claude-opus-5', 'claude-opus-4-8', 'claude-sonnet-4-6'].includes(params.model || '') ? params.model! : 'claude-sonnet-5-5';
    const sonnet55 = model === 'claude-sonnet-5-5';
    const thinks = sonnet55 || model === 'claude-fable-5' || model === 'claude-opus-5';
    const previousHooks = (params.previousHooks || []).filter((t) => typeof t === 'string' && t.trim()).slice(-120);
    const shape = nextShape();
    const caption = nextCaption();
    console.log(`[SS Healing] hook shape: ${shape.id}`);
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{
        role: 'user',
        content: `Write the hook now.${previousHooks.length ? `\n\nHOOKS THIS ACCOUNT ALREADY POSTED (never reuse one, do not start the same way as the last five, and pick a feeling word none of the last five uses):\n${previousHooks.map((h) => `- ${h}`).join('\n')}` : ''}`,
    }];
    let parsed: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(170000),
            headers: {
                'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json',
                'anthropic-beta': sonnet55 ? 'server-side-fallback-2026-07-01' : 'server-side-fallback-2026-06-01',
            },
            body: JSON.stringify({
                model, max_tokens: thinks ? 8000 : 1500, system: buildPrompt(shape.shape, caption), messages,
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
        const failures = candidate ? validateHealing(candidate, previousHooks) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) { parsed = candidate; break; }
        console.warn(`[SS Healing] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Fix every issue and return the full JSON again:\n${failures.map((f) => `- ${f}`).join('\n')}` });
    }
    if (!parsed) throw new Error('Generation failed.');
    const hook = s(parsed.hook).replace(/\s+/g, ' ');
    const slides = ROLES.map((role, index) => ({ n: index + 1, role, text: role === 'hook' ? hook : '' }));
    return {
        slides,
        variety: { archetype: { id: 'healing_pov', label: shape.id }, domain: { id: 'healing', label: 'healing pov' } },
        title: buildTitle(parsed.title, slides),
        hashtags: buildProvenHashtags(parsed.hashtags),
        caption: s(parsed.caption),
        description: buildDescription(parsed.caption),
        pinned_comment: s(parsed.pinned_comment),
        language: 'en',
    };
}
