// The UGC formats the Studio works with (founder's definition, 2026-12-23; D added 2026-12-30 and now the main one):
//   D "action-proof" he does a real app step on camera + one line, then 2-3 s of the phone where he ticks that step off
//   A "hook-video"  one line over the clip, the line itself hints at the dbt app, no app screen
//   B "hook-demo"   face + one line, hard cut to the app screen that answers the line
//   C "long-text"   one short paragraph over an everyday clip, app only as a detail or in the caption
// Lives in code (not in the gitignored formats.json) so every machine has the same rules.
// Numbers come from real videos checked frame by frame: research/tiktok/ugc_test_2026-12/FORMATS.md.
// "gist" describes what the original's text does; it is not the original wording.

import { ACTIONS_PROMPT, actionById, claimsTooMuch } from './ugc_actions';

export type FamilyId = 'action-proof' | 'hook-video' | 'hook-demo' | 'long-text';
export type FormatIssue = { rule: string; severity: 'block' | 'warn'; text: string };
export type CutBlock = { from: number; to: number; text: string; role: string; /** top edge, 0-1 of the frame height */ y?: number };
export type FamilyExample = {
    id: string; handle: string; app: string; plays: number; sec: number; words?: number;
    gist: string; mechanic: string; appWhere: string;
    /** overlays / shots / demo as seen in the frames */
    overlays: number; shots: number; demo: boolean; male?: boolean;
};
export type Family = {
    id: FamilyId; letter: 'A' | 'B' | 'C' | 'D'; label: string; oneLiner: string; appWhere: string;
    words: [number, number]; secs: [number, number];
    /** default length of the face part and of the app part when cutting */
    faceSec: [number, number]; appSec?: [number, number];
    steps: { label: string; note: string }[];
    dos: string[]; examples: FamilyExample[];
    /** the format we film most right now; listed first and preselected */
    main?: boolean;
};

