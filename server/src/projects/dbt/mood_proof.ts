// "Mood chart proof" (2026-12-18): the slideshow built in research/tiktok/format_proof4_2026-12
// (FORMAT.md, variants A to D). A mirror-selfie hook and the app's Mood Progress chart as slide 2, or
// the chart itself as the hook (a fixed picture, client/assets/mood/mood_card.png; the chart IS the
// plug, so there is no app slide), 3 or 4 tips and a checklist to screenshot. 5 to 7 slides.
//
// What every tip carries (the user's value pass, 2026-12-18):
// - a "when": the moment or the mood number (the chart's scale) at which to use it
// - the move itself, in the lowercase Vent Now voice (typed in TikTok, first person, small)
// - a "why": one hedged line on why it can help ("can", "often"), never a promise
// The last slide repeats the tips as when/what pairs, made to be screenshotted (saves).
//
// The hook comes from a bag of angles (no repeats until all had their turn). This file writes the
// words; client/story-slides.js draws the slides (look 'mood').
import { extractJsonObject, firstTextBlock } from './ss_slideshow';
import { logClaudeUsage } from '../../claude_usage';
import { drawBag } from '../../common/draw_bag';

// The hook: big lines (the last one set largest) and an optional line under the photo. The chart
// slide's text and the voice of the tips follow the angle.
// layout 'mirror': mirror-selfie hook, chart, tips, checklist. layout 'chart-hook': the chart itself is
// slide 1 with the hook line above it (variant B), then tips and checklist. `tips`: how many tip slides,
// so the posts differ in length too (7, 6 or 5 slides).
// kind: which data card the post shows. 'mood' = the fixed Mood Progress picture; the other four are
// drawn by client/story-slides.js from the numbers the model writes into "card" (proof_formats.mjs,
// formats E to H). hook: the look of slide 1 when the card is not slide 1 ('mirror' selfie + serif,
// 'photo' = a folder photo + serif, 'tt' = a folder photo + big TikTok text).
export type ProofKind = 'mood' | 'skills' | 'day' | 'diary' | 'links';
export type Heads = 'numbered' | 'then-now' | 'skeptic' | 'skills' | 'day' | 'links';
// alt: more wordings of the hook for the same angle (2026-12-18: the user saw the same hook on every post of
// a card). The angle's own big/teaser counts as one of them; one is drawn per post from a bag.
export type HookWording = { id: string; big: string[]; teaser: string };
export type MoodAngle = { id: string; kind?: ProofKind; hook?: 'mirror' | 'photo' | 'tt'; layout: 'mirror' | 'chart-hook'; tips: number; big: string[]; teaser: string; brief: string; heads: Heads; planTitle: string; alt?: HookWording[] };
export const MOOD_ANGLES: MoodAngle[] = [
    { id: 'getting-better', layout: 'mirror', tips: 4, big: ['what getting better', 'actually looks like', 'with bpd'], teaser: '(spoiler: it still dips.\nhere’s what i do when it does)',
      brief: 'what she does on a bad day now, the moves that made the dips shallower', heads: 'numbered', planTitle: 'my bad day plan' },
    { id: 'chart-hook', layout: 'chart-hook', tips: 3, big: ['60 days of logging my mood', 'with bpd'], teaser: '',
      brief: 'the chart is the hook: the 3 things that moved it, in order (one of them is the nightly check-in)', heads: 'numbered', planTitle: 'the 3 things, in order' },
    { id: 'then-now', layout: 'mirror', tips: 3, big: ['a bad day with bpd', 'then vs now'], teaser: '',
      brief: 'a bad day back then vs. a bad day now: each tip is one thing she used to do and what she does now instead', heads: 'then-now', planTitle: 'my bad day, now' },
    { id: 'skeptic', layout: 'mirror', tips: 3, big: ['i thought tracking my', 'bpd moods was pointless'], teaser: 'then i scrolled back 60 days',
      brief: 'she did not believe in tracking her mood; what she noticed once she looked back, and the moves that go with the dips', heads: 'skeptic', planTitle: 'what i do now' },
    { id: 'bad-days', layout: 'mirror', tips: 4, big: ['how i get through', 'a bad day', 'with bpd'], teaser: '(it still happens.\nit just lands softer now)',
      brief: 'her small, specific routine for a rough day, step by step', heads: 'numbered', planTitle: 'my bad day plan' },
    // E to H (2026-12-18): other data than the mood chart, same idea.
    { id: 'skill-ranking', kind: 'skills', hook: 'photo', layout: 'mirror', tips: 4, big: ['i rated every dbt skill', 'i tried for 60 days'], teaser: '(the last one hurt to see)',
      brief: 'her own ranking of the skills she tried, the top 3 and how she does them, then the habit that did not help', heads: 'skills', planTitle: 'my top 3, in order' },
    { id: 'tension-day', kind: 'day', layout: 'chart-hook', tips: 3, big: ['a bad day with bpd,', 'hour by hour'], teaser: '',
      brief: 'one rough day as a tension curve 0 to 100; at each spike, what she did and how far it came down', heads: 'day', planTitle: 'when it spikes' },
    { id: 'diary-card', kind: 'diary', hook: 'tt', layout: 'mirror', tips: 4, big: ['the dbt homework that', 'helped me the most'], teaser: '(it takes 2 minutes a night)',
      brief: 'her DBT diary card this week, and how to keep one yourself in four small steps', heads: 'numbered', planTitle: 'copy this for your own card' },
    { id: 'mood-links', kind: 'links', hook: 'mirror', layout: 'mirror', tips: 3, big: ['i tracked my mood', 'for 60 days', 'with bpd'], teaser: 'here’s what actually moves it\n(not what i expected)',
      brief: 'what 60 days of check-ins say moves her mood up or down, and the small change she made for each', heads: 'links', planTitle: 'my 3 changes' },
];
// More hook wordings per angle (2026-12-18). Each is a winner of research/tiktok/hook_lab/bank.jsonl rebuilt
// for the card, the source in the comment (plays, in-account save/share percentile). Rules from the bank:
// say bpd or dbt (BPD hooks: 0.69 saves), borrowed authority and "bad day protocol" are the save shapes,
// a credential bracket helps saves, self-recognition and "you" hooks flop. Every wording still promises
// what the card and the tips deliver (60 days, the ranking, the 3 spikes, the 4 steps, the 3 changes).
const HOOK_ALTS: Record<string, HookWording[]> = {
    'getting-better': [
        // "things learned that made my ... less scary (things WISH knew sooner)" (962k, 0.93/0.97)
        { id: 'healing-looks', big: ['what healing from bpd', 'actually looks like'], teaser: '(spoiler: it still dips.\nhere’s what i do when it does)' },
        // "Tiny Habits that changed my life in 21 Days" (84k, 0.97/1.00): a time frame + a visible change
        { id: 'one-chart', big: ['60 days of dbt', 'in one chart'], teaser: '(the dips are still there.\nthey just stopped winning)' },
    ],
    'chart-hook': [
        // "Do this for 21 days. Watch your life turn upside down." (18k, 0.82/0.73)
        { id: 'did-to-chart', big: ['what 60 days of dbt', 'did to my mood chart'], teaser: '' },
        // "how to change your life in 21 days" (21k, 0.88/0.65)
        { id: 'week1-week8', big: ['my bpd mood,', 'week 1 vs week 8'], teaser: '' },
    ],
    'then-now': [
        { id: 'bad-days-week', big: ['my bpd bad days', 'week 1 vs now'], teaser: '' },
        // "how to restart without repeating the same ending" (355k, 0.94/0.96): the old pattern vs the new one
        { id: 'used-to', big: ['what i used to do', 'on a bad bpd day'], teaser: '(vs what i do now)' },
    ],
    'skeptic': [
        // "Bizarre things my therapist told me to start doing when I was depressed" (10k, 0.87/1.00)
        { id: 'therapist-eyeroll', big: ['i rolled my eyes when', 'my dbt therapist said', 'track your mood'], teaser: 'then i scrolled back 60 days' },
        { id: 'never-thought', big: ['i didn’t think logging my', 'mood would do anything', 'for my bpd'], teaser: '(then i looked back 60 days)' },
    ],
    'bad-days': [
        // "simple 'bad day protocol' my boyfriend's mom taught me (she was therapist for years)" (5.2M, 0.98/0.98)
        { id: 'bad-day-protocol', big: ['my bpd', 'bad day protocol'], teaser: '(it still happens.\nit just lands softer now)' },
        // same source, the authority version
        { id: 'protocol-therapist', big: ['what my dbt therapist calls', 'a bad day protocol'], teaser: '(simple, and i still use it every week)' },
    ],
    'skill-ranking': [
        // "Best mental health tips I've ever heard" (1.0M, 0.98/0.95) as a ranking
        { id: 'ranked', big: ['dbt skills that actually', 'help my bpd, ranked'], teaser: '(i tapped yes or no after every single one)' },
        // "Bizarre mental health hacks my therapist taught me (THAT ACTUALLY WORK)" (5k, 1.00/0.87)
        { id: 'therapist-ranked', big: ['every skill my dbt therapist', 'gave me, ranked'], teaser: '(after 60 days of keeping score)' },
        // "how to stop ... (from a girl who [did it constantly])" credential bracket (0.65 saves)
        { id: 'tried-all', big: ['ranking my bpd', 'coping skills'], teaser: '(from a girl who kept score\nof every single one)' },
        { id: 'kept-score', big: ['i kept score of every', 'bpd coping skill', 'for 60 days'], teaser: '(the one i used most was the worst)' },
    ],
    'tension-day': [
        // "simple 'bad day protocol' my mom taught me" (3.0M and 5.2M, 0.96 to 0.98)
        { id: 'protocol-hourly', big: ['my bpd bad day protocol,', 'hour by hour'], teaser: '' },
        // "Living with BPD feels like this (and what my therapist taught me that actually helps)" (29k, 0.94/0.98)
        { id: 'looks-like', big: ['what a bad bpd day', 'actually looks like'], teaser: '' },
        { id: 'three-spikes', big: ['3 times my bpd day spiked', '(and what brought it down)'], teaser: '' },
    ],
    'diary-card': [
        // "Bizarre things my therapist told me to start doing when I was depressed" (10k, 0.87/1.00)
        { id: 'therapist-habit', big: ['the 2 minute habit', 'my therapist made me', 'do for bpd'], teaser: '(i rolled my eyes. now i don’t skip it)' },
        // "journaling hacks my therapist taught me" (9k, 1.00/0.92)
        { id: 'weird-homework', big: ['weird dbt homework that', 'actually helps my bpd'], teaser: '(2 minutes a night, no journaling)' },
        // "simple 'bad day protocol' my mom taught me" shape
        { id: 'simple-card', big: ['the simple “diary card”', 'my dbt group taught me'], teaser: '(it takes 2 minutes a night)' },
        // how-to + credential bracket
        { id: 'how-to-card', big: ['how to actually keep', 'a dbt diary card'], teaser: '(from a girl with bpd\nwho skipped it for months)' },
    ],
    'mood-links': [
        // "Tiny Habits to change your life in 21 days" (84k, 0.97/1.00)
        { id: 'boring-habits', big: ['boring habits that', 'changed my bpd moods'], teaser: '(i have 60 days of check-ins\nto prove it)' },
        { id: 'tiny-habits', big: ['tiny habits that', 'actually move my mood', 'with bpd'], teaser: '(60 days of check-ins.\n#1 is so boring)' },
        // "how to feel DISGUSTINGLY better (backed by neuroscience)" (12k, 0.96/0.96): the evidence bracket, ours is the log
        { id: 'lifts-mood', big: ['what actually lifts', 'a bpd mood'], teaser: '(i logged it every night for 60 days)' },
    ],
};
for (const a of MOOD_ANGLES) a.alt = HOOK_ALTS[a.id] || [];
// The wordings of an angle: its own first, then the alternatives; drawn from one bag per angle.
export const hookWordings = (a: MoodAngle): HookWording[] => [{ id: 'base', big: a.big, teaser: a.teaser }, ...(a.alt || [])];
const hookBags = new Map<string, () => HookWording>();
function nextHook(a: MoodAngle, id?: string): HookWording {
    const all = hookWordings(a);
    const asked = all.find((w) => w.id === id);
    if (asked) return asked;
    if (!hookBags.has(a.id)) hookBags.set(a.id, drawBag(all));
    return hookBags.get(a.id)!();
}
const kindOf = (a: MoodAngle): ProofKind => a.kind || 'mood';
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five'];
export const MOOD_HASHTAGS = ['#bpd', '#dbt', '#bpdawareness', '#mentalhealthtiktok'];

