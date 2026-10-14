import { buildDescription, buildHashtags, buildTitle } from './ss_slideshow';
import { logClaudeUsage } from '../../claude_usage';
import { applyCtaMode, checkNativeMention, checkNoMention, memeCtaMode, pickNativePoint, roleAt, slideCount, slideCountWord, structureError, type MemeCtaMode } from './meme_cta';
import { drawBag } from '../../common/draw_bag';

export type MemeSlide = { role: 'hook' | 'point' | 'cta'; headline: string; body: string; leftLabel: string; rightLabel: string };

// Dashes joining clauses are the loudest AI tell in this format. The prompt bans them; this
// rewrites the stragglers so a single stray dash never costs a whole regeneration.
export function stripDashes(text: string) {
    return text.replace(/\s*[–—]\s*/g, ', ').replace(/,\s*([,.!?])/g, '$1').replace(/\s+,/g, ',').trim();
}
export function validateMemeSlides(value: unknown, mode: MemeCtaMode = 'slide'): MemeSlide[] {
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
        if (role === 'hook' && !/\b(?:bpd|dbt)\b/i.test(result.headline)) {
            throw new Error('The topic headline must include the word BPD or DBT. Keep the hook style and rewrite the headline.');
        }
        if (role === 'point' && (!result.leftLabel || !result.rightLabel)) throw new Error(`Point ${index} needs both image labels.`);
        if (role !== 'point' && (result.leftLabel || result.rightLabel)) throw new Error('Only points have comparison labels.');
        const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
        if (words(result.headline) > 16 || words(result.body) > 45 || words(result.leftLabel) > 12 || words(result.rightLabel) > 12) {
            throw new Error(`Slide ${index + 1} is too long for the format.`);
        }

        return result;
    });
}

