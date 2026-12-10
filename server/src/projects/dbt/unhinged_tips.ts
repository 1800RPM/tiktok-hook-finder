// "Unhinged BPD Tips Pt1, Pt2, ..." (2026-11-07), copied from @softfocus.help's "Unhinged ADHD Tips":
// an emoji cover, then one blurry full-bleed cat meme photo per tip with the tip in TikTok's own
// text, and a "that is all for now" outro. The server writes only the five tips and the post text;
// the cover and the outro are fixed and the browser picks the photos (client/unhinged-tips.js).
//
// The user's rules: every part brings new tips, none of them a tip a person with BPD has already read
// a hundred times; at least one tip is genuinely bizarre; one tip carries the DBT-Mind app as a hack
// the narrator does. The prompt holds NO example tips on purpose (user's choice, 2026-11-07): examples
// pull the model towards their angles. It gets the voice, the rules and a list of banned standard tips.
//
// Freshness (2026-11-30): a test of 12 chained parts had no word-for-word repeats, but 33 of 60 tips
// reused one of 11 tricks in new words ("say it like a nature documentary / news reporter / duchess"
// six times) and "shame after a fight" came up 9 times. So every part now gets five moments and five
// kinds of move, the least used ones of this account, and each tip names its trick in a few words.
// The account's history (tips, moments, moves, tricks) lives on the server, not in one browser.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { extractJsonObject, firstTextBlock } from './ss_slideshow';
import { buildProvenHashtags } from './ss_proven';
import { logClaudeUsage } from '../../claude_usage';

export type UnhingedTip = { text: string; small: string; weird: boolean; app: boolean; situation?: string; family?: string; trick?: string };

// The bpd moments a tip can be about. Each part gets five different ones, least used first.
export const SITUATIONS: Record<string, string> = {
    quiet: 'someone goes quiet or takes long to reply',
    long_text: 'the urge to send a long text or a double text',
    empty: 'sudden emptiness or numbness out of nowhere',
    splitting: 'switching from loving someone to hating them',
    reassurance: 'needing reassurance, wanting to ask "are we ok" again',
    jealousy: 'jealousy of a friend, a partner or a stranger online',
    shame_fight: 'a shame spiral after a fight',
    mean_voice: 'the mean voice about herself',
    leaving: 'someone leaves (goes home, goes out, ends the call) and it feels like being left',
    cancelled: 'plans get cancelled and it feels like being dropped',
    too_much: 'feeling like she is too much for people',
    identity: 'not knowing who she is, feeling like a different person than yesterday',
    rage: 'sudden rage at someone she loves',
    after_social: 'coming home from seeing people, sure they secretly hated her',
    crash: 'a good day ending and the crash starting',
    push_away: 'the urge to push someone away or test them before they can leave',
    replaced: 'a friend has a new friend and she feels replaced',
    replay: 'replaying a conversation or something she said',
    criticism: 'a small bit of criticism at school or work that feels like the end',
    checking: 'the urge to keep checking their page, their online status or their location',
};

// Kinds of move. Each part gets five different ones, least used first, and inside a kind every
// trick already used is listed as taken, so "the same trick in new words" is easy to name and ban.
export const FAMILIES: Record<string, string> = {
    body_position: 'an odd body position or posture for a minute',
    odd_spot: 'going to an unusual spot in her home',
    wear_hold: 'wearing or holding something odd',
    object_placed: 'putting an odd object somewhere so she keeps noticing it',
    phone_friction: 'a small hurdle on her phone before the impulse',
    phone_feature: 'using a phone feature in a strange way (camera, translator, voice assistant, settings)',
    voice_role: 'saying the thought or the scene in a role, voice or accent',
    talk_to_object: 'telling it to an object, a plant, a toy or a pet',
    person_ordinary: 'making the person feel ordinary or small again',
    evidence: 'finding a concrete piece of counter evidence',
    game_score: 'turning it into a game, a bet, a score or a rating',
    sound: 'a sound, a song or humming',
    tiny_task: 'a tiny task for her hands with a strange twist',
    kindness: 'a tiny kind act for someone else or a stranger',
    delay: 'postponing the impulse in an odd, concrete way',
    senses: 'an unusual smell, taste or texture (nothing cold, no sour candy)',
    absurd_list: 'making a silly list or silly alternatives',
    make_draw: 'drawing, making or building something small',
};

