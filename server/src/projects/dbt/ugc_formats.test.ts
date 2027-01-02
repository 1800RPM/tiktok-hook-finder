import { describe, expect, test } from 'bun:test';
import { UGC_FAMILIES, motionFromChanges, stillFor, cutTimeline, defaultTake, familyForProof, familyPrompt, lintFamily, narratesScene, ownersOnly, shapeById, stripEmoji, textStyleFor, wrapBalanced } from './ugc_formats';
import { lintVariant, nextTake } from './ugc_studio';
import { UGC_ACTIONS, actionById, appShotOf, claimsTooMuch, guessAction } from './ugc_actions';
import { guideFor } from './ugc_guide';
import { cutSecOf } from './ugc_retention';

const rules = (v: any) => lintFamily(v).filter((i) => i.severity === 'block').map((i) => i.rule);
const face = { what: 'stare into the camera', sec: 4.5 };
const app = { what: 'screen recording: tension check, slider moves to 75', sec: 4 };
const para = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

describe('format rules', () => {
    test('A needs the app hint in the line and no app screen', () => {
        const ok = { family: 'hook-video', hook: 'holding stupid frozen broccoli on my face because my dbt app said so', shots: [{ what: 'the broccoli clip, no app screen', sec: 8 }] };
        expect(rules(ok)).toEqual([]);
        expect(rules({ ...ok, hook: 'my coping skills are in the freezer' })).toEqual(['format-app-hint']);
        expect(rules({ ...ok, shots: [face, app] })).toEqual(['format-app-shot']);
    });
    test('B needs his face first and then the app screen', () => {
        const ok = { family: 'hook-demo', hook: 'how fast i get to the freezer', shots: [face, app], textTimeline: [{ from: 0, to: 4.5, text: 'how fast i get to the freezer', role: 'hook' }, { from: 4.5, to: 7, text: 'ok rude', role: 'beat' }] };
        expect(rules(ok)).toEqual([]);
        expect(rules({ ...ok, shots: [face] })).toEqual(['format-app-shot']);
        expect(rules({ ...ok, shots: [app, face] })).toEqual(['format-face-first']);
    });
    test('C is one paragraph of 25-52 words, not the old 40-150 word story', () => {
        const v = (n: number) => ({ family: 'long-text', hook: para(n), shots: [{ what: 'on the couch', sec: 7 }] });
        expect(lintFamily(v(38))).toEqual([]);
        expect(rules(v(115))).toEqual(['format-words']);
        expect(rules(v(12))).toEqual(['format-words']);
        expect(lintFamily({ family: 'long-text', hook: `${para(30)} then i tried breathing and now i am better` }).map((i) => i.rule)).toEqual(['format-arc']);
    });
    test('scripts without one of the three formats are left alone', () => {
        expect(lintFamily({ hook: 'x', shots: [face] })).toEqual([]);
        expect(lintFamily({ family: 'product-talking-head', hook: 'x' })).toEqual([]);
    });
    test('the full linter accepts a paragraph and still blocks the app name', () => {
        const base = { family: 'long-text', formatId: 'eigene-idee', caption: 'app is dbt-mind', hashtags: ['#dbtmind', '#dbt', '#bpd'] };
        const t = para(38);
        expect(lintVariant({ ...base, hook: t, textTimeline: [{ from: 0, to: 7, text: t, role: 'hook' }] }).ok).toBe(true);
        const bad = `${t} dbt-mind`;
        expect(lintVariant({ ...base, hook: bad, textTimeline: [{ from: 0, to: 7, text: bad, role: 'hook' }] }).ok).toBe(false);
    });
});

test('proofs land in the right format', () => {
    for (const f of UGC_FAMILIES) for (const e of f.examples) expect(familyForProof({ id: e.id })).toBe(f.id);
    expect(familyForProof({ id: '1', structure: { demo: true }, hookText: 'x' })).toBe('hook-demo');
    expect(familyForProof({ id: '1', demoType: 'face-only', hookText: para(30) })).toBe('long-text');
    expect(familyForProof({ id: '1', demoType: 'meme', hookText: 'short line' })).toBe('hook-video');
});

test('cutting: hook ends at the cut, reaction sits on the app part only', () => {
    expect(cutTimeline({ family: 'hook-demo', hook: 'a', reaction: 'omg', mainSec: 4.5, appSec: 4 })).toEqual([
        { from: 0, to: 4.5, text: 'a', role: 'hook', y: 0.165 }, { from: 4.5, to: 7, text: 'omg', role: 'beat', y: 0.6 }]);
    expect(cutTimeline({ family: 'hook-video', hook: 'a', reaction: 'omg', mainSec: 8 })).toHaveLength(1);
    expect(defaultTake('hook-demo', 'main', 30)).toEqual({ inSec: 0, outSec: 4.5 });
    expect(defaultTake('long-text', 'main', 6)).toEqual({ inSec: 0, outSec: 6 });
});

