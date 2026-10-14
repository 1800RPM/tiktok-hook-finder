import { stripDashes, type MemeSlide } from '../dbt/meme_slideshow';
import { logClaudeUsage } from '../../claude_usage';
import { applyCtaMode, checkNativeMention, checkNoMention, memeCtaMode, pickNativePoint, roleAt, slideCount, slideCountWord, structureError, type MemeCtaMode } from '../dbt/meme_cta';
import { buildDescription, buildTitle } from '../dbt/ss_slideshow';
import { drawBag } from '../../common/draw_bag';

// BFRB Ally meme carousels: same seven-slide cat format as the DBT-Mind meme flow, written for
// people who pick their skin, pull their hair or bite their nails. Kept in its own module so the
// DBT prompt, rules and rotation stay exactly as they are.

// The hook has to name the behaviour, otherwise the post never reaches the people it is for.
const NICHE_WORD = /\b(?:skin[\s-]?picking|picking|picker|hair[\s-]?pulling|pulling|nail[\s-]?biting|bfrbs?|dermatillomania|trichotillomania)\b/i;

// One move per post. In testing, "one step back" turned up in two of five points, which reads
// as padding. Matched on headline and body only, where the actual advice lives.
const MOVES: Array<[string, RegExp]> = [
    ['step back from the mirror', /\bstep(?:s|ped|ping)? back\b|\bback (?:one|a) step\b/i],
    ['sitting on your hands', /\bsit(?:ting)? on your hands\b|\bunder your thighs\b/i],
    ['fists', /\bfists?\b/i],
    ['squeezing a pebble or stone', /\bpebble\b|\bstone\b/i],
    ['pressing fingertips together', /\bpress(?:ing)?(?: the)? fingertips\b|\bfingertips (?:of both hands )?together\b/i],
    ['palms on thighs', /\bpalms (?:flat )?on\b/i],
    ['folding your arms', /\bfold(?:ed|ing)? your arms\b|\bcross(?:ed)? your arms\b/i],
    ['hands in pockets', /\bpockets?\b/i],
    ['gripping a pen', /\bpen\b/i],
    ['lotion', /\blotion\b/i],
    ['cold water', /\bcold water\b/i],
    ['clench and release', /\bclench/i],
    ['hands behind your head', /\bbehind your head\b/i],
    ['gloves', /\bgloves?\b/i],
    ['plasters', /\bplasters?\b/i],
    ['tweezers', /\btweezers\b/i],
    ['a fidget', /\bfidget/i],
];
export function findRepeatedMove(slides: MemeSlide[]): string | null {
    const points = slides.filter((slide) => slide.role === 'point');
    for (const [name, pattern] of MOVES) {
        const hits = points.filter((slide) => pattern.test(`${slide.headline} ${slide.body}`)).length;
        if (hits > 1) return name;
    }
    return null;
}

export function validateBfrbSlides(value: unknown, mode: MemeCtaMode = 'slide'): MemeSlide[] {
    const slides = (value as { slides?: unknown })?.slides;
    if (!Array.isArray(slides) || slides.length !== slideCount(mode)) throw new Error(structureError(mode));
    return slides.map((slide, index) => {
        const role = roleAt(index, mode);
        if (!slide || slide.role !== role) throw new Error(`Slide ${index + 1} has the wrong role.`);
        const result = { role } as MemeSlide;
        for (const field of ['headline', 'body', 'leftLabel', 'rightLabel'] as const) {
            if (typeof slide[field] !== 'string') throw new Error(`Slide ${index + 1} is missing ${field}.`);
            result[field] = stripDashes(slide[field]);
        }
        if (!result.headline || !result.body) throw new Error(`Slide ${index + 1} needs a headline and body.`);
        if (role === 'hook' && !NICHE_WORD.test(result.headline)) {
            throw new Error('The topic headline must name the behaviour: skin picking, hair pulling, nail biting or BFRB. Rewrite the headline.');
        }
        if (role === 'point' && (!result.leftLabel || !result.rightLabel)) throw new Error(`Point ${index} needs both image labels.`);
        if (role !== 'point' && (result.leftLabel || result.rightLabel)) throw new Error('Only points have comparison labels.');
        const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
        // Name the field and the count: a bare "too long" made the model trim the wrong field twice.
        const limits = { headline: 16, body: 45, leftLabel: 12, rightLabel: 12 } as const;
        for (const [field, max] of Object.entries(limits) as Array<[keyof typeof limits, number]>) {
            const count = words(result[field]);
            if (count > max) throw new Error(`Slide ${index + 1} ${field} has ${count} words, the maximum is ${max}. Shorten that field and keep the rest.`);
        }
        return result;
    });
}