const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
const UNSAFE = /\b(self[- ]harm\w*|cut(ting)? (myself|yourself)|blade|razor|suicid\w*|kill(ed|ing)? (myself|yourself)|overdos\w*|pills?|medication|meds|rubber band|snap\w*|pinch\w*|slap\w*|pain|hurt yourself|starv\w*|alcohol|drunk|weed)\b/i;
const AD_VOICE = /\b(download|app|dbt-?mind|best app|link in (my |the )?bio|must[- ]have|you need (this|it)|try it|check it out|for free)\b/i;
const CLAIM = /\b(cured?|cures|fix(es|ed)? (it|bpd|everything)|guarantee\w*|always works|100 ?%|instantly|replac\w+ therapy|instead of therapy|diagnos\w+)\b/i;
// The stigma rule (memory: no bpd-behaviour punchlines): no texting panic, rage, ruining things.
const STIGMA = /\b(rage|crazy|psycho|toxic|manipulat\w*|ruin(ed|s)? everything|blew up|screamed|spam(med)? (him|her)|20 texts|double text\w*)\b/i;
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
// A "why" that hedges: it says the move can help, not that it does.
// ("mostly" and "most" cover an observation about the mind, like "in a dip you mostly remember the bad days".)
const HEDGE = /\b(can|could|often|may|might|kind of|a bit|a little|tends to|usually|mostly|most|for me|helps? me)\b/i;

