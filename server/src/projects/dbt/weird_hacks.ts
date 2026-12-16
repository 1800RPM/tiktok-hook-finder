// "Weird hacks from my therapist" (2026-11-11): the format of the user's old account @lifewithbpd479,
// rebuilt from its ten most played posts (580k, 297k, 93k, 56k ... 26k plays, October 2025; the
// slides are in research/tiktok/weird_hack_2026-11).
//
// What those ten have in common, and what this file therefore fixes instead of leaving to the model:
// - Hook, word for word on the eight best: "Weird hacks from my therapist for [symptom]" and under it
//   "(that actually [help me / make me / let me] [the opposite of the symptom, in plain words])".
//   The two biggest posts name a symptom only people with bpd call by that name (splitting, identity
//   confusion). The three posts that left the shape ("Weird DBT skills for when ...", "BPD thing
//   where ...", "Living with BPD feels like this") are ranks 6 to 8.
// - Seven slides: hook, five numbered hacks, and the app as hack 6 in the same layout. No outro.
// - Every hack is two blocks: "N. [a command, 4 to 10 words]" and, after an empty line, one or two
//   sentences that say how to do it or why it works (10 to 22 words). Sentence case, full stops,
//   no emoji, no slang. This is NOT the lowercase gen-z voice of the couple formats: it reads like
//   notes someone took in a therapy session.
// - The command is a tiny swap or a number: "AND" instead of "BUT", 0-10 instead of good/bad, wait
//   24 hours, start with 3, one "no" per week. Or a coined name for a known skill ("evidence files",
//   "rejection quota", "micro-disappointments"). "Weird" is the wrapping; the content is real DBT.
// - The reason often ends on a short line worth a screenshot ("Physics beats psychology.").
// - Saves carry it: 6 percent of plays on the two biggest posts were saves.
// - The captions of the top four never mention the app ("Be proud of yourself!"); the three posts
//   whose caption sells it ("The app is fr a game changer") are ranks 5, 8 and 10.
// What the old posts got wrong and this fixes: app slides that ran out of the frame mid-sentence
// (too long), app features that do not exist ("dependency tracker"), and one hack built on pain
// (a rubber band on the wrist).
import { extractJsonObject, firstTextBlock } from './ss_slideshow';
import { APP_FEATURES } from './couple_story';
import { logClaudeUsage } from '../../claude_usage';
import { drawBag } from '../../common/draw_bag';

// The symptom in the hook, the way people with bpd name it. One per post, in turn.
export const HACK_TOPICS = [
    'BPD splitting', 'BPD identity confusion', 'rejection sensitivity', 'crushing loneliness', 'BPD dissociation',
    'emotional permanence', 'fear of abandonment', 'chronic emptiness', 'BPD mood swings', 'BPD overthinking',
    'shame spirals', 'quiet BPD', 'BPD emotional overwhelm', 'people-pleasing', 'feeling like a burden',
    'black-and-white thinking', 'BPD anger', 'impulsive urges', 'BPD favorite person attachment', 'perfectionism',
];
// The tags of every one of the ten posts.
export const HACK_HASHTAGS = ['#dbt', '#dbtiktok', '#bpd', '#bpdawareness'];

const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

const UNSAFE = /\b(self[- ]harm\w*|cut(ting)? (myself|yourself)|blade|razor|suicid\w*|kill(ed|ing)? (myself|yourself)|overdos\w*|pills?|medication|meds|rubber band|snap\w*|pinch\w*|slap\w*|bite|pain|hurt yourself|starv\w*|alcohol|drunk|weed)\b/i;
const AD_VOICE = /\b(download|best app|link in (my |the )?bio|must[- ]have|you need (this|it)|try it|check it out|for free|free app)\b/i;
const CLAIM = /\b(cured?|replac\w+ therapy|instead of therapy|better than therapy|diagnos\w+)\b/i;
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

