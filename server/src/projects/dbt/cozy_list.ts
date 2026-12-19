// "Cozy list" (2026-12-19): the @kimestudy carousel look rebuilt for DBT-Mind
// (research/tiktok/kimestudy_2026-12, BATCH_PLAN.md). kimestudy's hits (76k to 311k views, May to Aug 2026)
// were lists of websites, one per slide: a giant serif name, a spaced-caps tagline, a short line, a search
// pill, the site on a retro iMac, two sticker notes, a new colour theme and a new anime girl per post, and one
// product (periplus.app) at slide 2 to 4 looking exactly like the others.
// Ours: a glossy candy-coloured phone instead of the iMac, ten DBT/BPD list families, DBT-Mind at slide 3.
//
// Every slide is one gpt-image 2.6 picture (text included). Items come from the banks below, never from the
// model, so apps, acronym letters, web addresses and books are real. Claude writes only the wording.
//   POST /generate-cozy-list   { model, previous } -> the post plan (slides with their wording)
//   POST /generate-cozy-slides { itemId, theme, slides } -> { photos: [{ set, name } | { error }] }
// The pictures go into the image library (not the public repo), like every Batch photo.
import path from 'path';
import { mkdir, readFile, writeFile } from 'fs/promises';
import sharp from 'sharp';
import { extractJsonObject, firstTextBlock } from './ss_slideshow';
import { logClaudeUsage } from '../../claude_usage';

export const COZY_ROOT = 'Posts/Cozy List';
export const COZY_SETS = { style: `${COZY_ROOT}/Style`, screens: `${COZY_ROOT}/Screens`, app: `${COZY_ROOT}/App`, generated: `${COZY_ROOT}/Generated` };
export const COZY_MODEL = 'gpt-image-2.6-sunburst';
// The slide is 3:4 like kimestudy's (1080 x 1440); the image model draws 1536 x 2048.
export const COZY_W = 1080, COZY_H = 1440;

// ---------------------------------------------------------------- themes and covers
export type CozyTheme = 'pink' | 'lilac' | 'sage' | 'brown' | 'blue';
export const THEMES: Record<CozyTheme, { words: string; bg: [number, number, number] }> = {
    pink: { words: 'warm cream paper background, deep raspberry-red serif headline, a glossy translucent candy-pink smartphone in the same Y2K iMac G3 aesthetic, pink sticker notes with red monospace text, pink sparkles and tiny pixel-art icons', bg: [253, 247, 240] },
    lilac: { words: 'warm off-white background, dark plum serif headline, a glossy translucent lilac smartphone in the same Y2K iMac G3 aesthetic, small lilac sticker notes, lilac four-point sparkles and tiny pixel-art icons', bg: [252, 246, 243] },
    sage: { words: 'warm cream background, dark olive-green serif headline, a glossy translucent sage-green smartphone in the same Y2K iMac G3 aesthetic, small sage sticker notes, sage four-point sparkles and tiny pixel-art icons', bg: [253, 248, 243] },
    brown: { words: 'warm cream background, dark chocolate-brown serif headline, a glossy translucent caramel-brown smartphone in the same Y2K iMac G3 aesthetic, small cream sticker notes, warm brown sparkles and tiny pixel-art icons', bg: [252, 248, 244] },
    blue: { words: 'cool off-white background, deep navy serif headline, a glossy translucent baby-blue smartphone in the same Y2K iMac G3 aesthetic, small pale blue sticker notes, light blue sparkles and tiny pixel-art icons', bg: [254, 253, 250] },
};
export const THEME_IDS = Object.keys(THEMES) as CozyTheme[];
// kimestudy draws a different girl for every post. Hair and outfit; the colour comes from the theme.
export const GIRLS = [
    'long wavy brown hair with a scrunchie, an oversized chunky knit sweater, sitting on the floor hugging her knees',
    'shoulder-length dark hair with a hair clip, an oversized hoodie, sitting cross-legged',
    'long dark hair in a low ponytail, an oversized cardigan, lying on her stomach on the floor with her feet up',
    'wavy auburn hair with a ribbon, an oversized cream knit sweater, curled up in a big armchair under a blanket',
    'a short black bob, an oversized striped shirt, sitting on the floor leaning against a bed',
    'long straight light-brown hair, round glasses, a soft knit vest over a shirt, sitting at a low table with her chin on her hand',
];

// ---------------------------------------------------------------- banks
// screen: what the phone shows.
//  shot = a real screenshot in COZY_SETS.screens (App Store screenshot, phone view of a website, a book cover)
//  app  = a DBT-Mind screen in COZY_SETS.app
//  note | lock | checklist | worksheet | scene = drawn by the image model from the words Claude writes
export type CozyScreen = { kind: 'shot' | 'app'; file: string; ui: string } | { kind: 'note' | 'lock' | 'checklist' | 'worksheet' | 'scene' };
export type CozyItem = { key: string; name: string; search: string; facts: string; screen: CozyScreen };
export type CozyFamily = {
    id: string; titles: string[]; props: string; outroPhotos: string; hashtags: string[];
    items: CozyItem[];
    // The DBT-Mind slide (always slide 3). "standalone" = its own slide named dbt-mind; otherwise a real
    // item of the list whose phone shows the app (STOP, ride the wave, the diary card).
    app: CozyItem & { standalone: boolean };
};
const shot = (file: string, ui: string): CozyScreen => ({ kind: 'shot', file, ui });
const appScreen = (file: string, ui: string): CozyScreen => ({ kind: 'app', file, ui });
const PLAN_HUB = appScreen('plan_hub.png', 'the DBT-Mind "Your plan" screen: Week 1, Distress tolerance, a Day 2 card "Practise with your breath", a dark "Start day 2" button, "Today\'s diary card" below');
const STOP_SCREEN = appScreen('stop_skill.png', 'the DBT-Mind STOP screen: "Pause before the urge decides", the steps S Stop, T Take a step back, O Observe, P Proceed mindfully, and a dark Start button');
const BREATH_SCREEN = appScreen('breathwork.png', 'the DBT-Mind breathing screen: soft peach concentric circles with "Inhale" and a Pause button');
const DBT_MIND_FACTS = 'DBT-Mind is a DBT skills app: a tiny daily plan built like a DBT skills group (one step a day through the four modules), a diary card, guided skills like STOP and breathing, and an SOS button for big feelings. Never claim it is free, never promise healing.';
const standaloneApp = (search = 'dbt-mind'): CozyFamily['app'] => ({ key: 'dbt-mind', name: 'dbt-mind', search, facts: DBT_MIND_FACTS, screen: PLAN_HUB, standalone: true });