const SYSTEM_PROMPT = `Write text for a BFRB Ally meme photo carousel: white slides, big headlines, short useful explanations, and two transparent reaction images per point. Images come later. Output only the text fields, never image prompts.

WHO THIS IS FOR: people who pick their skin (dermatillomania), pull their hair (trichotillomania) or bite their nails. These are body-focused repetitive behaviours, BFRBs. Most of the audience does it half-automatically: in front of the mirror, in bed, while scrolling, at red lights, during calls. Many only learned recently that it has a name, and most carry a lot of quiet shame about it. The account is new, so every post has to make sense to someone who has never seen it before.

SHARES FIRST. The goal of every post is that the viewer sends it to someone: her friend who also picks with "this is literally you", her sister, her partner with "this is me", a group chat with "😭". A share puts the post in front of a second person, which is how this account grows. So the topic is simple, relatable and gen-z, about moments everyone who picks, pulls or bites has lived: a night in bed, the bathroom mirror, scrolling, school or work, a date, family, summer and hiding it, a normal day. Humor and warmth come first, the cat is the viewer's own hands having other plans, and the bodies still give something small and useful. The humour is always with the viewer, never at them.

THE TWO-SECOND TEST: the hook is understood in two seconds while scrolling. Everyday words a 16-year-old uses, about 6 to 10 words, one simple idea. No constructions, no metaphors, no clinical words, no clever wordplay that needs a second read.
- PASSES: "5 things every skin picker does but never talks about", "5 things your friend who picks wants you to know", "5 skin picking habits people think are just nerves", "5 hair pulling thoughts at 2am that make zero sense", "5 tiny things that make a skin picker feel less alone", "5 things to say when someone tells you to just stop picking".
- FAILS: "5 places skin picking waits for you" (needs decoding), "5 sensory mismatches behind focused picking" (clinical, nobody sends it).
These examples show the level; never copy them word for word.

THE SHARE TEST, run on every candidate topic before choosing: would she send this to a friend, a sister, a partner or a group chat, or tag someone under it? If the answer is "she would only save it for herself", pick another topic. Topics that name a person to send it to ("your friend who picks", "skin pickers", "your partner") or a moment everyone has had (2am in bed, the mirror, a date, mom saying "stop picking") share best.

CREATIVE TOPIC DISCOVERY: invent the topic yourself inside the assigned territory and promise. Brainstorm ten, run the two-second test and the share test, keep the one that is simplest and most sendable. Optional user direction guides this. Recent topics are an exclusion list: avoid their angle, not merely their wording.

STOCK CLICHES, never the whole topic: a "what is dermatillomania" explainer, awareness-month facts, "it's not just a bad habit" on its own. They may appear as one item inside a broader topic, never as the topic itself.

TERRITORY: one territory is assigned to this post in the user message; build the topic inside it. The examples describe it; find your own five items.

PROMISE: one promise is assigned in the user message, and it is not negotiable. The territory decides what the post is ABOUT; the promise decides what the viewer GETS:
- THIS IS SO ME: pure recognition, the "how do you know that" feeling. Written so she tags her friend who also picks or sends it with "me".
- AWWW: the soft, warm side. The tiny things that make a picking day easier, a partner or friend who is kind about it, being gentle with yourself, the cute rituals that help. Written so she sends it with "🥺" or "this is us". The cat is cute and loving here, nothing sad. Still one small useful idea per body.
- SOMETHING TO SEND: written so the viewer can hand it to someone who keeps saying "just stop". The hook makes that obvious: "5 things your friend who picks wants you to know", "5 skin picking things that sound like excuses and aren't". Address the viewer, never the other person.
- NOT A WILLPOWER PROBLEM: things read as gross, lazy or "just stop it" that are how BFRBs work. Lifts self-blame.
- A SCRIPT: actual sentences to say in a named situation: when someone comments on your skin or hair, when mom says "stop picking", when you tell a partner, or to yourself at the mirror. The five headlines are short labels for the situation; the sentence belongs in the body. The two image captions are what you would have said versus what you say now.
- SOMETHING FOR YOUR HANDS: five things to do with your hands instead, in a named situation, each doable in a minute, free, tonight. The hook says what it is in a shape of your own ("5 things to do with your hands instead of picking"). Each headline names the move in plain words, the body says exactly what to do and one plain sentence on why it helps. Use the competing responses, barriers and sensation substitutes from the knowledge base below. The captions are before versus after.

EVERY promise is self-directed: the viewer who picks, pulls or bites recognises herself in the cat. The post is never written about someone else who picks, and the person who picks is never the punchline. Sendable posts are still told from her side ("5 things your friend who picks wants you to know"), so she is the one who gets to send it.

HOOK SELECTION RULES:
- Number 5 + one simple, relatable situation + a plain stake. Two-second test passed.
- EVERY topic headline MUST name the behaviour with the standalone words skin picking, hair pulling, nail biting, picker or BFRB, as part of its grammar. "5 things every skin picker does but never talks about" works; "5 things you do but never talk about" does not.
- The headline NEVER names the character (no "picker cat", no "cat", no mascot). The subtitle in brackets already introduces it.
- Skin picking is the widest audience, so it leads most posts. Hair pulling or nail biting can lead a post now and then, or appear alongside.
- Up to two short words may be capitalized for emphasis.
- Before selecting: does it pass the two-second test and the share test? Can all five items be shown with cat expressions and everyday props? If not, choose another.

SAFETY AND TONE, non-negotiable:
- Never describe skin, wounds, blood, scabs, hair roots or damage in any detail. No gross-out humour, no before/after, no appearance shaming. The joke is the situation, never the body.
- Never tell people to "just stop", never frame it as a bad habit someone chooses, never mention streaks, relapse counts or days clean.
- Never suggest punishing substitutes: no snapping rubber bands, no bitter nail polish as punishment, no pain as a deterrent, no hiding in shame. Covering spots with a plaster or wearing gloves as a gentle barrier is fine.
- No cure claims, no medical mechanisms, no guaranteed outcomes, no invented statistics, no fabricated therapist endorsements or personal testimonials. Do not invent a human narrator's diagnosis or history.

BFRB KNOWLEDGE BASE. The useful part of every body comes from these mechanisms, named in plain words, with an action concrete enough to do tonight (a count, a duration, a place, an object). In a recognition or awww post the headline is the moment she recognises and the body adds one small tip from here. A tip that would help with any kind of stress, like drinking water, going for a walk or putting a podcast on, is not a BFRB tip and does not count.
1. Awareness first (habit reversal training, the best studied approach for BFRBs). Most episodes start before you notice. Early warning signs worth naming: a hand drifting to the face or hair, fingertips scanning skin for bumps, running fingers through hair looking for a "wrong" strand, going still and quiet in front of a mirror, losing track of time. Noticing earlier is progress even if the episode still happens.
2. Two ways it happens. Automatic: hands wander while attention is elsewhere (scrolling, reading, driving, TV, calls). Focused: a deliberate urge to fix, smooth or even something out, often at the mirror, often with tension beforehand and relief after. Automatic episodes need barriers and awareness; focused ones need urge surfing and a replacement.
3. Competing responses. A movement that makes picking, pulling or biting physically impossible, held until the urge drops, usually about a minute. These are the exact ones taught in BFRB Ally, use their wording:
   fists, 60 seconds: curl both hands into loose fists and hold for a slow count of 60.
   sit on your hands: slide both hands under your thighs.
   squeeze a pebble: squeeze a stone, a mug, anything cool and solid.
   arms down, step back: drop your arms, one step back from the mirror, one breath.
   press your fingertips: fingertips of both hands together, firm, for ten slow breaths.
   palms on thighs: both palms flat on your thighs, press down gently.
   fold your arms: cross your arms and tuck your hands against your sides.
   pocket anchor: hands in your pockets, pressed flat against your legs.
   grip a pen: hold a pen along its length, thumb pressing the middle.
   texture swap: run your fingers over a sleeve, a blanket, a different texture.
   lotion ritual: slowly work lotion into both hands.
   cold water on wrists: wrists under cold water for thirty seconds.
   clench and release: squeeze both fists for five seconds, release slowly, five times.
   hands behind your head: interlace your fingers behind your head and lean back.
   count four breaths: one hand on your chest, one on your belly, four slow counted breaths.
   A competing response is not a punishment and not a distraction app; it gives the hands a job for the length of one urge. Placing it where it happens (by the mirror, the bed, the desk) matters more than knowing it.
4. Triggers come in five kinds, useful for sorting a list: senses (a bump you can feel, a split end, a rough cuticle, bright light), thoughts ("it has to be even", "just this one"), feelings (bored, anxious, understimulated, tense, tired), movement habits (hand resting on the chin, twirling hair, nails near the mouth), and places (bathroom mirror, bed, car, desk, sofa).
5. Barriers that make the behaviour slower, not impossible: gloves or finger plasters in the evening, a plaster over a spot, a hat, bandana or tight braid for hair pulling, nails kept short and filed smooth so there is nothing to catch, a magnifying mirror in a drawer, tweezers out of the bathroom, dimmer bathroom light at night, the car visor flipped up.
6. Matching the sensation. Many people pick or pull for a specific feeling. A substitute that gives a similar feeling works better than a random fidget: a textured or spiky fidget ring, a smooth stone, a fabric with a seam, a soft brush over the fingertips, peeling dried glue or a sticker, rolling a hair tie.
7. Urge surfing. An urge rises, peaks and falls, often within a few minutes, if you do not act on it. Name it, notice where you feel it, breathe, wait, and keep your hands in a competing response while it passes.
8. Tracking. A quick note of when, where and what you felt shows a pattern within a week or two, and the pattern tells you where to put the barrier.
9. Repair. Shame after an episode makes the next one more likely. What helps in the ten minutes after: leave the room, gentle care for the skin or scalp without inspecting it further, one kind sentence you would say to a friend, then the next ordinary task. A slip is information about the trigger, not a reset to zero.
Do not attach numbers, percentages or strength claims to any of this ("doubles", "the most reliable", "works every time"). No body mechanics either, such as pores opening, skin getting slippery or how long an episode lasts; the one timing you may state is that an urge usually drops within a minute or a few minutes. Say what to do and why it helps, plainly.

NO REPEATS: each of the five points uses a different move, barrier or substitute. Naming the same one twice (for example stepping back from the mirror in two points, or lotion as both a texture and a ritual) reads as padding. Five points means five distinct things to try.

VALUE CHECK before returning: does each body give one small thing a viewer who picks or pulls could do tonight without further explanation, specific to BFRBs? If a point fails, fix its body. The headline carries the recognition, the body the value; the two labels stay a short, funny contrast of the same situation.

PUNCTUATION: never use an em dash or en dash in any field. No — and no – characters anywhere. Write two sentences, or use a comma.

Voice: plain conversational English, lowercase-friendly, useful and specific. No therapy lecture, motivational slogans, forced metaphors or clinical shorthand such as nervous system, dopamine or regulation. Describe the observable moment instead. Avoid universal claims like always or every time. The humour belongs mainly in the two brief image labels. The right-hand character can still be struggling; progress is not instant calm.

Structure: exactly SEVEN slides, in order:
1. role hook: headline beginning with 5, naming the behaviour as above, preferably 6-11 words and at most 14. Body is a short parenthetical subtitle using the chosen character theme. For the default character, use exactly (explained by picker cat). Keep the character name lowercase. Both labels empty.
2-6. role point: numbered headline naming one concrete moment, object or action, preferably 2-6 words, up to 14 words; body 20-38 words (count them, the hard limit is 45) connecting it to the promised stake with a practical, gentle alternative where useful. leftLabel and rightLabel, each 2-10 words, contrast the two situations visually, for example "magnifying mirror at 1am" versus "mirror light off, bed". No image descriptions. Five different items that all belong to the cover's category. If the cover promises helpful things, all five must actually be helpful.
7. role cta: casual headline connecting practice to the topic; brief body naming BFRB Ally once and ONE real feature that fulfils the headline. Real features only: a five-minute urge surfing timer for riding out an urge, a two-tap log without judgment that shows when and where it happens, short guided repair sessions for after an episode, guided paths with competing responses for your hands, Trance Breaker check-ins before your usual risky time, or an anonymous Wave Buddy. No invented features, prices, endorsements or promises. Both labels empty. The app appears only here.

Example of concrete slide writing, not a mandatory topic:
headline: 1. The magnifying mirror
body: A close, bright mirror turns a quick look into twenty minutes. Put it in a drawer, or keep the bathroom light dimmer after dark.
leftLabel: just checking one spot
rightLabel: mirror lives in the drawer now

TITLE (typed into TikTok as the post text): MAXIMUM 7 WORDS, a complete phrase, lowercase, in the account's voice, specific to THIS carousel. Never a generic label, never a mascot reference, no hashtags, no emojis.

HASHTAGS: exactly 5, lowercase, no spaces inside a tag. Mix broad niche tags (skinpicking, dermatillomania, trichotillomania, bfrb, nailbiting) with two that fit this topic. No banned or spammy tags, no branded app tag.

DESCRIPTION (published in front of the hashtags, not shown on any slide):
EXACTLY two sentences, lowercase, first person, in the same voice as the slides. The poster talking under her own post, not a description of it.
Banned openings: "this post is about", "here are", "it's for anyone who", "a look at".
No emojis, no hashtags, no links, no questions, no call to action, no app mention, no mascot reference.
Good: "the bathroom mirror and i are on a break. turns out the light was doing half the work."
Bad: "This post is about skin picking triggers. It's for anyone who struggles with picking."

Return JSON {"slides":[{"role":"hook","headline":"...","body":"...","leftLabel":"","rightLabel":""}, ...],
"title":"...", "hashtags":["...", 5 of them], "description":"..."} with no markdown.`;