test('burnt-in text: balanced lines, own breaks kept, no emoji', () => {
    const lines = wrapBalanced('holding stupid frozen broccoli on my face because my dbt app said so', 24);
    expect(lines.at(-1)!.split(' ').length).toBeGreaterThan(1);
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(24);
    expect(wrapBalanced('a b\nc', 24)).toEqual(['a b', 'c']);
    expect(wrapBalanced('', 24)).toEqual([]);
    expect(stripEmoji('this helped 😭 a lot 100')).toBe('this helped a lot 100');
    expect(textStyleFor('long-text', 'hook').fontSize).toBeLessThan(textStyleFor('hook-video', 'hook').fontSize);
});

test('the app part must be a moving recording, not a still', () => {
    const b = (what: string) => lintFamily({
        family: 'hook-demo', hook: 'a line that opens a question here', shots: [{ what: 'face', sec: 4.5 }, { what, sec: 4 }],
        textTimeline: [{ from: 0, to: 4.5, text: 'a line that opens a question here', role: 'hook' }],
    }).map((i) => i.rule);
    expect(b('screenshot of the tension check')).toContain('format-app-still');
    expect(b('screen recording: drag the slider to 75')).not.toContain('format-app-still');
    expect(stillFor(motionFromChanges([]), 0, 4)).toBeNull();
    const late = motionFromChanges([2.1, 2.2, 2.3, 5]);
    expect(late.moving).toEqual([{ from: 2, to: 2.3 }, { from: 4.9, to: 5 }]);
    expect(stillFor(late, 0, 4)).toBe(2);
    expect(stillFor(late, 5.2, 8)).toBeNull();
});

test('a format A line complains about the app, it does not teach the skill', () => {
    const r = (hook: string) => lintFamily({ family: 'hook-video', hook }).map((i) => i.rule);
    for (const t of ['my dbt app wants broccoli on my face, the cold part of tipp', 'when your tension hits 90 and your dbt app says cold water', 'my dbt app says cold on the face calms the body down']) expect(r(t)).toContain('format-explains');
    for (const t of ['holding stupid frozen broccoli on my stupid face because my dbt app said so', 'told my dbt app i was losing it and it sent me to the freezer', "is anyone else's dbt app making them hold frozen broccoli on their face or is it just mine??"]) expect(r(t)).toEqual([]);
});

test('a clip where he only looks gets a thought, not a description of the scene', () => {
    expect(shapeById('inner-thought')?.label).toBe('Gedanke');
    expect(familyPrompt('hook-video')).toContain('"inner-thought"');
    for (const bad of ["everyone out there thinks i'm washing my hands but i'm just standing here with my dbt app until the dessert comes out", "my aunt asked why i'm so quiet so now i'm in the bathroom with my dbt app", 'my cousin said that and my dbt app and i needed a minute']) expect(narratesScene(bad)).toBe(true);
    for (const good of ["is it bad that i lie to my dbt app so it doesn't worry about me", 'i was ready to be mad all day and then my dbt app asked for evidence', 'how quickly i open the flo app when i start crying over nothing', 'i said i was fine and my dbt app asked again']) expect(narratesScene(good)).toBe(false);
});

test('hooks are for people who have no dbt app yet', () => {
    for (const bad of ['does your dbt app also ask how you feel right when you were about to be fine, or only mine', 'is it normal that my dbt app makes me hold up groceries or is that a me problem', 'do yall also round down when the dbt app asks how bad it is or is that just me', "having a dbt app means finding out that i answer 'fine' even to a slider"]) expect(ownersOnly(bad)).toBe(true);
    for (const good of ["my dbt app asked if that's a fact or a feeling and now i can't even be mad", 'does everyone replay one text for three days or was my dbt app right to ask', 'told my dbt app everyone hates me and it asked for names', 'doing a stupid cold broccoli thing because my dbt app said so']) expect(ownersOnly(good)).toBe(false);
});