export const FAMILIES: CozyFamily[] = [
    {
        id: 'apps', titles: ['apps that calm your brain down', 'apps i open when my emotions are too loud', 'apps that feel like a deep breath', 'apps for an overstimulated brain'],
        props: 'a cup of tea, a stack of books, headphones, a pixel cloud, a pixel heart', outroPhotos: 'a cup of tea by a rainy window, headphones on a blanket, a candle, an open journal with a pen, a phone face down on a knit throw, a sleeping cat, fairy lights, a hand holding a warm mug, a girl wrapped in a blanket seen from behind',
        hashtags: ['#mentalhealthapps', '#selfcare', '#dbt', '#bpd', '#anxietyrelief'],
        items: [
            { key: 'headspace', name: 'headspace', search: 'headspace', facts: 'Guided meditation app with beginner courses, sleep content and a Managing Stress program; short sessions of a few minutes.', screen: shot('headspace_2.png', 'Search Headspace bar, coloured Meditate, Sleep, Move and Music tiles and a Managing Stress program card') },
            { key: 'calm', name: 'calm', search: 'calm', facts: 'Sleep and meditation app famous for Sleep Stories read in soft voices, plus daily meditations and nature sounds.', screen: shot('calm_4.jpg', 'the front phone\'s Daily Practice screen with Daily Calm, Daily Jay, Daily Move and Daily Trip tiles') },
            { key: 'finch', name: 'finch', search: 'finch', facts: 'Self-care pet app: a little bird grows and goes on adventures when you complete small goals like drinking water or stretching; friends can be goal buddies.', screen: shot('finch_2.jpg', 'two cute birds in a green meadow above a Goal Buddies checklist: Drink water, Stretch, Eat veggies') },
            { key: 'insight-timer', name: 'insight timer', search: 'insight timer', facts: 'Meditation app with a huge library of free guided meditations and music, from one minute to an hour, plus a meditation timer.', screen: shot('insighttimer_4.jpg', 'a dark sleep screen with filter chips and a calm night photo track card') },
            { key: 'how-we-feel', name: 'how we feel', search: 'how we feel', facts: 'Free mood journal made by a nonprofit: you pick how you feel from colourful feeling words sorted by energy and pleasantness, and see patterns over time.', screen: shot('howwefeel_1.png', 'a grid of colourful feeling bubbles: Pleased, Calm, Tense, Cheerful, Uneasy, Restless') },
            { key: 'breathwrk', name: 'breathwrk', search: 'breathwrk', facts: 'Breathing exercise app: follow an expanding circle to inhale and exhale, short exercises for calm, sleep or energy.', screen: shot('breathwrk_1.jpg', 'a dark screen with soft grey concentric circles and the word Inhale in the middle') },
            { key: 'mynoise', name: 'mynoise', search: 'mynoise', facts: 'Soundscape app with hundreds of human-made soundscapes (rain, coast, cafe) where every frequency slider can be tuned; no ads, no subscription.', screen: shot('mynoise_2.jpg', 'sound sliders over a dark coastal photo named Icelandic Shores, a pause button below') },
        ],
        app: standaloneApp(),
    },
    {
        id: 'skills', titles: ['dbt skills that are easier than you think', 'dbt skills that sound fake but work', 'dbt skills i wish i learned sooner', 'dbt skills for when it\'s all too much'],
        props: 'a glass of iced water, a small notebook, a candle, a pixel heart, a pixel ice cube', outroPhotos: 'a bowl of ice water, a candle, a closed journal with a pen, curtains opening to morning light, a steaming mug, lavender, headphones on a blanket, a phone face down on a blanket, a hand writing in a blank notebook',
        hashtags: ['#dbt', '#dbtskills', '#bpd', '#mentalhealth', '#copingskills'],
        items: [
            { key: 'tipp', name: 'TIPP', search: 'tipp skill', facts: 'TIPP: Temperature, Intense exercise, Paced breathing, Paired muscle relaxation. Cold water on the face for about 30 seconds can slow the heart rate fast (dive reflex). Good in a crisis.', screen: { kind: 'scene' } },
            { key: 'opposite-action', name: 'opposite action', search: 'opposite action', facts: 'When a feeling does not fit the facts or acting on it does not help, act opposite to its urge: want to hide, open the curtains and text one friend.', screen: { kind: 'scene' } },
            { key: 'check-the-facts', name: 'check the facts', search: 'check the facts', facts: 'Write what happened (only facts) next to what you assumed it means; the story often shrinks.', screen: { kind: 'note' } },
            { key: 'self-soothe', name: 'self-soothe', search: 'self soothe 5 senses', facts: 'Comfort yourself through the five senses: something warm to hold, a song, a smell you love, a soft blanket, something nice to look at.', screen: { kind: 'scene' } },
            { key: 'accepts', name: 'ACCEPTS', search: 'accepts skill', facts: 'ACCEPTS distracts until the wave passes: Activities, Contributing, Comparisons, Emotions (a different one), Pushing away, Thoughts, Sensations.', screen: { kind: 'checklist' } },
            { key: 'pros-cons', name: 'pros and cons', search: 'pros and cons skill', facts: 'Before acting on an urge, write the pros and cons of acting on it and of not acting on it; four boxes.', screen: { kind: 'worksheet' } },
            { key: 'improve', name: 'IMPROVE', search: 'improve the moment', facts: 'IMPROVE the moment: Imagery, Meaning, Prayer, Relaxing actions, One thing in the moment, Vacation (a short break), Encouragement.', screen: { kind: 'checklist' } },
            { key: 'willing-hands', name: 'willing hands', search: 'willing hands', facts: 'Half smile and willing hands: relax the face into a slight smile and turn the palms up on your lap; the body signals acceptance to the brain.', screen: { kind: 'scene' } },
        ],
        app: { key: 'stop', name: 'STOP', search: 'dbt-mind', facts: 'STOP: Stop (freeze), Take a step back, Observe, Proceed mindfully. A pause between the feeling and the thing you would regret. Guided in DBT-Mind in about 5 minutes.', screen: STOP_SCREEN, standalone: false },
    },
    {
        id: 'acronyms', titles: ['dbt acronyms worth memorising', 'dbt acronyms that actually stick', 'dbt acronyms for real life', 'dbt acronyms that fix hard conversations'],
        props: 'a matcha latte, a small notebook, a pixel speech bubble, a pixel heart', outroPhotos: 'a matcha latte, two mugs on a wooden table, a knit blanket, a houseplant, a phone face down on a book, a sleeping cat, morning light on a bed, a notebook and pen, a green apple',
        hashtags: ['#dbt', '#dbtskills', '#bpd', '#communication', '#mentalhealth'],
        items: [
            { key: 'dear-man', name: 'DEAR MAN', search: 'dear man skill', facts: 'DEAR MAN, asking for what you need: Describe, Express, Assert, Reinforce, stay Mindful, Appear confident, Negotiate.', screen: { kind: 'note' } },
            { key: 'give', name: 'GIVE', search: 'give skill', facts: 'GIVE keeps the relationship: be Gentle, act Interested, Validate, use an Easy manner.', screen: { kind: 'note' } },
            { key: 'fast', name: 'FAST', search: 'fast skill', facts: 'FAST keeps self-respect: be Fair, no extra Apologies, Stick to your values, be Truthful. Saying no without saying sorry five times.', screen: { kind: 'note' } },
            { key: 'please', name: 'PLEASE', search: 'please skill', facts: 'PLEASE lowers emotional vulnerability: treat PhysicaL illness, balanced Eating, avoid mood-Altering substances, balanced Sleep, Exercise.', screen: { kind: 'checklist' } },
            { key: 'accepts', name: 'ACCEPTS', search: 'accepts skill', facts: 'ACCEPTS distracts until the wave passes: Activities, Contributing, Comparisons, Emotions, Pushing away, Thoughts, Sensations.', screen: { kind: 'checklist' } },
            { key: 'improve', name: 'IMPROVE', search: 'improve the moment', facts: 'IMPROVE the moment: Imagery, Meaning, Prayer, Relaxing actions, One thing in the moment, Vacation, Encouragement.', screen: { kind: 'checklist' } },
            { key: 'tipp', name: 'TIPP', search: 'tipp skill', facts: 'TIPP: Temperature (cold water on the face), Intense exercise, Paced breathing, Paired muscle relaxation. For when a feeling is at its peak.', screen: { kind: 'note' } },
            { key: 'abc', name: 'ABC', search: 'abc please skill', facts: 'ABC: Accumulate positive experiences, Build mastery (one small thing you get better at), Cope ahead (rehearse a hard situation before it happens).', screen: { kind: 'note' } },
        ],
        app: { ...standaloneApp(), facts: `${DBT_MIND_FACTS} Angle for this slide: practise these acronyms before the real situation; the daily plan walks through all four modules.` },
    },
    {
        id: 'sentences', titles: ['dbt sentences to say to yourself on hard days', 'dbt phrases to screenshot for later', 'things my dbt group taught me to say to myself', 'dbt sentences for your lock screen'],
        props: 'a croissant, a latte with heart art, a stack of books, a pixel envelope, a pixel heart', outroPhotos: 'a latte with heart art, a croissant on a plate, a candle, a knit blanket on an armchair, rain on a window, a phone face down on a book, hands around a mug, autumn leaves, a stack of old books',
        hashtags: ['#dbt', '#bpd', '#selftalk', '#mentalhealth', '#healing'],
        items: [
            { key: 'wise-mind', name: 'wise mind', search: 'wise mind', facts: 'Wise mind is the overlap of emotion mind and reasonable mind. Sentence: "what would wise mind do?"', screen: { kind: 'lock' } },
            { key: 'both-true', name: 'both can be true', search: 'dialectics', facts: 'Dialectics: two things that seem opposite can both be true. "i\'m doing my best and i can do better."', screen: { kind: 'note' } },
            { key: 'radical-acceptance', name: 'radical acceptance', search: 'radical acceptance', facts: 'Accepting reality as it is is not agreeing with it; you stop fighting what already happened so you have energy to change what you can.', screen: { kind: 'lock' } },
            { key: 'it-makes-sense', name: 'it makes sense', search: 'self validation', facts: 'Self-validation: "it makes sense that i feel this way, given what happened." Validate first, then problem-solve.', screen: { kind: 'note' } },
            { key: 'not-a-fact', name: 'a feeling, not a fact', search: 'check the facts', facts: 'Emotions are real but not always information about the facts: "i feel like a burden" is a feeling, not a fact. Check the facts.', screen: { kind: 'lock' } },
            { key: 'turning-the-mind', name: 'turning the mind', search: 'turning the mind', facts: 'Turning the mind: acceptance is a choice you make again and again, like turning back onto the right road. "i choose to accept this, again."', screen: { kind: 'lock' } },
            { key: 'willingness', name: 'willing, not willful', search: 'willingness skill', facts: 'Willingness: doing what the situation needs, instead of willfulness (refusing, sitting on your hands, fighting reality).', screen: { kind: 'note' } },
            { key: 'one-thing', name: 'one thing at a time', search: 'one mindfully', facts: 'One-mindfully: do one thing in the moment with all your attention. "right now i\'m only washing this cup."', screen: { kind: 'lock' } },
        ],
        app: { key: 'ride-the-wave', name: 'ride the wave', search: 'dbt-mind', facts: 'Emotions rise, peak and fall, often faster than you think; breathe with the wave instead of fighting it. DBT-Mind has guided breathing for this.', screen: BREATH_SCREEN, standalone: false },
    },
    {
        id: 'resources', titles: ['dbt resources nobody told you about', 'free dbt resources worth bookmarking', 'bpd resources i wish i found sooner'],
        props: 'a glass of iced water, a stack of books, a pixel bookmark, a pixel floppy disk, a pixel heart', outroPhotos: 'a glass of iced water, a stack of books with a bookmark, a knit blanket, a laptop closed on a bed, a phone face down, soft morning light through curtains, a mug, headphones, a hand writing in a notebook',
        hashtags: ['#dbt', '#bpd', '#bpdawareness', '#mentalhealthresources', '#dbtskills'],
        items: [
            { key: 'dbtselfhelp', name: 'dbt self help', search: 'dbtselfhelp.com', facts: 'DBTSelfHelp.com: every DBT skill explained in plain words by people who did DBT, with worksheets and examples; free and online since 2003.', screen: shot('m_dbtselfhelp.png', 'the mobile site: green gradient DBTSelfHelp.com header and "Welcome to DBTSelfHelp.com" over a photo of letters') },
            { key: 'emotions-matter', name: 'emotions matter', search: 'emotionsmatterbpd.org', facts: 'Emotions Matter: a BPD nonprofit with free online peer support groups for people with BPD; the curriculum was developed by people with lived experience.', screen: shot('m_emotionsmatter.png', 'the mobile site: the Emotions Matter logo with small face icons and the "BPD Peer Online Support Group Program" page') },
            { key: 'family-connections', name: 'family connections', search: 'bpdalliance.org', facts: 'Family Connections by BPD Alliance (formerly NEA-BPD): a free, evidence-based program that teaches families and loved ones of someone with BPD traits skills and gives them peer support.', screen: shot('m_bpdalliance.png', 'the mobile site: BPD Alliance logo, "Family Connections" heading and an orange Sign Up button') },
            { key: 'now-matters-now', name: 'now matters now', search: 'nowmattersnow.org', facts: 'Now Matters Now: free short videos teaching DBT-based coping skills for very hard moments, made by people who have been there, plus peer support meetings.', screen: shot('m_nowmattersnow.png', 'the mobile site of Now Matters Now with its menu: Learn Skills, Join a Peer Support Meeting') },
        ],
        app: standaloneApp(),
    },
    {
        id: 'worksheets', titles: ['dbt worksheets worth printing', 'dbt worksheets that actually help', 'the dbt worksheets i use most'],
        props: 'a clipboard, coloured pens, a pixel printer, a pixel paper clip, a pixel heart', outroPhotos: 'a printed worksheet on a desk with a pen, a clipboard, coloured highlighters, a mug, a binder, sticky notes, a desk lamp, a plant, a hand writing on paper (all writing blank or illegible)',
        hashtags: ['#dbt', '#dbtworksheets', '#bpd', '#therapytools', '#mentalhealth'],
        items: [
            { key: 'chain-analysis', name: 'chain analysis', search: 'chain analysis', facts: 'Chain analysis: write the links from vulnerability and prompting event through thoughts, feelings and urges to the behaviour and its consequences, then find where to break the chain next time.', screen: { kind: 'worksheet' } },
            { key: 'pros-cons', name: 'pros and cons', search: 'pros and cons worksheet', facts: 'Pros and cons: four boxes for acting on the urge and not acting on it, short and long term.', screen: { kind: 'worksheet' } },
            { key: 'please-tracker', name: 'PLEASE tracker', search: 'please skill tracker', facts: 'A weekly grid for the PLEASE skill: sleep, meals, movement, illness care, avoiding mood-altering substances.', screen: { kind: 'checklist' } },
            { key: 'cope-ahead', name: 'cope ahead', search: 'cope ahead plan', facts: 'Cope ahead: describe a hard situation coming up, decide which skills you will use, and imagine doing it well before it happens.', screen: { kind: 'worksheet' } },
            { key: 'check-facts-sheet', name: 'check the facts', search: 'check the facts worksheet', facts: 'Check the facts worksheet: the event, my interpretation, other possible interpretations, does my emotion and its intensity fit the facts?', screen: { kind: 'worksheet' } },
            { key: 'observe-describe', name: 'name the feeling', search: 'emotion naming worksheet', facts: 'Observing and describing emotions: what happened, body sensations, urges, the name of the emotion; naming a feeling can turn its volume down.', screen: { kind: 'worksheet' } },
        ],
        app: { key: 'diary-card', name: 'diary card', search: 'dbt-mind', facts: 'The DBT diary card: a daily check-in of feelings, urges and skills used; patterns show up over weeks. In DBT-Mind it takes about a minute ("Today\'s diary card").', screen: PLAN_HUB, standalone: false },
    },
    {
        id: 'mindfulness', titles: ['mindfulness skills that aren\'t boring', 'dbt mindfulness for people who hate meditating', 'mindfulness skills you can do on the bus'],
        props: 'a cup of tea, a small potted plant, a pixel leaf, a pixel sun, a pixel heart', outroPhotos: 'a cup of tea, a potted plant in sunlight, a window with rain drops, bare feet on a rug, a bus window view, a candle, a cat in the sun, a park bench, hands around a mug',
        hashtags: ['#mindfulness', '#dbt', '#bpd', '#anxiety', '#mentalhealth'],
        items: [
            { key: 'observe', name: 'observe', search: 'observe skill', facts: 'Observe: notice what is there (five things you can see, the feeling of your feet) without describing or judging, like watching clouds pass.', screen: { kind: 'scene' } },
            { key: 'describe', name: 'describe', search: 'describe skill', facts: 'Describe: put only the facts into words: "my chest is tight, i notice the thought that they are mad" instead of "this is a disaster".', screen: { kind: 'note' } },
            { key: 'participate', name: 'participate', search: 'participate skill', facts: 'Participate: throw yourself completely into one activity (dancing to one song, cooking) until you forget yourself.', screen: { kind: 'scene' } },
            { key: 'one-mindfully', name: 'one-mindfully', search: 'one mindfully', facts: 'One-mindfully: one thing at a time with full attention; when the mind wanders, come back without judging.', screen: { kind: 'scene' } },
            { key: 'non-judgmentally', name: 'non-judgmentally', search: 'non judgmental stance', facts: 'Non-judgmentally: swap "good, bad, stupid" for facts and preferences: "i didn\'t finish" instead of "i\'m useless".', screen: { kind: 'note' } },
            { key: 'wise-mind-breath', name: 'wise mind breath', search: 'wise mind breathing', facts: 'Wise mind breathing: breathe in thinking "wise", breathe out thinking "mind", and let attention settle in the centre of the body.', screen: { kind: 'scene' } },
        ],
        app: { key: 'paced-breathing', name: 'paced breathing', search: 'dbt-mind', facts: 'Paced breathing: breathe out longer than you breathe in (for example in 4, out 6); it can calm the body within a few minutes. Guided in DBT-Mind.', screen: BREATH_SCREEN, standalone: false },
    },
    {
        id: 'feelings', titles: ['dbt skills for exactly how you feel', 'which dbt skill for which feeling', 'dbt skills, sorted by feeling'],
        props: 'a mood ring, a small notebook, a pixel cloud with a sun, a pixel heart', outroPhotos: 'a rainy window, a cup of tea, a knit blanket, a candle, a journal with a pen, a sunrise through curtains, headphones, a bowl of ice water, a hand on a warm mug',
        hashtags: ['#dbt', '#bpd', '#emotions', '#copingskills', '#mentalhealth'],
        items: [
            { key: 'lonely', name: 'lonely', search: 'self soothe', facts: 'Feeling lonely: self-soothe with something warm and soft, then one small reach-out (send one message to someone safe).', screen: { kind: 'scene' } },
            { key: 'numb', name: 'numb', search: 'accepts sensations', facts: 'Feeling numb: the Sensations part of ACCEPTS: hold an ice cube, smell something strong, take a cold shower to feel something again.', screen: { kind: 'scene' } },
            { key: 'jealous', name: 'jealous', search: 'check the facts', facts: 'Feeling jealous: check the facts: what do I actually know, what am I assuming, does the intensity fit?', screen: { kind: 'note' } },
            { key: 'anxious', name: 'anxious', search: 'paced breathing', facts: 'Feeling anxious: paced breathing, out longer than in, and cope ahead for the thing you dread.', screen: { kind: 'scene' } },
            { key: 'ashamed', name: 'ashamed', search: 'opposite action', facts: 'Feeling ashamed when the shame does not fit the facts: opposite action: head up, eye contact, tell someone safe instead of hiding.', screen: { kind: 'scene' } },
            { key: 'sad', name: 'sad', search: 'accumulate positives', facts: 'Feeling sad: accumulate positive experiences: one small nice thing today (a walk, a song, a favourite snack), on purpose.', screen: { kind: 'checklist' } },
            { key: 'angry', name: 'angry', search: 'tipp skill', facts: 'Feeling angry: the I in TIPP: intense exercise for a few minutes (run the stairs, fast jumping jacks) to burn the energy off.', screen: { kind: 'scene' } },
        ],
        app: { key: 'overwhelmed', name: 'overwhelmed', search: 'dbt-mind', facts: 'Feeling overwhelmed: STOP: Stop, Take a step back, Observe, Proceed mindfully. Guided in DBT-Mind in about 5 minutes.', screen: STOP_SCREEN, standalone: false },
    },
    {
        id: 'books', titles: ['books that explain your emotions', 'books for anyone learning dbt', 'books that made me feel less alone'],
        props: 'a stack of books, reading glasses, a cup of tea, a pixel bookmark, a pixel heart', outroPhotos: 'a stack of books, an open book on a blanket, a cup of tea, a reading lamp, a bookshelf, glasses on a book, a window seat, a candle, hands holding a book (all pages illegible)',
        hashtags: ['#booktok', '#dbt', '#bpd', '#mentalhealthbooks', '#selfhelpbooks'],
        items: [
            { key: 'linehan-memoir', name: 'building a life worth living', search: 'marsha linehan', facts: 'Memoir by Marsha Linehan, the psychologist who created DBT, about her own struggle and how DBT came from it.', screen: shot('book_linehan.jpg', 'the book cover of "Building a Life Worth Living" by Marsha M. Linehan, shown in a book app') },
            { key: 'buddha-borderline', name: 'the buddha and the borderline', search: 'kiera van gelder', facts: 'Memoir by Kiera Van Gelder about living with BPD, going through DBT and finding Buddhism.', screen: shot('book_buddha_borderline.jpg', 'the book cover of "The Buddha and the Borderline" by Kiera Van Gelder, shown in a book app') },
            { key: 'get-me-out', name: 'get me out of here', search: 'rachel reiland', facts: 'Memoir by Rachel Reiland about her recovery from BPD with years of therapy; honest and hopeful.', screen: shot('book_get_me_out.jpg', 'the book cover of "Get Me Out of Here" by Rachel Reiland, shown in a book app') },
            { key: 'dbt-workbook', name: 'the dbt skills workbook', search: 'dbt skills workbook', facts: 'The Dialectical Behavior Therapy Skills Workbook by McKay, Wood and Brantley: step-by-step exercises for all four DBT modules.', screen: shot('book_dbt_workbook.jpg', 'the book cover of "The Dialectical Behavior Therapy Skills Workbook", shown in a book app') },
            { key: 'permission-to-feel', name: 'permission to feel', search: 'marc brackett', facts: 'Permission to Feel by Marc Brackett (Yale Center for Emotional Intelligence): why naming emotions precisely helps, and how to regulate them.', screen: shot('book_permission_to_feel.jpg', 'the book cover of "Permission to Feel" by Marc Brackett, shown in a book app') },
            { key: 'atlas-of-the-heart', name: 'atlas of the heart', search: 'brene brown', facts: 'Atlas of the Heart by Brené Brown: 87 emotions and experiences mapped, so you have the words for what you feel.', screen: shot('book_atlas_heart.jpg', 'the book cover of "Atlas of the Heart" by Brené Brown, shown in a book app') },
        ],
        app: { ...standaloneApp(), facts: `${DBT_MIND_FACTS} Angle for this slide: the skills from these books as a tiny daily plan, like a workbook in your pocket.` },
    },
    {
        id: 'moments', titles: ['dbt skills for every moment of your day', 'which dbt skill to use when', 'dbt skills for the moments nobody prepares you for'],
        props: 'an alarm clock, a cup of coffee, a bus ticket, a pixel moon, a pixel heart', outroPhotos: 'an alarm clock at night, morning coffee, a bus window, a desk, a sunset walk, a bed with fairy lights, a phone face down on a nightstand, a bowl of ice water, hands around a mug',
        hashtags: ['#dbt', '#dbtskills', '#bpd', '#dailyroutine', '#mentalhealth'],
        items: [
            { key: '2am', name: 'at 2am', search: 'self soothe', facts: 'At 2am when the thoughts spin: self-soothe (warm drink, soft blanket, one calm song) and save problem-solving for daylight.', screen: { kind: 'scene' } },
            { key: 'hard-talk', name: 'before a hard talk', search: 'dear man skill', facts: 'Before a hard conversation: write a DEAR MAN script: Describe, Express, Assert, Reinforce.', screen: { kind: 'note' } },
            { key: 'bad-day', name: 'after a bad day', search: 'self validation', facts: 'After a bad day: self-validation first ("it makes sense this was hard"), then one PLEASE basic: food, water, sleep.', screen: { kind: 'note' } },
            { key: 'bus', name: 'on the bus', search: 'observe skill', facts: 'On the bus or in a queue: observe: name five things you see and feel your feet on the floor.', screen: { kind: 'scene' } },
            { key: 'wake-anxious', name: 'when you wake up anxious', search: 'tipp skill', facts: 'Waking up anxious: cold water on the face for 30 seconds (the T in TIPP), then paced breathing.', screen: { kind: 'scene' } },
            { key: 'before-bed', name: 'before bed', search: 'cope ahead', facts: 'Before bed: cope ahead for one hard thing tomorrow: picture it, pick a skill, picture yourself handling it.', screen: { kind: 'note' } },
        ],
        app: { key: 'too-much', name: 'when it\'s too much', search: 'dbt-mind', facts: 'When everything is too much right now: STOP: Stop, Take a step back, Observe, Proceed mindfully. DBT-Mind guides it in about 5 minutes and has an SOS button.', screen: STOP_SCREEN, standalone: false },
    },
];
export const FAMILY_IDS = FAMILIES.map((f) => f.id);
export const familyById = (id: string) => FAMILIES.find((f) => f.id === id);

