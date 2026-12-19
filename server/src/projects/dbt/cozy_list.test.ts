import { describe, expect, test } from 'bun:test';
import { FAMILIES, GIRLS, THEME_IDS, buildSlidePrompt, leastRecent, planPost, shapeCozy, slideStrings, validateCopy } from './cozy_list';

const fam = FAMILIES.find((f) => f.id === 'skills')!;
const items = fam.items.slice(0, 4);

function goodCopy() {
    const list = [items[0]!, fam.app, ...items.slice(1)];
    return {
        kicker: 'SAVE THIS FOR LATER', pill: 'for when it is too loud', outro: 'which one are you trying first? ♡', description: 'skills i actually use when everything feels like too much',
        slides: list.map((it) => ({
            key: it.key, tag: 'A SMALL RESET BUTTON', body: 'cold water on your face for thirty seconds can slow your heart down. your body gets the message first.',
            st1: 'try it tonight', st2: 'works on the bus', icon: 'ice cube',
            screen: it.screen.kind === 'note' || it.screen.kind === 'checklist' || it.screen.kind === 'worksheet' ? { title: 'facts vs story', lines: ['what happened', 'what i assumed', 'what else could be true'] }
                : it.screen.kind === 'lock' ? { text: 'what would wise mind do' }
                    : it.screen.kind === 'scene' ? { scene: 'a bowl of ice water and a folded towel on a wooden table' } : undefined,
        })),
    };
}

describe('cozy list banks', () => {
    test('ten families, each with at least 4 items and a slide-3 app item', () => {
        expect(FAMILIES.length).toBe(10);
        for (const f of FAMILIES) {
            expect(f.items.length).toBeGreaterThanOrEqual(4);
            expect(f.app.search).toBe('dbt-mind');
            expect(new Set(f.items.map((i) => i.key)).size).toBe(f.items.length);
        }
    });
    test('no em dashes anywhere in the banks', () => {
        expect(JSON.stringify(FAMILIES)).not.toMatch(/[–—]/);
    });
});

describe('planPost rotation', () => {
    test('picks the least recently used family, theme and items', () => {
        const families = FAMILIES.map((f) => f.id).filter((id) => id !== 'books');
        const plan = planPost({ families, themes: THEME_IDS.filter((t) => t !== 'sage'), girls: GIRLS.map((_, i) => i).filter((i) => i !== 3) });
        expect(plan.family.id).toBe('books');
        expect(plan.theme).toBe('sage');
        expect(plan.girl).toBe(3);
        expect(plan.items.length).toBe(4);
    });
    test('leastRecent prefers options never used', () => {
        expect(leastRecent(['a', 'b', 'c'], ['a', 'c'])).toBe('b');
    });
});

describe('validateCopy', () => {
    test('accepts good copy', () => {
        expect(validateCopy(fam, items, goodCopy())).toEqual([]);
    });
    test('rejects em dashes, stigma, the app outside slide 3', () => {
        const c = goodCopy();
        c.slides[0]!.body = 'cold water on your face — for thirty seconds can slow your heart down when the rage hits you hard.';
        c.slides[2]!.st1 = 'dbt-mind has it';
        const f = validateCopy(fam, items, c).join(' ');
        expect(f).toContain('em or en dash');
        expect(f).toContain('rage');
        expect(f).toContain('only slide 3');
    });
});

describe('shape and prompts', () => {
    test('cover, five items with dbt-mind third, outro', () => {
        const plan = { family: fam, theme: 'pink' as const, title: fam.titles[0]!, girl: 0, items };
        const post = shapeCozy(plan, goodCopy() as any);
        expect(post.slides.length).toBe(7);
        expect(post.slides[2]!.role).toBe('item');
        expect((post.slides[2] as any).search).toBe('dbt-mind');
        expect((post.slides[2] as any).screen.kind).toBe('app');
        const prompt = buildSlidePrompt(post.slides[1]!);
        expect(prompt).toContain('Headline: "TIPP"');
        expect(prompt).toContain('No computer, no monitor');
        expect(slideStrings(post.slides[0]!)).toContain(fam.titles[0]!);
    });
});
