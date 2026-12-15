// "How to DBTmaxxing ptN": the mentalapp "maxxing" slideshow (research/tiktok/mentalapp/MAXXING_FORMAT.md)
// made deep. Slide 1 is a cover ("how to / hero cut-out / DBTmaxxing / the deep part / ptN"), slide 2 a
// 3x3 grid: a short title, eight cells of one DBT "aha reframe" each (label + one or two lines, a sticker or
// a celebrity cut-out) and cell 9 "? your option (comment)".
//
// The voice was tuned by hand over pt1 to pt6 (2026-12-14/15): not skill tips ("try TIPP"), but the
// thought behind Linehan's DBT said so plainly that it lands as "wow, i never thought about it this way".
// Exactly one cell carries the app: a line about noticing a pattern, ending "(use dbt-mind for this)".
//
// The model writes the copy and picks one image per cell from the names the client sends (the sticker and
// celebrity folders in the image library). The server checks lengths, voice and image names, places the
// app cell in the middle rows and returns the cells for client/dbt-maxxing.js.
import { extractJsonObject, firstTextBlock, normalizeSsSlideText } from './ss_slideshow';
import { logClaudeUsage } from '../../claude_usage';

const s = (v: unknown, fallback = ''): string => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
export const APP_SUFFIX = '(use dbt‑mind for this)';

// One theme per part, so a post feels like a chapter. The client sends the themes of recent parts.
export const MAXXING_THEMES = [
    { id: 'emotions', title: 'nobody told me this', about: 'how emotions actually work: what they are for, how long they last, how they feed themselves, why they feel like facts' },
    { id: 'people', title: 'for your next hard talk', about: 'other people: asking, saying no, conflict, repair, validation, keeping self-respect in a relationship' },
    { id: 'self', title: 'read this slowly', about: 'shame, guilt, self-judgement, values, being neutral with yourself, building a life worth living' },
    { id: 'body', title: 'your body knows first', about: 'the body side of DBT: breath, face, posture, temperature, sleep, food, movement, the nervous system' },
    { id: 'crisis', title: 'for the worst nights', about: 'distress tolerance without naming skills: urgency, urges, riding a wave, not making it worse, time passing' },
    { id: 'acceptance', title: 'the part nobody likes', about: 'radical acceptance, willingness, turning the mind, the difference between pain and suffering, letting reality be real' },
    { id: 'mind', title: 'i wish i knew this sooner', about: 'wise mind, observing thoughts, facts versus judgements, one thing at a time, effectiveness over being right' },
    { id: 'loneliness', title: 'for when you feel alone', about: 'loneliness, belonging, being too much or not enough, reaching out, small connection, letting people in' },
] as const;

// pt1 and pt3, as they shipped. Gold for voice and length, never to copy.
const GOLD = `both are true | you're doing the best you can. and you need to do better. both, at the same time
body before mind | you can't think your way out of a feeling. your body got there first, so start there
makes sense ≠ right | a feeling can make total sense and still be based on the wrong facts
feelings are short | most emotions pass in minutes. what keeps them alive for hours is what you do next
the loop runs both ways | feelings make you act. but how you act makes the feeling too. hiding grows shame
effective, not calm | the goal was never to feel calm. it's to do the right thing while you don't
pain vs suffering | pain is part of life. fighting the pain is what turns it into suffering
messengers, not orders | a feeling tells you something. it doesn't get to tell you what to do
not tonight | urgency is a feeling too. almost nothing has to be solved tonight
facts are lighter | "i'm too much" is a judgement. "i cried for 20 minutes" is a fact. facts are easier to carry
lose the fight, keep yourself | you can lose the argument and keep your self-respect. sometimes that's the real win
APP CELL: good days disappear | your brain forgets good days faster than bad ones. write them down so you can believe them ${APP_SUFFIX}
APP CELL: patterns you can't feel | your bad days repeat on a schedule. you only see it once you track it ${APP_SUFFIX}`;

// Everything pt1 to pt6 already said (made by hand, 2026-12-14/15). Always avoided, on top of what the
// client sends from earlier batch posts.
const SHIPPED_TITLES = ['nobody told me this', 'read this twice', 'i wish i knew this sooner', 'for your next hard talk', 'read this slowly', 'your body knows first'];
const SHIPPED_LABELS = ['both are true', 'body before mind', 'makes sense ≠ right', 'feelings are short', 'the loop runs both ways', "patterns you can't feel", 'effective, not calm', 'pain vs suffering',
    'validating ≠ agreeing', 'the louder feeling', 'urges are waves', "it wasn't about the dishes", 'looking fine is real too', 'accept on repeat', 'willing, not willful', 'what you push away',
    'messengers, not orders', 'not tonight', 'the quiet answer', 'facts are lighter', 'good days disappear', 'one place at a time', 'small wins, quieter mind', 'lose the fight, keep yourself',
    'say the actual thing', 'a warm no', 'pick one goal', 'understood, not corrected', 'what worked last time', 'two people can be right', 'repair beats perfect', 'lightness helps',
    'shame wants you hidden', 'guilt vs shame', 'an urge is not an act', 'values outlast moods', 'trends, not days', 'it makes sense', 'neutral is enough', 'a life worth living',
    'your face talks back', 'exhale is the brake', 'open hands', 'every return counts', 'distraction is a pause', 'rehearse it first', 'rate it 0 to 100', 'nice on purpose'];