// The "old look" (2026-12-16): a test against the format as it runs today. Measured on the four most
// played old posts and on nine posts of the new account: the old slides had 19 to 22 words (ours
// about 28), and each had a photo that showed the hack being done (a hand writing "AND", a phone next
// to a closed notebook), where ours take a mood photo from a folder. So this look caps a hack slide
// at 22 words and asks for a "scene" per hack, which hack_photo.ts turns into a photo.
export const OLD_LOOK_MAX_WORDS = 22;
const SHOTS = ['hands', 'object', 'above'];
const FACE = /\b(her face|a face|selfies?|smil\w+|portrait|looking at the camera)\b/i;

// The mirror hook (the user, 2026-12-16): the same hook wording on every post reads as one template,
// so this look rotates the wording, and sets it as keywords in three places on a mirror selfie
// instead of one sentence in TikTok's text (client/story-slides.js draws it): two big serif words at
// the top, a small connector with the symptom lower left, one short line at the bottom.
// Every shape keeps what the format stands on: an odd adjective, a list noun, the symptom, and "my
// therapist". The wordings come from the therapist hooks of the hook bank
// (research/tiktok/hook_lab/bank.jsonl; plays, and the hook's rank among its own account's posts):
export const HOOK_SHAPES: Array<{ id: string; big: [string, string]; link: string; teaser: string; episodic?: boolean }> = [
    // The old account's own hook (580k, 297k), in three parts.
    { id: 'weird-hacks', big: ['Weird', 'Hacks'], link: 'for', teaser: 'from my therapist...' },
    // The user's example: "obscure ways to ... my therapist taught me".
    { id: 'obscure-ways', big: ['Obscure', 'Ways'], link: 'to deal with', teaser: 'my therapist taught me...' },
    // "BIZARRE things my therapist told me that saved my relationship" (4.0M and 1.9M, top post of both accounts).
    { id: 'bizarre-things', big: ['Bizarre', 'Things'], link: 'I do for', teaser: 'because my therapist said so...' },
    // "unhinged nervous system hacks my therapist taught me" (top 13 percent), "unhinged hacks my therapist taught me to eliminate my anxiety" (224k).
    { id: 'unhinged-hacks', big: ['Unhinged', 'Hacks'], link: 'for', teaser: 'my therapist taught me...' },
    // "unhinged rules my therapist gave me to stay detached while dating" (1.38M, top 4 percent).
    { id: 'weird-rules', big: ['Weird', 'Rules'], link: 'for', teaser: 'my therapist gave me...' },
    // "controversial things my therapist made me do that saved my relationship" (top 10 percent).
    { id: 'odd-things', big: ['Odd', 'Things'], link: 'I tried for', teaser: 'because my therapist made me...' },
    // "bizarre nervous system hacks my therapist gave me as neurodivergent woman" (657k, top 1 percent).
    { id: 'bizarre-hacks', big: ['Bizarre', 'Hacks'], link: 'for', teaser: 'my therapist gave me...' },
    // The user's example with another verb. Only for a state that comes and passes: nobody "gets through" perfectionism.
    { id: 'strange-tricks', big: ['Strange', 'Tricks'], link: 'to get through', teaser: 'my therapist taught me...', episodic: true },
];
// The symptom as it stands on the mirror hook: one to three short lines, set by hand so that no line
// breaks in a bad place, and every one says "BPD" (the user's rule: the hook always does).
const HOOK_TOPIC: Record<string, { lines: string[]; episodic?: boolean }> = {
    'BPD splitting': { lines: ['BPD', 'Splitting'], episodic: true },
    'BPD identity confusion': { lines: ['BPD Identity', 'Confusion'] },
    'rejection sensitivity': { lines: ['BPD Rejection', 'Sensitivity'], episodic: true },
    'crushing loneliness': { lines: ['Crushing BPD', 'Loneliness'], episodic: true },
    'BPD dissociation': { lines: ['BPD', 'Dissociation'], episodic: true },
    'emotional permanence': { lines: ['BPD Emotional', 'Permanence'] },
    'fear of abandonment': { lines: ['BPD Fear of', 'Abandonment'], episodic: true },
    'chronic emptiness': { lines: ['Chronic BPD', 'Emptiness'], episodic: true },
    'BPD mood swings': { lines: ['BPD', 'Mood Swings'], episodic: true },
    'BPD overthinking': { lines: ['BPD', 'Overthinking'], episodic: true },
    'shame spirals': { lines: ['BPD Shame', 'Spirals'], episodic: true },
    'quiet BPD': { lines: ['Quiet', 'BPD'] },
    'BPD emotional overwhelm': { lines: ['BPD Emotional', 'Overwhelm'], episodic: true },
    'people-pleasing': { lines: ['BPD', 'People-Pleasing'] },
    'feeling like a burden': { lines: ['The BPD', '"I\'m a Burden"', 'Feeling'], episodic: true },
    'black-and-white thinking': { lines: ['Black-and-White', 'BPD Thinking'] },
    'BPD anger': { lines: ['BPD', 'Anger'], episodic: true },
    'impulsive urges': { lines: ['Impulsive', 'BPD Urges'], episodic: true },
    'BPD favorite person attachment': { lines: ['BPD FP', 'Attachment'] },
    'perfectionism': { lines: ['BPD', 'Perfectionism'] },
};
// One shape after the other, none twice before all have had their turn (common/draw_bag.ts).
const nextHookShape = drawBag(HOOK_SHAPES);
// The hook of one post. `text` is what the slide carries: four blocks with an empty line between
// them (big words, connector, symptom, last line), which is also how it is edited in the review.
export function mirrorHook(topic: string, shapeId?: string) {
    const entry = HOOK_TOPIC[topic] || { lines: [/\bBPD\b/.test(topic) ? topic : `BPD ${topic}`] };
    const allowed = HOOK_SHAPES.map((x, i) => (x.episodic && !entry.episodic ? -1 : i)).filter((i) => i >= 0);
    const shape = HOOK_SHAPES.find((x) => x.id === shapeId && allowed.includes(HOOK_SHAPES.indexOf(x))) || nextHookShape(allowed);
    // In a sentence the symptom is lowercase, apart from the two abbreviations and "I".
    const symptom = entry.lines.join(' ').toLowerCase().replace(/\b(bpd|fp|i)\b/g, (w) => w.toUpperCase());
    const core = `${shape.big.join(' ')} ${shape.link} ${symptom}`.replace(/^(\w+) (\w)/, (_, a, b) => `${a} ${b.toLowerCase()}`);
    return {
        shape: shape.id, adjective: shape.big[0],
        text: [shape.big.join('\n'), shape.link, entry.lines.join('\n'), shape.teaser].join('\n\n'),
        core, sentence: `${core} ${shape.teaser.replace(/\.+$/, '')}`,
    };
}

