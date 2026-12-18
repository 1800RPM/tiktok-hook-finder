import { describe, expect, test } from 'bun:test';
import { MOOD_ANGLES, hookWordings, shapeMoodProof, validateCard, validateMoodProof } from './mood_proof';

const good = () => ({
    caption: ['my mood chart since i started dbt', 'the drops are still there. but they land higher now →'],
    tips: [
        { head: 'say it out loud', when: 'when: the dip hits and my brain says nothing worked', body: ['“this is a dip. not day one.”', 'yes out loud. to my plant.'], why: 'why: putting a feeling into words can turn its volume down a bit' },
        { head: 'push a wall', when: 'when: jaw tight, shoulders up', body: ['both hands, as hard as i can, count to 20. then let go.'], why: 'why: tensing hard then letting go can help your body drop the tension' },
        { head: 'do the small opposite', when: 'when: the dip says stay in bed', body: ['so i shower. or make toast. just toast.'], why: 'why: acting against the urge can slowly shrink the feeling' },
        { head: 'look at where i started', when: 'when: i’m sure nothing has changed', body: ['i scroll back to week 1 on my chart.'], why: 'why: in a dip you mostly remember the bad days' },
    ],
    plan: { title: 'my bad day plan', items: [
        { when: 'brain says nothing worked', what: 'say out loud: this is a dip' },
        { when: 'body tense', what: 'push a wall for 20 seconds' },
        { when: 'urge to hide all day', what: 'do the tiny opposite' },
        { when: 'sure nothing changed', what: 'scroll back to week 1' },
    ] },
    description: 'for anyone on a 3 tonight',
});

describe('validateMoodProof', () => {
    test('accepts a clean post', () => {
        expect(validateMoodProof(good())).toEqual([]);
    });
    test('asks for a hedge in a why that promises', () => {
        const p = good(); p.tips[0]!.why = 'why: naming the feeling turns its volume down right away';
        expect(validateMoodProof(p).join(' ')).toContain('hedge');
    });
    test('rejects the app and ad voice on a slide', () => {
        const p = good(); p.tips[3]!.body = ['i open the dbt-mind app and scroll back.'];
        expect(validateMoodProof(p).join(' ')).toContain('no app');
    });
    test('rejects bpd stereotypes and capitals', () => {
        const p = good(); p.caption[0] = 'Back then i would ruin everything';
        const f = validateMoodProof(p).join(' ');
        expect(f).toContain('stereotype');
        expect(f).toContain('lowercase');
    });
    test('then-now heads need their prefixes', () => {
        expect(validateMoodProof(good(), 'then-now').join(' ')).toContain('"then: "');
    });
    test('wants exactly 4 tips', () => {
        const p = good(); p.tips.pop();
        expect(validateMoodProof(p)).toContain('Return exactly 4 tips.');
    });
});

describe('angle layouts', () => {
    test('the angles differ in layout and length', () => {
        expect(new Set(MOOD_ANGLES.map((a) => a.layout)).size).toBe(2);
        expect(new Set(MOOD_ANGLES.map((a) => a.tips)).size).toBeGreaterThan(1);
    });
    test('a 3-tip angle wants exactly 3 tips and 3 or 4 plan items', () => {
        const p = good(); p.tips.pop(); p.plan.items.pop();
        expect(validateMoodProof(p, 'numbered', 3)).toEqual([]);
        expect(validateMoodProof(good(), 'numbered', 3)).toContain('Return exactly 3 tips.');
    });
    test('the chart-hook angle says its layout', () => {
        const angle = MOOD_ANGLES.find((a) => a.id === 'chart-hook')!;
        const p = good(); p.tips.pop(); p.plan.items.pop();
        expect(shapeMoodProof(angle, p).layout).toBe('chart-hook');
    });
});

describe('hook wordings', () => {
    test('every angle has at least 3 wordings, ids unique, bpd or dbt in each', () => {
        for (const a of MOOD_ANGLES) {
            const all = hookWordings(a);
            expect(all.length).toBeGreaterThanOrEqual(3);
            expect(new Set(all.map((w) => w.id)).size).toBe(all.length);
            for (const w of all) expect(/\b(bpd|dbt)\b/i.test(`${w.big.join(' ')} ${w.teaser}`)).toBe(true);
        }
    });
});

describe('drawn cards', () => {
    test('every new kind has an angle', () => {
        expect(MOOD_ANGLES.map((a) => a.kind).filter(Boolean).sort()).toEqual(['day', 'diary', 'links', 'skills']);
    });
    test('a skill card: 5 rows, the last one a low habit', () => {
        const rows = [['Paired muscle relaxation', 9, 11], ['Opposite action', 8, 11], ['Name the feeling', 7, 10], ['Check the facts', 5, 9], ['Scroll until it passes', 2, 10]]
            .map(([name, helped, used]) => ({ name, how: 'two words here', helped, used }));
        expect(validateCard('skills', { skills: rows })).toEqual([]);
        rows[4]!.helped = 6;
        expect(validateCard('skills', { skills: rows }).join(' ')).toContain('3 or less');
    });
    test('a day card: spikes apart and lower after', () => {
        const card = { spikes: [{ hour: 10, time: '10am', peak: 82, after: 64, skill: 'push a wall' }, { hour: 15, time: '3pm', peak: 74, after: 55, skill: 'name it' }, { hour: 20, time: '8pm', peak: 66, after: 45, skill: 'tiny opposite' }], bedtime: 24 };
        expect(validateCard('day', card)).toEqual([]);
        card.spikes[1]!.hour = 11;
        expect(validateCard('day', card).join(' ')).toContain('3 hours apart');
    });
    test('a links card: no food', () => {
        const links = [['Slept 7 hours or more', 1.6], ['Used a skill', 1.1], ['Saw someone in person', 0.9], ['Skipped breakfast', -0.7], ['Phone in bed after 11pm', -1.3]].map(([label, delta]) => ({ label, delta }));
        expect(validateCard('links', { links }).join(' ')).toContain('nothing about food');
    });
});

describe('shapeMoodProof', () => {
    test('numbers the moves and builds the plan lines', () => {
        const out = shapeMoodProof(MOOD_ANGLES[0]!, good());
        expect(out.slides[0].text.split('\n\n')).toEqual(['1) say it out loud', 'when: the dip hits and my brain says nothing worked', '“this is a dip. not day one.”', 'yes out loud. to my plant.', 'why: putting a feeling into words can turn its volume down a bit']);
        expect(out.plan.split('\n\n')[1]!.split('\n')[1]).toBe('body tense | push a wall for 20 seconds');
        expect(out.hook).toBe('what getting better\nactually looks like\nwith bpd\n\n(spoiler: it still dips.\nhere’s what i do when it does)');
    });
    test('the skeptic keeps "what i noticed" unnumbered', () => {
        const skeptic = MOOD_ANGLES.find((a) => a.id === 'skeptic')!;
        const out = shapeMoodProof(skeptic, good());
        expect(out.slides[0].text.startsWith('say it out loud')).toBe(true);
        expect(out.slides[1].text.startsWith('1) push a wall')).toBe(true);
    });
});
