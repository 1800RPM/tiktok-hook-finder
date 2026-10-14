import { afterEach, expect, test } from 'bun:test';
import { buildProvenHashtags, generateProvenSlideshow, pickProvenTopic, PROVEN_TOPICS, validateProven } from './ss_proven';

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
const tips = (appBody: string, caption = 'my bpd made me test him for a whole year') => ({ caption, slides: [
    slide('hook', '(x)'),
    slide('1. when you are apart, send the stupid update', 'example: "saw a dog in rain boots and thought of you." what it means: little reminders tell her you think of her when she is not around.'),
    slide('2. if she asks the same thing twice, answer it', 'if she asks "are we okay?" just say "yes, we are okay." she is not looking for a riddle, she is looking for clarity.'),
    slide('3. write it out first', appBody),
    slide('4. when you need space, say when you are back', 'example: "going to sleep, talk tomorrow morning." what it means: a gap with an end date is easy, a gap without one is where the story starts.'),
    slide('5. after the fight, come back first', 'example: "i still love you, i just need an hour." what it means: the fight feels smaller once she knows the relationship is not on the table.'),
] });

test('the app tip must name dbt-mind and the tip slides must not name the diagnosis', () => {
    const plan = { kind: 'tips' as const, count: 5, appIndex: 3 };
    expect(validateProven(tips('i write the 2am version in dbt-mind first and send him the morning one. it is the same feeling, just with a pause in front of it.'), [], plan)).toEqual([]);
    expect(validateProven(tips('i write the 2am version in my notes first, so the calm version is the one he gets. it is the same feeling, just with a pause in front of it.'), [], plan).join(' ')).toContain('dbt-mind');
    expect(validateProven(tips('my bpd brain wants to send it now, so i write it in dbt-mind first and the calm version is the one he gets in the morning instead.'), [], plan).join(' ')).toContain('bpd');
});

test('a tip built on a bpd moment names the moment in its headline', () => {
    const plan = { kind: 'tips' as const, count: 5, appIndex: 3 };
    const post = tips('i write the 2am version in dbt-mind first and send him the morning one. it is the same feeling, just with a pause in front of it.');
    expect(validateProven(post, [], plan, [1, 5])).toEqual([]);
    post.slides[5]!.headline = '5. come back first';
    expect(validateProven(post, [], plan, [1, 5]).join(' ')).toContain('Tip 5');
    // The moment check is for tip posts only.
    expect(validateProven(post, [], plan, []).join(' ')).not.toContain('Tip 5');
});

test('the hook and bracket are pinned to the proven copy', async () => {
    let system = '';
    globalThis.fetch = (async (_url: any, init: any) => {
        system = JSON.parse(init.body).system;
        return Response.json({ content: [{ type: 'text', text: JSON.stringify(tips('i write the 2am version in dbt-mind first and send him the morning one. it is the same feeling, just with a pause in front of it.')) }] });
    }) as typeof fetch;
    const result = await generateProvenSlideshow({ topic: 'love_anxious', ANTHROPIC_API_KEY: 'test' });
    expect(system).toContain('how to love someone who gets anxious in relationships');
    expect(result.slides[0].headline).toBe('how to love someone who gets anxious in relationships');
    expect(PROVEN_TOPICS.find((t) => t.id === 'love_anxious')!.brackets).toContain(result.slides[0].text.split('\n\n')[1]);
    expect(result.slides[3].role).toBe('cta');
});

test('every bracket, the caption and the hashtags carry bpd', () => {
    for (const t of PROVEN_TOPICS) for (const b of t.brackets) expect(b.toLowerCase()).toContain('bpd');
    const plan = { kind: 'tips' as const, count: 5, appIndex: 3 };
    const app = 'i write the 2am version in dbt-mind first and send him the morning one. it is the same feeling, just with a pause in front of it.';
    expect(validateProven(tips(app, 'i used to read every quiet night as him leaving'), [], plan).join(' ')).toContain('caption');
    expect(buildProvenHashtags(['#relationshipadvice', '#anxiousattachment', '#overthinking', '#selflove', '#mentalhealth'])).toEqual(['#bpd', '#dbt', '#relationshipadvice', '#anxiousattachment', '#overthinking']);
    expect(buildProvenHashtags(['bpdtok', '#BPD', '#datingadvice'])).toEqual(['#bpd', '#bpdtok', '#datingadvice', '#relationshipadvice', '#anxiousattachment']);
});