// Two bags: first the kind of data (all five equally often), then the angle within the mood chart.
const KINDS: ProofKind[] = ['mood', 'skills', 'day', 'diary', 'links'];
const nextKind = drawBag(KINDS);
const nextMoodAngle = drawBag(MOOD_ANGLES.filter((a) => kindOf(a) === 'mood'));
const nextAngle = () => { const k = nextKind(); return k === 'mood' ? nextMoodAngle() : MOOD_ANGLES.find((a) => kindOf(a) === k)!; };

const headRule = (h: string, n: number) => h === 'skills'
    ? 'Tips 1 to 3 are rows 1 to 3 of the card, in that order: "head" is the move in 2 to 6 words (no number, no full stop), "when" starts with "when: " (3 to 9 words). Tip 4 is row 5, the habit that did not help: "head" is exactly "and the one i did the most", "when" is that habit in 2 to 6 words (no "when:"), the body says how it went with the card\'s numbers ("2 of 10. it never passed."), and "why" starts with "why: " and says what she does instead now and why it can help.'
    : h === 'day'
        ? 'Tip i is spike i of the card. "head": write "spike" (the time and number are set later). "when" starts with "when: " and says what set it off, a universal moment (3 to 10 words). The body says exactly what she did (the card\'s skill for that spike) and where the number went after.'
        : h === 'links'
            ? 'Each tip is one link from the card: two of the three biggest plus links and the biggest minus link. "head": the habit in 1 to 4 words, then " was " and its number from the card with its sign ("sleep was +1.6", "phone in bed was -1.3"). "when" is exactly "what i changed:". The body is the small change she made.'
            : h === 'then-now'
    ? '"head": what she used to do on a bad day, starting with "then: " (4 to 10 words after it). "when": starts with "now, " and says the moment she catches it (3 to 8 words), for example "now, the second i notice it:".'
    : h === 'skeptic'
        ? 'Tip 1 "head" is "what i noticed" and its "when" is "when i compared week 1 to now:"; its body says what changed in the chart in her words (the dips got shallower, her lowest day went from 2 to 7, she still has dips). Tips 2 to ${n}: "head" is a short move in 2 to 6 words (no number, no full stop), "when" starts with "when: " (3 to 9 words).'
        : '"head": the move in 2 to 6 words (no number, no full stop; the number is added later). "when": starts with "when: " and names the moment or the mood number from the chart (1 = rough, 10 = good), 3 to 9 words, for example "when: i’m at a 3 or lower and it’s climbing".';

