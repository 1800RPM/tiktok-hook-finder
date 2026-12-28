// "congrats, a bpd girl loves you" (2026-12-28): the user's own format. Slide 1 congratulates the viewer on one
// situation, slides 2 to 6 are the five silly prizes they get for it, and slide 3 is the app as a prize. The
// prizes come with a small thing to do, so there is something to try tonight and something to answer in the comments.
//
// The photos lead: the Batch tab sends the names of unused photos from the shared pool ("Meme Animals" in the image
// library, scripts/fetch_meme_animals.ts), and a name says what the photo shows. The model picks its photos first and
// writes each prize about what is in its photo, so text and picture belong together and no photo comes twice.
//
// Every one of the 20 topics is its own post, with new prizes every time. The hand-written first versions are in
// research/tiktok/new_formats_2026-12/BPD_LOVE_VARIATIONS.md.
import { extractJsonObject, firstTextBlock } from './ss_slideshow';
import { logClaudeUsage } from '../../claude_usage';

export type CongratsTopic = {
    id: string; cover: string;
    // Who reads it and what the five prizes are about.
    reader: string;
    // 'gift': the reader gets things from her. 'self': the reader has bpd and the prizes are small things to do.
    kind: 'gift' | 'self';
    // What the app slide says. Only things the app really does (APP_FEATURES in couple_story.ts).
    appIdea: string;
    // What the cover should show, so two posts next to each other do not look alike.
    cast?: string[];
};
// In posting order: the groups alternate, so an account never gets three love posts in a row. The one already posted
// on 2026-12-28 comes last.
export const CONGRATS_TOPICS: CongratsTopic[] = [
    { id: 'likes-you-back', cover: 'a bpd girl\nlikes you back', kind: 'gift', cast: ['duck', 'duckling'], appIdea: 'the day they met is in there, with what she wrote that evening', reader: 'someone she has a crush on and who has a crush on her. The prizes are what the first weeks with her are like: how she shows it before anyone has said it.' },
    { id: 'got-out-of-bed', cover: 'you have bpd and\nyou got out of bed', kind: 'self', appIdea: 'one tap on how you feel before anything else, so it is on record that you got up', reader: 'someone with bpd on a slow, heavy morning. The prizes make the next hour smaller and a bit stupid.' },
    { id: 'best-friend', cover: 'a bpd girl made you\nher best friend', kind: 'gift', cast: ['raccoon'], appIdea: 'she writes down the nice things her friend says in there so she can read them again on a bad day', reader: 'her best friend. The prizes are what having her as a friend is like: loyal, funny, notices everything.' },
    { id: 'one-year', cover: 'you made it one year\nwith a bpd girl', kind: 'gift', cast: ['frog'], appIdea: 'she can scroll back to one small day from the first months and read what she wrote', reader: 'the partner she has been with for a year. The prizes are the small things of a shared home and a shared year.' },
    { id: 'said-no', cover: 'you have bpd and\nyou said no today', kind: 'self', cast: ['goat', 'horse', 'alpaca'], appIdea: 'write down what you said and what really happened after, so you can check next time', reader: 'someone with bpd who said no to a plan or a favour today and now feels guilty. The prizes help them keep the no.' },
    { id: 'live-with', cover: 'you live with\na bpd girl', kind: 'gift', cast: ['potato', 'rock', 'vegetables', 'carrot', 'pepper'], appIdea: 'it asks her every evening how she is feeling and she reads the question out loud in the kitchen, so by now the roommate answers it too', reader: 'her roommate. The prizes are what a flat with her is like: small finds in the kitchen, shared evenings.' },
    { id: 'bpd-boy', cover: 'a bpd boy\nloves you', kind: 'gift', cast: ['dog', 'retriever'], appIdea: 'he checks in with himself in there, so the reader hears "rough day but it is not about you" before they start guessing', reader: 'the girlfriend or boyfriend of a bpd boy. The prizes are how he shows it: small, a bit clumsy, very sincere.' },
    { id: 'bad-week', cover: 'you made it through\na bad bpd week', kind: 'self', cast: ['wet', 'muddy', 'towel'], appIdea: 'open the graph and find the day it started going up again', reader: 'someone with bpd at the end of a bad week. The prizes are how to land softly: a clean thing, a good dinner, a small monday.' },
    { id: 'sister', cover: 'you got\na bpd sister', kind: 'gift', cast: ['otters', 'kittens', 'raccoons', 'penguins'], appIdea: 'there is a breathing exercise in there that she does when dinner gets loud, and now somebody else at the table does it too', reader: 'her brother or sister. The prizes are sibling things: stolen clothes, alibis, a language nobody else speaks.' },
    { id: 'made-her-laugh', cover: 'you made a\nbpd girl laugh today', kind: 'gift', cast: ['horse', 'seal', 'laughing', 'grinning'], appIdea: 'she wrote the joke down in there, so on a bad day she can go back and read it', reader: 'anyone who made her laugh today: a friend, a partner, a coworker. The prizes are what happens to that joke afterwards.' },
    { id: 'one-month-dbt', cover: 'you did\none month of dbt', kind: 'self', cast: ['glasses', 'book', 'tie'], appIdea: 'all the skills are in there for when your head goes blank, and it walks you through one step by step', reader: 'someone with bpd who has done dbt for a month. The prizes are using one skill in a slightly silly way each.' },
    { id: 'adopted-online', cover: 'a bpd girl\nadopted you online', kind: 'gift', cast: ['opossum'], appIdea: 'it asks her how she is feeling every day, and her online friend gets the short version of the answer', reader: 'her internet friend, never met in person. The prizes are what being friends through a phone is like: voice notes, time zones, photos of animals.' },
    { id: 'long-distance', cover: 'a bpd girl loves you\nlong distance', kind: 'gift', cast: ['pigeon', 'pigeons'], appIdea: 'she notes small things in there all day so she does not forget to tell them on the phone', reader: 'the partner who lives far away. The prizes are how the two make the distance small.' },
    { id: 'asked-for-help', cover: 'you have bpd and\nyou asked for help', kind: 'self', cast: ['cuddling', 'hugging', 'mother'], appIdea: 'the chat in there is awake at 3am when everyone you would ask is asleep', reader: 'someone with bpd who told somebody they need help. The prizes make asking easier the next time.' },
    { id: 'mom', cover: 'you’re a\nbpd girl’s mom', kind: 'gift', cast: ['hen', 'opossum', 'duck'], appIdea: 'she checks in there before she calls, so she knows if she wants advice or only the voice', reader: 'her mom. The prizes are what a grown daughter does: calls about rice, takes the good scissors, says mom sentences.' },
    { id: 'her-cat', cover: 'a bpd girl\nis your human', kind: 'gift', cast: ['cat', 'kitten'], appIdea: 'on loud nights the cat does the purring and the chat in there does the talking', reader: 'her cat (every photo is a cat). The prizes are what the cat gets out of her: warmth, too many names, too many photos.' },
    { id: 'trusts-you', cover: 'a bpd girl\ntrusts you', kind: 'gift', cast: ['raccoon', 'hedgehog', 'kitten', 'puppy'], appIdea: 'she wrote down in there what they did that one time, so on a bad day she can read that somebody showed up', reader: 'anyone she trusts: a partner, a friend, a sister. The prizes are what you only get once she trusts you: the real laugh, the ugly photos, the last fry, the story she tells nobody.' },
    { id: 'good-day', cover: 'you have bpd and\nyou had a good day', kind: 'self', cast: ['grinning', 'smiling', 'happy', 'sunglasses'], appIdea: 'write down what made today good, so on a bad day you can read that good ones happen too', reader: 'someone with bpd who had a good day today, big or small. The prizes are tiny odd ways to celebrate it and to keep a bit of it for later. Never a warning that it will end.' },
    { id: 'proud-of-you', cover: 'a bpd girl\nis proud of you', kind: 'gift', cast: ['duck', 'crown', 'party', 'dog'], appIdea: 'she wrote the reader’s win down in there the day it happened and gave it a better mood than her own birthday', reader: 'anyone she is proud of: a partner, a friend, a sister, who passed an exam, got a job or finally made that phone call. The prizes are how she celebrates it: too loud, very sincere, tells everyone.' },
    { id: 'loves-you', cover: 'a bpd girl loves you', kind: 'gift', cast: ['cat', 'dog', 'rose', 'flower'], appIdea: 'she saves her good days in there for when it gets rough and they are in most of them', reader: 'her partner. The prizes are how she loves: remembers everything, shows up, takes their side.' },
];
export const CONGRATS_HASHTAGS = ['#bpd', '#bpdtok', '#dbt'];