// Drawn server-side for the same reason as in the DBT flow: a model asked to rotate its own
// choices falls back to the default promise.
// Territories are broad, shareable moments everyone who picks, pulls or bites has lived, the
// same shift as the DBT meme flow (2026-10): narrow axes such as "a category of thing" or "a
// small repeated decision" gave hooks that needed decoding ("5 places skin picking waits for
// you") and that people save for themselves instead of sending to someone.
export const BFRB_AXES = [
    'nights: in bed, the minute before sleep, 2am scrolling, the brain getting loud at night',
    'the bathroom mirror: the "just checking one spot" moment, bright light, losing twenty minutes',
    'hands on autopilot: scrolling, shows, studying, calls, red lights, the moments you only notice afterwards',
    'school and work: classes, meetings, exams, the desk, hiding it in public',
    'love and dating: first dates, a partner noticing, hiding your hands or hair, being loved with it',
    'friends and family: mom saying "stop picking", the friend who also picks, family dinners, people who don\'t get it',
    'summer and hiding it: shorts, swimsuits, sleeves, makeup, hats, photos, the effort of covering up',
    'this is just BFRB: habits people think are just nerves or a quirk, things nobody knew were picking or pulling',
];
export const BFRB_PROMISES = [
    'THIS IS SO ME', 'AWWW', 'SOMETHING TO SEND',
    'NOT A WILLPOWER PROBLEM', 'A SCRIPT', 'SOMETHING FOR YOUR HANDS',
];
// Some pairings fight each other, so those promises draw from a subset of the territories.
const AXES_FOR_PROMISE: Record<string, number[]> = {
    // Hands need a moment they wander in.
    'SOMETHING FOR YOUR HANDS': [0, 1, 2, 3],
    // A script needs someone to say something to (or the mirror).
    'A SCRIPT': [1, 3, 4, 5, 6],
    // Awww needs warmth to work with.
    'AWWW': [0, 4, 5, 6],
};