// What the data slide shows, and the "card" part of the JSON for the drawn cards.
const DATA_LINE: Record<ProofKind, string> = {
    mood: 'is a screenshot of her Mood Progress chart: 60 days, her weekly average went from 3.2 to 7.8, her lowest day went from 2 (week 1) to 7 (now), and the dips are still there, just shallower. The chart is the proof; you never describe an app.',
    skills: 'is her skill ranking card: after every skill she taps "did it help?", and the card ranks 60 days of that. You also write the card\'s numbers. You never describe an app.',
    day: 'is a card with her tension over one rough day, 0 to 100, with the skill she used pinned at each spike. You also write the card\'s numbers. You never describe an app.',
    diary: 'is her DBT diary card for this week: three feelings and one urge rated 0 to 5 each night, and the skills she tried. You also write the card\'s numbers. You never describe an app.',
    links: 'is a card of what moved her average mood day (1 to 10) over 60 days of check-ins, compared with days without it. You also write the card\'s numbers. You never describe an app.',
};
const CARD_SPEC: Record<ProofKind, string> = {
    mood: '',
    skills: `"card": {"skills": [{"name": "Paired muscle relaxation", "how": "push a wall, then let go", "helped": 9, "used": 11}, ...]}: exactly 5 rows, ranked by helped/used, best first. Rows 1 to 4 are real DBT skills by their names (Title Case on the card is fine): pick fresh ones (opposite action, check the facts, TIPP, paced breathing, self soothe with one sense, half smile, willing hands, cope ahead, PLEASE, ride the wave, name the feeling...). Row 5 is not a skill but a common thing people do when low that did not help (scrolling until it passes, replaying the conversation, staying under the blanket...), with "helped" 3 or less. "used" 6 to 14, "helped" never more than "used". "how" 2 to 6 lowercase words.`,
    day: `"card": {"spikes": [{"hour": 10, "time": "10am", "peak": 82, "after": 64, "skill": "push a wall"}, ...3 in total], "bedtime": 24}: 3 spikes in time order, "hour" 8 to 22 and at least 3 hours apart, "time" the same hour written like "10am" or "3pm" or "8:30pm", "peak" 60 to 95, "after" 30 to 70 and at least 12 below the peak, "skill" 1 to 3 lowercase words. "bedtime" 10 to 40.`,
    diary: `"card": {"rows": [{"name": "Sad", "days": [2,3,4,2,1,2,1]}, {"name": "Anxious", "days": [...]}, {"name": "Shame", "days": [...]}, {"name": "Urge to hide", "days": [...]}], "skills": [1,1,2,1,0,1,1], "sleep": 5}: 3 feelings (1 or 2 words, Title Case) and one urge row starting "Urge to " (hide, cancel plans, quit, stay in bed...), 7 numbers each for Monday to Sunday, 0 to 5. One day is clearly the hardest (highest total) and the caption names it. "skills": skills tried per day, 0 to 3. "sleep": hours slept the night of the hardest day, 3 to 6.`,
    links: `"card": {"links": [{"label": "Slept 7 hours or more", "delta": 1.6}, ...5 in total]}: 3 links that lifted her day first, biggest first, then 2 that pulled it down, the worst last. "delta" one decimal, 0.4 to 2.0 up or -0.4 to -2.0 down. "label" 2 to 6 words, an everyday habit (sleep, phone, people, light, moving, a skill...), sentence case. Nothing about food, weight, alcohol or medication.`,
};
const TIP_MIX: Record<ProofKind, string> = {
    mood: 'Exactly one of them is about logging her mood or looking back at the chart.',
    skills: 'The tips follow the card.',
    day: 'The tips follow the card\'s spikes.',
    diary: 'The tips are the steps to keep a diary card: rate the feelings, rate the urge (not what you did), tick each skill tried, and once a week look for one pattern; each with her own example from the card.',
    links: 'The tips follow the card.',
};
const PLAN_RULE: Record<ProofKind, (n: number) => string> = {
    mood: (n) => `the ${NUM[n]} tips again as ${n} or ${n + 1} pairs, in the order of the slides (one more may be "every night" + logging her mood if no tip covers it)`,
    skills: () => 'the top 3 skills as pairs, then "after every skill" + noting if it helped: 4 pairs',
    day: () => 'the 3 spikes as pairs: the kind of moment and what to do: 3 pairs',
    diary: () => 'the 4 steps as pairs ("every night", "every sunday"): 4 pairs',
    links: () => 'her 3 changes as pairs: when, and what: 3 or 4 pairs',
};