export type PoolPhoto = { name: string; shows: string; top: number | null; bottom: number | null };
// "orange-cat-driving-a-car__f12-48-55__12345678.jpg": what the photo shows, and where the face sits (percent).
export function readPhotoName(name: string): PoolPhoto {
    const [slug = '', ...rest] = name.replace(/\.[a-z]+$/i, '').split('__');
    const f = rest.map((x) => x.match(/^f(\d+)-(\d+)-(\d+)$/)).find(Boolean);
    return { name, shows: slug.replace(/[-_]+/g, ' ').trim(), top: f ? Number(f[1]) : null, bottom: f ? Number(f[2]) : null };
}
// Slide 3 carries the most (title, sentence, app card), so its photo must have the face out of the way.
const roomy = (p: PoolPhoto) => p.bottom !== null && p.bottom <= 45;

const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const UNSAFE = /\b(self[- ]harm\w*|cut(ting)? (myself|yourself|herself)|blade|razor|suicid\w*|kill\w*|overdos\w*|pills?|medication|meds|hospital\w*|scars?|bleed\w*|starv\w*|drunk|alcohol|wine|beer|weed|die|dead)\b/i;
const AD_VOICE = /\b(download|best app|link in (my |the )?bio|must[- ]have|game[- ]changer|you need (this|it)|check it out|for free|free app|try the app|app store)\b/i;
const CLAIM = /\b(cure[sd]?|heal(s|ed|ing)?|instead of therapy|better than therapy)\b/i;
const STIGMA = /\b(crazy|psycho|toxic|manipulat\w*|obsess\w*|clingy|jealous\w*|split(s|ting)? on|favou?rite person|fp|left on read|double[- ]text\w*|test(s|ed|ing)? you|stalk\w*|rage|meltdown|abandon\w*|too much for|dramatic|unstable|mood swings?|handle her|deal with her|survive[sd]?)\b/i;
const STIFF = /\b(validat\w*|regulat\w*|boundar\w*|coping|cope|journey|nervous system|safe space|self[- ]care|navigate|truly|deeply|reminder that)\b/i;

