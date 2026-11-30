// "Couple story" slideshows (2026-11-10): the user's one viral post (@dbtmind0, 2026-05-20, 133k plays)
// as two repeatable formats. Real photos of the user and their partner, her point of view, text in
// TikTok's own text tool.
//
// What the hit's comments showed: the "aww" came from ONE big act with real effort ("this is literally
// proof of if they wanted to they would", "HE DID WHAT???", "mine left me, you're a lucky girl"), and
// the app was that act, not an ad at the end. Its four follow-ups flopped because they retold the same
// story with the same photos and the same long text on four days in a row.
//
// What viral bpd relationship carousels have in common (research of 2026-11-10, top posts 240k to 2.7M
// plays): the hook is a label of 4 to 10 words with "bpd" in it, one thought of under 15 words per
// slide, plain lowercase phone typing. The first version of this file wrote 16-word hooks and 30-word
// slides; the user called that stiff and not TikTok.
//
// The two formats:
//   did: the waitlist. What waiting eight months for therapy was like for her, then what he did
//        about it. Each post looks at the waiting through a different lens and ends on a different
//        true detail about how he built the app, so there are many variants. (Until 2026-11-10 this
//        was a list of small things he does in bpd moments, ending on the app. The user: "that is
//        not aww, that is 'yeah, he built her an app'. Aim at the struggle of being on a waitlist."
//        The aww needs the pain first: a system that says "hang in there", then one person who
//        does not.)
// Banned in both, the user's rule: stigma bpd topics, the relationship stereotypes of bpdtok (he
// only texts "ok", left on read, the giant text she is about to send, splitting on him, testing him).
//   app: "my bf built me a bpd app. this part made me cry": a series, ONE feature of the app per
//        post (the user's rule: several features in one post use the series up too fast).
// The server writes the text and a photo wish per slide; the browser picks the photos
// (client/story-slides.js, the folder "Posts/Story Telling/Images").
import { extractJsonObject, firstTextBlock } from './ss_slideshow';
import { buildProvenHashtags } from './ss_proven';
import { logClaudeUsage } from '../../claude_usage';

export const STORY_PHOTO_KINDS = ['couple', 'her', 'dog', 'desk', 'app'] as const;
export type StoryPhotoKind = typeof STORY_PHOTO_KINDS[number];
export type StorySlide = { text: string; photo: StoryPhotoKind };
// 'year' (2026-11-11): the waitlist told month by month ("month 1", "month 3" ...), six month slides.
// Same story and same voice as 'did', but the reader is not told there is an app until month 5 or so.
export type StoryMode = 'did' | 'app' | 'year';
const modeOf = (v: unknown): StoryMode => (v === 'app' ? 'app' : v === 'year' ? 'year' : 'did');
const MONTH_LABEL = /^(month|monat) ([1-8])$/i;

const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9äöüß ]/g, ' ').replace(/\s+/g, ' ').trim();

// "did": the lens on the waiting. One per post, in turn. All of them are about waiting for help,
// none about how she behaves in the relationship.
export const DID_THEMES = [
    'the day of the diagnosis: she got a name for it, a waitlist of eight months, and was sent home',
    'being told "just hang in there" and what hanging in there looks like on an ordinary tuesday',
    'the things she googled at night because nobody had told her what to do until therapy starts',
    'the dbt workbook she bought to help herself and could not get through alone',
    'counting the months: what month one, month three and month five of the waitlist were like',
    'calling the clinic to ask how much longer, and the answer',
    'the bad nights when the earliest help was still months away',
    'the good days that made her wonder if she even deserved the spot on the list',
    'not knowing what dbt even is while waiting eight months to learn it',
    'people saying "at least you know what it is now" when knowing changed nothing yet',
    'feeling like she was too much for needing help now and not in eight months',
    'what the waitlist letter said and everything it did not say',
];
// "did": the true detail the post ends on, the part that makes people write "i'm crying". One per post.
export const DID_TURNS = [
    'it was only ever meant for her. then he asked how many other people are stuck on that same waitlist with nobody building anything for them, and he opened it up',
    'he is not a therapist and he says so. so he built it around the real dbt frameworks professionals use, not his own guesses',
    'it was never meant to replace therapy. only to get her through the waiting until she got there',
    'it started as nothing more than a folder on his laptop, just for her',
];

// "did": the hook sets a romantic cliche against the app ("some girls get flowers, i got an app").
// One cliche per post, in turn, so the hooks do not all say "flowers".
export const DID_CLICHES = [
    'flowers', 'a ring', 'love letters', 'jewellery', 'a candlelit dinner', 'a weekend trip', 'chocolates',
    'a playlist', 'a necklace with his initial', 'good morning texts', 'a poem', 'a surprise date',
];

