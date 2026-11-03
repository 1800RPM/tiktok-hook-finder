import { readFileSync } from 'fs';
import path from 'path';
import { logClaudeUsage } from '../../claude_usage';
import { drawBag } from '../../common/draw_bag';
import { buildDescription, buildTitle } from '../dbt/ss_slideshow';
import { memeCtaMode, type MemeCtaMode } from '../dbt/meme_cta';
import { buildEndoHashtags } from './endo_meme_slideshow';
import type { StarterPack, StarterType } from '../dbt/starter_pack';

// The starter-pack carousel of the DBT account (dbt/starter_pack.ts), copied for the German
// Endumi account: one "type" of girl with endo per slide, a cut-out woman, six object stickers,
// three things she says and a Pantone chip. Same layout and renderer (client/starter-pack.js),
// same women folder; the copy is German and lives in the endo rules (endo_ss_hacks.ts): no
// medication, treatment, diagnosis or cure, doctors are never villains, share-first topics.
//
// The DBT version needs one DBT skill per post. Here the useful part is one everyday move that
// makes a bad endo day easier (heat, positions, notes, preparing an appointment, telling people,
// resting), marked per slot like the DBT skill slots.

const OBJECTS: string[] = JSON.parse(readFileSync(path.join(import.meta.dir, '../../../../client/assets/starter-pack/objects.json'), 'utf8'));
const OBJECT_SET = new Set(OBJECTS);
const APP_NAME = 'Endumi';
const APP_PATTERN = /endumi/i;
// A help move said in plain words. Every marked slot has to show one.
// Broad on purpose: 4 of 10 posts failed on the first, narrower list because ordinary German
// ("ich leg mich aufs sofa", "ich sag kurz bescheid") did not match.
const HELP_PATTERN = /wärm|warm|heiß|heiz|badewanne|\bbad\b|dusche|kissen|decke|sofa|couch|\bbett|leg(?:e)? mich|hinleg|liegen|seitlich|embryo|position|knie|notiz|notier|aufschreib|aufgeschrieb|schreib|eintrag|trag(?:e|t)? .*ein|tagebuch|liste|frage|frag\b|termin|plan|kalender|vorher|pause|absag|sag(?:e|t)?\b|erklär|erzähl|zeig|bitte|atm|tee\b|leggings|jogging|gummibund|weite|weich|bequem|ruh|schlaf|vorbereit|tasche|ersatz|wechsel|kit\b|notfall|spazier|langsam|nein\b|endumi/i;

// Words that make a type read as endo at a glance. Without this check the travel post came back
// as plain travel tips ("die, die immer den gangplatz bucht", "ich erkläre das später"): the endo
// reason sat only in the slot brief and never made it onto the slide.
const ENDO_PATTERN = /endo|tag (?:1|2|3|eins|zwei|drei)\b|periode|\bregel\b|meine tage|die tage\b|blutung|zyklus|krampf|krämpf|cramps|schmerz|weh tu|tut weh|unterleib|bauch|blase|wärmflasche|heizkissen|wärmekissen|wärme|frauenarzt|frauenärztin|\bgyn|binde|tampon|menstru|\bpms\b|ausfall|schlechte[nr]? tag|bad day|zieht/i;

type Slot = { d: string; help?: boolean };
type EndoTopic = {
    id: string; covers: string[]; subtitles: string[]; angle: string;
    slots: Slot[]; fixed?: boolean;
    // Written for the partner: every type's third quote is "was sie braucht: ...".
    partner?: boolean;
};