const FILLER = /\b(random (mon|tues|wednes|thurs|fri|satur|sun)day|(study|walk|shopping|gym|work) buddy|hype (girl|man)|era)\b/i;

const EXAMPLES = {
    gift: `- photo: cat peeking out of a tote bag / "a perfect memory" / "you mentioned a snack one time in march and now it's always in your bag" / box "your job: find out what hers is"
- photo: cat driving a car / "a getaway driver" / "you said 'rough day' and she's already in the car" / box "your job: pick one terrible song"
- photo: cat in a suit / "a lawyer" / "someone called you mid and now she's on exhibit c" / box "anyway go send her a pigeon"
- photo: raccoon with a snack / "one chip" / "she doesn't share food so this is basically a proposal" / box "your job: don't take two"
- app slide: "a fan club" / "she saves her good days in her bpd app (dbt-mind) for when it gets rough and you're in most of them"`,
    self: `- photo: cat with a crown / "a crown" / "put something stupid on your head til the coffee's done and that counts as getting dressed" / box "mine is a colander"
- photo: goat standing upright / "thirty seconds as a statue" / "the guilt gets loud right after, so stand completely still til it's walked past you" / box "goats do this too"
- photo: owl staring / "birdwatching" / "when a feeling shows up say it like you spotted a bird, 'oh look, shame, quite a big one'" / box "shame migrates on sundays"
- photo: muddy dog / "a final whistle" / "tell the worst part in a sports commentator voice and end it with 'and that's full time'" / box "do it for the shower tiles"
- app slide: "proof" / "tap how you feel in your bpd app (dbt-mind) before you do anything else and now it's on record that you got up"`,
};