const SYSTEM_PROMPT = `Write text for a DBT-Mind meme photo carousel: white slides, big headlines, short useful explanations, and two transparent reaction images per point. Images come later. Output only the text fields, never image prompts.

SHARES FIRST. The goal of every post is that the viewer sends it to someone: her best friend with "this is literally you", her partner with "this is us", her group chat with "😭". A share puts the post in front of a second person, which is how this account grows. So the topic is simple, relatable and gen-z, about moments everyone with BPD has lived: having a crush, being in love, a fight, friends, nights, family, a normal day. Humor and warmth come first, and the bodies still give something small and useful.

THE TWO-SECOND TEST: the hook is understood in two seconds while scrolling. Everyday words a 16-year-old uses, about 6 to 10 words, one simple idea. No constructions, no metaphors, no "hidden costs", no "replays", no "receipts", no clever wordplay that needs a second read.
- PASSES: "5 things BPD girls do when they really like someone", "5 things your BPD friend wants you to know but won't say", "5 BPD habits everyone thinks are just your personality", "5 things BPD makes you do after a fight", "5 BPD thoughts at 3am that make zero sense in the morning", "5 tiny things that make a BPD girl feel safe in love".
- FAILS: "5 hidden costs that make one coffee a full bpd workday" (needs decoding), "5 bpd replays to send whoever says just let it go" (complicated, unclear who it is for).
These examples show the level; never copy them word for word.

THE SHARE TEST, run on every candidate topic before choosing: would she send this to a friend, a partner or a group chat, or tag someone under it? If the answer is "she would only save it for herself", pick another topic. Topics that name a person to send it to ("your BPD friend", "your partner", "BPD girls") or a situation everyone has had (crush, fight, 3am, family dinner) share best.

CREATIVE TOPIC DISCOVERY: invent the topic yourself inside the assigned territory and promise. Brainstorm ten, run the two-second test and the share test, keep the one that is simplest and most sendable. Optional user direction guides this. Recent topics are an exclusion list: avoid their angle, not merely their wording.

STOCK CLICHES, never the whole topic (every BPD account has run them as their own post): the dry text, double texting, the favorite person, "emotions from 0 to 100", "i'm fine" when you are not, "BPD is not manipulation", a generic splitting explainer. They may appear as one item inside a broader topic, never as the topic itself.

TERRITORY: one territory is assigned to this post in the user message; build the topic inside it. The examples describe it; find your own five items. The assigned territory will be one of these:
- crushes and dating: liking someone fast, the talking stage, first dates, overthinking every message
- in love (the awww side): how much love BPD gives, the tiny things that make you feel safe, being the most loyal partner, the sweet side of loving hard
- after a fight: the hours after an argument, making up, needing reassurance, saying sorry
- friendships: the best friend who gets it, group chats, being the friend who remembers everything
- nights: 3am thoughts, not being able to sleep, the brain getting loud at night, the comfort routine
- family: parents, siblings, holidays, being the "sensitive one" at home
- everyday life: school, work, plans, a normal day with BPD, the small daily wins
- this is just BPD: habits people think are just your personality, things nobody knew were BPD

PROMISE: one promise is assigned to this post in the user message, and it is not negotiable. The territory decides what the post is ABOUT; the promise decides what the viewer GETS:
- THIS IS SO ME: pure recognition, the "how do you know that" feeling. Written so she tags her best friend or sends it with "me".
- AWWW: the soft, warm, sweet side. What BPD love looks like at its best, the tiny things that make her feel loved or safe, the cute habits of a person who loves hard. Written so she sends it to her partner or friend with "this is us" or "🥺". The cat is cute and loving here, nothing sad. Still one small useful idea per body (what helps, what to say, what to ask for).
- SOMETHING TO SEND: written so the viewer can hand it to a person who does not get it. The hook makes that obvious: "5 things your BPD friend wants you to know but won't say", "5 BPD things that sound like excuses and aren't". Address the viewer, never the other person.
- NOT A CHARACTER FLAW: things read as laziness, drama or "too much" that are BPD. Lifts self-blame.
- A SCRIPT: actual sentences to say in a named situation. The five headlines are short labels for the situation; the sentence belongs in the body. The two image captions are what you would have said versus what you say now.
- A HACK: five small, weird, physical moves, each doable in a minute, free, tonight. The hook says the word "hacks" in a shape of your own. Each headline names the move in plain words, the body says exactly what to do and one plain sentence on why it helps, 30 words at most. The captions are before versus after. Ice cubes, cold water, 5-4-3-2-1, box breathing, journaling, "take a walk" and "drink water" are what every account posts, so they are out. Never credit a therapist or any professional; the cat simply does it.

EVERY promise is self-directed: the viewer with BPD recognises herself in the cat. The post is never written for someone else about a person with BPD, and the person with BPD is never the punchline. Sendable posts are still told from her side ("5 things your BPD friend wants you to know"), so she is the one who gets to send it.

Whatever the promise, the hook carries the standalone word BPD (or DBT) as part of its grammar: "5 things BPD girls do when they really like someone" works, "5 things girls do when they like someone" does not.

HOOK SELECTION RULES:
- Number 5 + one simple, relatable situation + a plain stake. Two-second test passed.
- The headline NEVER names the character (no "BPD cat", no "cat", no mascot). The subtitle in brackets already introduces it. Write it about "you", "your BPD", "BPD girls" or "your BPD friend".
- No vague self-improvement slogans, no promises to cure BPD, no therapy concepts the viewer has to care about first ("5 truths about radical acceptance" is out).
- Up to two short words may be capitalized for emphasis.
- Before selecting: does it pass the two-second test and the share test? Can all five items be shown with recognisable cat expressions? If not, choose another.

Ground the value in what the viewer can actually do the next time it happens. Avoid abstract identity, recovery milestones, acceptance lessons, or therapy homework. Nothing from the OVERUSED list. No villain framing: the other people in these situations are not the bad guys, and neither is the viewer. Never imply ordinary experiences diagnose BPD or are unique to BPD. No cure claims, medical mechanisms, guaranteed outcomes, dangerous hacks, fabricated therapist endorsements or invented personal testimonials.

PUNCTUATION: never use an em dash or en dash in any field. No — and no – characters anywhere, not as an aside, not as a pause, not to join clauses. Write two sentences, or use a comma. Dashes in the middle of a sentence are the clearest sign a machine wrote the text.

Voice: plain conversational English, useful and specific. No therapy lecture, motivational slogans, forced metaphors, or theatrical precision. Avoid clinical shorthand such as distorted thoughts, nervous system, dysregulation, cortisol, or emotional hijacking. Describe the observable experience instead. Avoid universal claims like always, every time, or proof that something works. The humor belongs mainly in the two brief image labels. The right-hand character can still be upset. Do not portray distress as moral failure or DBT as instant serenity. Never use jokes about blowing up, being dangerous, or causing relationship damage. Do not invent a human narrator's diagnosis, therapy history, or app experience.

Structure: exactly SEVEN slides, in order:
1. role hook: headline beginning with 5, containing the standalone word BPD or DBT, preferably 6–11 words and at most 14. Follow the hook rules above. Body is a short parenthetical subtitle using the chosen character theme. For the default character, use exactly (explained by bpd cat) in English, or (erklärt von bpd cat) in German. Keep the character name bpd cat lowercase. Both labels empty.
2–6. role point: numbered headline naming one concrete habit, item, or action, preferably 2–6 words, up to 14 words; body 20–40 words connecting that ordinary behavior to the promised emotional stake with a practical alternative where useful. leftLabel and rightLabel, each 2–10 words, contrast the habits or situations visually. These can be "one more video" versus "phone on the charger"; they do NOT have to be a mistaken belief versus a therapy reframe. No image descriptions. Five different items that belong to the cover's category. If the cover says evening habits, every point must be an evening habit. If it promises helpful habits, all five must actually be helpful actions, not a list of problems.
7. role cta: casual headline connecting practice to the topic; brief body naming DBT-Mind once and ONE real feature (step-by-step DBT skills library, journaling, guided breathwork, or chain analysis). The feature must fulfill the headline: use journaling for recording progress, the skills library for following instructions. No invented features, prices, endorsements, personal usage claims, or promises. Both labels empty. The app appears only here.

Example of concrete slide writing, not a mandatory topic:
headline: 1. Defending them to your friends
body: They went cold for a week, sent one sweet message, and now you are explaining why it was fine. Write down what happened while it is happening, so the nice message does not erase it.
leftLabel: he's actually so sweet
rightLabel: reading my own notes
The action should be understandable before the body is read. Let the cats make it funny. Do not turn the explanation into a therapy lecture.

TITLE (what gets typed into TikTok when the post goes up): MAXIMUM 8 WORDS, lowercase, in the
account's voice, specific to THIS carousel. Never a generic label like "bpd things", never a
character or mascot reference, no hashtags, no emojis.

HASHTAGS: exactly 5, lowercase, no spaces inside a tag. Mix broad niche tags with two that fit
this specific topic. No banned or spammy tags, no branded app tag.

DESCRIPTION (published in front of the hashtags, not shown on any slide):
EXACTLY two sentences, lowercase, first person, in the same voice as the slides. This is the
poster talking under her own post, not a description of it: a summary announces and targets,
a caption just says one more true sentence to people who can already see the post.
Banned openings: "this post is about", "here are", "it's for anyone who", "a look at".
No emojis, no hashtags, no links, no questions, no call to action, no app mention, no mascot
or character reference. Not a teaser or a cliffhanger.
Good: "the laundry chair has been a permanent fixture since march. turns out deciding was the
part that was breaking, not the folding."
Bad: "This post is about ordinary chores that get stuck for bpd reasons. It's for anyone with
a four minute task sitting on the list."
The bad one explains the post to someone already looking at it, in a register no one here
writes in.

Return JSON {"slides":[{"role":"hook","headline":"...","body":"...","leftLabel":"","rightLabel":""}, ...],
"title":"...", "hashtags":["...", 5 of them], "description":"..."} with no markdown.`;