// Topics follow the share map of the Endo-Hacks flow: each one is a moment a girl with endo
// sends to one person (partner, best friend, mum, colleague), and most are topics German endo
// TikTok barely covers (relationship, friends, family, work, travel, toilet days, mood).
export const ENDO_STARTER_TOPICS: EndoTopic[] = [
    { id: 'endo_types', fixed: true,
      covers: ['endo girls starter pack', 'welches endo girl bist du starter pack'], subtitles: ['(welche bist du?)', '(schick es deiner endo-freundin)'],
      angle: 'five kinds of girls with endo, the viewer finds herself and sends it to her endo friend; warm and funny',
      slots: [
          { d: 'the heat queen: a hot water bottle in every room, the heating pad travels with her', help: true },
          { d: 'the planner: knows her bad days in advance and builds her month around them', help: true },
          { d: 'the one who smiles through the meeting and lies down the second she gets home' },
          { d: 'the one who knows every comfy pair of trousers in her wardrobe by heart' },
          { d: 'the one with notes for every appointment, nobody overlooks her anymore', help: true },
      ] },
    { id: 'endo_tag1',
      covers: ['tag 1 mit endo starter pack', 'endo tag 1 starter pack'], subtitles: ['(welche bist du an tag 1?)', '(speichern für nächsten monat)'],
      angle: 'the worst day of the period with endo: the different ways girls get through it, funny and useful',
      slots: [
          { d: 'cancels everything the night before because she knows', help: true },
          { d: 'lives on the sofa with a hot water bottle and a series she has seen five times', help: true },
          { d: 'curls up in the one position that helps a little', help: true },
          { d: 'still goes to work and counts the hours' },
          { d: 'needs her person to just bring tea and not ask' },
          { d: 'has a bad day bag packed for exactly this day', help: true },
      ] },
    { id: 'endo_partner', partner: true,
      covers: ['endo freundin starter pack', 'freundin mit endo starter pack'], subtitles: ['(schick es deinem freund)', '(und was sie braucht)'],
      angle: 'sendable to a partner: each type is one way endo shows up in a relationship, and the third quote tells the partner what helps her; warm, never a complaint about the partner',
      slots: [
          { d: 'says "geht schon" when it really does not' },
          { d: 'has to cancel the date she was looking forward to all week' },
          { d: 'gets snappy on bad days and hates it herself' },
          { d: 'needs heat and quiet, not advice' },
          { d: 'feels guilty for being "too much work" again' },
          { d: 'tells him what helps before it gets bad', help: true },
      ] },
    { id: 'endo_freundinnen',
      covers: ['endo in der freundesgruppe starter pack', 'die endo freundin starter pack'], subtitles: ['(schick es in den gruppenchat)', '(markier deine slide)'],
      angle: 'being the friend with endo: cancelling again, the friends who stay anyway, and the ways she stays close; loving and funny',
      slots: [
          { d: 'the one who has to cancel again and writes a whole paragraph apologising' },
          { d: 'the one whose friends already know the heat pad is coming along' },
          { d: 'the one who suggests the sofa evening instead of the club', help: true },
          { d: 'the one who knows where every toilet in the city is' },
          { d: 'the one who says honestly "heute geht nur eine stunde"', help: true },
          { d: 'the one who sends voice notes from bed instead of coming' },
      ] },
    { id: 'endo_buero',
      covers: ['endo im büro starter pack', 'endo auf der arbeit starter pack'], subtitles: ['(markier deine kollegin)', '(welche bist du?)'],
      angle: 'working, studying or at school with endo: getting through the day with pain nobody sees; funny and kind, never against the boss',
      slots: [
          { d: 'the heat pad under the desk nobody notices', help: true },
          { d: 'the one who smiles through the meeting with pain' },
          { d: 'the bathroom breaks that are really breathing breaks', help: true },
          { d: 'the one who plans the important meetings away from her bad days', help: true },
          { d: 'the one whose drawer is a whole comfort kit', help: true },
          { d: 'the one who finally told her team lead and was relieved' },
      ] },
    { id: 'endo_familie',
      covers: ['endo bei familienfeiern starter pack', 'endo und familie starter pack'], subtitles: ['(schick es deiner mama)', '(welche bist du?)'],
      angle: 'family with endo: birthdays and dinners on a bad day, explaining it to mum, the aunt with advice; warm to the family, never blaming',
      slots: [
          { d: 'hears "stell dich nicht so an" and smiles anyway' },
          { d: 'brings her own hot water bottle to the family dinner', help: true },
          { d: 'leaves the birthday early and feels bad about it' },
          { d: 'the mum who finally gets it and makes tea without asking' },
          { d: 'explains endo to grandma for the fifth time, kindly', help: true },
          { d: 'gets ten tips from the aunt and nods at all of them' },
      ] },
    { id: 'endo_urlaub',
      covers: ['endo im urlaub starter pack', 'reisen mit endo starter pack'], subtitles: ['(markier deine reisebuddy)', '(welche bist du?)'],
      angle: 'travelling with endo: the period that always comes on the trip, the packing, the planning, still having a good time',
      slots: [
          { d: 'packs more heat pads than outfits', help: true },
          { d: 'books the aisle seat, always, for the toilet', help: true },
          { d: 'tag 1 lands exactly on the long train ride' },
          { d: 'plans one lazy day into every holiday', help: true },
          { d: 'lies on the beach with the hot water bottle anyway' },
          { d: 'the travel buddy who just gets it without explanation' },
      ] },
    { id: 'endo_endobelly',
      covers: ['endobelly starter pack', 'endobelly girls starter pack'], subtitles: ['(welche bist du?)', '(schick es deiner endo-freundin)'],
      angle: 'the endobelly: the bloated belly, clothes that suddenly do not fit, getting through the day; funny and kind to her body',
      slots: [
          { d: 'has a whole "endobelly outfit" section in her wardrobe', help: true },
          { d: 'morning flat, evening fifth month' },
          { d: 'gets asked if she is pregnant and has a line ready' },
          { d: 'unbuttons her jeans under the table at dinner' },
          { d: 'lies on her side with a warm pillow until it settles', help: true },
          { d: 'takes a photo of her belly to show at the appointment', help: true },
      ] },
    { id: 'endo_muede',
      covers: ['endo müdigkeit starter pack', 'endo erschöpfung starter pack'], subtitles: ['(sieht man nicht, ist aber da)', '(welche bist du?)'],
      angle: 'the endo fatigue: tired for no visible reason, the guilt, and the girls who rest without apologising',
      slots: [
          { d: 'needs a nap after a normal day' },
          { d: 'hears "du hast doch nichts gemacht" and is still exhausted' },
          { d: 'plans one thing per day and that is enough', help: true },
          { d: 'rests without earning it first', help: true },
          { d: 'cancels and stays home without explaining for an hour' },
          { d: 'has a day per week with nothing planned', help: true },
      ] },
    { id: 'endo_termin',
      covers: ['endo vor dem frauenarzttermin starter pack', 'endo arzttermin starter pack'], subtitles: ['(welche bist du?)', '(speichern für den nächsten termin)'],
      angle: 'the gyn appointment with endo: nerves, preparation, finally being heard; the doctor is never the villain',
      slots: [
          { d: 'has a list of questions, the most important one first', help: true },
          { d: 'forgets half of it in the room and remembers on the stairs' },
          { d: 'wrote down for weeks when exactly it hurts', help: true },
          { d: 'brings her person along so someone hears it too', help: true },
          { d: 'plays down the pain as soon as she sits there' },
          { d: 'buys herself something nice after every appointment' },
      ] },
    { id: 'endo_planerin',
      covers: ['endo zyklus planerin starter pack', 'leben um den zyklus planen starter pack'], subtitles: ['(welche bist du?)', '(schick es der, die mit dir plant)'],
      angle: 'planning life around the bad days: the calendar, the backup plan, and still saying yes to nice things',
      slots: [
          { d: 'checks the cycle before she agrees to a wedding', help: true },
          { d: 'has a backup plan for every plan', help: true },
          { d: 'already knows the dates for the next three months', help: true },
          { d: 'says yes anyway and brings the heat pad' },
          { d: 'the friends who plan around her days without being asked' },
          { d: 'cooks for the bad days in advance', help: true },
      ] },
    { id: 'endo_dates',
      covers: ['endo dates starter pack', 'dating mit endo starter pack'], subtitles: ['(welche bist du?)', '(schick es deiner besten freundin)'],
      angle: 'dating with endo: when to mention it, a first date on a bad day, cancelling without it getting weird; light and a bit funny',
      slots: [
          { d: 'mentions endo on date two and watches the reaction' },
          { d: 'picks the café with the good toilet', help: true },
          { d: 'the first date lands on tag 1' },
          { d: 'cancels honestly and he suggests a sofa date', help: true },
          { d: 'chooses the outfit by the endobelly forecast' },
          { d: 'tells her best friend everything from the bathtub' },
      ] },
    { id: 'endo_klo',
      covers: ['endo klo-tage starter pack', 'endo und das klo starter pack'], subtitles: ['(welche bist du?)', '(nur endo girls verstehen das)'],
      angle: 'bladder and bowel on bad days with endo: needing the toilet all the time, long car rides, meetings without a break; plain everyday words, never gross, no medical terms',
      slots: [
          { d: 'knows every toilet on the way to work' },
          { d: 'sits at the end of the row, always', help: true },
          { d: 'plans car rides around rest stops', help: true },
          { d: 'the meeting that has no break and she knew it' },
          { d: 'has a spare outfit in her bag just in case', help: true },
          { d: 'the friend who asks "brauchst du kurz?" without a word more' },
      ] },
    { id: 'endo_unsichtbar',
      covers: ['unsichtbare schmerzen starter pack', 'endo sieht man nicht starter pack'], subtitles: ['(schick es der person, die es verstehen soll)', '(welche bist du?)'],
      angle: 'pain nobody sees: looking fine, the "you look good though", and the girls who say it out loud anyway',
      slots: [
          { d: 'gets told "du siehst doch gut aus" on her worst day' },
          { d: 'has a pain scale only her person understands', help: true },
          { d: 'sits in the tram with a heat pad under her jacket', help: true },
          { d: 'laughs at the party and is on the floor at home' },
          { d: 'says honestly "heute ist eine sieben" and her friends get it', help: true },
          { d: 'keeps notes so nobody can say it is normal', help: true },
      ] },
    { id: 'endo_laune',
      covers: ['endo laune starter pack', 'wenn endo die laune klaut starter pack'], subtitles: ['(schick es deinem partner)', '(es liegt nicht an dir)'],
      angle: 'when endo also takes the mood: irritable, teary, done with everything because the pain wears her down; no mental health diagnosis words, warm',
      slots: [
          { d: 'cries at an advert on tag 2' },
          { d: 'snaps at her person and apologises five minutes later' },
          { d: 'needs one hour alone and says so', help: true },
          { d: 'eats chocolate in the bath and feels better', help: true },
          { d: 'warns her partner in the morning: heute ist kein guter tag', help: true },
          { d: 'is done with everything, then laughs at a cat video' },
      ] },
];