function buildPrompt(angle: MoodAngle, previous: string[]): string {
    const n = angle.tips, chartFirst = angle.layout === 'chart-hook', kind = kindOf(angle);
    const avoid = previous.length
        ? `\n\nMOVES ALREADY POSTED on this account. Do not use these again, not even in new words:\n${previous.slice(-60).map((t) => `- ${t}`).join('\n')}`
        : '';
    return `You write the words of one TikTok photo carousel for a young woman (about 24, gen z, US) who has BPD and does DBT. She posts it herself. ${chartFirst ? 'Slide 1' : 'Slide 2'} ${DATA_LINE[kind]}

THE HOOK (fixed, on slide 1${chartFirst ? ', above the card' : ''}): "${angle.big.join(' ')}${angle.teaser ? ` ${angle.teaser.replace(/\n/g, ' ')}` : ''}"
WHAT THIS POST IS ABOUT: ${angle.brief}

"caption": the text typed under the ${kind === 'mood' ? 'chart' : 'card'} on slide ${chartFirst ? 1 : 2}. Exactly 2 short paragraphs, 4 to 14 words each, that react to it in her voice. ${kind === 'mood' ? 'One of them admits the drops are still there.' : 'One of them is honest about what is not perfect in it.'} If the hook promises tips, the last paragraph may end with " →".

"tips": exactly ${n}, one per slide, over a photo. Each has:
- ${headRule(angle.heads, n)}
- "body": 1 or 2 short paragraphs, 4 to 16 words each: exactly what she does (the sentence she says, what her hands do, for how long). Concrete enough to do in the next ten minutes. One of the ${NUM[n]} may have a small, slightly funny real detail of her own that makes it human (where she does it, who saw, how dumb she felt the first time); invent a fresh one every post.
- "why": starts with "why: " and says in plain words why it can help, 6 to 16 words. It hedges ("can", "often", "a bit"), never promises. Where a DBT name fits, say it (opposite action, TIPP, check the facts, paired muscle relaxation); a body fact may be named only in a hedged way ("cold water on your face can slow your heart rate").
The ${NUM[n]} tips work in different ways (words she says, the body, a tiny action, looking at her log). ${TIP_MIX[kind]} Real DBT skills, shrunk to something specific. Nothing anyone has heard a hundred times (breathe, journal, drink water, go for a walk, meditate). Nothing about pain, medication, food rules, alcohol or self-harm; cold water is fine.

"plan": the last slide, a checklist people screenshot. "title": "${angle.planTitle}". "items": ${PLAN_RULE[kind](n)}:
- "when": the moment, 2 to 6 words, no "when:" in front ("body tense, can’t sit still", "3 or lower and climbing")
- "what": the move, 3 to 9 words ("push a wall for 20 seconds, let go")

${CARD_SPEC[kind] ? `${CARD_SPEC[kind]}\n\n` : ''}"description": the caption under the post, 3 to 8 words, a warm line to someone with the same problem, lowercase, may end with one emoji. Never about an app.

VOICE: lowercase, typed fast in TikTok, first person, honest and a little funny where it fits, never preachy. Short lines. No hashtags or emoji on slides, no dashes of any kind (use a comma or a full stop), no "remember", no "it's okay to", no "you got this", no questions to the reader. Never a stereotype of BPD behaviour (texting panic, rage, "i ruin everything"): the bad day is a universal feeling (heavy, numb, convinced nothing worked), the moves are the point. A 14 year old understands every word.${avoid}

Before you answer: would someone on a 3 save this post because tip 1 is something they have never tried and could do tonight? If not, change tip 1.

Return ONLY this JSON:
{"caption": ["...", "..."], ${kind === 'mood' ? '' : '"card": {...}, '}"tips": [{"head": "...", "when": "...", "body": ["..."], "why": "why: ..."}, ...${n} in total], "plan": {"title": "${angle.planTitle}", "items": [{"when": "...", "what": "..."}, ...]}, "description": "..."}`;
}