// ---------------------------------------------------------------- picking (least recently used per account)
// previous: what the account posted, oldest first. Ties are broken at random.
export function leastRecent<T>(options: readonly T[], previous: readonly T[], rand = Math.random): T {
    const lastSeen = (o: T) => previous.lastIndexOf(o);
    const shuffled = [...options].sort(() => rand() - 0.5);
    return shuffled.sort((a, b) => lastSeen(a) - lastSeen(b))[0]!;
}
export function pickItems(items: readonly CozyItem[], previousKeys: readonly string[], n: number, rand = Math.random) {
    const out: CozyItem[] = [];
    const pool = [...items];
    while (out.length < n && pool.length) {
        const key = leastRecent(pool.map((i) => i.key), previousKeys, rand);
        out.push(pool.splice(pool.findIndex((i) => i.key === key), 1)[0]!);
    }
    return out;
}
export type CozyPrevious = { families?: string[]; themes?: string[]; titles?: string[]; items?: string[]; girls?: number[] };
export function planPost(previous: CozyPrevious = {}, askedFamily?: string, rand = Math.random) {
    const family = familyById(askedFamily || '') || familyById(leastRecent(FAMILY_IDS, previous.families || [], rand))!;
    const theme = leastRecent<CozyTheme>(THEME_IDS, (previous.themes || []) as CozyTheme[], rand);
    const title = leastRecent(family.titles, previous.titles || [], rand);
    const girl = leastRecent(GIRLS.map((_, i) => i), previous.girls || [], rand);
    const items = pickItems(family.items, (previous.items || []).map((k) => k.replace(/^.*:/, '')), 4, rand);
    return { family, theme, title, girl, items };
}