const nextTopic = drawBag(ENDO_STARTER_TOPICS);
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;
const shuffle = <T,>(list: T[]) => [...list].sort(() => Math.random() - 0.5);

function drawSlots(topic: EndoTopic): Slot[] {
    if (topic.fixed) {
        const slots = topic.slots.slice(0, 5).map((s) => ({ ...s }));
        if (!slots.some((s) => s.help)) slots[Math.floor(Math.random() * slots.length)]!.help = true;
        return slots;
    }
    const helps = shuffle(topic.slots.filter((s) => s.help));
    const first = helps[0] ? [helps[0]] : [];
    const rest = shuffle(topic.slots.filter((s) => s !== first[0])).slice(0, 5 - first.length);
    return shuffle([...first, ...rest]);
}

const SYSTEM_PROMPT = `You write the copy for a German TikTok "starter pack" photo carousel for women with endometriosis, for the account of Endumi, an endometriosis app. Each slide is a collage: a cut-out photo of a woman in the middle, six object stickers around her, three short things she says in quotation marks, and a Pantone colour chip with a playful colour name. Slide 1 is the cover with every woman together; its words are given. You write the types, their quotes, the objects and the Pantone names. All copy is GERMAN.

THE GOAL IS SHARES. The cover asks the viewer to find herself. She sends the post to her endo friend ("du bist slide 4"), her partner ("das bin ich") or her mum. That happens only when a woman with endo instantly recognises herself, so every type has to feel like living with endo from the inside, not like ordinary period moods anyone has.

THE TOPIC AND THE SLOTS are given in the user message. Stay inside the topic. Each slot describes one type in English; write one type per slot, in the given order, in your own German words. The slot text is a brief, not the title.

EVERY TYPE IS VISIBLY ABOUT ENDO. A viewer who scrolls past without context must see on each slide that this is an endo thing, not a general travel, work or dating tip. The type name or one of the first two quotes names the endo part in plain words: the pain, the cramps, tag 1, the period, the endobelly, the heat pad, the bad endo day, the gyn appointment. Wrong: "die, die immer den gangplatz bucht" + "gangplatz bitte, ich erkläre das später" (that is any traveller). Right: the aisle seat is there because the bladder and the cramps on tag 1 need it, and a quote says so.

LANGUAGE: German TikTok Denglisch, du-form, lowercase, texting rhythm, like a 27-year-old who has had endo for years. English words Germans really use are fine ("starter pack", "endobelly", "tag 1", "date"). Lowercase is style, the grammar stays correct German (cases, prepositions, word order): read every quote once more for it. Endumi feature names keep their article and case ("in meinem muster", "im tagebuch"). No Ratgeber tone, no medical jargon, no motivational slogans, never "endo-kriegerin" or "warrior".

THE TYPE NAME is the slide's title: 3 to 9 words, lowercase, naming a person and starting with "die": "die mit der wärmflasche im büro", "die, die immer absagen muss", "die planerin". Plain words, understood in two seconds.

THE QUOTES: exactly three per type, each 3 to 12 words, lowercase, what she says or types, in a small arc: 1) the moment she would recognise, 2) it goes one step further, 3) the turn: the joke lands, she catches herself, or the help move makes it easier. Use a small real detail only when it carries the feeling.

THE HELP SIDE: only slots marked "shows a help move" use one; the other types stay pure recognition. A marked slot shows one everyday move that makes an endo day easier, in plain words inside a quote: heat (wärmflasche, heizkissen, badewanne), a position that helps, comfy clothes, notes about the pain, preparing an appointment with questions, telling people honestly what she needs, planning around bad days, resting without guilt. It must be true and safe for most people with endo, never a promise.

SAFETY, hard rules for a health app's account: never medication, painkillers, hormones, the pill, dosages, supplements, diets, surgery or any treatment; no diagnosis talk, no fertility or pregnancy wishes, no "das hilft immer", no cure. Doctors and family are never villains. Nothing gross: toilet topics stay plain and everyday.

WARMTH, NOT PITY: every type is someone the viewer would be happy to be: funny, self-aware, loving. Never a victim, never a burden, never complaining about the people around her.

BANNED, anywhere in the copy: "endo-kriegerin", "warrior", "jammern", "hysterisch", "drama", "ich sterbe", "sterben", "tot", "era", "vibe", "literally me", "bestie", "slay", and any em dash or en dash.

THE OBJECTS: exactly six per type, chosen ONLY from the OBJECT LIST in the user message, written exactly as listed. Each object belongs to that type's moment (there is no hot water bottle in the list: heat is hot_beverage, bathtub, candle, socks or couch_and_lamp). No object twice on one slide, and each object on at most two slides of the post.

THE PANTONE NAME: 2 to 4 words, German or Denglisch, Title Case, a colour name that makes the type's joke once more ("Wärmflaschen Orange", "Tag Eins Rot"). No numbers, no codes.

Inside one post the types never repeat an opening phrase pattern, a joke or a detail.

TITLE (typed into TikTok): at most 7 words, lowercase, German, specific to this post, no hashtags, no emojis, no app.
DESCRIPTION: exactly two lowercase first-person German sentences in the poster's voice, one more true thing about the post, no question, no call to action, no app, no emojis.
HASHTAGS: exactly 5, lowercase: German endo tags (#endometriose, #endo, #frauengesundheit, #periodenschmerzen, #starterpack; never #endowarrior) and two that fit this post. No app tag.

Return only JSON:
{"types":[{"name":"","quotes":["","",""],"objects":["","","","","",""],"pantone":""}],"title":"","description":"","hashtags":[]}`;