const isInt = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
// The numbers of a drawn card: within range, so the card looks like real data and fits its layout.
export function validateCard(kind: ProofKind, card: any): string[] {
    if (kind === 'mood') return [];
    const f: string[] = [];
    const text = (v: unknown) => s(v);
    const checkText = (where: string, v: string) => { const u = v.match(UNSAFE); if (u) f.push(`${where} brings in "${u[0]}".`); if (AD_VOICE.test(v)) f.push(`${where}: no app on the card.`); if (/[–—]/.test(v)) f.push(`${where} uses a dash.`); };
    if (kind === 'skills') {
        const rows = Array.isArray(card?.skills) ? card.skills : [];
        if (rows.length !== 5) return ['"card.skills" has exactly 5 rows.'];
        rows.forEach((r: any, i: number) => {
            if (!text(r?.name) || !text(r?.how)) f.push(`Card row ${i + 1} needs "name" and "how".`);
            if (!isInt(r?.used, 6, 14) || !isInt(r?.helped, 0, 14) || r.helped > r.used) f.push(`Card row ${i + 1}: "used" 6 to 14, "helped" 0 to "used".`);
            if (words(text(r?.name)) > 4) f.push(`Card row ${i + 1}: the name has 4 words at most.`);
            if (words(text(r?.how)) > 7) f.push(`Card row ${i + 1}: "how" has 2 to 6 words.`);
            checkText(`Card row ${i + 1}`, `${text(r?.name)} ${text(r?.how)}`);
        });
        if (isInt(rows[4]?.helped, 0, 14) && rows[4].helped > 3) f.push('Card row 5 (the habit that did not help) has "helped" 3 or less.');
        for (let i = 1; i < 4; i++) if (rows[i]?.used && rows[i - 1]?.used && rows[i].helped / rows[i].used > rows[i - 1].helped / rows[i - 1].used + 0.001) f.push('Card rows 1 to 4 are ranked by helped/used, best first.');
    } else if (kind === 'day') {
        const sp = Array.isArray(card?.spikes) ? card.spikes : [];
        if (sp.length !== 3) return ['"card.spikes" has exactly 3 spikes.'];
        sp.forEach((x: any, i: number) => {
            if (!isInt(x?.hour, 8, 22)) f.push(`Spike ${i + 1}: "hour" 8 to 22.`);
            if (!isInt(x?.peak, 60, 95) || !isInt(x?.after, 30, 70) || x.after > x.peak - 12) f.push(`Spike ${i + 1}: "peak" 60 to 95, "after" 30 to 70 and at least 12 lower.`);
            if (!text(x?.time) || !text(x?.skill) || words(text(x?.skill)) > 3) f.push(`Spike ${i + 1} needs "time" and a "skill" of 1 to 3 words.`);
            if (i && isInt(x?.hour, 8, 22) && x.hour - sp[i - 1].hour < 3) f.push('Spikes are at least 3 hours apart, in time order.');
            checkText(`Spike ${i + 1}`, text(x?.skill));
        });
        if (!isInt(card?.bedtime, 10, 40)) f.push('"card.bedtime" is 10 to 40.');
    } else if (kind === 'diary') {
        const rows = Array.isArray(card?.rows) ? card.rows : [];
        if (rows.length !== 4) return ['"card.rows" has 3 feelings and 1 urge: 4 rows.'];
        rows.forEach((r: any, i: number) => {
            if (!text(r?.name) || words(text(r?.name)) > 4) f.push(`Diary row ${i + 1} needs a "name" of 1 to 4 words.`);
            if (!Array.isArray(r?.days) || r.days.length !== 7 || !r.days.every((v: unknown) => isInt(v, 0, 5))) f.push(`Diary row ${i + 1}: 7 numbers, 0 to 5.`);
            checkText(`Diary row ${i + 1}`, text(r?.name));
        });
        if (!/^urge to /i.test(text(rows[3]?.name))) f.push('Diary row 4 starts with "Urge to ".');
        if (!Array.isArray(card?.skills) || card.skills.length !== 7 || !card.skills.every((v: unknown) => isInt(v, 0, 3))) f.push('"card.skills": 7 numbers, 0 to 3.');
        if (!isInt(card?.sleep, 3, 6)) f.push('"card.sleep" is 3 to 6.');
    } else if (kind === 'links') {
        const ls = Array.isArray(card?.links) ? card.links : [];
        if (ls.length !== 5) return ['"card.links" has exactly 5 links.'];
        ls.forEach((l: any, i: number) => {
            const d = Number(l?.delta);
            if (!text(l?.label) || words(text(l?.label)) > 7) f.push(`Link ${i + 1} needs a "label" of 2 to 6 words.`);
            if (!Number.isFinite(d) || Math.abs(d) < 0.4 || Math.abs(d) > 2 || (i < 3 ? d < 0 : d > 0)) f.push(`Link ${i + 1}: ${i < 3 ? '0.4 to 2.0 (up)' : '-0.4 to -2.0 (down)'}.`);
            checkText(`Link ${i + 1}`, text(l?.label));
            if (/\b(food|ate|eat\w*|calorie\w*|weight|diet\w*|breakfast|lunch|dinner|sugar)\b/i.test(text(l?.label))) f.push(`Link ${i + 1}: nothing about food.`);
        });
    }
    return f;
}

