// The complete instruction for one video, from putting the phone down to posting it. Built from the script, never written by a model:
// lengths, screens and TikTok steps have to be right every time. Everything the founder had to ask for on the squat video
// (2026-12-30) is in here: filmed phone or recording, which screen, how long, which speed, when the text goes away.

import { familyById, isAppShot } from './ugc_formats';
import { actionById } from './ugc_actions';

export type GuideStep = { t: string; hint?: string; copy?: string };
export type GuidePart = { id: 'film' | 'app' | 'cut' | 'post'; title: string; time: string; steps: GuideStep[] };

const str = (v: any) => (typeof v === 'string' ? v : v == null ? '' : String(v)).trim();
const de = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
const range = (r: [number, number]) => `${de(r[0])}–${de(r[1])}`;

export function guideFor(v: any): GuidePart[] {
    const fam = familyById(v?.family);
    if (!fam) return [];
    const act = fam.id === 'action-proof' ? actionById(v?.action) : undefined;
    const shots: any[] = Array.isArray(v?.shots) ? v.shots : [];
    const own = shots.find((x) => !isAppShot(x));
    const appShot = shots.find(isAppShot);
    const hasApp = !!fam.appSec;
    const block = (v?.textTimeline || []).find((b: any) => b?.role === 'hook') || v?.textTimeline?.[0];
    const reaction = str((v?.textTimeline || []).find((b: any) => b?.role === 'beat')?.text);
    // Length of his part in the finished video.
    const main = Number(own?.sec) || Number(block?.to) || fam.faceSec[1];
    const speed = act?.speed || 1;
    const out: GuidePart[] = [];

    out.push({
        id: 'film', title: 'Drehen', time: '~5 min', steps: [
            act ? { t: `${act.setup}.` } : { t: 'Handy hochkant hinstellen, Licht an.', ...(str(own?.framing) ? { hint: str(own.framing) } : {}) },
            { t: act ? `${act.film}.` : str(own?.what) || 'Deinen Clip aufnehmen.', ...(act ? { hint: 'Licht an. Oben im Bild bleibt Platz für den Text.' } : {}) },
            { t: `Nimm ${de(main * speed + 3)} Sekunden oder mehr auf, du brauchst am Ende ${de(main)}.`, hint: act ? `${speed > 1 ? `Mit ${speed}× werden aus ${de(main * speed)} Sekunden ${de(main)}. ` : ''}Besser gleich 3 Durchgänge mit kleinen Unterschieden: Das gibt 3 Videos mit anderen Hooks.` : fam.id === 'long-text' ? 'Ein ruhiger Alltagsclip reicht.' : 'Fang schon in der Bewegung an.' },
        ],
    });

    if (hasApp) {
        const len = fam.appSec!;
        out.push({
            id: 'app', title: 'App abfilmen', time: act?.own ? '~7 min' : '~5 min', steps: act ? [
                ...(act.own ? [
                    { t: 'App auf Englisch stellen, „Library“ öffnen, dann „Exercises“, und auf „+“ tippen. Diese Übung legst du einmal selbst an.', hint: 'Schon angelegt? Dann such sie nur noch in der Liste.' },
                    { t: 'Als Titel:', copy: act.exercise },
                    { t: 'Als Beschreibung:', copy: act.own.about },
                    { t: 'Irgendeine Kategorie wählen. Dann als einzigen Schritt:', copy: act.stepText },
                    { t: 'Bis zur Vorschau weitertippen, speichern und die neue Übung öffnen.' },
                ] : [
                    { t: `App auf Englisch stellen, „Library“ öffnen, dann „Exercises“, und „${act.search}“ suchen.` },
                    { t: `„${act.exercise}“ öffnen und zu Schritt ${act.step} scrollen: „${act.stepText}“`, ...(act.note ? { hint: act.note } : {}) },
                ]),
                { t: `Schritt ${act.step} einmal zur Probe antippen und den Haken wieder wegnehmen.`, hint: 'Beim ersten Mal kommt ein Hinweis, der sonst im Video wäre.' },
                { t: `Das Handy mit der App hinlegen, gleicher Raum und gleiches Licht. Mit dem anderen Handy hochkant von oben filmen, so nah, dass man „${act.show}“ lesen kann.`, hint: 'Kein zweites Handy da? Dann nimm den Bildschirm als Video auf, nie ein Screenshot.' },
                { t: `6 Sekunden aufnehmen: Finger über Schritt ${act.step} halten, 1 Sekunde warten, antippen, Finger weg, Haken sehen lassen.` },
            ] : [
                { t: 'App auf Englisch stellen und den Screen öffnen, der zu deiner Zeile passt.', ...(appShot ? { hint: str(appShot.what).replace(/^(screen recording|app screen, filmed off his phone):\s*/i, '') } : {}) },
                { t: 'Handy mit einem zweiten Handy von oben abfilmen, nah genug zum Lesen. Eine Bildschirmaufnahme geht auch.', hint: 'Nie ein Screenshot. Keine privaten Einträge im Bild.' },
                { t: `Etwa ${de(len[1] + 3)} Sekunden aufnehmen. In der ersten Sekunde tippst oder ziehst du etwas.` },
            ],
        });
    }

    const total = hasApp ? `${range([main + fam.appSec![0], main + fam.appSec![1]])}` : de(main);
    out.push({
        id: 'cut', title: 'In TikTok schneiden', time: '~5 min', steps: [
            ...(hasApp ? [{ t: 'Beide Clips in TikTok laden: erst du, dann die App.' }] : [{ t: 'Clip in TikTok laden.' }]),
            {
                t: `Deinen Clip antippen: ${speed > 1 ? `Geschwindigkeit ${speed}×, dann ` : ''}auf ${de(main)} Sekunden kürzen.`,
                hint: fam.id === 'long-text' ? 'Kürzer als die Lesezeit ist richtig, dann läuft er nochmal.' : 'Das erste Bild zeigt dich schon mittendrin, nicht beim Hinstellen.',
            },
            ...(hasApp ? [{ t: `App: normale Geschwindigkeit, auf ${range(fam.appSec!)} Sekunden kürzen.`, hint: act ? 'Start: 1 Sekunde vor dem Antippen, der Finger ist schon da. Ende: eine halbe Sekunde nach dem Haken.' : 'Start: kurz bevor sich etwas bewegt.' }] : []),
            { t: 'Hook als Text einfügen: weiß mit schwarzer Kontur, oben im Bild, ab dem ersten Bild und ohne Animation.' },
            hasApp
                ? { t: `Hook antippen, „Dauer festlegen“: von 0 bis ${de(main)} Sekunden, genau bis zum Schnitt.`, hint: reaction ? `Über der App steht nur kurz: „${reaction}“` : 'Über der App steht kein Text.' }
                : { t: 'Der Text bleibt das ganze Video stehen.' },
            { t: `Einmal ganz anschauen: ${total} Sekunden${hasApp ? ', harter Schnitt ohne Übergang' : ''}.` },
        ],
    });

    out.push({
        id: 'post', title: 'Posten', time: '~2 min', steps: [
            { t: 'Beschreibung von oben einfügen und Sound wählen.' },
            { t: 'Inhaltsoffenlegung an, „Deine Marke“.' },
            ...(str(v?.pinnedComment) ? [{ t: 'Nach dem Posten diesen Kommentar schreiben und anheften:', copy: str(v.pinnedComment) }] : []),
        ],
    });
    return out;
}