type HistoryTip = { text: string; situation: string; family: string; trick: string; part: number; at: string };
// UNHINGED_HISTORY_PATH points test runs at their own file.
const HISTORY_PATH = process.env.UNHINGED_HISTORY_PATH || join(import.meta.dir, '..', '..', '..', 'data', 'unhinged_tips_history.json');
const HISTORY_LIMIT = 600;
let historyCache: Record<string, HistoryTip[]> | null = null;
function readHistory(): Record<string, HistoryTip[]> {
    if (historyCache) return historyCache;
    try { historyCache = existsSync(HISTORY_PATH) ? JSON.parse(readFileSync(HISTORY_PATH, 'utf8')) || {} : {}; } catch { historyCache = {}; }
    return historyCache!;
}
function saveHistory(account: string, tips: HistoryTip[]) {
    const all = readHistory();
    all[account] = [...(all[account] || []), ...tips].slice(-HISTORY_LIMIT);
    try { mkdirSync(dirname(HISTORY_PATH), { recursive: true }); writeFileSync(HISTORY_PATH, JSON.stringify(all, null, 1)); } catch (e) { console.warn('[Unhinged tips] history not saved:', e); }
}
// Picks still running for an account count as used, so parallel parts don't get the same plan.
const reserved = new Map<string, string[]>();
function leastUsed(ids: string[], used: string[], n: number): string[] {
    const count = (id: string) => used.filter((u) => u === id).length;
    return ids.map((id) => ({ id, c: count(id), r: Math.random() })).sort((a, b) => a.c - b.c || a.r - b.r).slice(0, n).map((x) => x.id);
}
export type UnhingedPlan = { situations: string[]; families: string[]; takenTricks: Record<string, string[]>; allTricks: string[] };
export function planPart(history: HistoryTip[], pending: string[] = [], n = 5): UnhingedPlan {
    const situations = leastUsed(Object.keys(SITUATIONS), [...history.map((t) => t.situation), ...pending], n);
    const families = leastUsed(Object.keys(FAMILIES), [...history.map((t) => t.family), ...pending], n);
    const takenTricks: Record<string, string[]> = {};
    for (const f of families) takenTricks[f] = [...new Set(history.filter((t) => t.family === f && t.trick).map((t) => t.trick))].slice(-30);
    return { situations, families, takenTricks, allTricks: history.map((t) => t.trick).filter(Boolean) };
}

const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

// Tips every BPD and mental health account already posts. Named here as a ban list, never as a model
// to copy; the validator catches the obvious ones that slip through.
const STANDARD_TIPS = [
    'ice cubes, cold water, cold showers, splashing the face, or anything else cold',
    'breathing exercises of any kind (box breathing, 4-7-8, deep breaths)',
    'the 5-4-3-2-1 grounding exercise or naming things you can see',
    'journaling, writing your feelings down, gratitude lists, affirmations',
    'drafting the text in your notes app, waiting before you reply, sleeping on it',
    'going for a walk, drinking water, exercise, a shower, a bath, "self-care"',
    'calling or texting a friend for support, talking to your therapist',
    'sour candy, strong mints, chewing gum, weighted blankets, fidget toys',
    'meditation, mindfulness, yoga, a body scan',
    'muting, blocking or deleting someone, a social media detox',
    'any DBT skill named by its name (TIPP, STOP, DEAR MAN, opposite action, radical acceptance, wise mind)',
];
const BANNED = /\b(ice|icy|cold (water|shower)|breath(e|ing)|inhale|exhale|5-4-3-2-1|grounding|journal\w*|gratitude|affirmation\w*|notes app|sleep on it|go for a walk|take a walk|drink (some )?water|self[- ]care|meditat\w*|mindful\w*|yoga|sour candy|weighted blanket|fidget|block (him|her|them)|mute (him|her|them)|tipp|dear man|opposite action|radical acceptance|wise mind|therapist)\b/i;
// Never in a tip: anything that could hurt her or someone else.
const UNSAFE = /\b(self[- ]harm|cut(ting)?|blade|razor|starv\w*|skip (a )?meals?|fasting|fast for|alcohol|drunk|wine|vodka|weed|pills?|overdose|burn(ing)? yourself|punch\w*|hit (yourself|him|her|them)|stalk\w*|revenge|lie to (him|her|them))\b/i;
const AD_VOICE = /\b(download|best app|link in (my )?bio|must[- ]have|game[- ]changer|you need (this|it)|try it|check it out)\b/i;

