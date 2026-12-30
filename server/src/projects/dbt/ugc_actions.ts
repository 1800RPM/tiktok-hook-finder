// The actions for format D "action-proof": something he can do on camera at home that is a real step of an exercise in the
// DBT-Mind app. Every entry names the exact screen, so the app part is never guessed.
// Checked on 2026-12-30 against the app's code (src/data/mockExercises.ts + the ENGLISH texts in src/i18n/translations/en.ts):
// "step" and "stepText" are what the English app shows. Only exercises can be ticked off, skills cannot.

export type UgcAction = {
    id: string; label: string;
    /** what the clip shows, for the hook writer */
    scene: string;
    /** what he does, for the shoot list (German) */
    film: string;
    /** where the phone goes (German) */
    setup: string;
    /** 2 = double speed in TikTok; 1 = leave it */
    speed: 1 | 2;
    exercise: string; search: string; step: number; stepText: string;
    /** the words that have to be readable in the 2-3 s app part */
    show: string;
    note?: string;
};

const TIPP = 'TIPP Skills in Acute Crisis';
const TIPP_NOTE = 'Sie steht mehrmals in der Liste, nimm irgendeine. Nicht im Krisen-Bereich suchen, dort stehen andere Schritte.';
const MOVE = 'Intense exercise: Do 20 squats, push-ups, or rapid stair climbing for 2 minutes';
const COLD = 'Temperature: Submerge your face in cold water for 30 seconds or place an ice pack on your forehead and cheeks';
const SIDE = 'Handy auf Kniehöhe schräg zur Seite stellen, dein ganzer Körper ist im Bild';
const CLOSE = 'Handy auf Augenhöhe hinstellen, Kopf und Schultern im Bild';

export const UGC_ACTIONS: UgcAction[] = [
    { id: 'squats', label: 'Kniebeugen', scene: 'he does squats in the kitchen, whole body in the frame, completely serious face', film: 'Kniebeugen am Stück, ernstes Gesicht', setup: SIDE, speed: 2, exercise: TIPP, search: 'TIPP', step: 4, stepText: MOVE, show: 'Do 20 squats', note: TIPP_NOTE },
    { id: 'pushups', label: 'Liegestütze', scene: 'he does push-ups on the floor at home, his phone lies next to him, completely serious face', film: 'Liegestütze am Stück, dein Handy liegt daneben', setup: 'Handy fast am Boden schräg vor dich stellen, dein ganzer Körper ist im Bild', speed: 2, exercise: TIPP, search: 'TIPP', step: 4, stepText: MOVE, show: 'push-ups', note: TIPP_NOTE },
    { id: 'stairs', label: 'Treppe rennen', scene: 'he runs up and down the stairs at home, completely serious face', film: 'Die Treppe hoch und runter rennen, ohne in die Kamera zu schauen', setup: 'Handy unten an die Treppe stellen, die ganze Treppe ist im Bild', speed: 2, exercise: TIPP, search: 'TIPP', step: 4, stepText: MOVE, show: 'rapid stair climbing', note: TIPP_NOTE },
    { id: 'cold-water', label: 'Gesicht ins Wasser', scene: 'he puts his face into a bowl of cold water on the table, comes up dripping and looks blank', film: 'Gesicht kurz in eine Schüssel mit kaltem Wasser, auftauchen, leer schauen', setup: 'Handy auf den Tisch vor die Schüssel stellen, Kopf und Schüssel im Bild', speed: 1, exercise: TIPP, search: 'TIPP', step: 2, stepText: COLD, show: 'your face in cold water', note: TIPP_NOTE },
    { id: 'ice-pack', label: 'Gefrorenes im Gesicht', scene: 'he takes something frozen out of the freezer and presses it on his face, completely serious', film: 'Etwas Gefrorenes aus dem Gefrierfach holen und ans Gesicht drücken, in einem Zug', setup: 'Handy so hinstellen, dass Gefrierfach und dein Oberkörper im Bild sind', speed: 1, exercise: TIPP, search: 'TIPP', step: 2, stepText: COLD, show: 'an ice pack on your forehead', note: TIPP_NOTE },
    { id: 'tense', label: 'Alles anspannen', scene: 'he sits on the couch and tenses his whole body, fists, shoulders and face, then drops everything at once', film: 'Fäuste, Schultern und Gesicht 5 Sekunden anspannen, dann alles fallen lassen', setup: 'Handy gegenüber vom Sofa hinstellen, Kopf bis Knie im Bild', speed: 1, exercise: TIPP, search: 'TIPP', step: 7, stepText: 'Progressive muscle relaxation: Systematically tense and relax muscle groups', show: 'tense and relax muscle groups', note: TIPP_NOTE },
    { id: 'freeze', label: 'Mitten im Tun einfrieren', scene: 'he walks through the kitchen with a mug and suddenly freezes completely in the middle of the movement', film: 'Loslaufen und mitten in der Bewegung einfrieren, 5 Sekunden halten', setup: SIDE, speed: 1, exercise: 'STOP Skill for Emotional Emergencies', search: 'STOP', step: 2, stepText: "S - STOP: Pause, don't do anything, don't move, freeze", show: "don't move, freeze" },
    { id: 'slow-walk', label: 'Extrem langsam gehen', scene: 'he walks through the hallway in extreme slow motion, one step at a time, completely serious face', film: 'Wie in Zeitlupe durch den Flur gehen, ernstes Gesicht', setup: 'Handy ans Ende des Flurs stellen, dein ganzer Körper ist im Bild', speed: 1, exercise: 'Mindful Walking', search: 'Walking', step: 2, stepText: 'Begin walking at a natural pace, slower than usual', show: 'slower than usual' },
    { id: 'half-smile', label: 'Halbes Lächeln', scene: 'close-up of his face, first completely annoyed, then the corners of his mouth go up a tiny bit and stay there', film: 'Genervt schauen, dann die Mundwinkel ganz leicht hochziehen und halten', setup: CLOSE, speed: 1, exercise: 'Half-Smile Technique', search: 'Half-Smile', step: 2, stepText: 'Slightly turn up the corners of your mouth - just enough to feel it', show: 'turn up the corners of your mouth' },
    { id: 'opposite', label: 'Haltung umdrehen', scene: 'he sits collapsed on the couch, then stands up very straight, chest out, chin up, as if he had won something', film: 'Zusammengesunken sitzen, dann aufstehen: Brust raus, Kinn hoch, halten', setup: 'Handy gegenüber vom Sofa hinstellen, auch im Stehen ist dein Kopf im Bild', speed: 1, exercise: 'Opposite Action', search: 'Opposite', step: 3, stepText: 'Perform the opposite behavior fully (with facial expression, posture, action)', show: 'the opposite behavior' },
];