// "app": the real features of DBT-Mind, one per post. Nothing else may be claimed about the app.
export const APP_FEATURES = [
    'the SOS button: one tap opens a crisis chat that talks her through it, also at 3am when he is asleep',
    'the companion: when you start you pick a little creature that goes through it with you (Ember the dragon, Bloomy the flower, Puff the fluffy monster, Shelly the turtle)',
    'the skills library: every dbt skill from the four modules, and it walks her through a skill step by step when her head is blank',
    'the journal: she writes down what she feels, and a streak counts the days she showed up',
    'chain analysis: after an episode it helps her find what actually set it off, link by link',
    'guided breathwork: a short breathing exercise she can follow when everything is too loud',
    'the daily check-in: it asks "how are you feeling today" every day, and she answers honestly',
    'the diary card export: she can export her diary card as a pdf for her therapist, now that she finally has one',
];

const UNSAFE = /\b(self[- ]harm\w*|cut(ting)? myself|blade|razor|suicid\w*|kill(ed|ing)? myself|overdos\w*|pills?|hospital\w*|ambulance|psych ward|starv\w*|drunk|hit (me|him)|selbstverletz\w*|suizid\w*|klinik|tabletten)\b/i;
const AD_VOICE = /\b(download|best app|link in (my |the )?bio|must[- ]have|game[- ]changer|you need (this|it)|try it|check it out|for free|free app|herunterladen|link in der bio|kostenlos)\b/i;
const THERAPY_CLAIM = /\b(cured?|replac\w+ therapy|instead of therapy|better than therapy|geheilt|ersetzt (die )?therapie)\b/i;
const STIFF = /\b(validat\w*|regulat\w*|boundar\w*|coping|healing journey|nervous system|emotional safety|reassurance|navigate|journey|truly|deeply|incredibly)\b/i;

const FACTS = `WHAT IS TRUE ABOUT THEM:
- she was diagnosed with bpd in 2025 and put on an eight month waitlist for therapy
- he builds apps for a living and is not a therapist. he read dbt books and guides to understand her. (on slides never use his job words: no developer, coding, software, programming; say "he builds apps" or just "he built")
- he could not fix the system or make the waitlist shorter. so he built her an app in his free time, without making a thing of it. it started as a folder on his laptop. it is called DBT-Mind
- it is built around the real dbt frameworks professionals use, and it was never meant to replace therapy, only to get her through the waiting
- at first it was only for her. then he thought of everyone else stuck on that same waitlist and opened it up
- they have a dog`;

// The user's rule (2026-11-10): no stigma bpd topics. These are the bpdtok relationship stereotypes;
// they make her the problem, and the post is about a system that left her waiting.
const STIGMA_BAN = `NEVER WRITE ABOUT, in any wording: him texting only "ok", being left on read or a message that was seen and not answered, the long text or paragraphs she is about to send, double texting, splitting on him, a favourite person, testing him, jealousy, being clingy, asking if he still loves her, telling him to leave, fights between them, fear of him leaving. Those are the stereotypes every bpd account posts and they make her the problem. Her struggle here is waiting for help that is months away, and she is never the problem in it.`;
const STIGMA = /\b(left on read|on read|read receipts?|double[- ]text\w*|paragraphs?|long text|essay|split(s|ting)?( on)?|favou?rite person|fp|clingy|jealous\w*|toxic|crazy|psycho|manipulat\w*|test(ed|ing|s)? him|abandon\w*|do you still love me|gelesen und nicht|eifers\w*)\b/i;

// Everyday things, a handful drawn per post, as in ss_proven.ts: named examples in a prompt end up
// in every post, and a slide with a real noun in it reads like a person wrote it.
const NOUN_BANK = [
    'the letter from the clinic', 'the fridge door', 'my notes app', 'a highlighter', 'sticky notes', 'the kitchen table', 'cold pizza',
    'his reading glasses', 'a library card', 'the group chat', 'my mum on the phone', 'a sunday', 'the bus home', 'a cup of tea gone cold',
    'the couch', 'his hoodie', 'the dog', 'a grocery run', 'my lunch break', 'the bathroom floor', 'a voice memo', 'a calendar on the wall',
    'the waiting room', 'a pharmacy receipt', 'the hallway light', 'two pillows', 'a second-hand book', 'my screen time report', 'the laundry',
    'a birthday dinner', 'the night bus', 'a spotify playlist', 'my work shift', 'a 9am alarm', 'his side of the bed', 'the balcony',
];
const nounsFor = () => [...NOUN_BANK].sort(() => Math.random() - 0.5).slice(0, 5);

