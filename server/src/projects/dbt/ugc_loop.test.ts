import { describe, expect, test } from 'bun:test';
import { FOLLOW_AXES, followPrompt, followupsDue, loopSummary, statsDue, tiktokLink, verdictOf } from './ugc_loop';

const H = 3600_000, T0 = Date.parse('2026-12-24T20:00:00Z');
const at = (h: number) => new Date(T0 + h * H).toISOString();
const post = (reads: [number, number][], extra: any = {}) => ({ id: 'p', variantId: 'v', postedAt: at(0), snapshots: reads.map(([h, plays]) => ({ at: at(h), plays })), ...extra });

describe('verdict', () => {
    test('waits for numbers that are 48 h old', () => {
        expect(verdictOf(post([[24, 3000]]))).toBeNull();
        expect(verdictOf(post([[48, 3000]]))).toBe('drop');
        expect(verdictOf(post([]))).toBeNull();
    });
    test('10,000 views is a hit at any time, also late', () => {
        expect(verdictOf(post([[5, 12000]]))).toBe('hit');
        expect(verdictOf(post([[48, 900], [240, 10000]]))).toBe('hit');
    });
});

describe('reading the numbers', () => {
    test('once per checkpoint', () => {
        const p = post([[0.1, 0]]);
        expect(statsDue(p, T0 + 5 * H)).toBe(false);
        expect(statsDue(p, T0 + 6 * H)).toBe(true);
        expect(statsDue(post([[6.2, 100]]), T0 + 23 * H)).toBe(false);
        expect(statsDue(post([[6.2, 100]]), T0 + 48 * H)).toBe(true);
    });
    test('one read makes up for missed checkpoints, and it ends after 30 days', () => {
        expect(statsDue(post([[100, 100]]), T0 + 101 * H)).toBe(false);
        expect(statsDue(post([[721, 100]]), T0 + 5000 * H)).toBe(false);
    });
    test('a failed read waits 6 h', () => {
        const p = post([], { statsError: { at: at(48) } });
        expect(statsDue(p, T0 + 50 * H)).toBe(false);
        expect(statsDue(p, T0 + 54 * H)).toBe(true);
    });
});

describe('follow-ups', () => {
    test('once per hit, retried at most three times', () => {
        const hit = [[48, 20000]] as [number, number][];
        const now = T0 + 60 * H;
        expect(followupsDue(post(hit), now)).toBe(true);
        expect(followupsDue(post([[48, 2000]]), now)).toBe(false);
        expect(followupsDue(post(hit, { followups: { at: at(49) } }), now)).toBe(false);
        expect(followupsDue(post(hit, { followups: { tries: 1, failedAt: at(58) } }), now)).toBe(false);
        expect(followupsDue(post(hit, { followups: { tries: 1, failedAt: at(50) } }), now)).toBe(true);
        expect(followupsDue(post(hit, { followups: { tries: 3, failedAt: at(50) } }), now)).toBe(false);
        expect(followupsDue(post(hit, { variantId: undefined }), now)).toBe(false);
    });
    test('five different changes, each in the prompt', () => {
        expect(new Set(FOLLOW_AXES.map((a) => a.id)).size).toBe(5);
        const p = followPrompt({ hook: 'my line' }, post([[48, 20000]]));
        for (const a of FOLLOW_AXES) expect(p).toContain(`"axis":"${a.id}"`);
        expect(p).toContain('20000 views');
    });
});

test('the overall decision follows the test plan', () => {
    const flops = (k: number) => Array.from({ length: k }, (_, i) => ({ ...post([[48, 100 * (i + 1)]]), id: `p${i}` }));
    expect(loopSummary(flops(9)).call).toBe('wait');
    expect(loopSummary(flops(10))).toMatchObject({ call: 'best', best: ['p9', 'p8'], decideAt: 20 });
    expect(loopSummary(flops(20)).call).toBe('stop');
    expect(loopSummary([...flops(20), post([[3, 15000]])]).call).toBe('hit');
});

test('links: long ones are cleaned, short ones are marked, others refused', () => {
    expect(tiktokLink('https://www.tiktok.com/@a.b/video/7079269522154327339?_r=1&_t=x')).toEqual({ id: '7079269522154327339', url: 'https://www.tiktok.com/@a.b/video/7079269522154327339', short: false });
    expect(tiktokLink('https://vm.tiktok.com/ZNabc/')).toMatchObject({ short: true });
    expect(tiktokLink('https://www.tiktok.com/t/ZTabc/')).toMatchObject({ short: true });
    expect(tiktokLink('https://tiktok.com.evil.com/@a/video/7079269522154327339')).toBeNull();
    expect(tiktokLink('kein link')).toBeNull();
});