export const actionById = (id: any): UgcAction | undefined => UGC_ACTIONS.find((a) => a.id === String(id || ''));
/** The app part as a shot; "app screen" is what the format check looks for. */
export const appShotOf = (a: UgcAction) => `app screen, filmed off his phone: his finger ticks off step ${a.step} of "${a.exercise}": "${a.stepText}"`;
export const ACTIONS_PROMPT = () => `THE ONLY ACTIONS THAT HAVE A MATCHING APP STEP ("action" is one of these ids):
${UGC_ACTIONS.map((a) => `- "${a.id}": ${a.scene}. App step: "${a.stepText}"`).join('\n')}`;

const WORDS: [string, RegExp][] = [
    ['squats', /squat|kniebeug/i], ['pushups', /push[\s-]?up|liegest/i], ['stairs', /stair|treppe/i],
    ['cold-water', /bowl of|cold water|(face|gesicht).{0,20}(wasser|water)|schüssel/i], ['ice-pack', /ice|frozen|freezer|broccoli|peas|\beis|gefror|kühl/i],
    ['tense', /tens(e|es|ing) (his|my|the|every|all)|anspann/i], ['freeze', /freez(e|es|ing)\b|einfrier|erstarr/i], ['slow-walk', /slow(ly)?.{0,12}walk|walk.{0,40}slow|zeitlupe/i],
    ['half-smile', /half[\s-]?smile|corners of (my|his)|mundwinkel|halbes lächeln/i], ['opposite', /opposite|chest out|brust raus|haltung/i],
];
/** The action an older script or a note is about; undefined when it fits none, then he picks one. */
export const guessAction = (text: string): UgcAction | undefined => actionById(WORDS.find(([, re]) => re.test(String(text || '')))?.[0]);