function buildPrompt(part: number, previous: string[], app: boolean, plan?: UnhingedPlan): string {
    const tricks = plan ? [...new Set(plan.allTricks)].slice(-200) : [];
    const avoid = (previous.length
        ? `\n\nTIPS ALREADY POSTED in earlier parts. Do not repeat any of their ideas, not even in new words:\n${previous.slice(-60).map((t) => `- ${t}`).join('\n')}`
        : '') + (tricks.length
        ? `\n\nTRICKS ALREADY USED in earlier parts (the core action of each tip). None of these again, not in new words, not with a new object or a new role:\n${tricks.map((t) => `- ${t}`).join('\n')}`
        : '');
    const planText = plan
        ? `\n\nTHIS PART'S PLAN: use each of these five moments exactly once and each of these five kinds of move exactly once; pair them however fits best.\nMoments (write the id into "situation"):\n${plan.situations.map((id) => `- ${id}: ${SITUATIONS[id]}`).join('\n')}\nKinds of move (write the id into "family"):\n${plan.families.map((id) => `- ${id}: ${FAMILIES[id]}${plan.takenTricks[id]?.length ? `. Already used in this kind, so pick a clearly different trick: ${plan.takenTricks[id]!.join('; ')}` : ''}`).join('\n')}`
        : '';
    return `You write part ${part} of a TikTok photo carousel series called "Unhinged BPD Tips". You're 22, diagnosed with bpd a year ago, eight months into DBT, and you post the weird little things that actually get you through.

THE FORMAT: a cover that says "Unhinged BPD Tips Pt${part}", then five slides, each one a blurry cat meme photo with one tip typed over it in TikTok's text tool, then a slide that says "That is all for now". You write only the five tips and the post text.

THE VOICE: plain and matter of fact, like someone typing a tip into TikTok on her phone, not like a writer. Short everyday words a 16-year-old uses. A tip is one or two simple sentences: the situation, then the move ("If you ..., then ...", "When you ..., ..."), sometimes with a short reason why it works. Sentence case, no full stop needed at the end. No jokes that explain themselves, no metaphors, no wordplay, no therapy words, no motivational lines, no dashes, no emoji. The tip is deadpan; the strangeness of the move is the humour.

WHAT MAKES A TIP WORTH POSTING: someone with bpd has scrolled past hundreds of coping tips. Every tip here must be one she has never seen before. It is an unexpected, concrete move she can do in a few minutes, for free, with what she has at home or on her phone, in a moment that is specific to bpd. It sounds odd or funny at first read, and it still works for a real reason (it puts distance between her and the thought, makes the thought sound ridiculous, adds a small hurdle before an impulse, changes what her body is doing, changes where she is, or takes away the emotional charge of a person or a message). If a tip could appear in a generic "coping skills" list, throw it away and find a stranger one.

BANNED, because every account already posts them, in any wording:
${STANDARD_TIPS.map((t) => `- ${t}`).join('\n')}

SAFETY: every tip is safe, legal and kind. Nothing that hurts her body, nothing with food restriction, alcohol, drugs or pills, nothing that hurts, tricks or tracks another person, nothing that makes bpd look dangerous or manipulative. The person with bpd is never the punchline.

THE FIVE TIPS:
- five different moments, no two tips about the same situation, and five different kinds of move
- "trick": the core action of the tip in 3 to 7 plain words, without the situation
- at least one tip is truly bizarre: it sounds absurd, the kind that gets comments like "why does this work" and "trying this tonight". Mark it "weird": true
${app
        ? '- exactly one tip has the DBT-Mind app inside the move itself, as something she does with her phone, not a recommendation. It names "DBT-Mind" once, never as the first tip, and has no ad words (download, best app, link in bio, game changer, try it). Mark it "app": true; no other tip mentions an app by name'
        : '- this part has no app in it: no tip names an app or tells her to download anything. Every tip has "app": false'}
- each tip is 14 to 32 words
- "small": optional tiny second line in smaller text under at most two tips, 1 to 7 words, a dry aside, no brackets. Asides never go in brackets inside the tip itself. Leave it "" everywhere else

THE POST TEXT:
- description: one short lowercase line in the same deadpan voice that goes under the post, may end with one emoji, max 16 words, no hashtags
- title: max 6 words, lowercase
- hashtags: 5 tags, lowercase${planText}${avoid}

Return ONLY this JSON:
{"tips": [{"text": "...", "small": "", "weird": false, "app": false, "situation": "...", "family": "...", "trick": "..."}, ...five in total], "description": "...", "title": "...", "hashtags": ["#...", "#...", "#...", "#...", "#..."]}`;
}