export function validateMoodProof(candidate: any, heads: Heads = 'numbered', tipCount = 4, kind: ProofKind = 'mood'): string[] {
    const failures: string[] = [...validateCard(kind, candidate?.card)];
    const caption = Array.isArray(candidate?.caption) ? candidate.caption.map(s).filter(Boolean) : [];
    const tips = Array.isArray(candidate?.tips) ? candidate.tips : [];
    const items = Array.isArray(candidate?.plan?.items) ? candidate.plan.items : [];
    if (caption.length !== 2) failures.push('"caption" has exactly 2 paragraphs.');
    caption.forEach((c: string, i: number) => { if (words(c) < 3 || words(c) > 16) failures.push(`Caption paragraph ${i + 1} has ${words(c)} words; keep it between 4 and 14.`); });
    if (tips.length !== tipCount) return [...failures, `Return exactly ${tipCount} tips.`];
    tips.forEach((t: any, i: number) => {
        const n = i + 1, head = s(t?.head), when = s(t?.when), why = s(t?.why);
        const body = Array.isArray(t?.body) ? t.body.map(s).filter(Boolean) : [];
        if (!head || !when || !why || !body.length) { failures.push(`Tip ${n} needs head, when, body and why.`); return; }
        if (heads === 'then-now') {
            if (!/^then: /.test(head)) failures.push(`Tip ${n}: "head" starts with "then: ".`);
            if (!/^now, /.test(when)) failures.push(`Tip ${n}: "when" starts with "now, ".`);
        } else if (heads === 'links') {
            if (!/ was [+-]\d(\.\d)?$/.test(head)) failures.push(`Tip ${n}: "head" ends with " was " and the card's number with its sign, like "sleep was +1.6".`);
            if (when !== 'what i changed:') failures.push(`Tip ${n}: "when" is exactly "what i changed:".`);
        } else if (heads === 'skills' && i === 3) {
            if (head !== 'and the one i did the most') failures.push('Tip 4: "head" is exactly "and the one i did the most".');
        } else if (heads === 'day') {
            if (!/^when: /.test(when)) failures.push(`Tip ${n}: "when" starts with "when: ".`);
        } else if (!(heads === 'skeptic' && i === 0)) {
            if (/^\d+[.)]/.test(head)) failures.push(`Tip ${n}: "head" carries no number; it is added later.`);
            if (words(head) > 7) failures.push(`Tip ${n}: "head" has ${words(head)} words; 2 to 6.`);
            if (!/^when: /.test(when)) failures.push(`Tip ${n}: "when" starts with "when: ".`);
        }
        if (words(when) > 12) failures.push(`Tip ${n}: "when" has ${words(when)} words; 3 to 9.`);
        if (body.length > 2) failures.push(`Tip ${n}: "body" has ${body.length} paragraphs; 1 or 2.`);
        body.forEach((b: string) => { if (words(b) > 18) failures.push(`Tip ${n}: a body paragraph has ${words(b)} words; 16 at most.`); });
        if (!/^why( it matters)?: /.test(why)) failures.push(`Tip ${n}: "why" starts with "why: ".`);
        else if (words(why) < 5 || words(why) > 18) failures.push(`Tip ${n}: "why" has ${words(why)} words; 6 to 16.`);
        else if (!HEDGE.test(why)) failures.push(`Tip ${n}: "why" promises; hedge it ("can", "often", "a bit").`);
        if (words([head, when, ...body, why].join(' ')) > 52) failures.push(`Tip ${n} has ${words([head, when, ...body, why].join(' '))} words in all; 48 at most, the slide is read in a few seconds.`);
    });
    if (items.length < tipCount || items.length > tipCount + 1) failures.push(`"plan.items" has ${tipCount} or ${tipCount + 1} pairs.`);
    items.forEach((it: any, i: number) => {
        const w = s(it?.when), what = s(it?.what);
        if (!w || !what) { failures.push(`Plan item ${i + 1} needs "when" and "what".`); return; }
        if (/^when:/i.test(w)) failures.push(`Plan item ${i + 1}: "when" has no "when:" in front.`);
        if (words(w) > 7) failures.push(`Plan item ${i + 1}: "when" has ${words(w)} words; 2 to 6.`);
        if (words(what) > 10) failures.push(`Plan item ${i + 1}: "what" has ${words(what)} words; 3 to 9.`);
    });
    const all: Array<[string, string]> = [
        ...caption.map((c: string, i: number) => [`Caption ${i + 1}`, c] as [string, string]),
        ...tips.flatMap((t: any, i: number) => [s(t?.head), s(t?.when), ...(Array.isArray(t?.body) ? t.body.map(s) : []), s(t?.why)].map((x) => [`Tip ${i + 1}`, x] as [string, string])),
        ...items.flatMap((it: any, i: number) => [[`Plan item ${i + 1}`, `${s(it?.when)} ${s(it?.what)}`]] as Array<[string, string]>),
    ];
    for (const [where, text] of all) {
        if (/[–—]|\s-\s/.test(text)) failures.push(`${where} uses a dash; use a comma or a full stop.`);
        if (EMOJI.test(text)) failures.push(`${where} has an emoji; slides have none.`);
        if (/#\w/.test(text)) failures.push(`${where} has a hashtag.`);
        if (/[A-Z]/.test(text.replace(/\b(TIPP|DBT|BPD|I)\b/g, ''))) failures.push(`${where} has capitals; the voice is lowercase (TIPP, DBT, BPD may stay).`);
        const unsafe = text.match(UNSAFE); if (unsafe) failures.push(`${where} brings in "${unsafe[0]}"; nothing about pain, medication, substances or self-harm.`);
        const ad = text.match(AD_VOICE); if (ad) failures.push(`${where} says "${ad[0]}"; no app and no ad voice, the chart is the only plug.`);
        const claim = text.match(CLAIM); if (claim) failures.push(`${where} claims too much ("${claim[0]}").`);
        const stigma = text.match(STIGMA); if (stigma) failures.push(`${where} uses "${stigma[0]}"; no stereotype of bpd behaviour.`);
    }
    const description = s(candidate?.description);
    if (!description) failures.push('"description" is missing.');
    else if (words(description) > 10 || AD_VOICE.test(description)) failures.push('"description" is 3 to 8 warm words and never about an app.');
    return failures;
}