describe('clip ideas', () => {
    test('40 to 50 ideas, every line of each one may go out as it is', () => {
        expect(UGC_ACTIONS.length).toBeGreaterThanOrEqual(40);
        expect(UGC_ACTIONS.length).toBeLessThanOrEqual(50);
        const lines = UGC_ACTIONS.flatMap((a) => a.hooks.map((h) => h.hook));
        expect(new Set(lines).size).toBe(lines.length);
        for (const a of UGC_ACTIONS) for (const h of a.hooks) {
            expect(h.hook.split(/\s+/).length).toBeLessThanOrEqual(18);
            const v = { family: 'action-proof', action: a.id, hook: h.hook, caption: h.caption, hashtags: ['#dbtmind', '#dbt', '#bpd'], pinnedComment: 'app is dbt-mind', voicePlan: 'silent', pov: 'user', formatId: 'eigene-idee', shots: [{ what: a.scene, sec: 6 }, { what: appShotOf(a), sec: 2.5 }], textTimeline: [{ from: 0, to: 6, text: h.hook, role: 'hook' }] };
            expect({ hook: h.hook, issues: lintVariant(v).issues }).toEqual({ hook: h.hook, issues: [] });
        }
    });
    test('an exercise he typed in himself is never sold as something the app told him', () => {
        const jacks = actionById('jumping-jacks')!;
        expect(claimsTooMuch(jacks, 'too mad to sleep so my dbt app told me to do 30 jumping jacks')).toBe(true);
        expect(claimsTooMuch(jacks, jacks.hooks[0]!.hook)).toBe(false);
        expect(claimsTooMuch(actionById('squats'), 'my dbt app told me to do 20 squats')).toBe(false);
        const app = guideFor({ family: 'action-proof', action: 'jumping-jacks', shots: [{ what: jacks.scene, sec: 6 }] }).find((p) => p.id === 'app')!;
        expect(app.steps.map((x) => x.copy).filter(Boolean)).toEqual([jacks.exercise, jacks.own!.about, jacks.stepText]);
    });
    test('the next video from one recording shows other seconds', () => {
        expect(nextTake(6, 20)).toEqual({ inSec: 6, outSec: 12 });
        expect(nextTake(12, 20)).toEqual({ inSec: 12, outSec: 18 });
        expect(nextTake(18, 20)).toEqual({ inSec: 0, outSec: 6 });
        expect(nextTake(4, 5)).toEqual({ inSec: 0, outSec: 5 });
    });
});

describe('format D: real action, then the ticked step', () => {
    const squats = actionById('squats')!;
    const v = { family: 'action-proof', action: 'squats', hook: 'too mad to sleep so my dbt app has me doing squats in the kitchen', shots: [{ what: squats.scene, sec: 6 }, { what: appShotOf(squats), sec: 2.5 }], textTimeline: [{ from: 0, to: 6, text: 'too mad to sleep so my dbt app has me doing squats in the kitchen', role: 'hook' }] };
    test('rules: app hint in the line, app part after the action, nothing written over it', () => {
        expect(lintFamily(v)).toEqual([]);
        expect(rules({ ...v, hook: 'x', textTimeline: [{ ...v.textTimeline[0], text: 'too mad to sleep so i am doing squats in the kitchen' }] })).toContain('format-app-hint');
        expect(rules({ ...v, shots: [v.shots[0]] })).toEqual(['format-app-shot']);
        expect(rules({ ...v, textTimeline: [...v.textTimeline, { from: 6, to: 8, text: 'rude', role: 'beat' }] })).toEqual(['format-overlays']);
        expect(cutSecOf(v)).toBe(6);
        expect(cutTimeline({ family: 'action-proof', hook: v.hook, reaction: 'x', mainSec: 6, appSec: 2.5 })).toHaveLength(1);
        expect(defaultTake('action-proof', 'app', 9)).toEqual({ inSec: 0, outSec: 2.5 });
    });
    test('every action is recognised as an app shot and found again from its own words', () => {
        for (const a of UGC_ACTIONS) { expect(lintFamily({ ...v, shots: [v.shots[0], { what: appShotOf(a), sec: 2.5 }] })).toEqual([]); expect(guessAction(a.scene)?.id).toBe(a.id); }
        expect(guessAction('he eats cereal')).toBeUndefined();
    });
    test('the guide answers what he had to ask on the squat video', () => {
        const text = guideFor(v).flatMap((p) => [p.title, ...p.steps.flatMap((x) => [x.t, x.hint || ''])]).join('\n');
        for (const part of ['anderen Handy', 'Library', 'TIPP Skills in Acute Crisis', 'Do 20 squats', 'zur Probe', 'Geschwindigkeit 2×', 'auf 6 Sekunden kürzen', '2–3 Sekunden', 'Dauer festlegen', 'von 0 bis 6 Sekunden', 'weiß mit schwarzer Kontur', '8–9 Sekunden', 'Nimm 15 Sekunden']) expect(text).toContain(part);
        expect(guideFor({ family: 'hook-video', hook: 'x', shots: [{ what: 'x', sec: 8 }] }).map((p) => p.id)).toEqual(['film', 'cut', 'post']);
        expect(guideFor({ hook: 'x' })).toEqual([]);
    });
});
