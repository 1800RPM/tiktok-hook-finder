import { afterEach, expect, test } from 'bun:test';
import { buildProvenHashtags, denseRanges, drawProvenTemplate, generateProvenSlideshow, pickProvenTopic, planFor, PROVEN_TOPICS, validateProven } from './ss_proven';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

const hookText = (id: string) => `${PROVEN_TOPICS.find((t) => t.id === id)!.hook}\n\n(take notes)`;

test('topic ids are unique and every topic has a bracket', () => {
    expect(new Set(PROVEN_TOPICS.map((t) => t.id)).size).toBe(PROVEN_TOPICS.length);
    for (const t of PROVEN_TOPICS) expect(t.brackets.length).toBeGreaterThan(0);
});

test('a topic used in the last few posts sits out of the random draw', () => {
    const recent = PROVEN_TOPICS.slice(0, 8).map((t) => t.id);
    const history = recent.map((id) => hookText(id));
    for (let i = 0; i < 40; i++) expect(recent).not.toContain(pickProvenTopic(history).topic.id);
    // A topic asked for by kind still sits out when it ran recently.
    const solo = PROVEN_TOPICS.filter((t) => t.photo === 'solo').slice(0, 3).map((t) => t.id);
    for (let i = 0; i < 40; i++) expect(solo).not.toContain(pickProvenTopic(solo.map((id) => hookText(id)), undefined, 'solo').topic.id);
});

test('picking a series topic again turns it into the next part', () => {
    const history = [hookText('almost_broke_up'), 'a tip', hookText('almost_broke_up')];
    expect(pickProvenTopic(history, 'almost_broke_up').part).toBe(3);
    // Quizzes repeat verbatim, like the originals.
    expect(pickProvenTopic([hookText('attachment_quiz')], 'attachment_quiz').part).toBe(1);
});

const slide = (headline: string, body: string) => ({ headline, body });
const ASIDE = '*my therapist got me onto dbt-mind, i type the whole thing out in the journal first and half the time i was never even mad lol';
const tip = (situation: string, meaning: string) => `example: ${situation}

what it means: ${meaning}`;
const tips = (appBody: string, caption = 'my bpd made me test him for a whole year') => ({ caption, slides: [
    slide('hook', '(x)'),
    slide('1. send the stupid update', tip('"just saw a dog in rain boots and thought of you."', 'little reminders tell her you think of her when she is not around.')),
    slide('2. answer the same question twice', tip('she asks "are we okay?" at the taco spot. just say "yes, we are okay."', 'she is not looking for a riddle, she is looking for clarity.')),
    slide('3. let her vent first', appBody),
    slide('4. say when you are back', tip('"going to the gym, call you at 8."', 'a gap with an end date is easy, a gap without one is where the story starts.')),
    slide('5. come back first after a fight', tip('"i still love you, i just need an hour." over the group chat noise.', 'the fight feels smaller once she knows the relationship is not on the table.')),
] });
const appTip = (aside = ASIDE) => `${tip('she rants about her boss over her iced coffee order.', 'feeling heard comes before feeling helped.')}

${aside}`;
const plan = { kind: 'tips' as const, count: 5, appIndex: 3, template: 'example_meaning' as const };

test('the app aside must name dbt-mind and the tip slides must not name the diagnosis', () => {
    expect(validateProven(tips(appTip()), [], plan)).toEqual([]);
    expect(validateProven(tips(appTip('*my therapist got me onto journaling, i type the whole thing out first and half the time i was never even mad lol')), [], plan).join(' ')).toContain('dbt-mind');
    expect(validateProven(tips(appTip('*my bpd brain wants to send it now, so i type it into dbt-mind first and wait a bit before i send anything')), [], plan).join(' ')).toContain('bpd');
});

test('the app goes in a last aside paragraph, not inside the tip', () => {
    const inline = tip('i type it into dbt-mind before i answer her.', 'feeling heard comes before feeling helped.');
    expect(validateProven(tips(inline), [], plan).join(' ')).toContain('aside');
});

test('every tip follows the post template and keeps its line breaks', () => {
    const post = tips(appTip());
    expect(validateProven(post, [], { ...plan, template: 'instead_try' }).join(' ')).toContain('template');
    post.slides[1]!.body = 'example: "just saw a dog in rain boots and thought of you." what it means: little reminders tell her you think of her when she is not around.';
    expect(validateProven(post, [], plan).join(' ')).toContain('line breaks');
});