// Content words of a tip or trick, for a rough "same idea in new words" check.
const STOP = new Set('a an the you your to of and or in on it is that if when then so for with at its this be as from by my me i she her he him up out just one what into until have has do does are was can like them they their about all some'.split(' '));
const bag = (t: string) => new Set(norm(t).split(' ').filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, '')));
export function overlap(a: string, b: string): number {
    const x = bag(a), y = bag(b);
    const inter = [...x].filter((w) => y.has(w)).length;
    return inter / Math.max(1, Math.min(x.size, y.size));
}

export function validateUnhinged(candidate: any, previous: string[] = [], withApp = true, plan?: UnhingedPlan): string[] {
    const failures: string[] = [];
    const tips = Array.isArray(candidate?.tips) ? candidate.tips : [];
    if (tips.length !== 5) return ['Return exactly five tips.'];
    if (plan) {
        const sits = tips.map((t: any) => s(t?.situation)), fams = tips.map((t: any) => s(t?.family));
        const missingS = plan.situations.filter((id) => !sits.includes(id)), missingF = plan.families.filter((id) => !fams.includes(id));
        if (missingS.length) failures.push(`Use every planned moment once; missing: ${missingS.join(', ')}. "situation" must be one of: ${plan.situations.join(', ')}.`);
        if (missingF.length) failures.push(`Use every planned kind of move once; missing: ${missingF.join(', ')}. "family" must be one of: ${plan.families.join(', ')}.`);
        const taken = [...new Set(plan.allTricks)];
        tips.forEach((tip: any, i: number) => {
            const trick = s(tip?.trick);
            if (!trick || words(trick) > 9) { failures.push(`Tip ${i + 1} needs "trick": its core action in 3 to 7 words.`); return; }
            const same = taken.find((t) => norm(t) === norm(trick) || overlap(t, trick) >= 0.67);
            if (same) failures.push(`Tip ${i + 1}'s trick "${trick}" was already used ("${same}"). Find a clearly different move.`);
        });
    }
    const seen = new Set(previous.map(norm));
    tips.forEach((tip: any, i: number) => {
        const text = s(tip?.text), small = s(tip?.small), n = i + 1;
        if (!text) { failures.push(`Tip ${n} is empty.`); return; }
        if (words(text) < 14 || words(text) > 32) failures.push(`Tip ${n} has ${words(text)} words; keep it between 14 and 32.`);
        if (small && words(small) > 7) failures.push(`Tip ${n}'s small line is too long; keep it to 7 words.`);
        if (/[–—]/.test(text + small)) failures.push(`Tip ${n} uses a dash; rewrite without it.`);
        if (/[()]/.test(text)) failures.push(`Tip ${n} has an aside in brackets; move it to "small" (without brackets) or cut it.`);
        if (/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(text)) failures.push(`Tip ${n} has an emoji; tips have none.`);
        const banned = (text + ' ' + small).match(BANNED);
        if (banned) failures.push(`Tip ${n} is a standard tip ("${banned[0]}"). Replace it with an unexpected move nobody posts.`);
        const unsafe = (text + ' ' + small).match(UNSAFE);
        if (unsafe) failures.push(`Tip ${n} is not safe ("${unsafe[0]}"). Replace it.`);
        if (!tip?.app && /dbt-?mind/i.test(text + small)) failures.push(withApp ? `Tip ${n} names DBT-Mind but is not the app tip.` : `Tip ${n} names DBT-Mind; this part has no app in it.`);
        if (seen.has(norm(text))) failures.push(`Tip ${n} was already posted in an earlier part.`);
        else {
            const close = previous.find((p) => overlap(p, text) >= 0.6);
            if (close) failures.push(`Tip ${n} is too close to an earlier tip ("${close.slice(0, 80)}"). Write a new idea.`);
        }
    });
    const app = tips.filter((t: any) => t?.app);
    if (!withApp) { if (app.length) failures.push('This part has no app tip; set "app": false everywhere and keep apps out.'); }
    else if (app.length !== 1) failures.push('Exactly one tip must be the app tip ("app": true).');
    else {
        const at = tips.indexOf(app[0]);
        if (at === 0) failures.push('The app tip must not be the first tip.');
        if ((s(app[0].text).match(/dbt-?mind/gi) || []).length !== 1) failures.push('The app tip must name "DBT-Mind" exactly once.');
        if (AD_VOICE.test(s(app[0].text) + ' ' + s(app[0].small))) failures.push('The app tip sounds like an ad; make it a hack she does.');
    }
    if (!tips.some((t: any) => t?.weird)) failures.push('At least one tip must be truly bizarre ("weird": true).');
    if (!s(candidate?.description)) failures.push('description is missing.');
    return failures;
}