// Assigned by the server rather than chosen by the model. Asking it to pick and then police
// its own variety does not hold: across five runs it fell back to the default promise three
// times and repeated a combination twice, because it can see previous headlines but not which
// axis or promise produced them. A draw here makes the rotation real.
// Territories are broad, shareable situations everyone with BPD has lived (crush, love, fight,
// friends, nights, family). Narrow "caught" angles (evidence keeping, borrowed personality)
// produced hooks too complicated to share: "5 hidden costs that make one coffee a full bpd
// workday". Objects and places stay out: nobody recognises herself in a door.
export const MEME_AXES = [
    'crushes and dating: liking someone fast, the talking stage, first dates, overthinking every message',
    'in love (the awww side): how much love BPD gives, the tiny things that make you feel safe, being the most loyal partner, the sweet side of loving hard',
    'after a fight: the hours after an argument, making up, needing reassurance, saying sorry',
    'friendships: the best friend who gets it, group chats, being the friend who remembers everything',
    'nights: 3am thoughts, not being able to sleep, the brain getting loud at night, the comfort routine',
    'family: parents, siblings, holidays, being the "sensitive one" at home',
    'everyday life: school, work, plans, a normal day with BPD, the small daily wins',
    'this is just BPD: habits people think are just your personality, things nobody knew were BPD',
];
// Every promise here is self-directed: the viewer sees themselves in the cat, which is what
// lets the format be light about something heavy. A partner-facing promise breaks that, because
// the viewer becomes the person who got it wrong and the laugh lands on someone else's
// behaviour. That audience is real and now lives in the slideshow flow's for_partners
// archetype, where the register is earnest and no cat has to carry the joke.
export const MEME_PROMISES = [
    'THIS IS SO ME', 'AWWW', 'SOMETHING TO SEND',
    'NOT A CHARACTER FLAW', 'A SCRIPT', 'A HACK',
];
// Some pairings fight each other, so those promises draw from a subset of the territories.
const AXES_FOR_PROMISE: Record<string, number[]> = {
    // A script needs a moment where something gets said; nights and "this is just BPD" are mostly inner.
    'A SCRIPT': [0, 1, 2, 3, 5, 6],
    // Awww needs warmth to work with: love, crushes, friends, comfort at night.
    'AWWW': [0, 1, 3, 4],
};