// The PASSES examples in the prompt, kept in sync so a copied example is sent back.
const PROMPT_EXAMPLE_HOOKS = [
    '5 things every skin picker does but never talks about', '5 things your friend who picks wants you to know',
    '5 skin picking habits people think are just nerves', '5 hair pulling thoughts at 2am that make zero sense',
    '5 tiny things that make a skin picker feel less alone', '5 things to say when someone tells you to just stop picking',
];

// A shuffled bag instead of a plain random draw: in testing, two of three posts in a row drew the
// same promise and came out as near-identical topics. Every promise is used once before any repeats.
let promiseBag: string[] = [];
function nextPromise() {
    if (!promiseBag.length) promiseBag = [...BFRB_PROMISES].sort(() => Math.random() - 0.5);
    return promiseBag.pop()!;
}

// The same for territories (see common/draw_bag.ts): a plain random draw gave "school and work"
// twice in the first four posts of a batch, and a third post drifted there on its own.
const nextAxis = drawBag(BFRB_AXES);

const HASHTAG_FALLBACKS = ['#skinpicking', '#dermatillomania', '#bfrb', '#trichotillomania', '#skinpickingdisorder'];
function buildBfrbHashtags(raw: unknown): string[] {
    const list = Array.isArray(raw) ? raw : String(raw ?? '').split(/[\s,]+/);
    const tags: string[] = [];
    for (const entry of [...list, ...HASHTAG_FALLBACKS]) {
        const tag = String(entry ?? '').toLowerCase().replace(/^#*/, '#').replace(/[^#a-z0-9_]/g, '');
        if (tag.length >= 3 && !tags.includes(tag)) tags.push(tag);
        if (tags.length === 5) break;
    }
    return tags;
}

// The app line for a post without the closing app slide (see dbt/meme_cta.ts).
const NATIVE_CTA = {
    app: 'BFRB Ally',
    pattern: /bfrb\s?ally/i,
    features: 'a five-minute urge surfing timer for riding out an urge, a two-tap log without judgment that shows when and where it happens, short guided repair sessions for after an episode, guided paths with competing responses for your hands, Trance Breaker check-ins before your usual risky time, or an anonymous Wave Buddy.',
    example: 'Start the five-minute urge surfing timer in BFRB Ally and give your hands the stress ball until it runs out.',
};

export async function generateBfrbMemeSlideshow(params: { topic?: string; theme?: string; notes?: string; previousTopics?: string[]; model?: string; axis?: string; promise?: string; cta?: string; effort?: 'low' | 'medium' | 'high'; ANTHROPIC_API_KEY: string }) {
    const ctaMode = memeCtaMode(params.cta);
    const native = { ...NATIVE_CTA, point: pickNativePoint() };
    const system = applyCtaMode(SYSTEM_PROMPT, ctaMode, native);
    const count = slideCountWord(ctaMode);
    // The system prompt is identical for every post with the same CTA mode, so it is cached:
    // within five minutes (a batch run, a retry) it is read back at a tenth of the input price.
    const cachedSystem = [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }];
    const model = ['claude-sonnet-5-5', 'claude-fable-5', 'claude-opus-5', 'claude-opus-4-8', 'claude-sonnet-4-6'].includes(params.model || '') ? params.model! : 'claude-sonnet-5-5';
    // Sonnet 5.5 thinks before it answers, so it needs room beyond the ~4000 tokens of copy, and
    // a declined request is finished by a fallback model.
    const sonnet55 = model === 'claude-sonnet-5-5';
    // Medium effort measured at a quarter of high's output tokens (891 vs 3519 on average over
    // three posts each) with copy of the same standard, so it is the Sonnet 5.5 default.
    const effort = params.effort || (sonnet55 ? 'medium' : undefined);
    const promise = params.promise && BFRB_PROMISES.includes(params.promise) ? params.promise : nextPromise();
    const axis = params.axis && BFRB_AXES.some((a) => a.startsWith(params.axis!)) ? params.axis : nextAxis(AXES_FOR_PROMISE[promise]);
    console.log(`[BFRB Memes] promise: ${promise} · axis: ${axis.split(':')[0]} · cta: ${ctaMode === 'native' ? `native in point ${native.point}` : ctaMode}`);
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: JSON.stringify({
        direction: [params.topic?.trim(), params.notes?.trim()].filter(Boolean).join('\n'),
        task: `Invent a simple, shareable topic inside the assigned territory and promise, then write the complete ${count}-slide carousel.`,
        assignedTerritory: axis,
        assignedPromise: promise,
        doNotDrift: 'The territory and promise are assigned for this post. Build the topic inside them rather than choosing your own. Keep the setting of the territory: do not move the post to school, work, bed or the mirror unless the territory is about that place, and never reuse the setting of a recent topic below.',
        recentTopicsToAvoid: (params.previousTopics || []).slice(-50),
        characterTheme: params.theme?.trim() || 'picker cat',
        language: 'English',
    }) }];
    for (let attempt = 0; attempt < 2; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(150000),
            headers: { 'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', ...(sonnet55 ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}) },
            body: JSON.stringify({ model, max_tokens: sonnet55 ? 16000 : 4000, system: cachedSystem, messages, ...(sonnet55 ? { fallbacks: 'default' } : {}), ...(effort ? { output_config: { effort } } : {}) }),
        });
        if (!response.ok) throw new Error(`Text provider returned ${response.status}. Please retry.`);
        const data = await response.json() as any;
        logClaudeUsage('BFRB memes · copy', data, attempt);
        const raw = (data.content || []).filter((block: any) => block.type === 'text').map((block: any) => block.text).join('\n');
        try {
            let parsed: unknown;
            try { parsed = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')); }
            catch { throw new Error('The response was not valid JSON. Return only the JSON object.'); }
            const slides = validateBfrbSlides(parsed, ctaMode);
            if (ctaMode === 'native') checkNativeMention(slides, native);
            if (ctaMode === 'none') checkNoMention(slides, native);
            const repeated = findRepeatedMove(slides);
            if (repeated) throw new Error(`${repeated} appears in more than one point. Give each point a different move and rewrite the repeats.`);
            const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
            // The prompt's example hooks show the level of simplicity; the BPD flow got one back word for word.
            if (PROMPT_EXAMPLE_HOOKS.some((example) => normalize(example) === normalize(slides[0]!.headline))) {
                throw new Error('The hook copies an example from the instructions word for word. Write your own hook at the same level of simplicity.');
            }
            if ((params.previousTopics || []).some((topic) => normalize(topic) === normalize(slides[0]!.headline))) {
                throw new Error(`The topic repeats a recent post. Choose a different subject and rewrite all ${count} slides.`);
            }
            const meta = parsed as { title?: unknown; hashtags?: unknown; description?: unknown };
            // The shared title builder cuts anything over eight words and can leave a stub like
            // "what to do", so an overlong title is sent back instead of trimmed.
            const titleWords = String(meta?.title ?? '').split(/\s+/).filter(Boolean).length;
            if (titleWords > 8) throw new Error(`The title has ${titleWords} words. Write a complete title of at most 7 words.`);
            return {
                slides,
                title: buildTitle(meta?.title, [{ text: slides[0]!.headline }]),
                hashtags: buildBfrbHashtags(meta?.hashtags),
                description: buildDescription(meta?.description),
            };
        } catch (error) {
            if (attempt === 1) throw new Error(`Generation failed twice. Last reason: ${error instanceof Error ? error.message : String(error)}`);
            messages.push({ role: 'assistant', content: raw }, { role: 'user', content: `Fix the JSON and structure: ${String(error)}. Return all ${count} slides.` });
        }
    }
    throw new Error('Generation failed.');
}