test('quoted texts that sound like a therapist are rejected', () => {
    const post = tips(appTip());
    post.slides[2]!.body = tip('"my brain is making up stories about your reply, can you tell me we are good?"', 'one kind sentence gets a real answer instead of a guess.');
    expect(validateProven(post, [], plan).join(' ')).toContain('therapist');
});

test('the hook and bracket are pinned to the proven copy', async () => {
    let system = '';
    globalThis.fetch = (async (_url: any, init: any) => {
        system = JSON.parse(init.body).system;
        return Response.json({ content: [{ type: 'text', text: JSON.stringify(tips(appTip())) }] });
    }) as typeof fetch;
    // Pinned draws: 5 tips, the app on tip 3.
    Math.random = () => 0;
    const result = await generateProvenSlideshow({ topic: 'love_anxious', template: 'example_meaning', ANTHROPIC_API_KEY: 'test' });
    expect(system).toContain('how to love someone who gets anxious in relationships');
    expect(result.slides[0].headline).toBe('how to love someone who gets anxious in relationships');
    expect(PROVEN_TOPICS.find((t) => t.id === 'love_anxious')!.brackets).toContain(result.slides[0].text.split('\n\n')[1]);
    expect(result.slides[3].role).toBe('cta');
});

test('every bracket, the caption and the hashtags carry bpd', () => {
    for (const t of PROVEN_TOPICS) for (const b of t.brackets) expect(b.toLowerCase()).toContain('bpd');
    const plan = { kind: 'tips' as const, count: 5, appIndex: 3 };
    const app = 'i write the 2am version in dbt-mind first and send him the morning one. it is the same feeling, just with a pause in front of it.';
    expect(validateProven(tips(appTip(), 'i used to read every quiet night as him leaving'), [], plan).join(' ')).toContain('caption');
    expect(buildProvenHashtags(['#relationshipadvice', '#anxiousattachment', '#overthinking', '#selflove', '#mentalhealth'])).toEqual(['#bpd', '#dbt', '#relationshipadvice', '#anxiousattachment', '#overthinking']);
    expect(buildProvenHashtags(['bpdtok', '#BPD', '#datingadvice'])).toEqual(['#bpd', '#bpdtok', '#datingadvice', '#relationshipadvice', '#anxiousattachment']);
});

const topicById = (id: string) => PROVEN_TOPICS.find((t) => t.id === id)!;

test('the star only goes on the better girlfriend / boyfriend guides', () => {
    expect(planFor(topicById('better_girlfriend'), 'girls_vs_better').star).toBe(true);
    for (const tpl of ['punchy', 'odd_rule', 'contrast', 'quote_headline', 'dense', 'prose'] as const) expect(planFor(topicById('loud_anxiety_rules'), tpl).star).toBe(false);
});

test('a post does not reuse either of the last two setups when its topic allows another', () => {
    const recent: any[] = [];
    const topic = topicById('loud_anxiety_rules');
    for (let i = 0; i < 30; i++) {
        const before = recent.slice(-2);
        expect(before).not.toContain(drawProvenTemplate(topic, recent));
    }
});

test('a dense post spreads its tips over the slides and puts the app on the slide of its tip', () => {
    expect(denseRanges(10, 3)).toEqual([[1, 4], [5, 7], [8, 10]]);
    for (let i = 0; i < 30; i++) {
        const plan = planFor(topicById('love_anxious'), 'dense');
        expect(plan.total).toBe(plan.tipSlides + 1);
        const [a, b] = denseRanges(plan.count, plan.tipSlides)[plan.appIndex - 1]!;
        expect(plan.appTip >= a && plan.appTip <= b).toBe(true);
    }
    const tip = (n: number) => `${n}. send the stupid update on your lunch break\nit tells her she crossed your mind at the coffee machine`;
    const post = { caption: 'my bpd made me test him for a whole year', slides: [
        { headline: 'hook', body: '(x)' },
        { headline: '', body: [1, 2, 3, 4].map(tip).join('\n\n') },
        { headline: '', body: [5, 6, 7, 8].map(tip).join('\n\n').replace('coffee machine', 'coffee machine, my therapist got me journaling in dbt-mind') },
    ] };
    const plan = { kind: 'tips' as const, count: 8, tipSlides: 2, appTip: 6, appIndex: 2, total: 3, template: 'dense' as const };
    expect(validateProven(post, [], plan)).toEqual([]);
    post.slides[1]!.body = [1, 2, 4].map(tip).join('\n\n');
    expect(validateProven(post, [], plan).join(' ')).toContain('missing 3');
});