// Drawn from shuffled bags, so a batch walks through every territory and promise before any
// repeats (see common/draw_bag.ts).
const nextMemeAxis = drawBag(MEME_AXES);
const nextMemePromise = drawBag(MEME_PROMISES);

// The PASSES examples in the prompt, kept in sync so a copied example is sent back.
const PROMPT_EXAMPLE_HOOKS = [
    '5 things BPD girls do when they really like someone', "5 things your BPD friend wants you to know but won't say",
    '5 BPD habits everyone thinks are just your personality', '5 things BPD makes you do after a fight',
    '5 BPD thoughts at 3am that make zero sense in the morning', '5 tiny things that make a BPD girl feel safe in love',
];

// The app line for a post without the closing app slide (see meme_cta.ts).
const DBT_NATIVE = {
    app: 'DBT-Mind',
    pattern: /dbt[\s-]?mind/i,
    features: 'the step-by-step DBT skills library (for following instructions), journaling (for recording what happened or progress), guided breathwork, or chain analysis (for working out what led to a moment).',
    example: 'Write down what happened while it is still happening, the journal in DBT-Mind is made for exactly this, so one sweet message cannot erase it.',
};

export async function generateMemeSlideshow(params: { topic?: string; theme?: string; notes?: string; previousTopics?: string[]; language?: string; model?: string; axis?: string; promise?: string; cta?: string; effort?: 'low' | 'medium' | 'high'; ANTHROPIC_API_KEY: string }) {
    const ctaMode = memeCtaMode(params.cta);
    const native = { ...DBT_NATIVE, point: pickNativePoint() };
    const system = applyCtaMode(SYSTEM_PROMPT, ctaMode, native);
    const count = slideCountWord(ctaMode);
    // The system prompt is identical for every post with the same CTA mode, so it is cached:
    // within five minutes (a batch run, a retry) it is read back at a tenth of the input price.
    const cachedSystem = [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }];
    const model = ['claude-fable-5', 'claude-opus-5', 'claude-opus-4-8', 'claude-sonnet-4-6', 'claude-sonnet-5-5'].includes(params.model || '') ? params.model! : 'claude-sonnet-5-5';
    // Sonnet 5.5 thinks before it answers (adaptive by default), so it needs room beyond the
    // 4000 tokens the copy itself takes, and a decline is finished by a fallback model.
    const sonnet55 = model === 'claude-sonnet-5-5';
    // Medium effort measured at a quarter of high's output tokens (891 vs 3519 on average over
    // three posts each) with copy of the same standard, so it is the Sonnet 5.5 default.
    const effort = params.effort || (sonnet55 ? 'medium' : undefined);
    const promise = params.promise && MEME_PROMISES.includes(params.promise) ? params.promise : nextMemePromise();
    const axis = params.axis && MEME_AXES.some((a) => a.startsWith(params.axis!)) ? params.axis : nextMemeAxis(AXES_FOR_PROMISE[promise]);
    console.log(`[Meme Slideshow] promise: ${promise} · axis: ${axis.split(':')[0]} · cta: ${ctaMode === 'native' ? `native in point ${native.point}` : ctaMode}`);
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: JSON.stringify({
        direction: [params.topic?.trim(), params.notes?.trim()].filter(Boolean).join('\n'),
        task: `Invent a fresh creative topic inside the assigned territory and promise, then write the complete ${count}-slide carousel.`,
        assignedAxis: axis,
        assignedPromise: promise,
        doNotDrift: 'The territory (assignedAxis) and promise are assigned for this post. Build the topic inside them rather than choosing your own.',
        recentTopicsToAvoid: (params.previousTopics || []).slice(-50),
        characterTheme: !params.theme?.trim() || params.theme.trim().toLowerCase() === 'cats' ? 'bpd cat' : params.theme.trim(),
        language: params.language === 'de' ? 'Native casual German. All visible copy and labels in German, including the subtitle.' : 'English',
    }) }];
    for (let attempt = 0; attempt < 2; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(150000),
            headers: { 'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', ...(sonnet55 ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}) },
            body: JSON.stringify({ model, max_tokens: sonnet55 ? 16000 : 4000, system: cachedSystem, messages, ...(sonnet55 ? { fallbacks: 'default' } : {}), ...(effort ? { output_config: { effort } } : {}) }),
        });
        if (!response.ok) throw new Error(`Text provider returned ${response.status}. Please retry.`);
        const data = await response.json() as any;
        logClaudeUsage('Meme slides · copy', data, attempt);
        const raw = (data.content || []).filter((block: any) => block.type === 'text').map((block: any) => block.text).join('\n');
        try {
            // Parsed separately so a SyntaxError, which can quote the model's own text, never
            // reaches the user. Everything thrown below this point is a message we wrote.
            let parsed: unknown;
            try { parsed = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')); }
            catch { throw new Error('The response was not valid JSON. Return only the JSON object.'); }
            const slides = validateMemeSlides(parsed, ctaMode);
            if (ctaMode === 'native') checkNativeMention(slides, native);
            if (ctaMode === 'none') checkNoMention(slides, native);
            // The bracket subtitle introduces the character, so a headline naming it too reads
            // twice: "5 conversations BPD cat already won (explained by bpd cat)".
            const character = !params.theme?.trim() || params.theme.trim().toLowerCase() === 'cats' ? 'cat' : params.theme.trim().toLowerCase().replace(/s$/, '');
            const headlineWords = slides[0]!.headline.toLowerCase().split(/[^\p{L}\p{N}]+/u).map((word) => word.replace(/s$/, ''));
            if (headlineWords.includes(character)) {
                throw new Error(`The hook headline names the character ("${character}"), but the subtitle already does. Rewrite the headline about "you" or "your BPD" without the character.`);
            }
            if (promise === 'A HACK' && !/\bhacks?\b/i.test(slides[0]!.headline) && params.language !== 'de') {
                throw new Error('This post is assigned the HACK promise, so the hook headline must say "hacks", e.g. "5 weird BPD hacks for when you start leaving first".');
            }
            const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
            // The prompt's example hooks show the level of simplicity; one came back word for word.
            if (PROMPT_EXAMPLE_HOOKS.some((example) => normalize(example) === normalize(slides[0]!.headline))) {
                throw new Error('The hook copies an example from the instructions word for word. Write your own hook at the same level of simplicity.');
            }
            if ((params.previousTopics || []).some((topic) => normalize(topic) === normalize(slides[0]!.headline))) {
                throw new Error(`The topic repeats a recent post. Choose a different subject and rewrite all ${count} slides.`);
            }
            const meta = parsed as { title?: unknown; hashtags?: unknown; description?: unknown };
            return {
                slides,
                title: buildTitle(meta?.title, [{ text: slides[0]!.headline }]),
                hashtags: buildHashtags(meta?.hashtags, params.language === 'de' ? 'de' : 'en'),
                description: buildDescription(meta?.description),
            };
        } catch (error) {
            if (attempt === 1) throw new Error(`Generation failed twice. Last reason: ${error instanceof Error ? error.message : String(error)}`);
            messages.push({ role: 'assistant', content: raw }, { role: 'user', content: `Fix the JSON and structure: ${String(error)}. Return all ${count} slides.` });
        }
    }
    throw new Error('Generation failed.');
}