export const UGC_FAMILIES: Family[] = [
    {
        id: 'action-proof', letter: 'D', label: 'Handlung + App-Beweis', main: true,
        oneLiner: 'Du machst, was die App will, mit einer Zeile darüber. Dann 2–3 s dein Handy: Finger hakt genau diesen Schritt ab.',
        appWhere: 'In der Zeile und am Ende 2–3 s, abgefilmt',
        words: [8, 18], secs: [7, 11], faceSec: [5, 8], appSec: [2, 3],
        steps: [{ label: 'Handlung + Zeile', note: '5–8 s' }, { label: 'Schritt in der App abhaken', note: '2–3 s' }],
        dos: [
            'Im ersten Bild bewegst du dich schon. Ernstes Gesicht, kein Spielen.',
            'Die Zeile sagt, was wehtut, und was die App dich deshalb machen lässt. „dbt app“ steht drin.',
            'Die App ist der Beweis: Man sieht genau den Schritt, den du gerade machst, und wie du ihn abhakst.',
            'Das Handy wird abgefilmt, im selben Raum. So gehört es zur Szene und wirkt nicht wie Werbung.',
        ],
        examples: [
            { id: '7079269522154327339', handle: 'alexandbeepo', app: 'Finch', plays: 13_300_000, sec: 10, words: 15, gist: 'doing a silly exercise only because the app character wants it; the last 2 s show his finger completing exactly that goal on the filmed phone', mechanic: 'A grown man does something slightly humiliating because an app told him to. The filmed phone at the end proves that the app really asked for it.', appWhere: 'in der Zeile und die letzten 2 s, abgefilmt', overlays: 1, shots: 2, demo: true, male: true },
        ],
    },
    {
        id: 'hook-video', letter: 'A', label: 'Hook + Video',
        oneLiner: 'Eine Zeile über deinem Clip, die ganze Zeit. Kein App-Screen.',
        appWhere: 'In der Zeile steht „dbt app“',
        words: [6, 24], secs: [5, 10], faceSec: [5, 10],
        steps: [{ label: 'Dein Clip + eine Zeile', note: '5–10 s' }],
        dos: [
            'Die Zeile erwähnt „my dbt app“, sonst sieht niemand, dass es eine App gibt.',
            'Du machst im Bild genau das, was die Zeile sagt. Das Komische ist die Handlung.',
            'Die App ist der Chef oder die Nervensäge, nie die Hilfe. Der Skill wird nicht erklärt.',
            'Trocken schauen, nicht spielen.',
        ],
        examples: [
            { id: '7485808545716325654', handle: 'ola.airbuds', app: 'Airbuds', plays: 7_800_000, sec: 8, gist: 'a relatable everyday line that has the app name inside it', mechanic: 'The app is a normal word in a relatable sentence, so the line never reads as an ad and the comments ask about it.', appWhere: 'nur in der Zeile', overlays: 1, shots: 1, demo: false },
            { id: '7715062780977564958', handle: 'nikkilovesmusic11', app: 'EQUALS', plays: 4_700_000, sec: 7.5, gist: 'everyone talks about one trend, but this app is the better one; she dances', mechanic: 'Rides a trend everybody knows and drops the app into it as the insider pick.', appWhere: 'nur in der Zeile', overlays: 1, shots: 1, demo: false },
        ],
    },
    {
        id: 'hook-demo', letter: 'B', label: 'Hook + App-Demo',
        oneLiner: 'Dein Gesicht mit einer Zeile, dann harter Schnitt auf die App, die die Zeile beantwortet.',
        appWhere: 'Ab Sekunde 4–5, bildschirmfüllend',
        words: [6, 24], secs: [7, 11], faceSec: [3.5, 5.5], appSec: [3, 5.5],
        steps: [{ label: 'Gesicht + Zeile', note: '4–5 s' }, { label: 'App-Aufnahme als Antwort', note: '3–5 s' }],
        dos: [
            'Die Zeile macht eine Frage auf. Der App-Screen ist die Antwort, keine Funktions-Tour.',
            'Starkes Gesicht in Sekunde 1: ertappt, entsetzt oder komplett leer.',
            'Der App-Teil ist immer ein Video, abgefilmt oder aufgenommen, nie ein Screenshot. In der ersten Sekunde bewegt sich etwas. Optional eine Mini-Reaktion darüber.',
        ],
        examples: [
            { id: '7641092884820725000', handle: 'brit.pregnancy', app: 'Musa', plays: 1_000_000, sec: 8.5, gist: 'a shocked question about her own body, then the app explains it with a one-word reaction on top', mechanic: 'The line opens a question the viewer has too. The app screen is the answer, so the cut feels like a reveal and not like an ad.', appWhere: 'nach ca. 5 s, kleine Reaktion obendrauf', overlays: 2, shots: 2, demo: true },
            { id: '7622218651889847565', handle: 'bledarrrrg', app: 'GoTall', plays: 677_000, sec: 11, words: 26, gist: 'a long self-doubt sentence about his height that stays on, the app fades in over his face', mechanic: 'A man says the insecure thought out loud; the app screen shows the number behind it.', appWhere: 'blendet über dem Gesicht ein', overlays: 1, shots: 2, demo: true, male: true },
            { id: '7644064096421203218', handle: 'brit.pregnancy', app: 'Musa', plays: 293_000, sec: 7.6, gist: 'a question, then the app with a short surprised line on top', mechanic: 'Same recipe as the 1.0M video on the same account: question, cut, tiny reaction.', appWhere: 'nach ca. 4 s', overlays: 2, shots: 2, demo: true },
            { id: '7526289996081286413', handle: 'ashlynnaspires', app: 'Notion', plays: 264_000, sec: 15, gist: 'face with one line, then the filmed laptop screen', mechanic: 'The screen is filmed, not recorded, so it looks like a real moment.', appWhere: 'abgefilmter Bildschirm', overlays: 1, shots: 2, demo: true },
        ],
    },
    {
        id: 'long-text', letter: 'C', label: 'Long Text',
        oneLiner: 'Ein kurzer Absatz über einem Alltagsclip. Lesen dauert länger als das Video, also läuft es nochmal.',
        appWhere: 'Als Detail im Text oder nur in der Caption',
        words: [25, 52], secs: [5, 9], faceSec: [5, 9],
        steps: [{ label: 'Alltagsclip + ganzer Text', note: '5–9 s' }],
        dos: [
            'Eine winzige Geschichte oder eine seltsam genaue Beobachtung. Meist lustig.',
            'Keine Lektion, kein „was ich alles probiert habe“, kein Happy End.',
            'Der letzte Satz ist die Pointe.',
        ],
        examples: [
            { id: '7495563938483146030', handle: 'idiomas_con_belu', app: 'Airlearn', plays: 12_700_000, sec: 9, words: 29, gist: 'one tiny language situation told like a message to a friend', mechanic: 'One oddly exact observation; people read it twice and tag someone.', appWhere: 'nur in der Caption', overlays: 1, shots: 1, demo: false },
            { id: '7464735399865355566', handle: 'jadehou.airbuds', app: 'Airbuds', plays: 5_800_000, sec: 5.5, words: 36, gist: 'a small embarrassing story in which the app is the thing that exposes her', mechanic: 'The app is a prop in an embarrassing story, so it is remembered without being sold.', appWhere: 'Teil der peinlichen Geschichte', overlays: 1, shots: 1, demo: false },
            { id: '7613113821221227808', handle: 'yoursisterkacey', app: 'Finch', plays: 4_900_000, sec: 7, words: 37, gist: 'one very specific thought about growing up and coping', mechanic: 'Says a private thought so exactly that readers feel caught.', appWhere: 'nur in der Caption', overlays: 1, shots: 1, demo: false },
            { id: '7718196716310154510', handle: 'victoria.blessed70', app: 'Creed', plays: 945_000, sec: 5, words: 46, gist: 'an absurd ex story whose very last words are the punchline', mechanic: 'Everything builds to the last three words; you have to finish it, and the clip loops meanwhile.', appWhere: 'nur in der Caption', overlays: 1, shots: 1, demo: false },
        ],
    },
];

export const FAMILY_IDS = UGC_FAMILIES.map((f) => f.id) as string[];
export const familyById = (id: any): Family | undefined => UGC_FAMILIES.find((f) => f.id === String(id || ''));
/** Formats that end on the app screen: they need a second clip. */
export const hasAppPart = (id: any): boolean => !!familyById(id)?.appSec;
/** Formats whose line has to carry "dbt app" and follows the hook shapes. */
export const needsAppHint = (id: any): boolean => ['action-proof', 'hook-video'].includes(String(id || ''));
/** Families a stored script may carry. Talking head is legacy: kept readable, no longer generated. */
export const KNOWN_FAMILIES = [...FAMILY_IDS, 'product-talking-head'];