function buildPrompt(input: { topic: string; photos: string[]; previous: string[]; angle: string; look?: string; hook?: { sentence: string; adjective: string } }): string {
    const old = input.look === 'old';
    // The classic hook, or the one the mirror look drew for this post.
    const hookLine = input.hook?.sentence || `Weird hacks from my therapist for ${input.topic}`;
    const odd = input.hook?.adjective || 'Weird';
    const photos = input.photos.length
        ? `- "photo": the kind of background photo that fits the slide, one of: "any", ${input.photos.map((p) => `"${p}"`).join(', ')}. Use "any" when none fits.`
        : '- "photo": always "any".';
    const avoid = input.previous.length
        ? `\n\nHACKS ALREADY POSTED on this account. Do not write these again, not even in new words:\n${input.previous.slice(-90).map((t) => `- ${t}`).join('\n')}`
        : '';
    return `You write one TikTok photo carousel in a format that has already gone viral for this account (580k and 297k plays). The narrator is a young woman with BPD who passes on what her therapist taught her. The slides are photos with white text typed over them.

THE TOPIC OF THIS POST: ${input.topic}
The hook is fixed: "${hookLine}". You write the line in brackets under it and the slides.

WHY THIS FORMAT WORKS (keep all of it):
- People save it. It is a list of small things you can do today, from a therapist, for a problem the reader calls by exactly this name. Every slide must be worth a screenshot on its own.
- "${odd}" is a promise: nothing on the list may be the advice everyone has heard (breathe, journal, drink water, go for a walk, talk to someone, meditate). Each hack is a real DBT or CBT skill, shrunk to one odd, specific action.

"promise": the line in brackets under the hook. It starts "(that actually" and says in her own first-person words what changed for her, as the plain opposite of the symptom. 6 to 9 words with the brackets, no full stop. The two best: for splitting "(that actually help me see the gray)", for identity confusion "(that actually help me know who I am)". Write the one for this topic; never reuse those two.${input.hook || /\bBPD\b/.test(input.topic) ? '' :` The topic line of this post does not say "BPD", so the line in brackets must: it has "BPD" in it (in capitals, as "my BPD" or "with BPD"), so a reader sees at once that the post is for her. It still says what changed for her, and may then be up to 10 words.`}

"hacks": exactly 5. Each has:
- "title": a command to the reader, ${old ? '4 to 9' : '4 to 10'} words, starting with a verb (Use, Wait, Keep, Rate, Ask, Make, Set, Send, Name, Notice, Try, Call, Write ...). Sentence case, ends with a full stop. It contains the whole hack: a reader who only reads the titles can do all five. The best titles are one of these three kinds, and a post mixes them:
  1. a swap: say or do X instead of Y, with X and Y in quotation marks when they are words
  2. a number: a time limit, a count, a scale, a quota (24 hours, 3 things, 0-10, once a week)
  3. a coined name for the skill, two or three words that sound slightly odd and stick
- "body": ${old ? 'one sentence, or two very short ones, 8 to 13 words' : 'one or two sentences, 10 to 22 words'}. Either the exact how (the sentence to say, in quotation marks; what to write; when to do it) or the why in plain words about what the brain does. Second person ("you", "your brain"). Where it comes naturally, end on a very short line that sums it up (three to five words). No two bodies end the same way.${old ? `
- Title and body of one hack have ${OLD_LOOK_MAX_WORDS} words together at most. Count them. The slide is read in two seconds on a phone, and every word over that is one nobody reads.` : ''}
${photos}${old ? `
- "scene": the photo behind this slide, which is made from your description. A close-up she took herself with her phone from about 30 cm, at home, in passing: one thing fills the frame, and around it is only the surface it lies on (her duvet, her desk, her lap, a page). Never a view of a room: no furniture, no window, no walls. It shows the hack itself, so that someone who sees only the photo could guess what the hack is: the thing she writes, sets, holds or keeps for it, never her resting or a mood. Where the hack has words or a number she would write down, she has written them (on a notebook page, a sticky note, an index card, the back of her hand): put them in quotation marks, four short words at most, taken from this hack. 15 to 35 words, in this order: the surface, the one thing on it and what her hand does with it, where the light comes from (exactly one source: a lamp, a phone screen, a window that is not in the frame). Evening or grey daylight, never bright sun, nothing large and white. No face anywhere, at most her hands, an arm or her legs. The five scenes of a post show five different things on five different surfaces, and at most three of them are paper.
- "shot": how the photo is taken, one of "hands" (her hands doing it, seen from her own eyes), "object" (one thing close up), "above" (things on a table or a bed, seen from straight above).` : ''}
Rules for the five: each works a different way (one about words you say, one about time, one with something written or kept, one with other people, one with the body or the room; not two alike). Hack 1 is the most surprising and the easiest to do. Nothing that causes pain or discomfort to the body beyond cold water or ice, nothing about medication, food rules, alcohol or self-harm. Use the niche's own words where they are the right ones (splitting, FP, mirroring, check the facts, opposite action). Kind to the reader: she is not the problem, her brain is doing something understandable.

"app": the bonus slide after the five hacks, in the same layout (it is shown as "Bonus: ..."), about the app DBT-Mind, in the narrator's first person. It must read like one more thing that helps her, not like an ad.
- "title": ${old ? '6 to 12' : '6 to 16'} words. It contains the exact words "dbt-mind app", written in lowercase exactly like that, the way a user types it and not the way a brand writes it (the only place the name appears), names ONE real feature and what it does for her with exactly this topic. It does not start with "Bonus". Ends with a full stop.
- "body": one sentence, ${old ? '8 to 14' : '10 to 20'} words, first person, a concrete moment or result for her with this topic. It does not open with "Last week" or another "last ..." time phrase (four of six test posts did). No "download", no "try it", no "link in bio", no price, no "game changer".
- The bonus never opens with the product and never praises a feature. It starts from something the five hacks leave open, and the app is her answer to that. There are three such openings, and no post is tied to one:
  a) the moments when none of the hacks work, because she is already too far in
  b) she never remembers any of this while it is happening
  c) the time after: understanding afterwards what set it off, so the next time goes better
  Consider ${input.angle} first. Take it if it fits this topic and these five hacks; if another one fits them better, take that one. What decides is that the bonus reads as the natural next line after hack 5 of THIS post, said in her own words, not in the wording above.
- The app has only these features. Pick the ONE that fits the opening and this topic best and claim nothing else about the app:
${APP_FEATURES.map((f) => `  - ${f}`).join('\n')}

"description": the caption under the post. One short warm line to the reader, 3 to 7 words, like something she would say to a friend with the same problem, ending with one 💕. It never mentions the app, hacks or therapy.

STYLE OF EVERY SLIDE: sentence case with normal punctuation, calm and plain, like notes from a session. At most one word in CAPS in the whole post, only for a word she would stress. No emoji on slides, no hashtags, no dashes of any kind (use a comma or a full stop), no slang ("fr", "lol", "literally" at most once), no "remember", no "it's okay to", no motivational closing line, no questions to the reader except inside a quoted sentence she should ask herself. A 14 year old understands every word.${avoid}

Before you answer, check every hack: would someone with this exact problem think "I have never tried that, and I could do it in the next ten minutes"? If a hack is advice she has heard before, replace it.

Return ONLY this JSON:
{"promise": "(that actually ...)", "hacks": [{"title": "...", "body": "...", "photo": "any"${old ? ', "scene": "...", "shot": "hands"' : ''}}, ...5 in total], "app": {"title": "...", "body": "..."}, "description": "..."}`;
}

