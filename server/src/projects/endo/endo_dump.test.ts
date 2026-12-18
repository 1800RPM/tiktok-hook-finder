import { describe, expect, test } from 'bun:test';
import { DUMP_HOOKS, shapeDump, validateDump } from './endo_dump';

const rating = () => ({
    card: { thing: 'symptome aufschreiben', score: 8, sub: '-2 weil ich’s manchmal 3 tage vergess. aber beim gyn das erste mal ernst genommen worden' },
    list: [
        { item: 'wärmflasche 11/10', note: '(hat mir ein tattoo gemacht, trotzdem)' },
        { item: 'wärmepflaster für unterwegs 9/10', note: '(niemand merkt was)' },
        { item: 'yoga 3/10', note: '(fragt mich jeder. jeder.)' },
        { item: '„trink mal tee“ 0/10', note: '' },
        { item: 'warm baden 7/10', note: '' },
        { item: 'einfach absagen dürfen 10/10', note: '' },
    ],
    description: 'falls du auch schon alles probiert hast 🫠',
});
const gyn = () => ({
    points: [
        { head: '1. „ich hab mitgeschrieben, hier sind die letzten 30 tage“', sub: 'sie hat’s tatsächlich abfotografiert. ich so 😳' },
        { head: '2. „können sie das bitte in meine akte schreiben?“', sub: 'auch wenn nix gefunden wird. gerade dann' },
        { head: '3. „was schließen wir als nächstes aus?“', sub: 'statt wieder mit alles unauffällig heimzugehen' },
    ],
    description: 'für alle, die beim gyn immer nur nicken',
});

describe('validateDump', () => {
    test('accepts the approved rating and gyn posts', () => {
        expect(validateDump('rating', rating())).toEqual([]);
        expect(validateDump('gyn', gyn())).toEqual([]);
    });
    test('the words never name the app', () => {
        const p = gyn(); p.points[0]!.sub = 'hab ihr meine endumi app gezeigt';
        const f = validateDump('gyn', p).join(' ');
        expect(f).toContain('names Endumi');
        expect(f).toContain('no app');
    });
    test('no medication and no healing promise', () => {
        const p = rating(); p.list[4]!.item = 'ibu 400 6/10'; p.card.sub = 'seitdem bin ich schmerzfrei und alles ist gut, ehrlich jetzt mal';
        const f = validateDump('rating', p).join(' ');
        expect(f).toContain('medication');
        expect(f).toContain('promises too much');
    });
    test('gyn sentences are quoted and numbered, everything lowercase', () => {
        const p = gyn(); p.points[1]!.head = '2. Fragen sie nach der akte';
        const f = validateDump('gyn', p).join(' ');
        expect(f).toContain('German quotes');
        expect(f).toContain('lowercase');
    });
    test('rating list items carry their score', () => {
        const p = rating(); p.list[0]!.item = 'wärmflasche';
        expect(validateDump('rating', p).join(' ')).toContain('ends with its score');
    });
});

describe('shapeDump', () => {
    test('rating: hook, card with the bracket, notes', () => {
        const out = shapeDump('rating', DUMP_HOOKS.rating[0]!, rating());
        expect(out.slides.map((x: any) => x.role)).toEqual(['hook', 'card', 'notes']);
        expect(out.slides[1].text).toStartWith('symptome aufschreiben (ich nutz endumi): 8/10\n\n');
        expect(out.slides[2].text).toContain('wärmflasche 11/10 | (hat mir ein tattoo gemacht, trotzdem)');
        expect(out.moves).toContain('wärmflasche');
    });
    test('gyn: the report card on slide 2, 4 slides', () => {
        const out = shapeDump('gyn', DUMP_HOOKS.gyn[0]!, gyn());
        expect(out.slides.map((x: any) => x.role)).toEqual(['hook', 'card', 'story', 'story']);
        expect(out.slides[1].card).toBe('report');
        expect(out.hookPhoto).toBe('hook');
    });
});
