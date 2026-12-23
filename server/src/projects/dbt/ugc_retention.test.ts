import { describe, expect, test } from 'bun:test';
import { cleanReading, cutSecOf, diagnose, learnedBlock, pctAt } from './ugc_retention';

const read = (pcts: number[], extra: any = {}) => cleanReading({ isAnalytics: true, videoSec: pcts.length - 1, points: pcts.map((pct, sec) => ({ sec, pct })), ...extra })!;
const A = { family: 'hook-video', hook: 'a', shots: [{ sec: 8 }] };
const B = { family: 'hook-demo', hook: 'b', shots: [{ sec: 4 }, { sec: 4 }], textTimeline: [{ from: 0, to: 4, role: 'hook' }] };

describe('reading', () => {
    test('drops nonsense, sorts, starts at 100', () => {
        const r = cleanReading({ videoSec: 5, avgSec: '4.2', fullPct: 300, points: [{ sec: 3, pct: 60 }, { sec: 1, pct: 90 }, { sec: 2, pct: 'x' }, { sec: -1, pct: 5 }, { sec: 5, pct: 40 }] })!;
        expect(r.points).toEqual([{ sec: 0, pct: 100 }, { sec: 1, pct: 90 }, { sec: 3, pct: 60 }, { sec: 5, pct: 40 }]);
        expect(r).toMatchObject({ avgSec: 4.2, fullPct: null, videoSec: 5 });
        expect(pctAt(r.points, 2)).toBe(75);
    });
    test('not a TikTok screen or nothing readable = null', () => {
        expect(cleanReading({ isAnalytics: false, avgSec: 3 })).toBeNull();
        expect(cleanReading({ points: [{ sec: 0, pct: 100 }] })).toBeNull();
        expect(cleanReading(null)).toBeNull();
    });
});

describe('diagnosis', () => {
    test('weak start', () => expect(diagnose(read([100, 70, 50, 40, 38, 36, 35, 34, 33]), A)).toMatchObject({ part: 'hook', from: 0, to: 3, hookPct: 40 }));
    test('the cut, although the start is fine', () => {
        expect(cutSecOf(B)).toBe(4);
        expect(diagnose(read([100, 92, 88, 85, 82, 45, 43, 42, 41]), B)).toMatchObject({ part: 'cut', cutSec: 4 });
    });
    test('the biggest leak wins over an early small one', () => expect(diagnose(read([100, 85, 74, 67, 65, 25, 24, 23, 23]), B).part).toBe('cut'));
    test('app part and long middle', () => {
        expect(diagnose(read([100, 95, 92, 90, 88, 82, 60, 40, 25]), B).part).toBe('app');
        expect(diagnose(read([100, 95, 90, 85, 70, 55, 45, 35, 30]), A).part).toBe('middle');
    });
    test('nothing stands out, and it loops', () => {
        const d = diagnose(read([100, 95, 92, 90, 88, 85, 83, 80, 78], { avgSec: 9.5 }), A);
        expect(d.part).toBeNull(); expect(d.note).toContain('mehrmals');
    });
    test('a screenshot of another video is flagged', () => expect(diagnose(read(Array(16).fill(90)), A).mismatch).toBe(true));
    test('the edited cut beats the script', () => expect(cutSecOf({ ...B, takes: { main: { inSec: 1, outSec: 6 }, app: { inSec: 0, outSec: 3 } } })).toBe(5));
});

test('scripts learn: one video is a hint, two are a rule, wrong screenshots are left out', () => {
    const v = new Map<string, any>([['b1', B], ['b2', B], ['a1', A]]);
    const post = (id: string, part: any, extra: any = {}) => ({ variantId: id, postedAt: '2026-12-24', snapshots: [{ plays: 900 }], retention: { points: [1, 2, 3], hookPct: 60, part, ...extra } });
    expect(learnedBlock([], v)).toBe('');
    expect(learnedBlock([post('b1', 'cut')], v)).toContain('a hint, not a rule');
    expect(learnedBlock([post('b1', 'cut'), post('b2', 'cut')], v)).toContain('Fix this in every new script');
    expect(learnedBlock([post('b1', 'cut'), post('b2', 'cut')], v, ['hook-video'])).toBe('');
    expect(learnedBlock([post('b1', 'cut', { mismatch: true })], v)).toBe('');
});