const BANNED = ['journey', 'embrace', 'unlock', 'game changer', 'game-changer', 'superpower', 'toxic', 'crazy', 'psycho', 'manipulat', 'attention seeking', 'splitting', 'favorite person', 'tipp', 'dear man', 'abc please', 'check the facts', 'opposite action', 'wise mind'];

function buildPrompt(theme: typeof MAXXING_THEMES[number], stickers: string[], celebrities: string[], previous: string[]) {
    return `You write slide 2 of a TikTok carousel series called "how to DBTmaxxing (the deep part)" for a BPD and DBT account.
Slide 2 is a 3x3 grid. Eight cells each hold one deep DBT idea, cell 9 is a fixed "your option (comment)".

THIS PART'S THEME: ${theme.about}

WHAT A CELL IS
- "label": 2 to 5 words, the idea as a tiny headline ("feelings are short", "validating ≠ agreeing").
- "body": one or two short sentences, 9 to 19 words. The reframe behind Marsha Linehan's DBT, said so plainly
  that a reader thinks "wow, i never thought about it this way". Poetic but easy: everyday words, no jargon.
- It is NOT a skill tip. Never name skills or acronyms (no TIPP, DEAR MAN, opposite action, wise mind, check the facts).
  Give the insight that makes the skill make sense.
- all lowercase (except "i" may stay lowercase too), no emoji, no hashtags, no dashes of any kind.
- Speak to "you". Universal feelings, never BPD behaviour as a punchline or a stereotype (no texting panic, rage, splitting).

THE APP CELL (exactly one, "app": true)
- Its idea is about a pattern you only see when you write it down or track it: moods over weeks, what helped last time,
  before and after ratings, triggers the night before.
- Its body is 8 to 14 words and does NOT include the app name: the server adds "${APP_SUFFIX}" after it.

GOLD (shipped cells, format "label | body"). Match this depth and length, never reuse their ideas:
${GOLD}

IMAGES
- Every non-app cell gets one image name from these lists, each name at most once, chosen to fit the line
  (a cat for a tender line, an object that shows the idea, an emoji face for a feeling).
- Stickers: ${stickers.join(', ')}
- Celebrities (real people, some have spoken about BPD): ${celebrities.join(', ') || '(none)'}
  Use 1 or 2 celebrities per post, ONLY next to a warm, neutral or strong line (never next to shame, pain, urges or crisis).
- The app cell has no image name.

${previous.length ? `ALREADY USED LABELS (earlier parts, write new ideas): ${previous.join(' · ')}\n` : ''}
ALSO WRITE
- "title": the line above the grid, 2 to 5 lowercase words in the tone of "${theme.title}" or "read this twice", but NEW: never one of these: ${SHIPPED_TITLES.join(' · ')}.
- "caption": one short lowercase line that asks for a comment or a save, may end with one emoji. No hashtags, no "pt", no app.

Return ONLY JSON:
{ "title": "...", "cells": [ { "label": "...", "body": "...", "image": "name", "app": false } ], "caption": "..." }
with exactly 8 cells, one of them "app": true.`;
}