export function buildCongratsPrompt(topic: CongratsTopic, photos: PoolPhoto[], previous: string[]): string {
    const self = topic.kind === 'self', boy = topic.id === 'bpd-boy';
    const [who, whose] = self ? ['the reader', 'your'] : boy ? ['he', 'his'] : ['she', 'her'];
    const castLine = topic.cast?.length ? ` For the cover take one that shows ${topic.cast.join(' or ')} if there is one.` : '';
    return `You write one TikTok photo carousel for people around 19 to 25 on bpdtok. The writer is a girl with bpd who is funny, warm and a bit deadpan. She types it on her phone in lowercase.

THE FORMAT: slide 1 says "congrats, ${topic.cover.replace(/\n/g, ' ')}" and "you get:". Slides 2 to 6 are the five prizes. Every slide is one funny animal or object photo with a little text on it.
THE READER: ${topic.reader}
${self
        ? '"you" is the reader, who has bpd. Each prize is one tiny odd thing they can really do tonight in under five minutes with things that are at home, and the text says how. It has to help a little for a real reason and be silly enough that they tell someone about it. It is a prize, so it feels like a treat or a game, never like a chore or homework, and never advice in a kind voice.'
        : `She sends this to that person, or they find it and feel lucky. "you" is always the reader, "${who}" is the ${boy ? 'boy' : 'girl'} with bpd, who is the good part of the story: attentive, loyal, funny. Never a problem somebody has to put up with.`}

PHOTOS FIRST: pick one photo for the cover and five for the prizes from the list, then write each prize ABOUT what its photo shows. Somebody who sees the photo and reads the prize must get the connection at once: the title names something you can SEE in the photo (the hat, the cart, the roses), or the job the animal is clearly doing there (a cat on the phone is a receptionist). A towel is not a sheet mask and a cat is not a dragon. If the connection needs an explanation, take another photo. Use different animals and different poses.${castLine} The photo of the second prize must be one marked [roomy].

EACH PRIZE HAS:
- "title": the prize, 1 to 4 words: a thing you could hold or a person with a job ("a getaway driver", "the good spoon"). Never something general like "good news", "a rain plan", "a study buddy".
- "body": one flowing sentence, 9 to 20 words, that a real person would type. Its halves are joined with and, but, so, when, now, til or because, and "because" is used at most once in the whole post. NO full stops in it, no "statement. punchline." It has one exact detail (a day, a place, a snack, a number) and the joke is in that detail.
- "box": ${self
        ? 'a deadpan little aside that fits this prize, 3 to 8 words. On the last prize it is one question that is easy and fun to answer in a comment, about something from this post.'
        : `a tiny job for the reader, 3 to 8 words, that fits this prize and can be done today. Two of them start with "your job:", the others are a short deadpan add-on without it ("now find one that looks like her"). On the last prize it starts with "anyway go" and sends them to ${boy ? 'him' : 'her'}.`}

THE SECOND PRIZE IS THE APP, a prize like the others: ${topic.appIdea}. The body calls it "${whose} bpd app (dbt-mind)", word for word, once. Say only what is described here: no praise, no advert, nothing else about what it can do. Instead of a box it has "entries": two short notes the way ${who} wrote them in the app's mood log that day, each with a time (24 hour like 13:05, times that fit what happened, different in every post), a mood from 1 to 10 and a text of 3 to 7 words. They prove what the body says${self ? '' : ', at least one of them is about something nice the reader did that day, something new (no fries, no brownie, no worst joke)'}, and they are the sweetest or funniest thing on the slide.

EXAMPLES OF THE LEVEL (from other posts, never reuse them, not even slightly changed):
${EXAMPLES[topic.kind]}

RULES:
- the readers are mostly american, so american words (band-aid, fries, parking lot). A shop or brand name in at most one prize, and not always the same shop
- each weekday at most once in the whole post, never "a random tuesday"
- every sentence is correct when you read it out loud, with a comma where a person pauses
- all lowercase, no emoji, no dashes as punctuation, no hashtags in the slides
- plain words a 19-year-old uses. no therapy words, no poetry, no life lesson
- nothing about texting panic, jealousy, fights, being left, or ${boy ? 'him' : 'her'} being hard to be with. nothing about self-harm, hospital, medication, alcohol, death
- nothing that sounds like she watches, researches or guards people, and no object with feelings ("the table looked sad")
- safe for everyone: food is only a nice extra and never the whole meal, no holding ice, never "it works" or "the feeling goes away" (at most "can help"), never send them into comment sections
- never the app or "dbt-mind" anywhere but the second prize
- a joke must work without knowing anything else. if a line only sounds random, write a truer one
- "description": one short lowercase line, the funniest leftover thought about one of the prizes, under 12 words, no hashtags, no app

${previous.length ? `ALREADY POSTED PRIZES, do not write these or anything like them:\n${previous.map((p) => `- ${p}`).join('\n')}\n\n` : ''}PHOTOS (number: what it shows):
${photos.map((p, i) => `${i + 1}: ${p.shows}${roomy(p) ? ' [roomy]' : ''}`).join('\n')}

Before you answer, write three versions of each prize in your head and keep the one a friend would screenshot.
Return ONLY this JSON:
{"cover_photo":12,"prizes":[{"photo":3,"title":"","body":"","box":""},{"photo":40,"title":"","body":"","entries":[{"time":"HH:MM","mood":8,"text":""},{"time":"HH:MM","mood":9,"text":""}]},{"photo":5,"title":"","body":"","box":""},{"photo":6,"title":"","body":"","box":""},{"photo":7,"title":"","body":"","box":""}],"description":""}`;
}