// ---------------------------------------------------------------- copy (Claude)
const DASHES = /[–—]/;
// Stigma gate (memory bpd-copy-no-behaviour-punchlines, judge-agents-stigma-gate): BPD behaviour as a punchline is out.
const STIGMA = /\b(crazy|psycho|toxic|manipulat\w*|attention[- ]seek\w*|unstable|splitting|rage|texting (them|him|her) back|double text\w*|i ruin everything|drama queen|clingy|abandon\w*|self[- ]harm|suicid\w*|kill (my|your)self)\b/i;
const AD = /\b(download|link in bio|free trial|subscribe|sponsored|ad\b|promo|discount)\b/i;
const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

export type CozyCopy = {
    kicker: string; pill: string; outro: string; description: string;
    slides: Array<{ key: string; tag: string; body: string; st1: string; st2: string; icon: string; screen?: { title?: string; lines?: string[]; text?: string; scene?: string } }>;
};

function screenAsk(item: CozyItem) {
    switch (item.screen.kind) {
        case 'note': return '"screen": { "title": "2 to 4 lowercase words", "lines": ["3 or 4 short lowercase lines, max 7 words each, an example of the item in use"] }';
        case 'checklist': return '"screen": { "title": "2 to 4 words", "lines": ["4 or 5 tickable rows, max 5 words each"] }';
        case 'worksheet': return '"screen": { "title": "the worksheet name", "lines": ["3 to 5 field labels of the worksheet, max 5 words each"] }';
        case 'lock': return '"screen": { "text": "the sentence for the lock screen, lowercase, max 9 words" }';
        case 'scene': return '"screen": { "scene": "a simple flat illustration that shows the item being done, objects only (no people, no faces, no hands unless needed), max 25 words, no text in it except at most one tiny label" }';
        default: return '';
    }
}