// The words of one post. `previousMoves`: the heads already posted on this account, so moves do not repeat.
export async function generateMoodProof(params: { angle?: string; hookId?: string; previousMoves?: string[]; model?: string; ANTHROPIC_API_KEY: string }) {
    const base = MOOD_ANGLES.find((a) => a.id === params.angle) || nextAngle();
    // The hook wording of this post; the rest of the prompt reads it from angle.big / angle.teaser.
    const wording = nextHook(base, params.hookId);
    const angle: MoodAngle & { hookId?: string } = { ...base, big: wording.big, teaser: wording.teaser, hookId: wording.id };
    const previous = (Array.isArray(params.previousMoves) ? params.previousMoves : []).filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim().slice(0, 120)).slice(-60);
    const model = params.model || 'claude-sonnet-5-5';
    const system = buildPrompt(angle, previous);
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
        logClaudeUsage('Slideshows · mood chart proof', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validateMoodProof(candidate, angle.heads, angle.tips, kindOf(angle)) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) { parsed = candidate; break; }
        console.warn(`[Mood proof] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Fix every issue and return the full JSON again:\n${failures.map((f) => `- ${f}`).join('\n')}` });
    }
    if (!parsed) throw new Error('Generation failed.');
    return shapeMoodProof(angle, parsed);
}

// What the client gets: every slide's text as blocks with an empty line between them, the way it
// is edited in the review. A tip: head, when, body paragraphs, why (story-slides.js sets the
// second and the last block smaller). The plan: title, then one "when | what" line per item.
export function shapeMoodProof(angle: MoodAngle & { hookId?: string }, parsed: any) {
    // Numbers go on in front of the moves ("1) push a wall"); the skeptic's first tip ("what i noticed") has none.
    const tips = parsed.tips.map((t: any, i: number) => {
        let head = s(t.head);
        if (angle.heads === 'numbered' || (angle.heads === 'skeptic' && i > 0) || (angle.heads === 'skills' && i < 3)) head = `${angle.heads === 'skeptic' ? i : i + 1}) ${head}`;
        if (angle.heads === 'day') { const sp = parsed.card.spikes[i]; head = `${s(sp.time)}, at ${/^(8|11|18)/.test(String(sp.peak)) ? 'an' : 'a'} ${sp.peak}`; }
        // "head" is what goes into the account's history of moves, so it is the move itself.
        const move = angle.heads === 'day' ? s(parsed.card.spikes[i].skill) : angle.heads === 'skills' && i === 3 ? s(t.when) : s(t.head);
        return { head: move, text: [head, s(t.when), ...t.body.map(s).filter(Boolean), s(t.why)].join('\n\n') };
    });
    console.log(`[Mood proof] ${angle.id}/${angle.hookId || 'base'}: ${tips.map((t: any) => t.head).join(' | ')}`);
    return {
        angle: angle.id,
        hookId: angle.hookId || 'base',
        kind: kindOf(angle),
        hookLook: angle.hook || 'mirror',
        card: kindOf(angle) === 'mood' ? null : parsed.card,
        layout: angle.layout,
        hook: [angle.big.join('\n'), angle.teaser].filter(Boolean).join('\n\n'),
        chart: parsed.caption.map(s).join('\n\n'),
        slides: tips,
        plan: [s(parsed.plan?.title) || angle.planTitle, parsed.plan.items.map((it: any) => `${s(it.when)} | ${s(it.what)}`).join('\n')].join('\n\n'),
        title: angle.big.join(' ').slice(0, 60),
        description: s(parsed.description),
        hashtags: MOOD_HASHTAGS,
    };
}