const BANNED: Array<[RegExp, string]> = [
    [/ibuprofen|paracetamol|schmerzmittel|tablette|medikament|hormon|\bpille\b|dosis|\bmg\b|operation|\bop\b|nahrungsergänzung|magnesium|diät/i, 'medication or treatment (this format never touches it)'],
    [/heilt|heilung|garantiert|hilft immer|wundermittel/i, 'a cure or a promise'],
    [/diagnos|unfruchtbar|kinderwunsch|schwanger werden/i, 'diagnosis or fertility'],
    [/krieger|warrior|jammer|hysterisch|\bdrama|\bsterbe|\bsterben\b|\btot\b|\bera\b|\bvibes?\b|literally me|bestie|\bslay/i, 'a banned word'],
    [/[–—]/, 'an en or em dash'],
];

const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const clean = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim();
// Quotes and names are lowercase; the app keeps its capital.
const lower = (text: string) => text.toLowerCase().replace(/endumi(?:[\s-]app)?/g, APP_NAME);

// `notes`: when given (the last attempt), the two content checks below (visibly endo, help move
// shown) go there instead of failing the post; the review shows them. Structure, safety and app
// rules always fail.
export function validateEndoStarterPack(value: unknown, mode: MemeCtaMode, slots: Slot[], topic: EndoTopic, previous: string[] = [], notes?: string[]): StarterType[] {
    const soft = (message: string) => { if (notes) notes.push(message); else throw new Error(message); };
    const raw = value as any;
    const expected = slots.length + (mode === 'slide' ? 1 : 0);
    const list = Array.isArray(raw?.types) ? raw.types : [];
    if (list.length !== expected) throw new Error(`Write exactly ${expected} types, one per slot, got ${list.length}.`);
    const objectUse = new Map<string, number>();
    const types: StarterType[] = list.map((t: any, i: number) => {
        const name = lower(clean(t?.name));
        const quotes = (Array.isArray(t?.quotes) ? t.quotes : []).map((q: unknown) => lower(clean(q).replace(/^["“”„]+|["“”„]+$/g, '').replace(/^'(.*)'$/, '$1')));
        const objects = (Array.isArray(t?.objects) ? t.objects : []).map((o: unknown) => clean(o).toLowerCase().replace(/\s+/g, '_'));
        const pantone = clean(t?.pantone);
        if (!/^die\b/.test(name)) throw new Error(`Type ${i + 1} must name a person, starting with "die" ("die mit...", "die, die...").`);
        if (words(name) < 2 || words(name) > 10) throw new Error(`Type ${i + 1} name has ${words(name)} words; use 3 to 9.`);
        if (quotes.length !== 3 || quotes.some((q: string) => !q || words(q) > 13)) throw new Error(`Type ${i + 1} needs exactly three quotes of at most 12 words.`);
        if (topic.partner && i < slots.length && !/^was sie braucht:/.test(quotes[2])) throw new Error(`Type ${i + 1}: in this topic the third quote starts with "was sie braucht:" and tells the partner what helps.`);
        if (objects.length !== 6) throw new Error(`Type ${i + 1} needs exactly six objects.`);
        const unknown = objects.filter((o: string) => !OBJECT_SET.has(o));
        if (unknown.length) throw new Error(`Type ${i + 1} uses objects that are not in the OBJECT LIST: ${unknown.join(', ')}. Use names exactly as listed.`);
        if (new Set(objects).size !== 6) throw new Error(`Type ${i + 1} repeats an object.`);
        for (const o of objects) objectUse.set(o, (objectUse.get(o) || 0) + 1);
        if (!pantone || words(pantone) > 5 || /\d/.test(pantone)) throw new Error(`Type ${i + 1} needs a Pantone colour name of 2 to 4 words without numbers.`);
        return { name, quotes, objects, pantone, ...(mode === 'slide' && i === expected - 1 ? { app: true } : {}) };
    });
    const overused = [...objectUse].filter(([, n]) => n > 2).map(([o]) => o);
    if (overused.length) throw new Error(`These objects appear on more than two slides: ${overused.join(', ')}. Swap them for others from the list.`);
    const all = [...types.flatMap((t) => [t.name, t.pantone, ...t.quotes]), clean(raw?.title), clean(raw?.description)].join('\n');
    for (const [pattern, label] of BANNED) {
        const hit = all.match(pattern);
        if (hit) throw new Error(`The copy uses ${label} ("${hit[0]}"). Rewrite that line.`);
    }
    const notEndo = types.map((t, i) => (ENDO_PATTERN.test([t.name, t.quotes[0], t.quotes[1]].join(' ')) ? 0 : i + 1)).filter(Boolean);
    if (notEndo.length) soft(`Type${notEndo.length > 1 ? 's' : ''} ${notEndo.join(', ')} could be about anyone: name the endo part (the pain, the cramps, tag 1, the period, the endobelly, the heat pad, the bad endo day) in the type name or in one of the first two quotes.`);
    slots.forEach((slot, i) => {
        if (slot.help && !HELP_PATTERN.test([types[i]!.name, ...types[i]!.quotes].join(' '))) soft(`Type ${i + 1} shows a help move: say it in plain words in one of its quotes (heat, a position, notes, an appointment list, telling people, resting, planning).`);
    });
    const names = new Set<string>();
    for (const t of types) {
        if (previous.some((p) => normalize(p) === normalize(t.name))) throw new Error(`"${t.name}" was used in a recent post. Write that type differently.`);
        if (names.has(normalize(t.name))) throw new Error('Two types have the same name.');
        names.add(normalize(t.name));
    }
    // Where Endumi may appear: one quote of the closing app type (slide), one quote of a type
    // with a help move (native), nowhere at all (none).
    const mentions = types.map((t) => t.quotes.filter((q) => APP_PATTERN.test(q)).length + (APP_PATTERN.test(t.name + t.pantone) ? 1 : 0));
    const total = mentions.reduce((a, n) => a + n, 0);
    if (APP_PATTERN.test([clean(raw?.title), clean(raw?.description)].join(' '))) throw new Error('Endumi appears in the title or description. It belongs in one quote only.');
    if (mode === 'none' && total) throw new Error('This post has no app mention. Remove Endumi.');
    if (mode !== 'none') {
        const at = mode === 'slide' ? expected - 1 : mentions.findIndex((n) => n > 0);
        if (total !== 1 || at < 0 || mentions[at] !== 1) throw new Error(`Mention ${APP_NAME} exactly once, in one quote of ${mode === 'slide' ? `type ${expected}` : 'a type with a help move'}, never in a name or Pantone.`);
        const quote = types[at]!.quotes.find((q) => APP_PATTERN.test(q))!;
        const pitch = quote.match(/kostenlos|gratis|download|link in bio|lad (?:dir|sie)|probier|empfehl|game.?changer|beste app|genial/i);
        if (pitch) throw new Error(`The Endumi quote reads like an ad ("${pitch[0]}"). Say what she does in plain words.`);
    }
    return types;
}

