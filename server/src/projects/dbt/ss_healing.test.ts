import { describe, expect, test } from 'bun:test';
import { lintHook, loadHookBank, pickHook, validateHealing } from './ss_healing';

const good = {
    caption: 'recovery with bpd looks quieter than i thought',
    pinned_comment: 'it is dbt-mind, the mood chart is my favourite part',
};

describe('hook bank', () => {
    test('every hook in the bank passes the lint', () => {
        const bank = loadHookBank();
        expect(bank.length).toBeGreaterThan(5);
        expect(bank.flatMap((h) => lintHook(h.hook))).toEqual([]);
    });
    test('the lint rejects hooks that make a bpd behaviour the point', () => {
        for (const hook of ["pov: you didn't text back angry", 'pov: no more fights', 'you stopped splitting']) {
            expect(lintHook(hook).join(' ')).toContain('behaviour');
        }
    });
    test('a hook rests while it is in the last posts, ignoring punctuation', () => {
        const bank = [{ hook: 'a b', weight: 3 }, { hook: 'c d', weight: 1 }, { hook: 'e f', weight: 1 }];
        for (let i = 0; i < 30; i++) expect(pickHook(bank, ['A B.'])).not.toBe('a b');
    });
    test('handed-out hooks are skipped while others are free', () => {
        const bank = [{ hook: 'a b', weight: 1 }, { hook: 'c d', weight: 1 }, { hook: 'e f', weight: 1 }];
        for (let i = 0; i < 30; i++) expect(pickHook(bank, [], new Set(['c d']))).not.toBe('c d');
    });
});

describe('validateHealing', () => {
    test('accepts a caption with bpd in it and the app in the pinned comment', () => {
        expect(validateHealing(good)).toEqual([]);
    });
    test('needs bpd in the caption, not at its start, and the app only in the pinned comment', () => {
        expect(validateHealing({ ...good, caption: 'getting better slowly' }).join(' ')).toContain('bpd');
        expect(validateHealing({ ...good, caption: 'bpd and soft days' }).join(' ')).toContain('open with');
        expect(validateHealing({ ...good, caption: 'dbt-mind helps with bpd' }).join(' ')).toContain('app');
        expect(validateHealing({ ...good, pinned_comment: 'an app i use' }).join(' ')).toContain('dbt-mind');
    });
});