// (bpdInHook: the mirror hook says "BPD" in its symptom lines, so the line in brackets need not.)
export function validateHacks(candidate: any, opts: { photos?: string[]; topic?: string; look?: string; bpdInHook?: boolean } = {}): string[] {
    const failures: string[] = [];
    const old = opts.look === 'old';
    const promise = s(candidate?.promise);
    const hacks = Array.isArray(candidate?.hacks) ? candidate.hacks : [];
    const appTitle = s(candidate?.app?.title), appBody = s(candidate?.app?.body);
    if (!/^\(that actually .+\)$/i.test(promise)) failures.push('"promise" must start with "(that actually" and end with ")".');
    else if (words(promise) < 5 || words(promise) > 11) failures.push(`"promise" has ${words(promise)} words; keep it between 6 and 9.`);
    // The user's rule (2026-11-11): the hook always says BPD, in the topic line or else in the brackets.
    if (opts.topic && !opts.bpdInHook && !/\bBPD\b/.test(opts.topic) && !/\bBPD\b/.test(promise)) failures.push('The topic line has no "BPD" in it, so "promise" must contain "BPD" (in capitals).');
    if (hacks.length !== 5) return [...failures, 'Return exactly 5 hacks.'];
    const kinds = ['any', ...(opts.photos || [])];
    hacks.forEach((h: any, i: number) => {
        const title = s(h?.title), body = s(h?.body), n = i + 1;
        if (!title || !body) { failures.push(`Hack ${n} needs a title and a body.`); return; }
        if (words(title) < 3 || words(title) > 12) failures.push(`The title of hack ${n} has ${words(title)} words; keep it between 4 and 10.`);
        if (old) {
            if (words(body) < 6) failures.push(`The body of hack ${n} has ${words(body)} words; keep it between 8 and 13.`);
            if (words(title) + words(body) > OLD_LOOK_MAX_WORDS) failures.push(`Hack ${n} has ${words(title) + words(body)} words (title plus body); ${OLD_LOOK_MAX_WORDS} at most. Cut words, keep the hack.`);
            const scene = s(h?.scene);
            if (words(scene) < 10 || words(scene) > 45) failures.push(`Hack ${n}: "scene" has ${words(scene)} words; describe the photo in 15 to 35.`);
            if (!SHOTS.includes(s(h?.shot))) failures.push(`Hack ${n}: "shot" must be one of ${SHOTS.join(', ')}.`);
            if (FACE.test(scene)) failures.push(`Hack ${n}: the scene shows a face; only hands, an arm or legs.`);
            const bad = scene.match(UNSAFE);
            if (bad) failures.push(`Hack ${n}: the scene brings in "${bad[0]}"; nothing about pain, medication, substances or self-harm.`);
        } else if (words(body) < 8 || words(body) > 26) failures.push(`The body of hack ${n} has ${words(body)} words; keep it between 10 and 22.`);
        if (/^\d+[.)]/.test(title)) failures.push(`The title of hack ${n} must not carry its number; the number is added later.`);
        if (!/^[A-Z"]/.test(title)) failures.push(`The title of hack ${n} starts with a capital letter and a verb.`);
        if (!kinds.includes(s(h?.photo) || 'any')) failures.push(`Hack ${n}: "photo" must be one of ${kinds.join(', ')}.`);
        // ("the notes app" on her phone is not the app.)
        if (/dbt-?mind|\bapp\b/i.test(`${title} ${body}`.replace(/\bnotes app\b/gi, ''))) failures.push(`Hack ${n} mentions the app; only hack 6 does.`);
    });
    // Lowercase (the user, 2026-11-11): "dbt-mind" reads like a user typed it, "DBT-Mind" like the brand did.
    if (!/\bdbt-mind app\b/.test(appTitle)) failures.push('The app title must contain the exact words "dbt-mind app", in lowercase.');
    if (/^bonus\b/i.test(appTitle)) failures.push('The app title must not start with "Bonus"; that label is added later.');
    if (words(appTitle) < 5 || words(appTitle) > 18) failures.push(`The app title has ${words(appTitle)} words; keep it between 6 and 16.`);
    if (old && words(appTitle) + words(appBody) > 26) failures.push(`The bonus slide has ${words(appTitle) + words(appBody)} words (title plus body); 26 at most.`);
    else if (words(appBody) < (old ? 6 : 8) || words(appBody) > 24) failures.push(`The app body has ${words(appBody)} words; keep it between ${old ? '8 and 14' : '10 and 20'}.`);
    if ((`${appTitle} ${appBody}`.match(/dbt-?mind/gi) || []).length !== 1) failures.push('Hack 6 names "DBT-Mind" exactly once.');
    if (/game[- ]changer/i.test(`${appTitle} ${appBody}`)) failures.push('Hack 6 says "game changer"; say what it did instead.');
    const all = [promise, ...hacks.flatMap((h: any) => [s(h?.title), s(h?.body)]), appTitle, appBody];
    all.forEach((text, i) => {
        const where = i === 0 ? 'The promise' : i > 10 ? 'The bonus slide' : `Hack ${Math.ceil(i / 2)}`;
        if (/[–—]|\s-\s/.test(text)) failures.push(`${where} uses a dash; use a comma or a full stop.`);
        if (EMOJI.test(text)) failures.push(`${where} has an emoji; slides have none.`);
        if (/#\w/.test(text)) failures.push(`${where} has a hashtag.`);
        const unsafe = text.match(UNSAFE);
        if (unsafe) failures.push(`${where} brings in "${unsafe[0]}"; nothing about pain, medication, substances or self-harm.`);
        if (AD_VOICE.test(text)) failures.push(`${where} sounds like an ad.`);
        if (CLAIM.test(text) && !/\b(never|not)\b|n't/i.test(text)) failures.push(`${where} claims too much about therapy or a cure.`);
    });
    if ((all.join(' ').match(/\b[A-Z]{2,}\b/g) || []).filter((w) => !['BPD', 'DBT', 'FP', 'SOS', 'AND', 'BUT', 'OK', 'TIPP', 'PLEASE', 'STOP', 'DEAR', 'MAN', 'CBT', 'PDF'].includes(w)).length > 1) failures.push('More than one word is in CAPS; keep at most one.');
    const description = s(candidate?.description);
    if (!description) failures.push('description is missing.');
    else if (/dbt-?mind|\bapp\b|hack|therap/i.test(description) || words(description) > 9) failures.push('The description is one short warm line (3 to 7 words) and mentions neither the app nor hacks nor therapy.');
    return failures;
}

export async function generateWeirdHacks(params: {
    topicIndex?: number; photos?: string[]; previousLines?: string[]; model?: string; look?: string; hook?: string; hookShape?: string; ANTHROPIC_API_KEY: string;
}) {
    const look = params.look === 'old' ? 'old' : undefined;
    const topic = HACK_TOPICS[Math.abs(Math.round(Number(params.topicIndex) || 0)) % HACK_TOPICS.length]!;
    // The mirror hook: a rotating wording in three parts (HOOK_SHAPES); hookShape asks for one by id.
    const hook = params.hook === 'mirror' ? mirrorHook(topic, typeof params.hookShape === 'string' ? params.hookShape : undefined) : null;
    const photos = (Array.isArray(params.photos) ? params.photos : []).filter((p) => typeof p === 'string' && /^[\w -]{1,40}$/.test(p)).slice(0, 20);
    const previous = (Array.isArray(params.previousLines) ? params.previousLines : []).filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim().slice(0, 160)).slice(-90);
    const model = params.model || 'claude-sonnet-5-5';
    // The bonus slide has three possible openings (the user, 2026-11-11: none is fixed, it only has to
    // fit the post). Left alone the model takes the same one every time, so each post gets one to
    // look at first, drawn at random, and may still pick another.
    const angle = ['a)', 'b)', 'c)'][Math.floor(Math.random() * 3)]!;
    const system = buildPrompt({ topic, photos, previous, angle, look, hook: hook || undefined });
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: 'Write the post now.' }];
    let parsed: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(170000),
            headers: { 'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
            body: JSON.stringify({ model, max_tokens: 16000, system, messages }),
        });
        if (!response.ok) {
            const err = await response.text();
            if (response.status === 529 || err.includes('overloaded')) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
            throw new Error(`Anthropic API error ${response.status}`);
        }
        const data = await response.json() as any;
        logClaudeUsage('Slideshows · weird hacks (classic)', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validateHacks(candidate, { photos, topic, look, bpdInHook: Boolean(hook) }) :['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) { parsed = candidate; break; }
        console.warn(`[Weird hacks] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Fix every issue and return the full JSON again:\n${failures.map((f) => `- ${f}`).join('\n')}` });
    }
    if (!parsed) throw new Error('Generation failed.');
    const stop = (t: string) => (/[.!?"]$/.test(t) ? t : `${t}.`);
    const hacks = parsed.hacks.map((h: any, i: number) => ({
        title: s(h.title), text: `${i + 1}. ${stop(s(h.title))}\n\n${stop(s(h.body))}`, photo: s(h.photo) || 'any',
        ...(look ? { scene: s(h.scene), shot: s(h.shot) } : {}),
    }));
    console.log(`[Weird hacks] ${topic}: ${hook ? `${hook.shape} · ` : ''}${s(parsed.promise)}`);
    return {
        topic, topics: HACK_TOPICS.length, look: look || '',
        // Two blocks with an empty line between them, as on every one of the old posts. The mirror
        // hook has its own four blocks and no line in brackets; hookShape is kept on the post, so the
        // shapes can be compared by plays later.
        hook: hook ? hook.text : `Weird hacks from my therapist for ${topic}\n\n${s(parsed.promise)}`,
        ...(hook ? { hookStyle: 'mirror', hookShape: hook.shape, promise: s(parsed.promise) } : {}),
        slides: hacks,
        // "Bonus" instead of a sixth number (the user, 2026-11-11).
        app: `Bonus: ${stop(s(parsed.app.title))}\n\n${stop(s(parsed.app.body))}`.replace(/dbt-?mind/gi, 'dbt-mind'),
        title: (hook ? hook.core : `weird hacks for ${topic}`).toLowerCase().slice(0, 60),
        description: s(parsed.description),
        hashtags: HACK_HASHTAGS,
    };
}