function ctaRule(mode: MemeCtaMode) {
    const features = 'Endumi real features only (pick ONE): a diary entry in three taps, Mein Muster with her cycles stacked day by day, appointment preparation with her questions sorted, the Endo-Akte with appointments and results in one place, the Vorgeschichte as a short PDF for a new practice, Relief audios (calm breathing, a heat timer, one for lying awake). Never invent a feature, a price or a result.';
    if (mode === 'none') return 'NO APP: Endumi and every other app are never mentioned anywhere in this post.';
    const how = `written exactly as "${APP_NAME}", as a passing detail of her moment, naming ONE real feature. ${features} Never "download", "link in bio", "kostenlos", "probier", praise or promises.`;
    if (mode === 'native') return `APP MENTION: exactly one quote in the whole post mentions ${APP_NAME}, inside a type with a help move, ${how} Nowhere else.`;
    return `APP TYPE: after the slots, write ONE more type (the last one), the strongest slide of the post: the girl who has her endo days organised and is calmer for it, the one the viewer wants to become. Her name names that as an identity in plain words fitting this post's topic, never the app. Her three quotes: one shows her routine in real life, one is the app quote that mentions ${APP_NAME} with how she uses it and a small real detail (when, how long), ${how} and one is the quiet result. Her slide shows a big screenshot of the app and the app quote on a highlighted note. The other types never mention any app.`;
}