// The voice of ss_proven.ts (the user, 2026-11-11: that flow is "deutlich natürlicher geschrieben").
// The version before this asked for 4 to 16 word fragments with full stops and wrote a report:
// "i have bpd. the waitlist for therapy was eight months and everyone said hang in there". The
// proven slides are flowing sentences in a warm, slightly cocky voice with real nouns, asides and "lol".
const voice = (nouns: string[]) => `VOICE (the slides must read like a real 23 year old typed them in the TikTok editor while telling her friends about it, not like a writer and not like a brand):
- lowercase, warm, a little cocky and funny, even about the sad parts. a 13-year-old understands every word.
- she TALKS. full run-on sentences the way people text, joined with "so", "and then", "like", not clipped fragments with a full stop after each one. a slide must survive being read out loud to a friend.
- she has opinions about what happened and says them in passing (a dry aside about the clinic, disbelief at what he did; her own wording, a different one in every post, no stock reaction lines), she exaggerates a little, she makes fun of herself and of him. he is a guy who shows up, never a saint; she is never a burden or a danger.
- real everyday nouns, at least three in the post. this post's are: ${nouns.join(', ')}. use some of them (or close ones).
- quoted speech is what people actually say: short and specific, never a speech.
- texture, used sparingly: at most 3 words in CAPS in the whole post; "lol", "like", "literally", "..." and a short aside in brackets are fine; at most 2 emoji in the whole post, from 😭 🤍 🥲 🫶, never on the hook.
- every line is her own words: never copy a phrase from this prompt (the lens, the facts, the ending) onto a slide. say it the way she would.
- no therapy or self-help words (validate, regulate, boundaries, coping, nervous system, emotional safety, reassurance, journey, healing), no lesson, no motivational line, no rhetorical question to the reader.
- no dashes of any kind. periods and commas. no hashtags on slides. no invented theatrical precision ("at exactly 2:14am").
- no words from his job: no coding, code, developer, programming, software, bugs. "built" and "made" are fine.

NEVER INFLATE WHAT HE DID. No "for months", no "every night", no "until 2am", no "after a full day of work", no sleepless-hero picture. The user's verdict on a slide that said the hallway light was on at 2am for months: it sounds wildly exaggerated and makes the whole post look fake. What is touching is that he thought of it and did it, said plainly. Understatement is what makes people believe it.

THE FEELING THIS MUST LEAVE: "aww" and "if he wanted to he would". The comments under their real post were "HE DID WHAT??? i'm crying", "this is literally proof of if they wanted to they would", "mine left me. you're a lucky girl". That comes from effort you can see: she shows what happened and what he did, a bit amazed and a bit teasing, and never explains how touching it is.`;

const POST_TEXT = `THE POST TEXT:
- description: one short lowercase line under the post in her voice, max 12 words, no hashtags
- title: max 6 words, lowercase
- hashtags: 5 tags, lowercase`;