const str = (v: any) => (typeof v === 'string' ? v : v == null ? '' : String(v)).trim();
const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export const countWords = (t: string) => str(t).replace(/#\w+/g, '').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const r1 = (x: number) => Math.round(x * 10) / 10;

// ---------- format rules (deterministic) ----------

/** The line hints at the app without its name ("my dbt app"). */
export const APP_HINT = /\b(dbt|skills?)\s+app\b/i;
const APP_SHOT = /(screen[\s-]?(record(ing)?|rec\b|capture)|screenshot|app[\s-]?(ui|screen|demo)|recording\s+of|\bui\b|\bdemo\b)/i;
const STILL_SHOT = /\b(screenshots?|still\s+(image|frame|shot)|static\s+(image|screen|shot)|photo of the (app|screen)|mock-?ups?)\b/i;
const NO_APP_SHOT = /\bno\s+app\s+(screen|demo|ui)\b/ig;
const RECOVERY_ARC = /\b(changed everything|game[\s-]?changer|so i (tried|started|downloaded)|then i (tried|found|discovered|started using)|i('?ve| have) tried everything|now i('?m| am| feel) (finally |so much |much )?(better|okay|calm|fine|free)|fast forward|ever since then|what i learned|the lesson)\b/i;

export function isAppShot(sh: any): boolean {
    const label = `${str(sh?.what)} ${str(sh?.framing)} ${str(sh?.tip)}`.replace(NO_APP_SHOT, '');
    return APP_SHOT.test(label);
}

/** Does this script really follow its format? Only for scripts that carry one of the three. */
export function lintFamily(v: any): FormatIssue[] {
    const fam = familyById(v?.family);
    if (!fam) return [];
    const out: FormatIssue[] = [];
    const add = (rule: string, severity: 'block' | 'warn', text: string) => out.push({ rule, severity, text });
    const timeline: any[] = (Array.isArray(v?.textTimeline) ? v.textTimeline : []).filter((b: any) => str(b?.text));
    const shots: any[] = Array.isArray(v?.shots) ? v.shots : [];
    const main = str(timeline.find((b) => str(b.role) === 'hook')?.text) || str(timeline[0]?.text) || str(v?.hook);
    const w = countWords(main);
    const total = Math.max(shots.reduce((a, sh) => a + Math.max(0, num(sh?.sec)), 0), timeline.reduce((m, b) => Math.max(m, num(b.to)), 0));
    const appShots = shots.filter(isAppShot);

    if (total && (total < fam.secs[0] - 1 || total > fam.secs[1] + 2)) {
        add('format-length', 'warn', `Format ${fam.letter} läuft ${fam.secs[0]}–${fam.secs[1]} s, dieses Script ${r1(total)} s.`);
    }
    if (fam.id === 'hook-video') {
        if (main && !APP_HINT.test(main)) add('format-app-hint', 'block', 'Format A zeigt keinen App-Screen, also muss die Zeile „dbt app“ enthalten. Sonst merkt niemand, dass es eine App gibt.');
        if (main && explainsSkill(main)) add('format-explains', 'warn', 'Die Zeile erklärt den Skill (Skill-Name, Tension-Zahl oder Wirkung). Die Vorbilder schimpfen nur über die App. Der Skill gehört in den angehefteten Kommentar.');
        if (appShots.length) add('format-app-shot', 'block', 'Format A hat keinen App-Screen. Nimm den App-Shot raus oder wechsle zu Format B.');
        if (timeline.length > 1) add('format-overlays', 'block', `Format A hat genau eine Zeile, dieses Script hat ${timeline.length} Textblöcke.`);
    }
    if (fam.id === 'action-proof') {
        if (claimsTooMuch(actionById(v?.action), main)) add('format-own-exercise', 'block', 'Diese Übung hast du selbst in die App eingetragen. Die Zeile sagt deshalb „i put … in my dbt app“, nicht, dass die App sie dir vorgibt.');
        if (main && !APP_HINT.test(main)) add('format-app-hint', 'block', 'In Format D steht „dbt app“ in der Zeile. Sonst versteht man den App-Teil am Ende nicht.');
        if (main && explainsSkill(main)) add('format-explains', 'warn', 'Die Zeile erklärt den Skill (Skill-Name, Tension-Zahl oder Wirkung). Der Skill gehört in den angehefteten Kommentar.');
        if (shots.length && !appShots.length) add('format-app-shot', 'block', 'Format D endet auf deinem Handy: Finger hakt genau den Schritt ab, den du gerade machst.');
        if (appShots.some((sh) => STILL_SHOT.test(str(sh?.what)))) add('format-app-still', 'block', 'Der App-Teil ist immer ein Video, kein Screenshot und kein Standbild.');
        if (shots.length && isAppShot(shots[0])) add('format-face-first', 'block', 'Format D beginnt mit deiner Handlung. Die App kommt erst danach.');
        const appSec = appShots.reduce((a, sh) => a + num(sh?.sec), 0);
        if (appSec > 4) add('format-cut', 'warn', `Der App-Teil dauert ${r1(appSec)} s. Beim Vorbild sind es rund 2 s.`);
        if (timeline.length > 1) add('format-overlays', 'block', `Format D hat genau eine Zeile, dieses Script hat ${timeline.length} Textblöcke.`);
    }
    if (fam.id === 'hook-demo') {
        if (shots.length && !appShots.length) add('format-app-shot', 'block', 'Format B braucht nach dem Gesicht ein Video der App, die die Zeile beantwortet.');
        if (appShots.some((sh) => STILL_SHOT.test(str(sh?.what)))) add('format-app-still', 'block', 'Der App-Teil ist immer ein Video, kein Screenshot und kein Standbild.');
        if (shots.length && isAppShot(shots[0])) add('format-face-first', 'block', 'Format B beginnt mit deinem Gesicht. Der App-Screen kommt erst danach.');
        if (appShots.length) {
            const face = shots.slice(0, shots.findIndex(isAppShot)).reduce((a, sh) => a + num(sh?.sec), 0);
            if (face && (face < 3 || face > 7)) add('format-cut', 'warn', `Der App-Screen kommt bei ${r1(face)} s. In den Vorbildern kommt er nach 4–5 s.`);
        }
        if (timeline.length > 2) add('format-overlays', 'block', `Format B hat eine Zeile und höchstens eine Mini-Reaktion, dieses Script hat ${timeline.length} Textblöcke.`);
        const reaction = timeline.find((b) => str(b.text) !== main);
        if (reaction && countWords(reaction.text) > 6) add('format-reaction', 'warn', `Die Reaktion über der App hat ${countWords(reaction.text)} Wörter. In den Vorbildern sind es 1–4.`);
    }
    if (fam.id === 'long-text') {
        if (w > 65) add('format-words', 'block', `${w} Wörter. Die Vorbilder haben 26–52, kürze auf höchstens ${fam.words[1]}.`);
        else if (w > fam.words[1]) add('format-words', 'warn', `${w} Wörter. Die Vorbilder haben 26–52.`);
        else if (w && w < 20) add('format-words', 'block', `Nur ${w} Wörter. Das ist eine Hook, kein Long Text (${fam.words[0]}–${fam.words[1]} Wörter).`);
        else if (w && w < fam.words[0]) add('format-words', 'warn', `${w} Wörter. Die Vorbilder haben 26–52.`);
        if (timeline.length > 1) add('format-overlays', 'block', 'Long Text ist ein einziger Absatz, der den ganzen Clip steht.');
        if (appShots.length) add('format-app-shot', 'block', 'Long Text zeigt keinen App-Screen. Die App ist ein Detail im Text oder steht in der Caption.');
        const arc = main.match(RECOVERY_ARC);
        if (arc) add('format-arc', 'warn', `„${arc[0]}“ klingt nach Heilungsgeschichte. Keins der Vorbilder macht das: eine kleine Szene, Pointe, fertig.`);
    }
    return out;
}

// ---------- which format a proof or an old script belongs to ----------

export function familyForProof(proof: any): FamilyId {
    const known = UGC_FAMILIES.find((f) => f.examples.some((e) => e.id === String(proof?.id)));
    if (known) return known.id;
    const st = proof?.structure && typeof proof.structure === 'object' ? proof.structure : null;
    // D needs a real action before the app, which a proof does not tell us: demos count as B until somebody picks D by hand.
    const demo = st && typeof st.demo === 'boolean' ? st.demo : ['face-then-demo', 'screen-recording'].includes(str(proof?.demoType));
    if (demo) return 'hook-demo';
    return countWords(str(proof?.hookText)) >= 25 ? 'long-text' : 'hook-video';
}

// ---------- prompt text ----------

const fmtPlays = (p: number) => (p >= 1e6 ? `${(p / 1e6).toFixed(1)}M` : `${Math.round(p / 1000)}k`);

/** The line shapes for format A, read off 50 silent app videos (2026-12-25, research/tiktok/ugc_test_2026-12/BROCCOLI_HOOKS_50.md).
 *  In those the app is the boss or the nuisance, never the helper. "inner-thought" was added 2026-12-29 for clips where he only looks:
 *  the line is a thought, never the scene (13 real face clips in BATHROOM_HOOKS.md in the same folder). */
/** What the app really gives, checked in the app's own texts on 2026-12-29 (tension check, worksheets, skill steps). Three blind reviewers
 *  found the older hooks funny but useless: the app only asked or quipped, so nobody wanted it (BATHROOM_HOOKS.md, round 4). */
export const APP_GIVES = `WHAT THE DBT APP REALLY GIVES YOU (the only things it may do in a line):
  1. you rate how upset you are from 0 to 100 and it shows you which skills fit exactly that number, so you do not have to think
  2. when it is really bad it goes for the body: face in cold water for 30 seconds, an ice pack or something frozen on your cheeks, 20 squats, running up the stairs
  3. a slow breathing exercise where you follow a light with your eyes, in for 4, out for 6
  4. it makes you split what really happened from the story in your head, and write down three other explanations for it
  5. it has you do the full opposite of what the feeling wants, including your face and your posture
  6. a hard conversation, prepared before you have it: it wants you to say no without saying sorry for it, say what you want in one clear sentence, and look confident even when you are not
  7. all the coping skills in one place with the steps, for the moment in which you remember none of them
  8. tiny body things: a half smile, open hands, unclenching your jaw (never during something really bad like a layoff, that reads as mockery)
It is not a chatbot in these lines: no witty replies, no comebacks, no "it said wave", no checking whether he is sure.`;

/** The curiosity gap: too vague and nobody cares, too complete and there is nothing left to want. Shared by both writers and the judge. */
export const OPEN_QUESTION = `ONE QUESTION STAYS OPEN, AND IT IS ABOUT THE APP: "why would that help", "wait is that a real thing", "does that work". That question comes by itself when the line has only TWO parts: one small hurt she knows from her own week, then one odd thing the app has him do about it. Stop there. No third step (what he did next, who saw it, what he decided), it makes her ask about the scene and not about the app. Never say how it ended.
  Curious is not confused. If her question would be "what does that mean", "explanations of what", "what plan" or "87 of what", the line has failed. Say the app's thing in words a stranger gets cold: not "wanted three other explanations" but three reasons for the "ok." that are not "she hates me"; not "the plan" or "has steps for" (that is a feature list, and an ad) but the one thing it wants, like saying no without apologizing; not a bare number but that he had to rate how upset it made him.
  Real lines that a stranger liked: "just cried over a thumbs up and my dbt app wants frozen peas on my face", "saw them hanging out without me and my dbt app wants my face in cold water", "got a dry 'ok.' and my dbt app made me write three explanations besides 'hates me'". Steal the build, never the words, the trigger or the object.
  Funny and natural come first, a stiff line is dead. No teaser words: "wait for it", "you won't believe", "this one thing", "guess what", "part 2".`;

export const HOOK_SHAPES = [
    {
        id: 'app-is-the-reason', label: 'App als Grund',
        how: 'He does something silly and annoying, and the only reason is that the dbt app wants it. Grumpy obedience. Strongest version: put one mocking everyday word ("stupid", "dumb little") on the action AND echo the same word later in the line on something else, so the second one is the laugh.',
        originals: ['"Doing stupid push ups for my finch to go on a stupid adventure" (Finch, 13.3M)', '"added a guy on airbuds because he said he liked metal too and this is the first song i saw" (Airbuds, 1.1M)'],
    },
    {
        id: 'app-acts-up', label: 'App als Nervensäge',
        how: 'A tiny story: he was in a bad moment, and the dbt app came with something absurdly practical that it really does (see the list). It sends him somewhere or makes him do it, and the last words are the surprise. He is annoyed that this is the plan, and the viewer thinks: ok but I want that too.',
        originals: ['"pov: todays BeReal had the worst timing" (BeReal, 10.2M)', '"My sleep cycle app after i toss and turn for an hour" (Sleep Cycle, 2.9M)'],
    },
    {
        id: 'only-me', label: 'Frage an alle',
        how: 'An honest, slightly worried question to everybody about a FEELING or HABIT they all have (replaying a text, being mad over nothing, lying awake), and the dbt app is the one who had an actual thing to do about it. Everybody can answer it, also people who have never seen a dbt app. Never a question about the app itself ("does your dbt app", "or only mine"): almost nobody has one.',
        originals: ['"sooo is anyone else having period symptoms but no period?!?" (Stardust, 836k)', '"if your man isn\'t making you log hearts on flo daily what\'s he even doing" (Flo, 1.7M)'],
    },
    {
        id: 'inner-thought', label: 'Gedanke',
        how: `The clip is only his face, and the line is the THOUGHT behind that face, typed like a message to a friend. It never says where he is or what he is doing right now. "dbt app" is what the sentence is ABOUT: take the app away and nothing is left. One of four turns:
  (a) confession: something slightly embarrassing that everybody does (being mad on purpose, rereading a text), and the one thing the app gave him for it;
  (b) uncomfortable truth: what he found out when the app made him split the facts from the story, or do the opposite;
  (c) the bad moment itself: exactly when his head stops working (one everyday trigger), and what the app has for exactly then;
  (d) news: "just found out", "yall", and then the awkward consequence.
  The last words turn it: they expose HIM (never BPD, never other people as crazy).`,
        originals: ['"Learning how the Hinge algorithm works means accepting that u might be chopped" (Hinge, 3.6M, just a face)', '"how quickly I open the flo app when I start crying over nothing" (Flo, 14.0M, just a face)', '"Just found out Life360 stops tracking you when you put your phone on DND" (Life360, 3.2M, a face looking to the side)', '"YALL someone ordered from my depop and they live 20 mins away" (Depop, 3.6M, just a face)'],
    },
] as const;
export const shapeById = (id: any) => HOOK_SHAPES.find((h) => h.id === String(id || ''));

/** A face-only line that narrates the scene (where he is, what he does there) or carries the app along like luggage. None of the
 *  13 real face clips we read says where the person is; the founder rejected such lines on 2026-12-29. */
const NARRATES = /\b(in|to|from) (the|this|my) (bathroom|toilet|hallway|kitchen|bedroom|car)\b|\b(standing|sitting|hiding|staring) (here|in|at)\b|\b(in|out) (here|there)\b|\b(with|and) my dbt app( and i)?\b(?! (asks?|asked|says?|said|wants?|told|tells?|just|still|keeps?|has|had|is|was|thinks?|knows?|makes?|made)\b)/i;
export const narratesScene = (t: any) => NARRATES.test(str(t));

/** A line that only people who already own a dbt app can answer or get. The posts are there for people who do not have one yet (founder, 2026-12-29). */
const OWNERS_ONLY = /\b(your|yalls?|y'alls?|their|anyone else'?s?|everyone'?s|everybody'?s) dbt app\b|\bdbt app (users|people|girlies|owners)\b|\bdbt app\b.*\b(just|only) mine\b|^(is it (normal|just me)|do (yall|y'all|you)|does (everyone|everybody|anyone|anybody)( else)?|anyone else)\b.*\b(when|that|if|to|with) (the|their|a|my) dbt app\b|\b(having|getting|owning) a dbt app\b/i;
export const ownersOnly = (t: any) => OWNERS_ONLY.test(str(t).replace(/[’‘]/g, "'"));

/** A format A line that teaches the skill instead of complaining about it: skill names, tension numbers, what cold does to the body. */
const EXPLAINS = /\b(tipp|accepts|improve skill|dear ?man|wise mind|opposite action|paced breathing|radical acceptance|urge surfing)\b|\b(tension|distress|anspannung)\b[^.?!]{0,20}\d|\b(calms?|regulates?|resets?|activates?)\b[^.?!]{0,20}\b(body|nervous system|nerves|brain)\b/i;
export const explainsSkill = (t: any) => EXPLAINS.test(str(t));

const SHAPES_PROMPT = `THE LINE HAS ONE OF FOUR SHAPES (read off real app videos; for format A this wins over every general hook rule, also over "short wins" and "use a number"):
${HOOK_SHAPES.map((h) => `- "${h.id}": ${h.how}\n  Real lines (steal the shape, never the words): ${h.originals.join('; ')}`).join('\n')}
What all of them share:
- SHE HAS NO DBT APP and did not know they exist. These lines are there to make her want one, so she must get the line without owning it. It starts from something she knows from her own life (a dry "ok.", being mad all day, a text she regrets), and the app does ONE thing she understands at once and would secretly like to have done to her. Flo or BeReal can joke about using the app because everybody has it; we cannot. Dead: questions to other owners, habits only an owner has (the slider, the check-in, rounding a number down), "having a dbt app means".
- THE APP GIVES HER SOMETHING. Flo can be a joke because everybody knows what it does; nobody knows what a dbt app does, so the line has to show it inside the joke: a bad moment she knows + one concrete thing from the list below that the app has for it. Test 1: a stranger reads only this line, can she say in eight words what the app would do for HER? Test 2: take the joke out, is there still a reason to want it? An app that only asks, nags, notices, comments or quips fails both.
- THE ORDER: his mess first (the bad moment, in his words), then the one real thing the app has him do about it, concrete enough to picture (frozen peas on his face, three reasons for the "ok." that are not about him). The joke lands on him, the app is the useful one.
- ${OPEN_QUESTION}
- Never start with what the app has or is ("my dbt app has", "found out my dbt app", "my dbt app makes me"), and never "told my dbt app X and it said Y".
- Still a person talking and not an ad: he admits it grudgingly, embarrassed or deadpan. Dead: "helps me", "changed", "the best", "you need", "finally", "thank you", "on shift", "does the thinking for me", "you tell my dbt app". Never that it worked or that he is calm now, unless the founder's note says he really did it.
- Every line uses a DIFFERENT thing from the list; at most two lines are about cold water, ice or something frozen, unless that is what he does in the clip.
${APP_GIVES}
- The skill is NEVER explained: no skill name (tipp, opposite action), no "tension" or "distress", no "cold calms the body". A bare number ("at an 87", "94 out of 100 upset") means nothing to a stranger: he rates how upset something made him, and what it was is in the line. The skill goes into the pinned comment.
- 9-16 words, never more, ONE sentence in one breath, one idea; a second half goes into the description, like a text to a friend. Cut every word that explains ("which is why", "so that", "in one place", "just gives me the steps for"): name the moment, name the thing, stop on the surprise. No afterthought sentence behind it ("the broccoli was for dinner" style add-ons kill it). If he does something with an object, that object is in the line. If he only looks, use "inner-thought" and leave the room alone: where he sits and what hangs behind him is never in the line. The funniest words come last.
- The mocking-word echo is one trick, not the style: at most one line in three uses it.
- Test: read it without the clip. If nobody would smile or answer, throw it away.`;

const FAMILY_PROMPTS: Record<FamilyId, string> = {
    'action-proof': `FORMAT D "action-proof": he does ONE slightly ridiculous real action for 5-8 s with one line over it, then a hard cut to 2-3 s of his phone, filmed by a second phone: his finger ticks off exactly that step in the dbt app. 7-11 s in total, silent.
- The joke of the format: the line sounds made up, and then the phone proves that the app really asks for it. So the line and the action are the SAME step, and the line never mentions the ticking, the phone or the proof.
- The line MUST contain "dbt app" (usually "my dbt app"). Never the app's name. It names his small mess first, then the action, in words a stranger pictures at once.
- The app function in EVERY line is the one step he films. Lines differ in the trigger, the build and the joke, never in what the app wants. This wins over "every line uses a different thing" below, and "inner-thought" does not exist here.
- The level to reach, a line of his own video that turned out great and scores an 8: "too mad to sleep so my dbt app has me doing squats in the kitchen". One plain feeling, one odd thing the app has him do, one place, stop. Never reuse its trigger or its wording.
- The first frame is already in motion, his face stays completely serious.
- 8-16 words. textTimeline = exactly ONE block, role "hook", from 0 to the cut. Nothing is written over the app.
- shots = exactly TWO: first the action (5-7 s), then one of 2.5 s whose "what" starts with "app screen, filmed off his phone: " and names the exercise and the step.
${ACTIONS_PROMPT()}

${SHAPES_PROMPT}`,
    'hook-video': `FORMAT A "hook-video": one line of text over one clip, on screen the whole time. 5-10 s, one shot, silent, NO app screen anywhere.
- Because the app is never shown, the line itself MUST contain "dbt app" (usually "my dbt app"). Never the app's name.
- Either the clip shows him doing one slightly ridiculous real action and the line blames the dbt app for it (the action is a real step of a real DBT skill from the app facts), or he only looks and the line is his thought (shape "inner-thought"). Not a recommendation, but she must see what she would get.
- 6-20 words. textTimeline = exactly ONE block, role "hook", for the whole length. shots = exactly ONE.

${SHAPES_PROMPT}`,
    'hook-demo': `FORMAT B "hook-demo": face with one line for 4-5 s, then a hard cut to a full-screen video of the app for 3-5 s. 7-11 s in total, silent.
- The line opens a question or an unfinished moment. The app screen is the ANSWER or the punchline to exactly that line. Test: cover the app screen; if the line is already complete without it, the idea is not format B.
- The app part is ALWAYS a real video of the phone screen while he uses the app, filmed off or recorded. Never a screenshot, a still image, a mockup or a zoom into a picture.
- Never a feature tour: ONE screen, one thing moves in the first second because he does something (drags a slider, scrolls to a step, taps a button, a timer or light runs).
- Second 1 is a strong face or a strong action (caught, horrified, completely blank). A neutral face is a swipe.
- "dbt app" is not needed in the line, the screen shows it.
- textTimeline = ONE block with role "hook" that ends at the cut, plus OPTIONALLY one reaction of 1-4 words with role "beat" over the app screen (starts at the cut, lasts about 2 s). Nothing else.
- shots = exactly TWO: first him, then one whose "what" starts with "screen recording: " and names the exact app screen and the action we see on it ("drag the slider from 20 to 60"). A screen that just stands there is invalid.`,
    'long-text': `FORMAT C "long-text": ONE paragraph of 25-52 words over an everyday clip of 5-9 s, on screen the whole time. Reading takes longer than the clip, so it loops. That replay is the point.
- It is one tiny scene or one oddly exact observation, told like a text to a friend. Usually funny. The LAST sentence is the punchline.
- FORBIDDEN: a lesson, a list of things he tried, a before/after, a recovery arc, advice, "and then i found".
- The app is either a small prop inside the scene ("my dbt app asked me ...") or not in the text at all (then only in the caption). Never the hero.
- Do not invent biography: write scenes that are true for almost everybody or that he can really do today.
- "hook" = the whole paragraph, and textTimeline = exactly ONE block with the same text, role "hook", for the whole length. shots = exactly ONE, an ordinary moment that fits (couch, bed, kitchen), no app screen.`,
};

/** Two of the five suggestions are unhinged (founder, 2026-12-29). They come from their own call: next to the normal rules the model
 *  only writes polite jokes. No example lines of our own in here, the founder does not want examples to steer unhinged copy. */
export const UNHINGED_COUNT = 2;
export const UNHINGED_PROMPT = `NOW WRITE ONLY UNHINGED LINES. The reader should think "what is wrong with this guy" and send it to a friend in the same second. A clever, nice, relatable line is a FAIL here.
How unhinged works on TikTok:
- He says something insane in the calmest voice there is, as if it were a normal thing to report. No wink, no "lol", no "literally", no exclamation marks.
- SHORT: 8-14 words for a single line. It starts in the middle, with the thought itself. ONE odd thing, in the last two or three words, then stop. No second joke, no explanation, no comedy tag behind it ("for a while", "out loud").
- Two thirds of the lines are things HE DID. A normal feeling everybody has, and then he calmly admits what he did because of it or because the dbt app gave him something short and normal to do. The act is real (he could have done it this week, it takes effort, somebody could have seen him), and no sane person would do it. He took the app at its word, or he thought it through one step too far, and he sees nothing odd about it.
- One third: the app is the strange one. He states the thought and the app comes with something far too practical for it.
- THE ORDER: his mess first (the bad moment, in his words), then the one real thing the app has him do about it, concrete enough to picture (frozen peas on his face, three reasons for the "ok." that are not about him). The joke lands on him, the app is the useful one.
- ${OPEN_QUESTION}
- Never start with what the app has or is ("my dbt app has", "found out my dbt app", "my dbt app makes me"), and never "told my dbt app X and it said Y".
- THE INSANE PART IS A REAL FUNCTION. Whatever the app has him do or gives him is from the list below, unchanged; insane is how far he takes it, where he does it, or how badly it fits the moment. The viewer should think "that cannot be real" and look for the app to check, and find it. Take the joke out: there must still be a reason to want the app. Every line uses a different thing from the list.
${APP_GIVES}
- Escalate before you answer: write the line, then ask "what would he do if he were three notches worse" and keep that version. A line that a normal funny account would post is still too tame. Mild awkwardness (rehearsing an argument, overthinking an "ok.", saying i'm fine) is where the line STARTS, never the joke.
- The madness comes from the LOGIC of exactly this thought. Test: if you can swap the odd thing for another random noun and the line still works, it is only random. Throw it away.
- The dbt app carries the joke. Never bolted on at the end as "and my dbt app logged it / noticed / asked".
- Dead, because it is what an AI writes: a feeling plus a random household object (plant, fridge, toaster, bin, vegetable, unless it is in the clip); the app or his brain as a lawyer, judge, witness, landlord, manager, HR, mediator or detective; objects that talk; fake-exact weekdays, years, clock times and "for three days"; two ideas glued together with "and then".
- US spelling, words a person types. Every line has its own feeling and its own sentence opening. If you have read the joke before, throw it away. She must get it at once, without owning a dbt app.
Real lines with that energy (the energy, never the words or the topic): "pov ur bereal goes off while ur parents are telling u theyre getting a divorce" (BeReal, 5.9M), "celebrating another year of beating teen pregnancy (I'm 28)" (Flo, 19.9M).
LIMITS, even here: the joke is on him and the situation, never on BPD or people with a diagnosis. No crazy-ex, stalking, rage, threats, violence against people or animals, blood, death wishes, funerals, self-harm, suicide, medication, drugs, hospital, therapist as a fool, sex. He never looks unwell or threatening: no notes to strangers, no long anger at a real person, no talking to things. No real people or brands. Not one line about texting an ex or a partner over and over; at most one line about an unanswered message, and he is not panicking in it.`;

export function familyPrompt(id: any): string {
    const f = familyById(id);
    if (!f) return '';
    return `${FAMILY_PROMPTS[f.id]}
What the real videos do (steal the mechanic, never the topic or wording):
${f.examples.map((e) => `- ${e.app} @${e.handle}, ${fmtPlays(e.plays)} views, ${e.sec} s${e.words ? `, ${e.words} words` : ''}: ${e.gist}. Why it works: ${e.mechanic}`).join('\n')}`;
}

export const ALL_FAMILY_PROMPTS = () => UGC_FAMILIES.map((f) => familyPrompt(f.id)).join('\n\n');

// ---------- cutting ----------

export type CutInput = { family: string; hook: string; reaction?: string; mainSec: number; appSec?: number; textPos?: string; reactionPos?: string };
/** Top edge of a text block. Everything stays between TikTok's top bar and the caption area. */
export const TEXT_POS: Record<string, number> = { top: 0.165, middle: 0.4, bottom: 0.6 };
export const posOf = (y: any): string => Object.keys(TEXT_POS).find((k) => Math.abs(TEXT_POS[k]! - Number(y)) < 0.01) || 'top';

/** The burnt-in text blocks for a finished cut. Times are in the finished video. */
export function cutTimeline(c: CutInput): CutBlock[] {
    const main = Math.max(0.5, r2(c.mainSec));
    const out: CutBlock[] = [{ from: 0, to: main, text: str(c.hook), role: 'hook', y: TEXT_POS[str(c.textPos)] ?? TEXT_POS.top! }];
    const app = r2(num(c.appSec));
    if (c.family === 'hook-demo' && str(c.reaction) && app > 0) {
        out.push({ from: main, to: r2(main + Math.min(2.5, app)), text: str(c.reaction), role: 'beat', y: TEXT_POS[str(c.reactionPos)] ?? TEXT_POS.bottom! });
    }
    return out.filter((b) => b.text);
}
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Default in/out when a clip is longer than the format wants. */
export function defaultTake(family: any, slot: 'main' | 'app', durationSec: number): { inSec: number; outSec: number } {
    const f = familyById(family);
    const range = slot === 'app' ? (f?.appSec || [3, 5]) : (f?.faceSec || [5, 10]);
    const want = f?.id === 'hook-demo' ? (slot === 'app' ? 4 : 4.5) : f?.id === 'action-proof' ? (slot === 'app' ? 2.5 : 6) : range[1];
    return { inSec: 0, outSec: r2(Math.min(durationSec, want)) };
}

// ---------- does the app recording really move? ----------

export type Motion = { moving: { from: number; to: number }[] };
/** Turns the times at which the picture changed (first frame excluded) into the moving parts of the clip. */
export function motionFromChanges(times: number[]): Motion {
    const moving: { from: number; to: number }[] = [];
    for (const t of times) {
        const last = moving[moving.length - 1];
        if (last && t - last.to <= 0.5) last.to = r2(t);
        else moving.push({ from: r2(Math.max(0, t - 0.1)), to: r2(t) });
    }
    return { moving };
}
/** Seconds into the take until something moves; null = the whole take is a still. */
export function stillFor(motion: Motion | null | undefined, inSec: number, outSec: number): number | null {
    const m = motion?.moving.find((x) => x.to > inSec + 0.05 && x.from < outSec - 0.05);
    return m ? r2(Math.max(0, m.from - inSec)) : null;
}

// ---------- burnt-in text layout ----------

export type TextStyle = { fontSize: number; wrap: number; lineSpacing: number; look: 'outline' | 'label' };
/** Hook lines are big; a paragraph is smaller so 52 words stay above the face; the reaction is a label. */
export function textStyleFor(family: any, role?: string): TextStyle {
    if (role === 'beat' && String(family) === 'hook-demo') return { fontSize: 58, wrap: 24, lineSpacing: -4, look: 'label' };
    if (String(family) === 'long-text') return { fontSize: 47, wrap: 34, lineSpacing: -2, look: 'outline' };
    return { fontSize: 66, wrap: 24, lineSpacing: -8, look: 'outline' };
}

function greedy(words: string[], max: number): string[] {
    const out: string[] = [];
    let line = '';
    for (const w of words) {
        if (!line) line = w;
        else if ((line + ' ' + w).length <= max) line += ' ' + w;
        else { out.push(line); line = w; }
    }
    if (line) out.push(line);
    return out;
}

/** Same number of lines as greedy wrapping, but evenly filled: no single word left on the last line. */
export function wrapBalanced(text: string, max: number): string[] {
    const out: string[] = [];
    for (const para of String(text || '').replace(/\r/g, '').split('\n')) {
        const words = para.trim().split(/\s+/).filter(Boolean);
        if (!words.length) continue;
        let best = greedy(words, max);
        const longest = Math.max(...words.map((w) => w.length));
        for (let m = max - 1; m >= longest; m--) {
            const next = greedy(words, m);
            if (next.length > best.length) break;
            best = next;
        }
        out.push(...best);
    }
    return out;
}

/** The render font has no emoji; they would come out as empty boxes. */
export const stripEmoji = (t: string) => str(t).replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu, '').replace(/[ \t]{2,}/g, ' ').trim();

// ---------- the examples as evidence rows ----------

export function familyEvidenceRows(): any[] {
    return UGC_FAMILIES.flatMap((f) => f.examples.map((e) => ({
        id: e.id,
        url: `https://www.tiktok.com/@${e.handle}/video/${e.id}`,
        source: 'format-example',
        handle: e.handle, app: e.app,
        stats: { plays: e.plays, at: '2026-12-23' },
        archetype: f.id,
        hookText: `(paraphrased) ${e.gist}`,
        hookMechanic: e.mechanic,
        adaptation: `Format ${f.letter}: ${f.label}`,
        demoType: e.demo ? 'face-then-demo' : 'face-only',
        voice: 'silent',
        fitsUs: { ok: true, blockers: [] },
        structure: { durationSec: e.sec, overlays: e.overlays, overlayTiming: e.overlays > 1 ? 'payoff' : 'whole', shots: e.shots, demo: e.demo, face: true, notes: e.appWhere },
        // already the basis of a format, so it never shows up as an open decision in "Vorlagen"
        queue: { state: 'used', addedAt: '2026-12-23' },
    })));
}