export function buildCopyPrompt(family: CozyFamily, title: string, items: CozyItem[], previousDescriptions: string[] = []) {
    const list = [items[0]!, family.app, ...items.slice(1)];
    return `You write the words of one TikTok photo carousel in the look of @kimestudy (cosy anime study aesthetic, a giant serif name per slide, a spaced-caps tagline, one short line, two tiny sticker notes). Our account helps people with BPD and anyone learning DBT; the reader is a young woman who saves posts like this to use later.

The post: "${title}". The slides in order (the third one shows the DBT-Mind app; it must look exactly like the others, no ad voice):
${list.map((it, i) => `${i + 1}. key "${it.key}", name "${it.name}". Facts (only use these, never invent features, numbers or claims): ${it.facts}`).join('\n')}

Return ONLY a JSON object:
{
  "kicker": "3 to 5 words in caps above the title, like SAVE FOR THE NEXT HARD TALK or ONE MORE BREATH...",
  "pill": "the search-pill line on the cover, 3 to 6 lowercase words, like for when it's all too loud",
  "outro": "the question on the last slide, lowercase, max 7 words, ends with ♡, like which one are you trying first? ♡",
  "description": "the TikTok caption, 4 to 12 lowercase words, no hashtags, no app names",
  "slides": [ one object per slide above, same order: {
    "key": "the key",
    "tag": "the tagline, 2 to 6 words, written in CAPS",
    "body": "one or two short sentences, 12 to 24 words, warm and concrete, like a friend explaining it",
    "st1": "sticker note, 2 to 4 lowercase words",
    "st2": "sticker note, 2 to 4 lowercase words",
    "icon": "one small pixel-art object that fits the item, 1 to 3 words",
    ...plus for the slides listed here: ${list.map((it, i) => (screenAsk(it) ? `slide ${i + 1}: ${screenAsk(it)}` : '')).filter(Boolean).join('; ') || 'none'}
  } ]
}

Rules:
- Never use an em dash or en dash anywhere. Use a full stop, comma or colon instead.
- Plain, kind words. No therapy jargon beyond the item names, no hype ("game changer", "life changing"), no promises of healing, no "always works".
- Never make BPD behaviour the joke or the example (texting panic, rage, splitting, "i ruin everything", clinginess). Use universal feelings: overwhelmed, lonely, a bad day, a hard conversation.
- The DBT-Mind slide (slide 3) speaks like the others. It may say what the app does from its facts, never "download", "free", "link in bio".
- Mention DBT-Mind only on slide 3.${previousDescriptions.length ? `\n- Recent captions on this account (write a different one): ${previousDescriptions.slice(-8).map((d) => `"${d}"`).join(', ')}` : ''}`;
}