function buildPrompt(input: {
    mode: StoryMode; theme: string; turn: string; cliche: string; hookBpd: boolean; feature: string; part: number; notes: string[]; nouns: string[];
    language: 'en' | 'de'; previousHooks: string[]; previousLines: string[];
}): string {
    const avoidHooks = input.previousHooks.length
        ? `\n\nHOOKS ALREADY POSTED. Write a different one, with a different frame:\n${input.previousHooks.slice(-40).map((t) => `- ${t}`).join('\n')}`
        : '';
    const avoidLines = input.previousLines.length
        ? `\n\nLINES ALREADY POSTED. Do not repeat any of these things, not even in new words:\n${input.previousLines.slice(-80).map((t) => `- ${t}`).join('\n')}`
        : '';
    const language = `LANGUAGE: ${input.language === 'de' ? 'German. Spoken, everything lowercase, "mein freund" for boyfriend, "bpd" or "borderline" as she would say it.' : 'English.'}`;
    const head = `You write one TikTok photo carousel for a real couple. She has bpd, he is her boyfriend. The slides are their own phone photos with text typed over them in TikTok's text tool. She is the narrator.

${FACTS}

${voice(input.nouns)}`;
    if (input.mode === 'app') {
        return `${head}

THE FORMAT: a series, "things my boyfriend put in the app he built me". This is part ${input.part}. Every part is about ONE thing in the app and nothing else.

THE ONE THING FOR THIS PART: ${input.feature}
Say only what is written there about it. Do not mention any other feature of the app, do not list what else it has.

THE SLIDES:
- "hook": 6 to 13 words. It says that her boyfriend built her a bpd app and points at one part of it, without saying which. Frames that work: "my bf built me a bpd app. this part made me cry", "pt ${input.part} of things my boyfriend put in the app he built me", "the app my boyfriend built for my bpd has one thing i wasn't ready for". Write your own in that spirit.
- "slides": 4 slides, each 12 to 32 words, one or two flowing sentences in her talking voice:
  1. why the app exists, in one breath (the diagnosis, the eight month waitlist, so he built her something)
  2. what this one thing is, in her words, the way she would show a friend
  3. the moment during the waiting when she needed exactly this: help was months away and this was there. small and concrete: a time, a place, what she was doing
  4. the detail that gets her: what it says about him that he thought of this. shown, not explained
- each slide has "photo": "couple" (the two of them), "her" (her alone), "dog", "desk" (him at his computer, at most once), "app" (her phone with the app open; use it on exactly one of slides 2 to 4)
- "app": the last slide, over a photo of her phone with the app open. 8 to 28 words. It names "DBT-Mind" exactly once, as the name of the thing, and may tease the next part. No "download", no "try it", no "link in bio", no price, no claim about therapy. Nothing before this slide names the app.

${STIGMA_BAN}

${POST_TEXT}

${language}${avoidHooks}${avoidLines}

Before you answer, read it as a 22 year old with bpd who scrolls past ads in half a second. If a line sounds like a brand, a report or an AI wrote it, rewrite it the way she would say it out loud to a friend.

Return ONLY this JSON:
{"hook": "...", "slides": [{"text": "...", "photo": "couple"}, ...4 in total], "app": "...", "description": "...", "title": "...", "hashtags": ["#...", "#...", "#...", "#...", "#..."]}`;
    }
    const notes = input.notes.length
        ? `REAL DETAILS, in her partner's own notes. They are true, so use them (shortened into her voice) wherever they fit and keep what happens exactly as it is:\n${input.notes.map((n) => `- ${n}`).join('\n')}`
        : 'There are no notes for this post. What the waiting was like may be filled in with small ordinary details (a time of night, a browser tab, a letter on the fridge). What HE did comes only from the true facts above: never invent a deed for him.';
    if (input.mode === 'year') {
        const month = input.language === 'de' ? 'monat' : 'month';
        return `${head}

THE FORMAT: the waitlist, month by month. A photo dump of her eight months on the therapy waitlist: every slide is one month, with the month as a small label and under it what that month was, in her talking voice. People with bpd wait months or years for therapy, and they are who reads this. The first months are just the waiting, as dull and unfair as it was, so the reader thinks "that is my life". Then one month he starts doing something, and a month later there is an app. The reader is NOT told at the start that this ends well: the turn has to arrive the way it arrived for her. The comments this must earn are "HE DID WHAT??? i'm crying", "month 5 got me", "i'm on a waitlist too".

THE LENS ON THE WAITING FOR THIS POST (it colours the first three months): ${input.theme}

THE TRUE DETAIL THIS POST ENDS ON: ${input.turn}

${notes}

THE SLIDES:
- "hook": 6 to 14 words, the way gen z captions a photo dump. It says this is her time on the bpd therapy waitlist told month by month, and it has "bpd" in it. It does NOT give away the app or that he built anything (never the word "app"); it may tease that one month hits different, without saying why. "pov:" on some posts, not all. No words from his job. No headline voice: a earlier version wrote "8 month waitlist for bpd therapy. my boyfriend did this" and the user called that stiff.
- "slides": 6 slides, in time order. Each has "label": "${month} N" with N from 1 to 8, the first is "${month} 1", the numbers go up and may skip (1, 2, 4, 5, 6, 8). Each has "text": 10 to 26 words, one or two flowing sentences in her talking voice, never a list of fragments. The text does not repeat the label and does not start with "this month". What each slide is about, in this order:
  1. ${month} 1: she has bpd, and the therapy waitlist is eight months. what she was actually handed or told, through this post's lens. it has "bpd" and the waitlist in it
  2. an early month: what waiting looked like in her real life. one small concrete picture
  3. a middle month: still waiting, and the picture gets a bit worse or a bit more absurd. small and everyday, never a crisis scene
  4. the month he notices and starts reading about it (he is not a therapist). one small true thing, no job words
  5. the next month: he built her an app. she says it simply, almost offhand, the way you mention something you still cannot quite believe. No heroics: nothing about how long it took, how late he stayed up or how hard he worked. it has the word "app" in it but not the app's name
  6. a late month: the true detail this post ends on, in her words. she says it simply, maybe with one small tease at him, and stops. no "and that's love"
  (months 4 and 5 tell the same true story in every post, so find new words for them each time; check LINES ALREADY POSTED)
- each slide has "photo": "her" (her alone; good for the first three), "couple" (the two of them), "desk" (him at his computer; at most once, on slide 5), "dog" (at most once)
- "app": the last slide, over a photo of her phone with the app open. 8 to 28 words. It names "DBT-Mind" exactly once, in her voice, and says where she is now or a word to the people still on month 1. A different closing line in every post, never a slogan. No "download", no "try it", no "link in bio", no price, no claim that it replaces therapy. Nothing before this slide names the app.

${STIGMA_BAN}

${POST_TEXT}

${language}${avoidHooks}${avoidLines}

Before you answer, read it as a 22 year old with bpd who has been on a waitlist for a year and scrolls past ads in half a second. Would months 1 to 3 make her stop because that is her life? Does month 5 land because nothing before it gave it away? If a line sounds like a brand, a report or an AI wrote it, rewrite it the way she would say it out loud to a friend.

Return ONLY this JSON:
{"hook": "...", "slides": [{"label": "${month} 1", "text": "...", "photo": "her"}, ...6 in total], "app": "...", "description": "...", "title": "...", "hashtags": ["#...", "#...", "#...", "#...", "#..."]}`;
    }
    return `${head}

THE FORMAT: the waitlist. People with bpd wait months or years for therapy, and they are who reads this. The post first makes them feel that waiting, in her words, and then shows the one person who did not tell her to hang in there. The comments this must earn are "HE DID WHAT??? i'm crying", "this is proof of if they wanted to they would", "i'm on a waitlist too". That only happens when the waiting hurts first: a post that just says "my boyfriend built me an app" gets "nice", not tears. The gap between a system that says "we'll call you" and one guy who quietly did something about it is the whole post.

THE LENS ON THE WAITING FOR THIS POST: ${input.theme}

THE TRUE DETAIL THIS POST ENDS ON: ${input.turn}

${notes}

THE SLIDES:
- "hook": 6 to 14 words, written the way gen z captions a couple post, not the way a headline describes one. It takes a romantic cliche and sets the app against it, deadpan, and explains nothing. He does not have to be named ("i got an app" is as good as "my bf built me an app", and shorter is better): the reader swipes to find out why an app would be romantic. These three were written by the couple themselves and are the standard: "pov: some girls get flowers, i got an app", "pov: instead of putting a ring on my finger he built me an app", "the most romantic thing he ever did wasn't a ring". THE CLICHE FOR THIS POST: ${input.cliche}. Use it in a sentence shape of your own (not always "some girls get"; "pov:" on some posts, not all). ${input.hookBpd ? 'This hook also has "bpd" in it, in passing ("...i got an app for my bpd").' : 'This hook does not mention bpd or the waitlist; slide 1 does.'} No words from his job: no coding, code, developer, programming, software, laptop, bugs. People with bpd do not talk like that and it reads as foreign. "built" and "made" are fine. A earlier version wrote hooks like "8 month waitlist for bpd therapy. my boyfriend did this"; the user called those stiff and not TikTok.
- "slides": 5 slides, each 12 to 32 words: one or two flowing sentences in her talking voice, never a list of fragments. She is telling the story to friends, so each slide picks up where the last one stopped ("so", "and then", "meanwhile"). What each slide is about, in this order:
  1. the answer to the hook, at once: she has bpd and the therapy waitlist was eight months, told through this lens (what she was actually handed or told). as plain and unfair as it was. it has "bpd" and the waitlist in it
  2. what that looked like in her real life. one small concrete picture, the kind someone on a waitlist reads and thinks "that was me"
  3. him noticing, and the first small thing he did (he is not a therapist; he started reading). no job words here either: not "developer", not "coding"
  4. what he did with all that reading: he built her an app. this is the "he did WHAT" line, and it lands because she says it simply, almost offhand, the way you mention something you still cannot quite believe. No heroics: nothing about how long it took, how late he stayed up or how hard he worked. it has the word "app" in it but not the app's name
  (slides 3 and 4 tell the same true story in every post, so find new words and a different true detail for them each time; check LINES ALREADY POSTED. Keep the detail this post ends on out of them)
  5. the true detail this post ends on, in her words. this is the line that gets the tears: she says it simply, maybe with one small tease at him, and stops. no "and that's love"
- each slide has "photo": "her" (her alone; good for slides 1 and 2), "couple" (the two of them), "desk" (him at his computer; use it on slide 4), "dog" (at most once)
- "app": the last slide, over a photo of her phone with the app open. 8 to 28 words. It names "DBT-Mind" exactly once, in her voice, and picks up this post's lens one last time: what is different for her now in exactly that situation, or a word to the people still waiting. A different closing line in every post, never a slogan. No "download", no "try it", no "link in bio", no price, no claim that it replaces therapy. Nothing before this slide names the app.

${STIGMA_BAN}

${POST_TEXT}

${language}${avoidHooks}${avoidLines}

Before you answer, read it as a 22 year old with bpd who has been on a waitlist for a year and scrolls past ads in half a second. Would slides 1 and 2 make her stop because that is her life? Would slide 5 make her send it to someone? If a line sounds like a brand, a report or an AI wrote it, rewrite it the way she would say it out loud to a friend.

Return ONLY this JSON:
{"hook": "...", "slides": [{"text": "...", "photo": "her"}, ...5 in total], "app": "...", "description": "...", "title": "...", "hashtags": ["#...", "#...", "#...", "#...", "#..."]}`;
}