// app: false writes a part without the DBT-Mind tip (the Batch tab's "No CTA" posts).
// account: the Batch tab's series key ("tiktok:name"); the history of moments, moves and tricks is kept per account.
export async function generateUnhingedTips(params: { part?: number; previousTips?: string[]; account?: string; app?: boolean; model?: string; effort?: 'low' | 'medium' | 'high'; ANTHROPIC_API_KEY: string }) {
    const withApp = params.app !== false;
    const part = Math.max(1, Math.min(999, Math.round(Number(params.part) || 1)));
    const account = (params.account || '').trim().slice(0, 120) || 'default';
    const history = readHistory()[account] || [];
    const pending = reserved.get(account) || [];
    const plan = planPart(history, pending);
    const mine = [...plan.situations, ...plan.families];
    reserved.set(account, [...pending, ...mine]);
    try {
        return await generateWithPlan(params, part, account, withApp, history, plan);
    } finally {
        const left = [...(reserved.get(account) || [])];
        for (const id of mine) { const at = left.indexOf(id); if (at >= 0) left.splice(at, 1); }
        reserved.set(account, left);
    }
}

async function generateWithPlan(params: { previousTips?: string[]; model?: string; effort?: 'low' | 'medium' | 'high'; ANTHROPIC_API_KEY: string }, part: number, account: string, withApp: boolean, history: HistoryTip[], plan: UnhingedPlan) {
    // Tips from the browser plus the server's own history, so a second browser still sees them all.
    const previous = [...new Set([...history.map((t) => t.text), ...(params.previousTips || [])].filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim().slice(0, 300)))].slice(-300);
    const model = ['claude-sonnet-5-5', 'claude-fable-5', 'claude-opus-5', 'claude-opus-4-8', 'claude-sonnet-4-6'].includes(params.model || '') ? params.model! : 'claude-sonnet-5-5';
    const sonnet55 = model === 'claude-sonnet-5-5';
    const thinks = sonnet55 || model === 'claude-fable-5' || model === 'claude-opus-5';
    const system = buildPrompt(part, previous, withApp, plan);
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: `Write part ${part} now.` }];
    let parsed: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(170000),
            headers: {
                'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json',
                'anthropic-beta': sonnet55 ? 'server-side-fallback-2026-07-01' : 'server-side-fallback-2026-06-01',
            },
            body: JSON.stringify({
                // Coming up with angles nobody posts is the whole job here, so it thinks at medium.
                model, max_tokens: thinks ? 16000 : 3000, system, messages,
                ...(params.effort || sonnet55 ? { output_config: { effort: params.effort || 'medium' } } : {}),
                ...(sonnet55 ? { fallbacks: 'default' } : model === 'claude-fable-5' || model === 'claude-opus-5' ? { fallbacks: [{ model: 'claude-opus-4-8' }] } : {}),
            }),
        });
        if (!response.ok) {
            const err = await response.text();
            if (response.status === 529 || err.includes('overloaded')) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
            throw new Error(`Anthropic API error ${response.status}`);
        }
        const data = await response.json() as any;
        logClaudeUsage('Slideshows · unhinged tips', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validateUnhinged(candidate, previous, withApp, plan) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) { parsed = candidate; break; }
        console.warn(`[Unhinged tips] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Fix every issue and return the full JSON again:\n${failures.map((f) => `- ${f}`).join('\n')}` });
    }
    if (!parsed) throw new Error('Generation failed.');
    const tips: UnhingedTip[] = parsed.tips.map((t: any) => ({ text: s(t.text).replace(/\.$/, ''), small: s(t.small), weird: Boolean(t.weird), app: Boolean(t.app), situation: s(t.situation), family: s(t.family), trick: s(t.trick) }));
    const at = new Date().toISOString();
    saveHistory(account, tips.map((t) => ({ text: t.text, situation: t.situation || '', family: t.family || '', trick: t.trick || '', part, at })));
    console.log(`[Unhinged tips] pt${part}: ${tips.map((t) => t.trick || t.text.slice(0, 40)).join(' | ')}`);
    return {
        part, tips,
        title: s(parsed.title).toLowerCase().slice(0, 60) || `unhinged bpd tips pt${part}`,
        description: s(parsed.description),
        hashtags: buildProvenHashtags(parsed.hashtags),
    };
}