export async function generateEndoStarterPack(params: { previousTypes?: string[]; topic?: string; recentTopics?: string[]; model?: string; cta?: string; ANTHROPIC_API_KEY: string }): Promise<StarterPack> {
    const mode = memeCtaMode(params.cta);
    const recent = new Set(params.recentTopics || []);
    const fresh = ENDO_STARTER_TOPICS.map((t, i) => (recent.has(t.id) ? -1 : i)).filter((i) => i >= 0);
    const topic = ENDO_STARTER_TOPICS.find((t) => t.id === params.topic) || nextTopic(fresh.length ? fresh : undefined);
    const slots = drawSlots(topic);
    const hook = { title: pick(topic.covers), subtitle: pick(topic.subtitles) };
    const model = ['claude-sonnet-5-5', 'claude-fable-5', 'claude-opus-5'].includes(params.model || '') ? params.model! : 'claude-sonnet-5-5';
    const sonnet55 = model === 'claude-sonnet-5-5';
    const previous = (params.previousTypes || []).slice(-80);
    console.log(`[Endo starter pack] topic: ${topic.id} · cta: ${mode}`);
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: JSON.stringify({
        task: `Write ${slots.length + (mode === 'slide' ? 1 : 0)} types for one German starter pack post.`,
        cover: `${hook.title} ${hook.subtitle}`,
        topic: topic.angle,
        slots: slots.map((s, i) => `${i + 1}. ${s.d}${s.help ? ' (shows a help move)' : ''}`),
        ...(topic.partner ? { partnerRule: 'This post is for her partner too: quotes 1 and 2 are hers, quote 3 of every type starts with "was sie braucht:" and names one small, concrete thing a partner can do.' } : {}),
        app: ctaRule(mode),
        recentTypesToAvoid: previous,
        OBJECT_LIST: OBJECTS.join(', '),
    }) }];
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(150000),
            headers: { 'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', ...(sonnet55 ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}) },
            body: JSON.stringify({ model, max_tokens: sonnet55 ? 16000 : 4000, system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }], messages, ...(sonnet55 ? { fallbacks: 'default', output_config: { effort: 'medium' } } : {}) }),
        });
        if (!response.ok) throw new Error(`Text provider returned ${response.status}. Please retry.`);
        const data = await response.json() as any;
        logClaudeUsage('Endo starter pack · copy', data, attempt);
        const raw = (data.content || []).filter((block: any) => block.type === 'text').map((block: any) => block.text).join('\n');
        try {
            let parsed: any;
            try { parsed = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')); }
            catch { throw new Error('The response was not valid JSON. Return only the JSON object.'); }
            // The last attempt keeps a post whose only flaw is a content check, with a note for
            // the review, instead of throwing away the whole post.
            const notes: string[] = [];
            const types = validateEndoStarterPack(parsed, mode, slots, topic, previous, attempt === 2 ? notes : undefined);
            const titleWords = words(clean(parsed?.title));
            if (titleWords > 8) throw new Error(`The title has ${titleWords} words. Write a complete title of at most 7 words.`);
            return {
                hook, types, theme: topic.id, skills: [],
                ...(notes.length ? { warning: `Check before posting: ${notes.join(' ')}` } : {}),
                title: buildTitle(parsed?.title, [{ text: hook.title }]),
                description: buildDescription(parsed?.description),
                hashtags: buildEndoHashtags((Array.isArray(parsed?.hashtags) ? parsed.hashtags : []).map((h: unknown) => String(h).replace(/start(?:er)?s?pack/i, 'starterpack')).filter((h: string) => !/warrior/i.test(h))),
            };
        } catch (error) {
            if (attempt === 2) throw new Error(`Generation failed three times. Last reason: ${error instanceof Error ? error.message : String(error)}`);
            messages.push({ role: 'assistant', content: raw }, { role: 'user', content: `Fix this and return the whole JSON again: ${error instanceof Error ? error.message : String(error)}` });
        }
    }
    throw new Error('Generation failed.');
}