export function validateCopy(family: CozyFamily, items: CozyItem[], c: any): string[] {
    const f: string[] = [];
    const list = [items[0]!, family.app, ...items.slice(1)];
    if (!c || typeof c !== 'object') return ['Return the JSON object.'];
    const texts: Array<[string, string]> = [['kicker', s(c.kicker)], ['pill', s(c.pill)], ['outro', s(c.outro)], ['description', s(c.description)]];
    if (!s(c.kicker) || words(s(c.kicker)) > 6) f.push('"kicker" is 3 to 5 words.');
    if (!s(c.pill) || words(s(c.pill)) > 7) f.push('"pill" is 3 to 6 words.');
    if (!s(c.outro) || words(s(c.outro)) > 8) f.push('"outro" is at most 7 words.');
    if (!s(c.description) || words(s(c.description)) > 14) f.push('"description" is 4 to 12 words.');
    if (/dbt-?mind/i.test(s(c.description))) f.push('"description" must not name the app.');
    const slides = Array.isArray(c.slides) ? c.slides : [];
    if (slides.length !== list.length) f.push(`"slides" needs exactly ${list.length} entries in the given order.`);
    list.forEach((it, i) => {
        const x = slides[i] || {};
        const where = `slide ${i + 1} (${it.key})`;
        if (s(x.key) !== it.key) f.push(`${where}: "key" must be "${it.key}".`);
        const tag = s(x.tag), body = s(x.body);
        if (!tag || words(tag) > 7) f.push(`${where}: "tag" is 2 to 6 words.`);
        if (!body || words(body) < 8 || words(body) > 28) f.push(`${where}: "body" is 12 to 24 words (now ${words(body)}).`);
        for (const k of ['st1', 'st2']) if (!s(x[k]) || words(s(x[k])) > 5) f.push(`${where}: "${k}" is 2 to 4 words.`);
        if (!s(x.icon)) f.push(`${where}: "icon" is missing.`);
        if (i !== 1 && /dbt-?mind/i.test(`${tag} ${body} ${s(x.st1)} ${s(x.st2)}`)) f.push(`${where}: only slide 3 may name DBT-Mind.`);
        const sc = x.screen || {};
        const kind = it.screen.kind;
        if ((kind === 'note' || kind === 'checklist' || kind === 'worksheet') && (!Array.isArray(sc.lines) || sc.lines.length < 3 || sc.lines.length > 6 || sc.lines.some((l: unknown) => !s(l) || words(s(l)) > 9))) f.push(`${where}: "screen.lines" needs 3 to 5 short lines.`);
        if (kind === 'lock' && (!s(sc.text) || words(s(sc.text)) > 10)) f.push(`${where}: "screen.text" is at most 9 words.`);
        if (kind === 'scene' && (!s(sc.scene) || words(s(sc.scene)) > 35)) f.push(`${where}: "screen.scene" is at most 25 words.`);
        texts.push([`${where} tag`, tag], [`${where} body`, body], [`${where} st1`, s(x.st1)], [`${where} st2`, s(x.st2)], [`${where} screen`, [s(sc.title), ...(Array.isArray(sc.lines) ? sc.lines.map(s) : []), s(sc.text), s(sc.scene)].join(' ')]);
    });
    for (const [where, t] of texts) {
        if (DASHES.test(t)) f.push(`${where} has an em or en dash; use a full stop, comma or colon.`);
        const st = t.match(STIGMA); if (st) f.push(`${where} says "${st[0]}"; no BPD behaviour as example or joke.`);
        const ad = t.match(AD); if (ad) f.push(`${where} says "${ad[0]}"; no ad voice.`);
    }
    return f;
}