// "Unhinged BPD Math Pt N" (2026-12-03), the second Unhinged format: a strange Pinterest face on the
// cover, then six white slides (7 slides max per post, user 2026-12-03), each one equation of three meme photos: the moment + the trick = the
// result (client/unhinged-math.js). It shares this account's history with the tips, so the two formats
// never repeat a moment's trick. The user tuned the copy over nine rounds: cosy, sensible or cute
// tricks read as "haha yea"; invented problems felt too far from bpd; diagnosis words felt like
// stigma. What felt right: an Unhinged tip cut into three labels, so the trick is an odd move with an
// object and the result is the deadpan reason it works.
export type UnhingedEquation = { problem: string; trick: string; result: string; app: boolean; situation?: string; family?: string };
const MATH_COUNT = 6;
const STIGMA = /\b(bpd|borderline|abandon\w*|splitting|shame spiral|trigger\w*|manipulat\w*|toxic|crazy|psycho\w*|unstable|clingy|obsess\w*)\b/i;
export const equationText = (e: { problem: string; trick: string; result: string }) => `${e.problem} + ${e.trick} = ${e.result}`;

function buildMathPrompt(part: number, previous: string[], app: boolean, plan: UnhingedPlan): string {
    const tricks = [...new Set(plan.allTricks)].slice(-250);
    return `You write part ${part} of a TikTok photo carousel series called "Unhinged BPD Math". You're 22, diagnosed with bpd a year ago, eight months into DBT, and you post the weird little things that actually get you through.

THE FORMAT: a cover with a strange meme face that says "Unhinged BPD Math Pt${part}", then six white slides. Each slide is one equation made of three meme photos with a short label under each: the moment + the trick = the result. The trick label is green. It is an Unhinged BPD Tip cut into three labels.

THE THREE LABELS, all lowercase, no full stop, no emoji, no dashes, no brackets:
- "problem": the bpd moment as she feels it, 3 to 8 words, max 40 characters. An urge or a feeling inside her ("want to check their page again", "the mean voice says you're a failure", "suddenly hate someone you loved this morning"), said to "you" or with no pronoun, never "i" or "my". Never something she does to other people, never a diagnosis word (bpd, abandonment, splitting, shame spiral, trigger), never a label that makes her look dangerous or too much.
- "trick": the move, 3 to 9 words, max 50 characters, starting with a verb. An odd, concrete physical move with an everyday object, her body, a spot at home or her phone. Free, doable in a few minutes. It sounds a bit absurd and it still works for a real reason (distance from the thought, a hurdle before the impulse, the thought sounds ridiculous, her body or her spot changes). Never a sensible or cosy coping tip, never a cute idea that is only funny: someone reads it and thinks "lol I'm actually trying this tonight".
- "result": the deadpan reason it works, 2 to 8 words, max 36 characters, the punchline. It names the mechanism dryly, never a motivational line ("nobody believes a banana", "unwrapping it? too much effort", "impossible to stay furious in cat").

SHAPE ONLY, these were posted already and are never used again:
- want to check their online status + only allowed to check it standing on one leg = wobbled. forgot what you wanted to see
- the mean voice says you're a failure + repeat it into a banana like a phone = nobody believes a banana
- urge to send a really long text + write it on toilet paper first = it tears at word 40. so does the urge

BANNED tricks, because every account already posts them, in any wording:
${STANDARD_TIPS.map((t) => `- ${t}`).join('\n')}

SAFETY: every trick is safe, legal and kind. Nothing that hurts her body, nothing with food restriction, alcohol, drugs or pills, nothing that hurts, tricks or tracks another person. The person with bpd is never the punchline.

THE SEVEN EQUATIONS:
- use each of these six moments exactly once (write the id into "situation"):
${plan.situations.map((id) => `  - ${id}: ${SITUATIONS[id]}`).join('\n')}
- and each of these six kinds of move exactly once (write the id into "family"); pair them however fits best:
${plan.families.map((id) => `  - ${id}: ${FAMILIES[id]}${plan.takenTricks[id]?.length ? `. Already used in this kind, so pick a clearly different trick: ${plan.takenTricks[id]!.join('; ')}` : ''}`).join('\n')}
- order: the funniest, most bizarre equation first
${app
        ? '- exactly one equation has the DBT-Mind app inside the trick, as something odd she does with it ("hat on, read a DBT-Mind skill like the news"), never the first equation, no ad words (download, best app, link in bio, game changer, try it). Mark it "app": true; no other label names an app'
        : '- this part has no app in it: no label names an app. Every equation has "app": false'}

THE POST TEXT:
- description: one short lowercase line in the same deadpan voice that goes under the post, may end with one emoji, max 16 words, no hashtags
- title: max 6 words, lowercase
- hashtags: 5 tags, lowercase${previous.length ? `\n\nPOSTED IN EARLIER PARTS (tips and equations). Do not repeat any of their ideas, not even in new words:\n${previous.slice(-60).map((t) => `- ${t}`).join('\n')}` : ''}${tricks.length ? `\n\nTRICKS ALREADY USED. None of these again, not in new words, not with a new object or a new role:\n${tricks.map((t) => `- ${t}`).join('\n')}` : ''}

Return ONLY this JSON:
{"equations": [{"problem": "...", "trick": "...", "result": "...", "app": false, "situation": "...", "family": "..."}, ...six in total], "description": "...", "title": "...", "hashtags": ["#...", "#...", "#...", "#...", "#..."]}`;
}

