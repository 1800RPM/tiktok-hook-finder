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

// ---------------------------------------------------------------------------------------------------------
// Tier variant (2026-12-15). mentalapp also posts a tier list as slides 2 and 3 ("prove me wrong" / S+ "next
// slide explained" / A to D / + / F, then slide 3 explains the S+ row with their app as the last S+ item and an
// App Store card). Gen z reads that ranking at a glance. Ours ranks everyday things for one BPD/DBT moment
// (a bad night, an overthinking spiral) the way DBT would rank them, without naming skills.
export const TIER_TOPICS = [
    { id: 'calm', f: 'an energy drink, slamming doors, replaying it out loud, a huge sugar hit, reading old fights, cancelling all plans', topic: 'calming down fast when a feeling hits 100', splus: 'cold water on the face, a long slow exhale, a hard short burst of movement' },
    { id: 'night', f: 'a third coffee, skipping dinner, replaying the day, binge watching till 4, energy drinks, online shopping at night', topic: 'getting through a bad night', splus: 'cold water, going outside for ten minutes, texting one safe person, waiting until morning to decide' },
    { id: 'sleep', f: 'a late nap, coffee after lunch, a bright screen in bed, a nightcap, checking the time, sleeping in on weekends', topic: 'sleeping when your mind will not stop', splus: 'a fixed wake up time, phone outside the bedroom, a cool dark room, writing the worry down before bed' },
    { id: 'overthinking', f: 'rereading old chats, asking everyone for opinions, googling worst cases, staying in bed, rehearsing talks, making lists of lists', topic: 'getting out of an overthinking spiral', splus: 'naming the facts, moving your body, one thing at a time, setting a worry time' },
    { id: 'after_fight', f: 'replaying the fight, ranting to everyone, skipping meals, a big sugar binge, posting vague quotes, staying up late', topic: 'the hours after a fight with someone you love', splus: 'waiting before replying, a slow walk, writing what you actually need, repairing later' },
    { id: 'empty', f: 'staying in bed all day, takeout every meal, closing all curtains, cancelling plans, endless reels, a shopping spree', topic: 'days when you feel empty or numb', splus: 'something with strong taste or cold, a tiny task you can finish, sunlight, being near people without talking' },
    { id: 'mood', f: 'skipping breakfast, random sleep times, weekend crashes, too much caffeine, all day in pyjamas, no daylight at all', topic: 'keeping your mood steadier over a week', splus: 'regular meals, a fixed sleep time, daily movement, tracking moods to see the pattern' },
] as const;
// Titles above the list are picked here, not by the model: it wrote "fight me on this" almost every time.
const TIER_TITLES = ['prove me wrong', 'fight me on this', 'change my mind', 'hot take', 'be honest', 'no notes', 'agree or argue',
    'controversial but true', 'dont come for me', 'the official ranking', 'rate my ranking', 'correct me if wrong'];
const TIER_DESC = { A: 'strong, still works', B: 'solid, mild', C: 'controversial', D: 'mostly harmless', F: 'makes it worse' } as const;
const TIER_COUNTS = { A: 4, B: 4, C: 4, D: 3, F: 4 } as const;
const TIER_BANNED = [...BANNED, 'self harm', 'self-harm', 'cutting', 'suicid', 'drugs', 'pills', 'weed', 'brain rot', 'texting', 'double text', 'your ex'];