const HEROICS = /\b(for (\w+ )?months|months of|every (single )?night|all night|night after night|after (a full day of )?work|\d{1,2}\s?am|past midnight|until (the )?morning|stayed up|sleepless|no sleep|didn'?t sleep|worked so hard|monatelang|jede nacht|nach der arbeit)\b/i;
const TECH = /\b(cod(e|ed|es|ing)|developer|programm\w*|software|debug\w*|bugs?|entwickler|programmier\w*)\b/i;

export function validateStory(candidate: any, opts: { mode?: StoryMode; previousHooks?: string[]; hookBpd?: boolean } = {}): string[] {
    const mode = modeOf(opts.mode);
    const want = mode === 'app' ? 4 : mode === 'year' ? 6 : 5;
    const failures: string[] = [];
    const hook = s(candidate?.hook), app = s(candidate?.app);
    const slides = Array.isArray(candidate?.slides) ? candidate.slides : [];
    if (!hook) failures.push('hook is missing.');
    if (slides.length !== want) return [...failures, `Return exactly ${want} slides.`];
    if (hook) {
        if (words(hook) < 6 || words(hook) > 14) failures.push(`The hook has ${words(hook)} words; keep it between 6 and 14.`);
        if (mode !== 'did' && !/\b(bpd|borderline)\b/i.test(hook)) failures.push('The hook must name bpd.');
        if (mode === 'year' && /\bapps?\b/i.test(hook)) failures.push('The hook gives away the app; it only says this is the waitlist month by month.');
        if (mode === 'did' && opts.hookBpd === true && !/\b(bpd|borderline)\b/i.test(hook)) failures.push('This hook must have "bpd" in it, in passing.');
        if (mode === 'did' && opts.hookBpd === false && /\b(bpd|borderline|waitlist|warteliste)\b/i.test(hook)) failures.push('This hook must not mention bpd or the waitlist; slide 1 does.');
        if (/\blaptop\b/i.test(hook) || TECH.test(hook)) failures.push('The hook uses a word from his job (coding, developer, laptop ...); say "built" or "made" and nothing technical.');
        // Only the series hook needs him in it: "some girls get flowers, i got an app" (the user's own) has no "he".
        if (mode === 'app' && !/\b(boyfriend|bf|he|him|freund|er)\b/i.test(hook)) failures.push('The hook must have him in it (boyfriend, bf or he).');
        if (mode === 'did' && /\b(did this|what (he|my (bf|boyfriend)) did)\b/i.test(hook)) failures.push('The hook describes the post ("my boyfriend did this"); set a romantic cliche against the app instead.');
        if (/\b(insane|unthinkable|won'?t believe|shocking|crazy|unglaublich|wahnsinn)\b/i.test(hook)) failures.push('The hook uses a clickbait word; cut it.');
        if ((opts.previousHooks || []).some((h) => norm(h) === norm(hook))) failures.push('This hook was already posted.');
        if (/dbt-?mind/i.test(hook)) failures.push('The hook must not name the app.');
    }
    const kinds = mode === 'app' ? STORY_PHOTO_KINDS : STORY_PHOTO_KINDS.filter((k) => k !== 'app');
    slides.forEach((slide: any, i: number) => {
        const text = s(slide?.text), n = i + 1;
        if (!text) { failures.push(`Slide ${n} is empty.`); return; }
        // The prompt says 16; two words over is not worth a second paid attempt.
        if (mode === 'year') {
            if (words(text) < 8 || words(text) > 30) failures.push(`Slide ${n} has ${words(text)} words; keep it between 10 and 26.`);
            if (!MONTH_LABEL.test(s(slide?.label))) failures.push(`Slide ${n} needs "label": "month N" with N from 1 to 8.`);
            if (/^\s*(month|monat) \d/i.test(text)) failures.push(`Slide ${n} repeats the month in its text; the label already says it.`);
        } else if (words(text) < 10 || words(text) > 36) failures.push(`Slide ${n} has ${words(text)} words; keep it between 12 and 32.`);
        // Four or more short sentences in a row is the clipped report voice this format had before.
        const sentences = text.split(/[.!?]+\s+/).filter((x: string) => x.trim()).length;
        if (sentences >= 4 && words(text) / sentences < 6) failures.push(`Slide ${n} is a row of short fragments; write it as one or two flowing sentences, the way she talks.`);
        if (!kinds.includes(slide?.photo)) failures.push(`Slide ${n} needs "photo": one of ${kinds.join(', ')}.`);
        if (/dbt-?mind/i.test(text)) failures.push(`Slide ${n} names DBT-Mind; only the last slide does.`);
    });
    if (slides.filter((x: any) => x?.photo === 'desk').length > 1) failures.push('At most one slide may use the "desk" photo.');
    if (slides.filter((x: any) => x?.photo === 'dog').length > 1) failures.push('At most one slide may use the "dog" photo.');
    if (mode === 'app' && slides.filter((x: any) => x?.photo === 'app').length !== 1) failures.push('Exactly one of the slides must use the "app" photo.');
    if (mode !== 'app' && !/\b(bpd|borderline)\b/i.test(s(slides[0]?.text))) failures.push('Slide 1 must say she has bpd.');
    if (mode !== 'app' && !/\b(wait\w*|warte\w*)\b/i.test(s(slides[0]?.text) + ' ' + s(slides[1]?.text))) failures.push('Slide 1 must have the therapy waitlist in it.');
    if (mode !== 'app' && !slides.slice(2).some((x: any) => /\bapp\b/i.test(s(x?.text)))) failures.push(`Slide ${mode === 'year' ? 5 : 4} must say that he built her an app (the word "app", without its name).`);
    if (mode === 'year') {
        const months = slides.map((x: any) => Number(s(x?.label).match(MONTH_LABEL)?.[2] || 0));
        if (months[0] !== 1) failures.push('The first slide is month 1.');
        if (months.some((m: number, i: number) => i > 0 && m && m <= months[i - 1])) failures.push('The months must go up from slide to slide.');
        // ("my notes app" is one of the everyday nouns and is not his app.)
        if (slides.slice(0, 3).some((x: any) => /\bapp\b/i.test(s(x?.text).replace(/\bnotes app\b/gi, '')))) failures.push('The first three months must not mention an app; it arrives on slide 5.');
    }
    if (!app) failures.push('app is missing.');
    else {
        if (words(app) < 8 || words(app) > 30) failures.push(`The last slide has ${words(app)} words; keep it between 8 and 28.`);
        if ((app.match(/dbt-?mind/gi) || []).length !== 1) failures.push('The last slide must name "DBT-Mind" exactly once.');
    }
    const all = [hook, ...slides.map((x: any) => s(x?.text)), app];
    all.forEach((text, i) => {
        const where = i === 0 ? 'The hook' : i === all.length - 1 ? 'The last slide' : `Slide ${i}`;
        if (/[–—]/.test(text)) failures.push(`${where} uses a dash; rewrite without it.`);
        if (i === 0 && /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(text)) failures.push('The hook has an emoji; hooks have none.');
        if (/(^|[.!?]\s+)[A-ZÄÖÜ][a-zäöü]/.test(text.replace(/DBT-?Mind/g, 'dbt-mind').replace(/\b[A-Z]{2,}\b/g, 'x'))) failures.push(`${where} is not all lowercase.`);
        const unsafe = text.match(UNSAFE);
        if (unsafe) failures.push(`${where} brings in "${unsafe[0]}"; keep it to everyday life.`);
        // "never meant to replace therapy" is one of the true endings, so a negated line passes.
        if (THERAPY_CLAIM.test(text) && !/\b(never|not|nie|nicht|kein\w*)\b|n't/i.test(text)) failures.push(`${where} claims too much about therapy or a cure; cut it.`);
        if (AD_VOICE.test(text)) failures.push(`${where} sounds like an ad; say it the way she would to a friend.`);
        const tech = text.match(TECH);
        if (tech) failures.push(`${where} uses "${tech[0]}", a word from his job that the audience does not use; say it without it.`);
        // His effort is never inflated (her own bad nights on slides 1 and 2 may have a time of night in them).
        // Month by month: only the two slides about what he did (the late ones may say "after eight months of waiting").
        const heroics = (mode === 'year' ? i === 4 || i === 5 : i >= 3 || mode === 'app') && text.match(HEROICS);
        if (heroics) failures.push(`${where} inflates what he did ("${heroics[0]}"); say that he built it, plainly, with nothing about how long or how late.`);
        const stigma = text.match(STIGMA);
        if (stigma) failures.push(`${where} is about "${stigma[0]}", a bpd stereotype topic that is banned here; write about the waiting instead.`);
        const stiff = text.match(STIFF);
        if (stiff) failures.push(`${where} uses "${stiff[0]}", which nobody types on TikTok; say it in plain words.`);
    });
    if (!s(candidate?.description)) failures.push('description is missing.');
    return failures;
}

export async function generateCoupleStory(params: {
    mode?: string; themeIndex?: number; featureIndex?: number; part?: number; notes?: string[];
    language?: string; previousHooks?: string[]; previousLines?: string[];
    model?: string; effort?: 'low' | 'medium' | 'high'; ANTHROPIC_API_KEY: string;
}) {
    const mode = modeOf(params.mode);
    const language = params.language === 'de' ? 'de' : 'en';
    const index = (n: unknown, length: number) => Math.abs(Math.round(Number(n) || 0)) % length;
    const theme = DID_THEMES[index(params.themeIndex, DID_THEMES.length)]!;
    // 12 lenses and 5 endings: stepping the ending by 3 pairs every lens with a new one each round.
    const turn = DID_TURNS[index((Number(params.themeIndex) || 0) * 3 + Math.floor((Number(params.themeIndex) || 0) / DID_THEMES.length), DID_TURNS.length)]!;
    const feature = APP_FEATURES[index(params.featureIndex, APP_FEATURES.length)]!;
    const cliche = DID_CLICHES[index((Number(params.themeIndex) || 0) * 5, DID_CLICHES.length)]!;
    // Every other waitlist post names bpd in the hook: the user is testing a broad couple hook against one aimed at the niche.
    const hookBpd = mode === 'did' && index(params.themeIndex, 2) === 1;
    const part = Math.max(1, Math.min(999, Math.round(Number(params.part) || 1)));
    const clean = (list: unknown, max: number, length: number) => (Array.isArray(list) ? list : []).filter((t) => typeof t === 'string' && t.trim()).map((t) => (t as string).trim().slice(0, length)).slice(-max);
    const notes = mode !== 'app' ? clean(params.notes, 4, 300) : [];
    const previousHooks = clean(params.previousHooks, 60, 200);
    const previousLines = clean(params.previousLines, 120, 200);
    // Opus 5.5, as in ss_proven.ts (the user: the human voice is the whole point of this format),
    // so it ignores the Sonnet default the client sends.
    const model = 'claude-opus-5-5';
    const system = buildPrompt({ mode, theme, turn, cliche, hookBpd, feature, part, nouns: nounsFor(), notes, language, previousHooks, previousLines });
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: 'Write the post now.' }];
    let parsed: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(170000),
            headers: { 'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
            body: JSON.stringify({ model, max_tokens: 16000, system, messages, ...(params.effort ? { output_config: { effort: params.effort } } : {}) }),
        });
        if (!response.ok) {
            const err = await response.text();
            if (response.status === 529 || err.includes('overloaded')) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
            throw new Error(`Anthropic API error ${response.status}`);
        }
        const data = await response.json() as any;
        logClaudeUsage(`Slideshows · couple story (${mode})`, data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validateStory(candidate, { mode, previousHooks, hookBpd }) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) { parsed = candidate; break; }
        console.warn(`[Couple story] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Fix every issue and return the full JSON again:\n${failures.map((f) => `- ${f}`).join('\n')}` });
    }
    if (!parsed) throw new Error('Generation failed.');
    // Month by month: the label is its own first line of the slide text ("month 3" above the sentence).
    const slides: StorySlide[] = parsed.slides.map((x: any) => ({ text: `${mode === 'year' ? `${s(x.label).toLowerCase()}\n` : ''}${s(x.text).replace(/\.$/, '')}`, photo: x.photo as StoryPhotoKind }));
    console.log(`[Couple story] ${mode} · ${mode === 'app' ? `pt${part} ${feature.split(':')[0]}` : theme}: ${s(parsed.hook)}`);
    return {
        mode, part, hook: s(parsed.hook), slides, app: s(parsed.app),
        theme: mode !== 'app' ? theme.split(':')[0] : '', feature: mode === 'app' ? feature.split(':')[0] : '', notes,
        themes: DID_THEMES.length, features: APP_FEATURES.length,
        title: s(parsed.title).toLowerCase().slice(0, 60) || 'me, bpd and my boyfriend',
        description: s(parsed.description),
        hashtags: buildProvenHashtags(parsed.hashtags),
    };
}