function validate(v: any, images: Set<string>, celebrities: Set<string>, previous: Set<string>): string[] {
    const f: string[] = [];
    const cells = Array.isArray(v?.cells) ? v.cells : [];
    if (cells.length !== 8) f.push(`Write exactly 8 cells, you wrote ${cells.length}.`);
    const apps = cells.filter((c: any) => c?.app === true);
    if (apps.length !== 1) f.push(`Exactly one cell has "app": true, now ${apps.length}.`);
    const used = new Set<string>();
    let celebCount = 0;
    cells.forEach((c: any, i: number) => {
        const label = s(c?.label), body = s(c?.body).replace(/\s*\(use dbt.?mind for this\)\s*$/i, '');
        if (!label || !body) { f.push(`Cell ${i + 1} needs a label and a body.`); return; }
        if (words(label) > 5 || label.length > 30) f.push(`Label ${i + 1} ("${label}") is too long. 2 to 5 short words.`);
        const w = words(body), max = c.app ? 14 : 19;
        if (w < 7 || w > max + 1) f.push(`Body ${i + 1} has ${w} words. Write ${c.app ? '8 to 14' : '9 to 19'}.`);
        if (/dbt.?mind/i.test(body)) f.push(`Cell ${i + 1} names the app. Leave the app name out, the server adds it.`);
        const n = normalizeSsSlideText(label);
        if (previous.has(n) || [...previous].some((x) => Math.min(x.length, n.length) >= 8 && (n.includes(x) || x.includes(n)))) f.push(`Label "${label}" was used in an earlier part. Write a new idea.`);
        if (!c.app) {
            const img = s(c?.image);
            if (!images.has(img)) f.push(`Cell ${i + 1} image "${img}" is not in the lists. Pick a listed name.`);
            else if (used.has(img)) f.push(`Image "${img}" is used twice.`);
            used.add(img);
            if (celebrities.has(img)) celebCount++;
        }
    });
    if (celebrities.size && (celebCount < 1 || celebCount > 2)) f.push(`Use 1 or 2 celebrities, now ${celebCount}.`);
    const title = s(v?.title);
    if (!title || words(title) > 6) f.push('The title needs 2 to 5 words.');
    if (SHIPPED_TITLES.includes(title.toLowerCase())) f.push(`The title "${title}" was used before. Write a new one.`);
    const text = [title, s(v?.caption), ...cells.flatMap((c: any) => [s(c?.label), s(c?.body)])].join(' ');
    if (/[–—]|--|\s-\s/.test(text)) f.push('Remove every dash. Use a period or a comma.');
    if (/[A-Z]/.test(text.replace(/\bI\b/g, 'i'))) f.push('Write everything in lowercase.');
    const lower = ` ${text.toLowerCase()} `;
    const banned = BANNED.filter((b) => lower.includes(b));
    if (banned.length) f.push(`Banned words (skill names, jargon or stigma): ${banned.join(', ')}. Say the idea without them.`);
    if (/#|\bpt\.?\s?\d/i.test(s(v?.caption))) f.push('The caption has a hashtag or a part number. Remove it.');
    return f;
}

export type MaxxingCell = { label: string; body: string; image?: string; app?: boolean };

export async function generateDbtMaxxing(params: {
    model?: string; part?: number; theme?: string; recentThemes?: string[]; previousLabels?: string[];
    stickers: string[]; celebrities: string[]; ANTHROPIC_API_KEY: string;
}) {
    const model = ['claude-sonnet-5-5', 'claude-fable-5', 'claude-opus-5'].includes(params.model || '') ? params.model! : 'claude-sonnet-5-5';
    const sonnet55 = model === 'claude-sonnet-5-5';
    if (params.stickers.length < 10) throw new Error('The sticker folder has fewer than 10 images.');
    const recent = new Set(params.recentThemes || []);
    const open = MAXXING_THEMES.filter((t) => !recent.has(t.id));
    const theme = MAXXING_THEMES.find((t) => t.id === params.theme) || (open.length ? open : MAXXING_THEMES)[Math.floor(Math.random() * (open.length || MAXXING_THEMES.length))]!;
    const previousList = [...SHIPPED_LABELS, ...(params.previousLabels || []).slice(-160)];
    const previous = new Set(previousList.map(normalizeSsSlideText));
    const images = new Set([...params.stickers, ...params.celebrities]);
    const celebrities = new Set(params.celebrities);
    console.log(`[DBTmaxxing] theme: ${theme.id} · ${params.stickers.length} stickers · ${params.celebrities.length} celebrities`);
    const system = buildPrompt(theme, params.stickers, params.celebrities, previousList.slice(-130));
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: 'Write the grid now.' }];
    let parsed: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(170000),
            headers: { 'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', ...(sonnet55 ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}) },
            body: JSON.stringify({ model, max_tokens: 16000, system, messages, ...(sonnet55 ? { fallbacks: 'default', output_config: { effort: 'medium' } } : {}) }),
        });
        if (!response.ok) {
            const err = await response.text();
            if (response.status === 529 || err.includes('overloaded')) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
            throw new Error(`Anthropic API error ${response.status}`);
        }
        const data = await response.json() as any;
        logClaudeUsage('DBTmaxxing · copy', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validate(candidate, images, celebrities, previous) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) { parsed = candidate; break; }
        console.warn(`[DBTmaxxing] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Rewrite the FULL grid. Fix every issue:\n${failures.map((x) => `- ${x}`).join('\n')}\nReturn valid JSON only.` });
    }
    if (!parsed) throw new Error('Generation failed.');
    const plain: MaxxingCell[] = [], app: MaxxingCell[] = [];
    for (const c of parsed.cells) {
        const body = s(c.body).replace(/\s*\(use dbt.?mind for this\)\s*$/i, '').replace(/\.$/, '').toLowerCase();
        if (c.app === true) app.push({ label: s(c.label).toLowerCase(), body: `${body} ${APP_SUFFIX}`, app: true });
        else plain.push({ label: s(c.label).toLowerCase(), body, image: s(c.image) });
    }
    // The shipped parts put the app in cells 4 to 7: never the first glance, never the last.
    const at = 3 + Math.floor(Math.random() * 4);
    const cells = [...plain.slice(0, at), ...app, ...plain.slice(at)];
    return {
        theme: theme.id, title: s(parsed.title).toLowerCase(), cells,
        // The caption keeps its emoji (the shipped captions end on one); buildDescription would strip it.
        description: s(parsed.caption).replace(/#\S+/g, '').replace(/\s+/g, ' ').trim().toLowerCase(),
        hashtags: ['dbt', 'bpd', 'borderlinepersonalitydisorder', 'dbtskills', 'mentalhealth', theme.id === 'body' ? 'nervoussystem' : 'healingjourney'],
    };
}
