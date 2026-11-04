import { describe, expect, test } from 'bun:test';
import { validateHealing } from './ss_healing';

const good = {
    hook: 'pov: the quiet stayed',
    caption: 'recovery with bpd looks quieter than i thought',
    pinned_comment: 'it is dbt-mind, the mood chart is my favourite part',
};

describe('validateHealing', () => {
    test('accepts a short lowercase hook with bpd in the caption', () => {
        expect(validateHealing(good, [])).toEqual([]);
    });
    test('rejects long, capitalised or banned hooks', () => {
        expect(validateHealing({ ...good, hook: 'pov: you finally started to feel like yourself again today' }, []).join(' ')).toContain('words');
        expect(validateHealing({ ...good, hook: 'POV: day 90' }, []).join(' ')).toContain('lowercase');
        expect(validateHealing({ ...good, hook: 'my healing journey' }, []).join(' ')).toContain('banned');
    });
    test('rejects a hook the account already posted, ignoring punctuation', () => {
        expect(validateHealing(good, ['POV the quiet stayed.']).join(' ')).toContain('already used');
    });
    test('rejects hooks that make a bpd behaviour the point', () => {
        for (const hook of ["pov: you didn't text back angry", 'pov: no more fights', 'you stopped splitting']) {
            expect(validateHealing({ ...good, hook }, []).join(' ')).toContain('behaviour');
        }
    });
    test('needs bpd in the caption and the app in the pinned comment only', () => {
        expect(validateHealing({ ...good, caption: 'getting better slowly' }, []).join(' ')).toContain('bpd');
        expect(validateHealing({ ...good, hook: 'dbt-mind saved me' }, []).join(' ')).toContain('app');
        expect(validateHealing({ ...good, pinned_comment: 'an app i use' }, []).join(' ')).toContain('dbt-mind');
    });
});