const bare = (t: string) => t.toLowerCase().replace(/^(a|an|the|your) /, '');
export function validateCongrats(x: any, topic: CongratsTopic, photos: PoolPhoto[], previous: string[] = []): string[] {
    const out: string[] = [], texts: string[] = [];
    const prizes = Array.isArray(x?.prizes) ? x.prizes : [];
    if (prizes.length !== 5) return ['Return exactly five prizes.'];
    const used = [x.cover_photo, ...prizes.map((p: any) => p?.photo)];
    if (used.some((n) => !Number.isInteger(n) || n < 1 || n > photos.length)) out.push(`Every photo is a number from 1 to ${photos.length}.`);
    else {
        if (new Set(used).size !== used.length) out.push('Every slide needs its own photo, one was used twice.');
        if (!roomy(photos[prizes[1].photo - 1]!)) out.push('The photo of the second prize (the app) must be one marked [roomy].');
    }
    const before = new Set(previous.map((p) => bare(p.split(' / ')[0]!)));
    prizes.forEach((p: any, i: number) => {
        const title = s(p?.title), body = s(p?.body), box = s(p?.box), at = `Prize ${i + 1}`;
        texts.push(title, body, box);
        if (!title || words(title) > 5) out.push(`${at}: the title is 1 to 4 words.`);
        if (before.has(bare(title))) out.push(`${at}: "${title}" was already posted, write another prize.`);
        const max = i === 1 ? 26 : 22;
        if (words(body) < 7 || words(body) > max) out.push(`${at}: the body has ${words(body)} words, it needs 9 to ${max - 2}.`);
        if (/[.!?;:]["'”’]?\s+\S/.test(body)) out.push(`${at}: the body must be one flowing sentence, without a full stop or colon in the middle.`);
        if (i === 1) {
            const entries = Array.isArray(p?.entries) ? p.entries : [];
            if (entries.length !== 2) out.push(`${at}: it needs two entries.`);
            entries.forEach((e: any) => {
                const text = s(e?.text); texts.push(text);
                if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s(e?.time))) out.push(`${at}: an entry time looks like 13:05.`);
                if (!Number.isInteger(e?.mood) || e.mood < 1 || e.mood > 10) out.push(`${at}: an entry mood is a whole number from 1 to 10.`);
                if (words(text) < 2 || words(text) > 9 || text.length > 52) out.push(`${at}: an entry text is 3 to 7 words.`);
            });
        } else {
            if (words(box) < 2 || words(box) > 10) out.push(`${at}: the box is 3 to 8 words.`);
            if (topic.kind === 'gift' && i === 4 && !/^anyway go\b/i.test(box)) out.push(`${at}: the box starts with "anyway go".`);
            if (topic.kind === 'self' && i === 4 && !/\?$/.test(box) && !/^(what|which|who|where)\b/i.test(box)) out.push(`${at}: the last box is a question.`);
        }
        const all = `${title} ${body} ${box}`, names = (all.match(/dbt[- ]?mind/gi) || []).length;
        if (i === 1) { if (!/bpd app \(dbt-mind\)/.test(body) || names !== 1) out.push(`${at}: the body says "bpd app (dbt-mind)" once.`); }
        else if (names || /\bapp\b/i.test(all)) out.push(`${at}: the app is only on the second prize.`);
    });
    const because = texts.join(' ').match(/\bbecause\b/gi)?.length || 0;
    if (because > 2) out.push(`"because" is used ${because} times, keep one.`);
    const description = s(x?.description); texts.push(description);
    if (!description || words(description) > 14 || /#|dbt-?mind/i.test(description)) out.push('The description is one line under 12 words, without hashtags and without the app.');
    for (const t of texts) {
        if (/[–—]| - /.test(t)) out.push(`No dashes as punctuation: "${t}".`);
        if (/[A-Z]/.test(t)) out.push(`All lowercase: "${t}".`);
        if (EMOJI.test(t)) out.push(`No emoji: "${t}".`);
        for (const [re, why] of [[UNSAFE, 'does not belong on these slides'], [AD_VOICE, 'sounds like an advert'], [CLAIM, 'promises healing'], [STIGMA, 'is a bpd stereotype or makes her the problem'], [STIFF, 'is a therapy word'], [FILLER, 'is filler, write something exact']] as const) {
            const hit = t.match(re); if (hit) out.push(`"${hit[0]}" ${why}: "${t}".`);
        }
    }
    return [...new Set(out)];
}

export async function generateCongrats(params: { topicIndex?: number; topic?: string; photos: string[]; previousPrizes?: string[]; model?: string; ANTHROPIC_API_KEY: string }) {
    const n = CONGRATS_TOPICS.length;
    const topic = CONGRATS_TOPICS.find((t) => t.id === params.topic) || CONGRATS_TOPICS[(((Number(params.topicIndex) || 0) % n) + n) % n]!;
    let photos = params.photos.filter((x) => typeof x === 'string' && x.length < 200).slice(0, 160).map(readPhotoName).filter((p) => p.shows);
    // Her cat reads this one, so every photo is a cat.
    if (topic.id === 'her-cat') { const cats = photos.filter((p) => /\b(cat|kitten)s?\b/.test(p.shows)); if (cats.length >= 12) photos = cats; }
    if (photos.length < 12) throw new Error('Not enough photos to choose from.');
    const previous = (params.previousPrizes || []).filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim().slice(0, 180)).slice(-100);
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: 'Write the post now.' }];
    const system = buildCongratsPrompt(topic, photos, previous);
    let parsed: any = null;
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
        logClaudeUsage('Slideshows · congrats', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validateCongrats(candidate, topic, photos, previous) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) { parsed = candidate; break; }
        console.warn(`[Congrats] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Fix every issue and return the full JSON again:\n${failures.map((f) => `- ${f}`).join('\n')}` });
    }
    if (!parsed) throw new Error('Generation failed.');
    return shapeCongrats(topic, parsed, photos);
}

// Straight quotes from the model become the curly ones a phone types.
const curly = (t: string) => t.replace(/(^|[\s(])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(“])'/g, '$1‘').replace(/'/g, '’');
export function shapeCongrats(topic: CongratsTopic, x: any, photos: PoolPhoto[]) {
    const clean = (v: unknown) => curly(s(v).replace(/\.$/, ''));
    return {
        topic: topic.id,
        cover: { title: `congrats,\n${topic.cover}`, body: 'you get:', photo: photos[x.cover_photo - 1]!.name },
        prizes: x.prizes.map((p: any, i: number) => ({
            title: `${i + 1}. ${clean(p.title)}`, body: clean(p.body), photo: photos[p.photo - 1]!.name,
            ...(i === 1 ? { entries: p.entries.map((e: any) => ({ time: s(e.time), mood: e.mood, text: clean(e.text) })) } : { box: clean(p.box) }),
        })),
        // For the account's history: the prize without its number, and its joke.
        prizeNames: x.prizes.map((p: any) => `${s(p.title)} / ${s(p.body)}`),
        title: `congrats, ${topic.cover.replace(/\n/g, ' ')}`,
        description: clean(x.description),
        hashtags: CONGRATS_HASHTAGS,
    };
}