function buildTierPrompt(topic: typeof TIER_TOPICS[number], stickers: string[], recentItems: string[]) {
    return `You fill a TikTok tier list for a BPD and DBT account. Slides 2 and 3 of the carousel.
The ranking style is the gen z tier list: the reader sees in one second what is S+ and what is F.

WHAT IS RANKED: everyday things people do for ${topic.topic}.
Rank them the way DBT (Marsha Linehan) would, honestly. Never name skills or acronyms.

SLIDE 2, the tier list
- S+ row shows only "next slide explained" (fixed). Its items are on slide 3.
- A "${TIER_DESC.A}": ${TIER_COUNTS.A} items. B "${TIER_DESC.B}": ${TIER_COUNTS.B}. C "${TIER_DESC.C}": ${TIER_COUNTS.C} (things people argue about).
  D "${TIER_DESC.D}": ${TIER_COUNTS.D}. F "${TIER_DESC.F}": ${TIER_COUNTS.F} (common habits that feel good now and cost later).
- Every item: "label" 1 to 3 words, at most 16 characters, lowercase, concrete ("cold showers", "venting", "a slow walk").
  And "image": one sticker name from the list that clearly SHOWS that thing. Pick items the stickers can show.
- F items are habits, never BPD behaviour as a punchline (nothing about texting, messaging, exes or reactions to people)
  and never anything about self harm, drugs or suicide.
- F for this topic, pick from or in the spirit of: ${topic.f}. At most ONE phone or screen item in F,
  and never "scrolling" or "3am" (every list had it).
- No idea twice: an S+ item never shows up again in A to F in other words (cold splash in S+ means no "cold water" or "ice" in A).

SLIDE 3, the S+ row explained
- "headline": 2 to 5 lowercase words about THIS topic plus a score, in the shape of mentalapp's "brain upgrade, 100/10"
  (for sleep: "actual sleep, 100/10"; for after a fight: "cooling down, 100/10"). Never the same wording as these examples.
- 3 S+ items, each "label" (1 to 3 words, at most 14 characters), "image" (a sticker that shows it) and "line":
  one plain sentence, 6 to 12 words, why it works, said like a friend. Three different openings, no "nothing ... faster".
  Strong S+ ideas for this topic: ${topic.splus}.
- "app_line": the fourth S+ item is the app DBT-Mind. One or two sentences, 14 to 26 words, about what tracking moods or
  urges in dbt-mind shows you (patterns, what helped last time). Use the word "dbt-mind" once. Speak to "you":
  never "i" or "my", no invented numbers or results, no "best app".
- "cta": 4 to 8 lowercase words that tell the reader to find the app on the app store by name (no "bio", no "link").

ALSO
- "caption": one short lowercase line that asks where they would put something, may end with one emoji. No hashtags, no app.
- all lowercase, no emoji except the caption's last character, no dashes of any kind.
- Every image name at most once in the whole post. Stickers: ${stickers.join(', ')}
${recentItems.length ? `- Items of recent tier lists (prefer new ones): ${recentItems.join(' · ')}\n` : ''}
Return ONLY JSON:
{ "tiers": { "A": [ { "label": "...", "image": "name" } ], "B": [...], "C": [...], "D": [...], "F": [...] },
  "splus": { "headline": "...", "items": [ { "label": "...", "image": "name", "line": "..." } ], "app_line": "...", "cta": "..." },
  "caption": "..." }`;
}