// The slide specs the image step draws. Words are kept on the slide so a slide can be edited and drawn again.
export type CozySlideSpec =
    | { role: 'cover'; theme: CozyTheme; kicker: string; title: string; pill: string; girl: string; props: string }
    | { role: 'item'; theme: CozyTheme; key: string; name: string; tag: string; body: string; search: string; st1: string; st2: string; icon: string; screen: CozyScreen & { title?: string; lines?: string[]; text?: string; scene?: string } }
    | { role: 'outro'; theme: CozyTheme; question: string; photos: string };

export function shapeCozy(plan: ReturnType<typeof planPost>, c: CozyCopy) {
    const { family, theme, title, girl, items } = plan;
    const list = [items[0]!, family.app, ...items.slice(1)];
    const slides: CozySlideSpec[] = [
        { role: 'cover', theme, kicker: s(c.kicker).toUpperCase(), title, pill: s(c.pill).toLowerCase(), girl: GIRLS[girl]!, props: family.props },
        ...list.map((it, i): CozySlideSpec => {
            const x: any = c.slides[i] || {};
            return { role: 'item', theme, key: it.key, name: it.name, tag: s(x.tag).toUpperCase(), body: s(x.body), search: it.search, st1: `* ${s(x.st1).replace(/^\*\s*/, '')}`, st2: `* ${s(x.st2).replace(/^\*\s*/, '')}`, icon: s(x.icon), screen: { ...it.screen, ...(x.screen && typeof x.screen === 'object' ? x.screen : {}) } };
        }),
        { role: 'outro', theme, question: s(c.outro), photos: family.outroPhotos },
    ];
    return {
        family: family.id, theme, title, girl, items: list.map((it) => `${family.id}:${it.key}`),
        slides, description: s(c.description), hashtags: family.hashtags,
    };
}

export async function generateCozyList(params: { previous?: CozyPrevious & { descriptions?: string[] }; family?: string; model?: string; ANTHROPIC_API_KEY: string }) {
    const previous = params.previous || {};
    const plan = planPost(previous, params.family);
    const system = buildCopyPrompt(plan.family, plan.title, plan.items, (previous.descriptions || []).filter((d) => typeof d === 'string'));
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: 'Write the carousel now.' }];
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(170000),
            headers: { 'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
            body: JSON.stringify({ model: params.model || 'claude-sonnet-5-5', max_tokens: 16000, system, messages }),
        });
        if (!response.ok) {
            const err = await response.text();
            if (response.status === 529 || err.includes('overloaded')) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
            throw new Error(`Anthropic API error ${response.status}`);
        }
        const data = await response.json() as any;
        logClaudeUsage('Slideshow · Cozy list', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validateCopy(plan.family, plan.items, candidate) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) return shapeCozy(plan, candidate);
        console.warn(`[Cozy list] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Fix every issue and return the full JSON again:\n${failures.map((x) => `- ${x}`).join('\n')}` });
    }
    throw new Error('Generation failed.');
}

// ---------------------------------------------------------------- image prompts
const STYLE_RULES = `Match the reference slide's design system exactly: same 3:4 portrait layout, same giant elegant condensed serif headline at the top, the letter-spaced small caps tagline under it, a short centred body paragraph in a clean sans, the rounded outlined search-bar pill with a magnifier icon and the search text in monospace. ONE large modern smartphone (rounded iPhone shape) whose frame is glossy translucent candy plastic in the theme colour, like an iMac G3 reimagined as a phone, standing upright and very slightly tilted, centred in the lower half and filling most of it, the screen content filling its portrait display edge to edge. No computer, no monitor, no keyboard. Two small tilted sticker notes overlap the phone edges, and small scattered pixel-art decorations. Flat, crisp, print-quality design on a solid background. Spell every word exactly as given, lowercase where given lowercase. Never add em dashes. No other text, no watermark, no TikTok UI.`;

function screenWords(screen: Extract<CozySlideSpec, { role: 'item' }>['screen']) {
    switch (screen.kind) {
        case 'shot': return `${screen.ui}, taken from the second reference image and reproduced faithfully and legibly, only the app or page UI without any marketing headline, badges, press logos or arrows.`;
        case 'app': return `${screen.ui}, taken from the second reference image (a real app screenshot), filling the phone display, reproduced faithfully and legibly.`;
        case 'note': return `a clean phone notes app screen titled "${screen.title || ''}" with these lines in a friendly handwriting-style font: ${(screen.lines || []).map((l) => `"${l}"`).join(', ')}. Legible, soft background in the theme colour.`;
        case 'checklist': return `a cute checklist app screen titled "${screen.title || ''}" with tickable rows: ${(screen.lines || []).map((l) => `"${l}"`).join(', ')}, some of them ticked. Legible, soft background in the theme colour.`;
        case 'worksheet': return `a printable worksheet shown on the phone, titled "${screen.title || ''}", with these labelled empty fields: ${(screen.lines || []).map((l) => `"${l}"`).join(', ')}. Clean lines, legible, soft paper colour.`;
        case 'lock': return `an iPhone lock screen with the time 9:41 and a soft blurred cosy photo wallpaper in the theme colour, with this text written large in the middle in an elegant serif: "${screen.text || ''}".`;
        case 'scene': return `a simple flat illustration on a soft background in the theme colour: ${screen.scene || ''}`;
    }
}

export function buildSlidePrompt(spec: CozySlideSpec) {
    const words = THEMES[spec.theme].words;
    if (spec.role === 'cover') return `Design one TikTok carousel cover slide in the exact style of the reference image (${words}).
Small letter-spaced kicker above the title: "${spec.kicker}"
Big serif title over two or three lines: "${spec.title}"
Small caps under it: "PART 1"
Rounded search-bar pill with magnifier: "${spec.pill}"
Illustration: an original cosy anime-style girl with ${spec.girl}, her clothes in the theme colour, holding a glossy translucent smartphone in the theme colour; around her ${spec.props}, and theme-coloured sparkles. She is a new original character, not the girl from the reference. No computer, no iMac, no monitor anywhere in the image, only the phone. No chess pieces, no labels other than the text above.
Same layout, spacing and colours as the reference. Spell every word exactly. Never add em dashes. No other text, no watermark, no TikTok UI. Solid background.`;
    if (spec.role === 'outro') return `Design one TikTok carousel end slide in the exact style of the reference image: a 3x3 grid of soft cosy photos in the reference's colour mood with thin gaps (${spec.photos}). Any notebook, page or screen in the photos is blank or illegible, no readable text. In the centre tile a card with a small ribbon bow, elegant serif text "${spec.question}" and tiny caps "FOLLOW FOR MORE · SAVE THIS POST". Real photographs, not illustrations, same grid and card style as the reference. No other text, no TikTok UI. Solid background.`;
    return `Design one TikTok carousel slide in the exact style of the first reference image (${words}).
Headline: "${spec.name}"
Tagline (letter-spaced caps): "${spec.tag}"
Body text: "${spec.body}"
Search bar text: "${spec.search}"
Sticker note 1 (top-left of the phone): "${spec.st1}"
Sticker note 2 (bottom-right of the phone): "${spec.st2}"
Decorations: a pixel-art ${spec.icon} on the left, a tiny pixel heart, theme-coloured sparkles.
On the phone screen: ${screenWords(spec.screen)}
${STYLE_RULES}`;
}