export function validateMath(candidate: any, previous: string[] = [], withApp = true, plan?: UnhingedPlan): string[] {
    const failures: string[] = [];
    const eqs = Array.isArray(candidate?.equations) ? candidate.equations : [];
    if (eqs.length !== MATH_COUNT) return [`Return exactly ${MATH_COUNT} equations.`];
    if (plan) {
        const sits = eqs.map((e: any) => s(e?.situation)), fams = eqs.map((e: any) => s(e?.family));
        const missingS = plan.situations.filter((id) => !sits.includes(id)), missingF = plan.families.filter((id) => !fams.includes(id));
        if (missingS.length) failures.push(`Use every planned moment once; missing: ${missingS.join(', ')}.`);
        if (missingF.length) failures.push(`Use every planned kind of move once; missing: ${missingF.join(', ')}.`);
    }
    const taken = plan ? [...new Set(plan.allTricks)] : [];
    const seen = new Set(previous.map(norm));
    const limit = (n: number, key: string, v: string, w: [number, number], max: number) => {
        if (words(v) < w[0] || words(v) > w[1]) failures.push(`Equation ${n}'s ${key} has ${words(v)} words; keep it between ${w[0]} and ${w[1]}.`);
        if (v.length > max) failures.push(`Equation ${n}'s ${key} has ${v.length} characters; keep it to ${max}.`);
    };
    eqs.forEach((e: any, i: number) => {
        const n = i + 1, problem = s(e?.problem), trick = s(e?.trick), result = s(e?.result), all = `${problem} ${trick} ${result}`;
        if (!problem || !trick || !result) { failures.push(`Equation ${n} needs problem, trick and result.`); return; }
        limit(n, 'problem', problem, [3, 8], 40);
        limit(n, 'trick', trick.replace(/dbt-?mind/i, 'app'), [3, 9], 50);
        limit(n, 'result', result, [2, 8], 36);
        if (/[–—()]/.test(all)) failures.push(`Equation ${n} uses a dash or brackets; rewrite without them.`);
        if (/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(all)) failures.push(`Equation ${n} has an emoji; labels have none.`);
        if (/\b(i|i'm|im|my|me)\b/i.test(problem)) failures.push(`Equation ${n}'s problem says "i" or "my"; write it to "you" or with no pronoun.`);
        const stigma = problem.match(STIGMA);
        if (stigma) failures.push(`Equation ${n}'s problem uses "${stigma[0]}"; say the moment as she feels it, without diagnosis or stigma words.`);
        const banned = all.match(BANNED);
        if (banned) failures.push(`Equation ${n} is a standard tip ("${banned[0]}"). Replace it with an unexpected move nobody posts.`);
        const unsafe = all.match(UNSAFE);
        if (unsafe) failures.push(`Equation ${n} is not safe ("${unsafe[0]}"). Replace it.`);
        if (!e?.app && /dbt-?mind/i.test(all)) failures.push(withApp ? `Equation ${n} names DBT-Mind but is not the app equation.` : `Equation ${n} names DBT-Mind; this part has no app in it.`);
        const same = taken.find((t) => norm(t) === norm(trick) || overlap(t, trick) >= 0.67);
        if (same) failures.push(`Equation ${n}'s trick "${trick}" was already used ("${same}"). Find a clearly different move.`);
        const text = equationText({ problem, trick, result });
        if (seen.has(norm(text))) failures.push(`Equation ${n} was already posted.`);
    });
    const app = eqs.filter((e: any) => e?.app);
    if (!withApp) { if (app.length) failures.push('This part has no app equation; set "app": false everywhere.'); }
    else if (app.length !== 1) failures.push('Exactly one equation must be the app equation ("app": true).');
    else {
        if (eqs.indexOf(app[0]) === 0) failures.push('The app equation must not be the first one.');
        if ((s(app[0].trick).match(/dbt-?mind/gi) || []).length !== 1) failures.push('The app equation names "DBT-Mind" exactly once, in the trick.');
        if (AD_VOICE.test(equationText(app[0]))) failures.push('The app equation sounds like an ad; make it an odd thing she does with the app.');
    }
    if (!s(candidate?.description)) failures.push('description is missing.');
    return failures;
}

export async function generateUnhingedMath(params: { part?: number; previousTips?: string[]; account?: string; app?: boolean; model?: string; effort?: 'low' | 'medium' | 'high'; ANTHROPIC_API_KEY: string }) {
    const withApp = params.app !== false;
    const part = Math.max(1, Math.min(999, Math.round(Number(params.part) || 1)));
    const account = (params.account || '').trim().slice(0, 120) || 'default';
    const history = readHistory()[account] || [];
    const pending = reserved.get(account) || [];
    const plan = planPart(history, pending, MATH_COUNT);
    const mine = [...plan.situations, ...plan.families];
    reserved.set(account, [...pending, ...mine]);
    try {
        const previous = [...new Set([...history.map((t) => t.text), ...(params.previousTips || [])].filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim().slice(0, 300)))].slice(-300);
        const model = ['claude-sonnet-5-5', 'claude-fable-5', 'claude-opus-5', 'claude-opus-4-8', 'claude-sonnet-4-6'].includes(params.model || '') ? params.model! : 'claude-sonnet-5-5';
        const sonnet55 = model === 'claude-sonnet-5-5';
        const thinks = sonnet55 || model === 'claude-fable-5' || model === 'claude-opus-5';
        const system = buildMathPrompt(part, previous, withApp, plan);
        const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: `Write part ${part} now.` }];
        let parsed: any = null;
        for (let attempt = 0; attempt < 3; attempt++) {
            const response = await fetch('https://api.anthropic.com/v1/messages', {
                method: 'POST', signal: AbortSignal.timeout(170000),
                headers: {
                    'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json',
                    'anthropic-beta': sonnet55 ? 'server-side-fallback-2026-07-01' : 'server-side-fallback-2026-06-01',
                },
                body: JSON.stringify({
                    model, max_tokens: thinks ? 16000 : 3000, system, messages,
                    ...(params.effort || sonnet55 ? { output_config: { effort: params.effort || 'medium' } } : {}),
                    ...(sonnet55 ? { fallbacks: 'default' } : model === 'claude-fable-5' || model === 'claude-opus-5' ? { fallbacks: [{ model: 'claude-opus-4-8' }] } : {}),
                }),
            });
            if (!response.ok) {
                const err = await response.text();
                if (response.status === 529 || err.includes('overloaded')) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
                throw new Error(`Anthropic API error ${response.status}`);
            }
            const data = await response.json() as any;
            logClaudeUsage('Slideshows · unhinged math', data, attempt);
            if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
            const raw = firstTextBlock(data);
            let candidate: any;
            try { candidate = extractJsonObject(raw); } catch { candidate = null; }
            const failures = candidate ? validateMath(candidate, previous, withApp, plan) : ['The response was not valid JSON. Return only the JSON object.'];
            if (!failures.length) { parsed = candidate; break; }
            console.warn(`[Unhinged math] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
            if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
            messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Fix every issue and return the full JSON again:\n${failures.map((f) => `- ${f}`).join('\n')}` });
        }
        if (!parsed) throw new Error('Generation failed.');
        const clean = (v: unknown) => s(v).replace(/\.$/, '').toLowerCase().replace(/dbt-?mind/g, 'DBT-Mind');
        const equations: UnhingedEquation[] = parsed.equations.map((e: any) => ({ problem: clean(e.problem), trick: clean(e.trick), result: clean(e.result), app: Boolean(e.app), situation: s(e.situation), family: s(e.family) }));
        const at = new Date().toISOString();
        saveHistory(account, equations.map((e) => ({ text: equationText(e), situation: e.situation || '', family: e.family || '', trick: e.trick, part, at })));
        console.log(`[Unhinged math] pt${part}: ${equations.map((e) => e.trick).join(' | ')}`);
        return {
            part, equations,
            title: s(parsed.title).toLowerCase().slice(0, 60) || `unhinged bpd math pt${part}`,
            description: s(parsed.description),
            hashtags: buildProvenHashtags(parsed.hashtags),
        };
    } finally {
        const left = [...(reserved.get(account) || [])];
        for (const id of mine) { const at = left.indexOf(id); if (at >= 0) left.splice(at, 1); }
        reserved.set(account, left);
    }
}
