import { describe, expect, test } from 'bun:test';
import { overlap, planPart, validateUnhinged } from './unhinged_tips';

const tip = (text: string, extra: Record<string, unknown> = {}) => ({ text, small: '', weird: false, app: false, ...extra });
const filler = 'When the quiet after a message starts to feel loud, move every chair in your room one step to the left';
const good = () => ({
    description: 'not responsible for anyone who tries these',
    tips: [
        tip(filler, { weird: true }),
        tip(`${filler} again`),
        tip('Every time you want to check his profile again, open the DBT-Mind app first and do one skill on the couch'.replace('on the couch', 'there'), { app: true }),
        tip(`${filler} once more`),
        tip(`${filler} one last time`),
    ],
});

describe('validateUnhinged', () => {
    test('accepts a clean part', () => {
        expect(validateUnhinged(good())).toEqual([]);
    });
    test('a part without app has no app tip and never names DBT-Mind', () => {
        const c = good(); c.tips[2] = tip(`${filler} a fifth way`);
        expect(validateUnhinged(c, [], false)).toEqual([]);
        expect(validateUnhinged(good(), [], false).join(' ')).toContain('no app');
    });
    test('rejects standard tips', () => {
        const c = good(); c.tips[1] = tip('If you feel like everyone hates you, hold an ice cube in your hand until the feeling passes a little');
        expect(validateUnhinged(c).join(' ')).toContain('standard tip');
    });
    test('needs exactly one app tip, not first, and one bizarre tip', () => {
        const c = good(); c.tips[2].app = false;
        expect(validateUnhinged(c).join(' ')).toContain('Exactly one tip must be the app tip');
        const d = good(); d.tips[0].weird = false;
        expect(validateUnhinged(d).join(' ')).toContain('bizarre');
        const e = good(); [e.tips[0], e.tips[2]] = [e.tips[2], e.tips[0]];
        expect(validateUnhinged(e).join(' ')).toContain('must not be the first');
    });
    test('rejects unsafe moves and repeats of earlier parts', () => {
        const c = good(); c.tips[3] = tip('If the emptiness gets loud, skip a meal so your body has something else to think about for a while');
        expect(validateUnhinged(c).join(' ')).toContain('not safe');
        expect(validateUnhinged(good(), [filler]).join(' ')).toContain('already posted');
    });
    test('planned moments and moves are all used, and no trick comes back', () => {
        const history = [
            { text: 'old', situation: 'quiet', family: 'voice_role', trick: 'narrate it like a nature documentary', part: 1, at: '' },
            { text: 'old2', situation: 'empty', family: 'voice_role', trick: 'speak like a news reporter', part: 1, at: '' },
        ];
        const plan = planPart(history);
        // Least used first: never-used moments and moves come before the used ones.
        expect(plan.situations).not.toContain('quiet');
        expect(plan.families).not.toContain('voice_role');
        const c: any = good();
        c.tips.forEach((t: any, i: number) => Object.assign(t, { situation: plan.situations[i], family: plan.families[i], trick: `a brand new move number ${['one', 'two', 'three', 'four', 'five'][i]}` }));
        expect(validateUnhinged(c, [], true, plan)).toEqual([]);
        c.tips[1].family = plan.families[0];
        expect(validateUnhinged(c, [], true, plan).join(' ')).toContain('kind of move');
        c.tips[1].family = plan.families[1]; c.tips[3].trick = 'narrate it like nature documentary';
        expect(validateUnhinged(c, [], true, plan).join(' ')).toContain('already used');
    });
    test('a near copy of an earlier tip is rejected', () => {
        const earlier = 'When you suddenly hate someone you loved, describe them out loud like a house for sale. Cozy, needs work, great light';
        const c = good(); c.tips[1] = tip('If you suddenly hate someone you loved, describe them out loud like a house for sale with great light and cozy rooms');
        expect(validateUnhinged(c, [earlier]).join(' ')).toContain('too close');
        expect(overlap(filler, earlier)).toBeLessThan(0.6);
    });
});