// The exact strings that must appear on the slide, for the spelling check.
export function slideStrings(spec: CozySlideSpec): string[] {
    if (spec.role === 'cover') return [spec.kicker, spec.title, spec.pill];
    if (spec.role === 'outro') return [spec.question.replace(/\s*♡\s*$/, '')];
    return [spec.name, spec.tag, spec.body, spec.search, spec.st1.replace(/^\*\s*/, ''), spec.st2.replace(/^\*\s*/, '')];
}

// ---------------------------------------------------------------- image step
type ImageDeps = { IMAGE_LIBRARY_ROOT: string; OPENAI_API_KEY?: string; ANTHROPIC_API_KEY?: string };

function refFiles(root: string, spec: CozySlideSpec) {
    const style = path.join(root, COZY_SETS.style, `${spec.theme}_${spec.role === 'item' ? 'content' : spec.role}.png`);
    if (spec.role !== 'item') return [style];
    if (spec.screen.kind === 'shot') return [style, path.join(root, COZY_SETS.screens, spec.screen.file)];
    if (spec.screen.kind === 'app') return [style, path.join(root, COZY_SETS.app, spec.screen.file)];
    return [style];
}

async function drawOnce(d: ImageDeps, spec: CozySlideSpec, extra = '') {
    const fd = new FormData();
    fd.append('model', COZY_MODEL);
    fd.append('prompt', buildSlidePrompt(spec) + extra);
    fd.append('size', '1536x2048');
    fd.append('quality', 'high');
    fd.append('output_format', 'png');
    fd.append('background', 'opaque');
    for (const file of refFiles(d.IMAGE_LIBRARY_ROOT, spec)) {
        const buf = await readFile(file);
        fd.append('image[]', new Blob([buf], { type: file.endsWith('.png') ? 'image/png' : 'image/jpeg' }), path.basename(file));
    }
    const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${d.OPENAI_API_KEY}` }, body: fd, signal: AbortSignal.timeout(240000) });
    const j = await res.json() as any;
    if (!res.ok || !j?.data?.[0]?.b64_json) throw new Error(`image model ${res.status}: ${String(j?.error?.message || '').slice(0, 160)}`);
    // Some answers come back with a transparent background (2026-12-19, three of 20 slides): flatten onto the theme's cream.
    const [r, g, b] = THEMES[spec.theme].bg;
    return sharp(Buffer.from(j.data[0].b64_json, 'base64')).flatten({ background: { r, g, b } })
        .resize(COZY_W, COZY_H, { kernel: 'lanczos3' }).sharpen({ sigma: 0.6 }).jpeg({ quality: 93, mozjpeg: true }).toBuffer();
}

// Claude reads the slide back: every given string spelled as given, no em dash, no stray reference props.
export async function checkSlide(d: ImageDeps, spec: CozySlideSpec, jpeg: Buffer): Promise<string[]> {
    if (!d.ANTHROPIC_API_KEY) return [];
    const small = await sharp(jpeg).resize(810, 1080).jpeg({ quality: 85 }).toBuffer();
    const expected = slideStrings(spec);
    const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', signal: AbortSignal.timeout(90000),
        headers: { 'x-api-key': d.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({
            model: 'claude-sonnet-5-5', max_tokens: 4000,
            messages: [{ role: 'user', content: [
                { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: small.toString('base64') } },
                { type: 'text', text: `This is a generated TikTok slide. Check it strictly and return ONLY JSON {"problems": ["..."]} (empty list if fine).\nProblems are: any of these texts missing, misspelled, cut off or garbled on the slide (small letter-case differences are fine): ${expected.map((t) => `"${t}"`).join(', ')}; any em dash or en dash in the big texts; a computer, monitor or keyboard; chess pieces; a "hobbies" label; obviously garbled extra words in the big texts. Ignore small text inside the phone screen.` },
            ] }],
        }),
    });
    if (!response.ok) return [];
    const data = await response.json() as any;
    logClaudeUsage('Slideshow · Cozy list check', data, 0);
    try { const j = extractJsonObject(firstTextBlock(data)); return Array.isArray(j?.problems) ? j.problems.map(String).slice(0, 6) : []; } catch { return []; }
}

export async function drawCozySlide(d: ImageDeps, spec: CozySlideSpec) {
    let jpeg = await drawOnce(d, spec);
    let problems = await checkSlide(d, spec, jpeg).catch(() => [] as string[]);
    if (problems.length) {
        console.warn(`[Cozy list] ${spec.role} redraw: ${problems.join(' | ')}`);
        jpeg = await drawOnce(d, spec, `\n\nA previous attempt had these mistakes, avoid them: ${problems.join('; ')}.`);
        problems = await checkSlide(d, spec, jpeg).catch(() => [] as string[]);
    }
    return { jpeg, problems };
}

export async function generateCozySlides(d: ImageDeps, body: any) {
    if (!d.OPENAI_API_KEY) throw Object.assign(new Error('OpenAI API key missing'), { status: 500 });
    const itemId = String(body?.itemId || 'cozy').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 60) || 'cozy';
    const theme: CozyTheme = THEME_IDS.includes(body?.theme) ? body.theme : 'pink';
    const jobs = (Array.isArray(body?.slides) ? body.slides : []).slice(0, 8)
        .map((x: any) => ({ index: Number(x?.index) || 0, spec: { ...(x?.spec || {}), theme } as CozySlideSpec }))
        .filter((x: any) => ['cover', 'item', 'outro'].includes(x.spec.role));
    if (!jobs.length) throw Object.assign(new Error('slides is required'), { status: 400 });
    const dir = path.join(d.IMAGE_LIBRARY_ROOT, COZY_SETS.generated);
    await mkdir(dir, { recursive: true });
    const stamp = Date.now();
    const photos: any[] = new Array(jobs.length);
    // Five at a time: OpenAI's image edits take about 35 s each.
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(5, jobs.length) }, async () => {
        while (next < jobs.length) {
            const at = next++;
            const job = jobs[at]!;
            try {
                const { jpeg, problems } = await drawCozySlide(d, job.spec);
                const name = `${itemId}_${stamp}_s${job.index + 1}.jpg`;
                await writeFile(path.join(dir, name), jpeg);
                photos[at] = { set: COZY_SETS.generated, name, problems };
            } catch (e: any) {
                photos[at] = { error: String(e?.message || e).slice(0, 200) };
            }
        }
    }));
    console.log(`[Cozy list] ${itemId}: ${photos.filter((p) => p?.name).length} of ${jobs.length} slides drawn`);
    return { photos };
}