function validateTier(v: any, stickers: Set<string>, recentLabels: string[] = []): string[] {
    const f: string[] = [];
    const used = new Set<string>();
    const useImage = (img: string, where: string) => {
        if (!stickers.has(img)) f.push(`${where}: image "${img}" is not in the sticker list.`);
        else if (used.has(img)) f.push(`${where}: image "${img}" is used twice.`);
        used.add(img);
    };
    for (const tier of Object.keys(TIER_COUNTS) as Array<keyof typeof TIER_COUNTS>) {
        const items = Array.isArray(v?.tiers?.[tier]) ? v.tiers[tier] : [];
        if (items.length !== TIER_COUNTS[tier]) f.push(`Tier ${tier} needs exactly ${TIER_COUNTS[tier]} items, now ${items.length}.`);
        items.forEach((it: any, i: number) => {
            const label = s(it?.label);
            if (!label || words(label) > 3 || label.length > 16) f.push(`Tier ${tier} item ${i + 1} ("${label}") must be 1 to 3 words, at most 16 characters.`);
            useImage(s(it?.image), `Tier ${tier} item ${i + 1}`);
        });
    }
    const sp = v?.splus || {};
    const items = Array.isArray(sp.items) ? sp.items : [];
    if (items.length !== 3) f.push(`splus.items needs exactly 3 items, now ${items.length}.`);
    items.forEach((it: any, i: number) => {
        const label = s(it?.label), line = s(it?.line);
        if (!label || words(label) > 3 || label.length > 14) f.push(`S+ item ${i + 1} label ("${label}") must be 1 to 3 words, at most 14 characters.`);
        if (words(line) < 5 || words(line) > 13) f.push(`S+ item ${i + 1} line has ${words(line)} words. Write 6 to 12.`);
        useImage(s(it?.image), `S+ item ${i + 1}`);
    });
    const head = s(sp.headline);
    if (!head || words(head) > 7 || !/\d+\s*\/\s*10/.test(head)) f.push('splus.headline needs 2 to 5 words plus a score like "100/10".');
    const appLine = s(sp.app_line);
    if (words(appLine) < 12 || words(appLine) > 28) f.push(`app_line has ${words(appLine)} words. Write 14 to 26.`);
    if ((appLine.toLowerCase().match(/dbt.?mind/g) || []).length !== 1) f.push('app_line must say "dbt-mind" exactly once.');
    if (/\b(i|i'm|i've|my|me)\b/i.test(appLine)) f.push('app_line speaks as "i". Speak to "you", no personal claims.');
    if (/\d/.test(appLine) || /\bbest\b/i.test(appLine)) f.push('app_line has a number or "best". No invented results.');
    const cta = s(sp.cta);
    if (words(cta) < 3 || words(cta) > 9 || /\b(bio|link)\b/i.test(cta)) f.push('cta needs 4 to 8 words pointing to the app store, no "bio" or "link".');
    const f_labels = (Array.isArray(v?.tiers?.F) ? v.tiers.F : []).map((it: any) => s(it?.label).toLowerCase());
    if (f_labels.some((l: string) => /scroll|3\s*am/.test(l))) f.push('F row: no "scrolling" or "3am" item. Pick another habit for this topic.');
    if (f_labels.filter((l: string) => /phone|screen|reels|tiktok|tv|netflix|binge|online/.test(l)).length > 1) f.push('F row: at most one phone or screen item.');
    const recentF = new Set(recentLabels.map((l) => l.toLowerCase()));
    const repeats = f_labels.filter((l: string) => recentF.has(l));
    if (repeats.length > 1) f.push(`F row repeats recent items (${repeats.join(', ')}). Use new ones.`);
    const caption = s(v?.caption);
    if (/#/.test(caption) || /dbt.?mind/i.test(caption)) f.push('The caption has a hashtag or names the app. Remove it.');
    const text = [caption, head, appLine, cta, ...items.flatMap((it: any) => [s(it?.label), s(it?.line)]),
        ...Object.values(v?.tiers || {}).flatMap((list: any) => (Array.isArray(list) ? list.map((it: any) => s(it?.label)) : []))].join(' ');
    if (/[–—]|--|\s-\s/.test(text)) f.push('Remove every dash. Use a period or a comma.');
    if (/[A-Z]/.test(text)) f.push('Write everything in lowercase.');
    const lower = ` ${text.toLowerCase()} `;
    const banned = TIER_BANNED.filter((b) => lower.includes(b));
    if (banned.length) f.push(`Banned words (skill names, jargon, stigma or unsafe): ${banned.join(', ')}.`);
    return f;
}

function pickTitle(recent: string[]) {
    const fresh = TIER_TITLES.filter((x) => !recent.includes(x));
    const pool = fresh.length ? fresh : TIER_TITLES;
    return pool[Math.floor(Math.random() * pool.length)]!;
}

export type TierItem = { label: string; image: string; line?: string };

export async function generateDbtMaxxingTier(params: {
    model?: string; recentThemes?: string[]; previousLabels?: string[]; recentTitles?: string[]; stickers: string[]; ANTHROPIC_API_KEY: string;
}) {
    const model = ['claude-sonnet-5-5', 'claude-fable-5', 'claude-opus-5'].includes(params.model || '') ? params.model! : 'claude-sonnet-5-5';
    const sonnet55 = model === 'claude-sonnet-5-5';
    if (params.stickers.length < 25) throw new Error('The tier list needs at least 25 stickers in the folder.');
    const recent = new Set((params.recentThemes || []).filter((t) => t.startsWith('tier:')).map((t) => t.slice(5)));
    const open = TIER_TOPICS.filter((t) => !recent.has(t.id));
    const pool = open.length ? open : TIER_TOPICS;
    const topic = pool[Math.floor(Math.random() * pool.length)]!;
    const stickers = new Set(params.stickers);
    console.log(`[DBTmaxxing tier] topic: ${topic.id} · ${params.stickers.length} stickers`);
    const system = buildTierPrompt(topic, params.stickers, (params.previousLabels || []).slice(-60));
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: 'Fill the tier list now.' }];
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
        logClaudeUsage('DBTmaxxing · tier', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validateTier(candidate, stickers, (params.previousLabels || []).slice(-60)) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) { parsed = candidate; break; }
        console.warn(`[DBTmaxxing tier] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Rewrite the FULL JSON. Fix every issue:\n${failures.map((x) => `- ${x}`).join('\n')}\nReturn valid JSON only.` });
    }
    if (!parsed) throw new Error('Generation failed.');
    const item = (it: any): TierItem => ({ label: s(it.label).toLowerCase(), image: s(it.image) });
    const tiers = Object.fromEntries((Object.keys(TIER_COUNTS) as Array<keyof typeof TIER_COUNTS>).map((t) => [t, parsed.tiers[t].map(item)]));
    return {
        mode: 'tier', theme: `tier:${topic.id}`, title: pickTitle(params.recentTitles || []), tiers, tierDesc: TIER_DESC,
        splus: {
            headline: s(parsed.splus.headline).toLowerCase(),
            items: parsed.splus.items.map((it: any) => ({ ...item(it), line: s(it.line).replace(/\.$/, '').toLowerCase() })),
            appLine: s(parsed.splus.app_line).toLowerCase(), cta: s(parsed.splus.cta).replace(/\.$/, '').toLowerCase(),
        },
        description: s(parsed.caption).replace(/#\S+/g, '').replace(/\s+/g, ' ').trim().toLowerCase(),
        hashtags: ['dbt', 'bpd', 'borderlinepersonalitydisorder', 'dbtskills', 'mentalhealth', 'tierlist'],
    };
}
