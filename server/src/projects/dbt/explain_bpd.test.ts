import { beforeEach, describe, expect, test } from 'bun:test';
import { existsSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { EXPLAIN_TOPICS } from './explain_bpd_topics';
import { generateExplain, pickPhotos, readHistory, topicAt, validateExplain } from './explain_bpd';

const file = join(tmpdir(), `explain_bpd_test_${process.pid}_history.json`);
process.env.EXPLAIN_BPD_HISTORY_PATH = file;
beforeEach(() => { if (existsSync(file)) rmSync(file); });
const six = [1, 2, 3, 4, 5, 6].map((n) => `s${n}__cat-number-${n}__f10-40-50__1234567${n}.jpg`);

describe('explain bpd', () => {
    test('twenty topics, each its own, and every first post passes the checks', () => {
        expect(EXPLAIN_TOPICS.length).toBe(20);
        expect(new Set(EXPLAIN_TOPICS.map((t) => t.id)).size).toBe(20);
        expect(new Set(EXPLAIN_TOPICS.map((t) => t.speaks)).size).toBe(20);
        for (const t of EXPLAIN_TOPICS) expect({ id: t.id, problems: validateExplain(t.first) }).toEqual({ id: t.id, problems: [] });
    });
    test('one after the other, then from the start', () => {
        expect([0, 1, 19, 20, 41].map((n) => [topicAt(n).number, topicAt(n).round])).toEqual([[1, 1], [2, 1], [20, 1], [1, 2], [2, 3]]);
    });
    test('a whole round uses every topic once, also when two posts are made at the same time', async () => {
        const all = await Promise.all(EXPLAIN_TOPICS.map(() => generateExplain({ listPhotos: () => six, ANTHROPIC_API_KEY: '' })));
        expect(all.map((x) => x.topic)).toEqual(EXPLAIN_TOPICS.map((t) => t.id));
        expect(all[2]!.photos).toEqual(six);
        expect(topicAt(readHistory().used)).toMatchObject({ number: 1, round: 2 });
    });
    test('a failed try does not use up a topic', async () => {
        await expect(generateExplain({ listPhotos: () => six.slice(1), ANTHROPIC_API_KEY: '' })).rejects.toThrow('Photos are missing');
        expect(readHistory().used).toBe(0);
    });
    test('a slide with two photos takes turns', () => {
        const names = [...six, 's2__other__99999999.jpg'];
        expect(pickPhotos(names, 1)[1]).toContain('cat-number-2'); expect(pickPhotos(names, 2)[1]).toContain('other'); expect(pickPhotos(names, 2)[0]).toContain('cat-number-1');
    });
    test('the checks catch repeats, stereotypes, promises and a missing app name', () => {
        const t = EXPLAIN_TOPICS[0]!.first;
        expect(validateExplain(t, [t]).join(' ')).toContain('already posted');
        expect(validateExplain({ ...t, me: 'i’m so unstable' }).join(' ')).toContain('stereotype');
        expect(validateExplain({ ...t, me: 'it cured me' }).join(' ')).toContain('promise');
        expect(validateExplain({ ...t, app: t.app.replace(' (dbt-mind)', '') }).join(' ')).toContain('dbt-mind');
    });
});
