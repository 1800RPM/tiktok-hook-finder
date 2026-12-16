// "Endo Deep" (Endumi, German): the DBTmaxxing grid ported to endometriosis (2026-12-15). One part series with
// two alternating covers: odd parts "Endo-Tipps jenseits von Wärmflasche und Tee" (body and everyday hacks),
// even parts "Endo Deep Dive" (overlooked symptoms, diagnosis, rights). Slide 2 is the 3x3 grid: a title,
// eight cells (label + body + sticker), one of them Endumi, and cell 9 "? deine option (kommentar)".
//
// Parts 1 to 6 come from the hand-checked hack bank (research/tiktok/endo_deep/HACKS.md, built from the 50
// hacks the user supplied). From part 7 on Claude writes new cells under the same rules: real, non-obvious
// hacks, every effect hedged ("kann helfen"), no healing promises, no drug names (the user lifted the
// FACTS-only rule for Endumi TikTok on 2026-12-15, but kept "kann" phrasing). client/endo-deep.js renders.
import { extractJsonObject, firstTextBlock, normalizeSsSlideText } from '../dbt/ss_slideshow';
import { logClaudeUsage } from '../../claude_usage';

export const ENDO_APP_SUFFIX = '(nutze endumi dafür)';
type Cell = { label: string; body: string; image?: string; app?: boolean };
type Part = { title: string; cells: Cell[] };
const A = (label: string, body: string): Cell => ({ label, body: `${body} ${ENDO_APP_SUFFIX}`, app: true });
const C = (label: string, body: string, image: string): Cell => ({ label, body, image });

// App cell always in the middle (cell 5), like the approved test slide.
export const ENDO_BANK: Part[] = [
    { title: 'speicher dir das', cells: [
        C('beckenboden loslassen', 'bei schmerz spannt er unbemerkt mit, das kann ihn verstärken. beim ausatmen bewusst loslassen kann helfen.', 'lotus'),
        C('länger aus als ein', 'vier sekunden ein, acht aus. das bremst dein nervensystem und kann den schmerz leiser machen.', 'lungs'),
        C('hocker vors klo', 'füße auf einen hocker, knie über die hüfte. das kann den stuhlgang an endo tagen leichter machen.', 'chair'),
        C('wärme aufs kreuzbein', 'nicht nur auf den bauch. am kreuzbein laufen nerven des beckens, dort kann wärme zusätzlich entlasten.', 'candle'),
        A('muster schlagen gefühl', 'notier schmerz, zyklus und was geholfen hat. über monate siehst du, was dein körper dir sagt'),
        C('vor der blutung handeln', 'die schmerz botenstoffe bilden sich schon vorher. ruhe, wärme und dein plan können früh mehr bringen.', 'calendar'),
        C('den hüftbeuger dehnen', 'wer sich ständig krümmt, verkürzt ihn. dann zieht er am becken. sanft dehnen kann entlasten.', 'yarn'),
        C('bewegen statt erstarren', 'im krampf auf allen vieren das becken sanft kippen. das kann mehr lösen als stillliegen.', 'cat_sleepy'),
    ] },
    { title: 'symptome, die keiner mit endo verbindet', cells: [
        C('blasenentzündung ohne bakterien', 'kommt sie immer zur periode und der test ist sauber, kann endo an der blase dahinterstecken.', 'glass_of_water'),
        C('ischias im zyklus', 'ein beinschmerz, der mit der periode kommt und geht, kann selten von endo am nerv kommen.', 'socks'),
        C('brustschmerz zur periode', 'brustschmerz oder atemnot zur periode sofort abklären. selten sitzt endo am brustkorb.', 'lungs'),
        C('die narbe, die mitschmerzt', 'zyklischer schmerz an der kaiserschnittnarbe oder am bauchnabel kann endo in der narbe sein.', 'band_aid'),
        A('der zyklus verrät es', 'ob ein schmerz mit dem zyklus kommt, siehst du erst, wenn du ihn notierst'),
        C('die schwester der endo', 'adenomyose sitzt in der gebärmutterwand und wird oft übersehen. ultraschall oder mrt können sie zeigen.', 'magnifier'),
        C('ab der ersten periode', 'starke schmerzen schon als teenager sind kein „das ist halt so“. sie sind ein grund zum abklären.', 'teddy_bear'),
        C('frag in der familie', 'hat deine mutter oder schwester endo, ist dein risiko höher. das gehört ins arztgespräch.', 'framed_picture'),
    ] },
    { title: 'für die schlimmen tage', cells: [
        C('strom auf rezept', 'ein tens gerät kann schmerzsignale überlagern. die ärztin kann es als hilfsmittel verordnen.', 'electric_plug'),
        C('schlaf ist schmerzpflege', 'schlafmangel senkt deine schmerzschwelle. eine gute nacht kann den nächsten tag leiser machen.', 'sleep_mask'),
        C('nicht pressen', 'verstopfung kann den beckenschmerz verstärken. ballaststoffe, wasser und zeit auf dem klo können helfen.', 'broccoli'),
        C('tape statt tapfer', 'kinesio tape am unterbauch hat in kleinen studien krämpfe gelindert. physios kleben es dir.', 'thread'),
        A('was half beim letzten mal', 'im schmerz erinnerst du dich nicht, was geholfen hat. notiert weißt du es'),
        C('yoga, aber sanft', 'in studien hat regelmäßiges yoga endo schmerzen gesenkt. schon kurze einheiten können zählen.', 'seedling'),
        C('nadeln gegen schmerz', 'für akupunktur bei endo schmerz gibt es erste positive studien. kann einen versuch wert sein.', 'herb'),
        C('kindhaltung mit kissen', 'knie unter den bauch, ein kissen dazwischen. die haltung kann den unterbauch entspannen.', 'pillow'),
    ] },
    { title: 'bevor du zur ärztin gehst', cells: [
        C('unauffällig heißt nicht nichts', 'oberflächliche herde sieht man im ultraschall nicht. ein normaler befund schließt endo nicht aus.', 'magnifier'),
        C('ultraschall bei der spezialistin', 'wer darauf spezialisiert ist, kann im ultraschall auch tiefe endo erkennen. frag nach einem endometriosezentrum.', 'glasses'),
        C('zweitmeinung ist dein recht', 'die arztwahl ist frei. du darfst dir jederzeit eine zweite meinung holen.', 'envelope'),
        C('schneiden oder veröden', 'frag vor der op, ob die herde herausgeschnitten oder nur verödet werden. das ist ein unterschied.', 'scissors'),
        A('beschwerden auf einen blick', 'zur spezialistin mit monaten an notizen statt mit „schon länger“'),
        C('dein op bericht gehört dir', 'du darfst deine akte einsehen und eine kopie verlangen, mit op bericht und fotos.', 'open_book'),
        C('frag nach #enzian', 'tiefe endo wird nach #enzian eingestuft. frag, ob dein befund so beschrieben ist.', 'blossom'),
        C('eizellreserve vorher prüfen', 'bei kinderwunsch vor einer op an den eierstöcken den amh wert bestimmen lassen.', 'egg'),
    ] },
    { title: 'sammle beweise', cells: [
        C('bauch fotografieren', 'morgens und abends ein foto vom endobelly. zwei bilder sagen der ärztin mehr als jede beschreibung.', 'camera'),
        C('blutung in millilitern', 'eine menstruationstasse hat eine skala. so wird aus „sehr stark“ ein wert für die ärztin.', 'glass_of_water'),
        C('ferritin prüfen lassen', 'bei starker blutung kann eisenmangel hinter der erschöpfung stecken. ein bluttest zeigt es.', 'battery_low'),
        C('folgen statt zahlen', 'beim arzt sagt „8 von 10“ wenig. „ich konnte drei tage nicht arbeiten“ zeigt, was der schmerz anrichtet.', 'memo'),
        A('flare tage kommen sehen', 'über monate notiert siehst du deine schlimmen tage kommen'),
        C('den plan an guten tagen machen', 'im schmerz entscheidest du schlechter. leg fest, was du tust, solange es dir gut geht.', 'journal_pen'),
        C('dein zyklus als kalender', 'leg wichtige termine nicht auf deine typischen flare tage. plan um sie herum.', 'calendar'),
        C('die löffeltheorie', 'du hast nur eine bestimmte zahl löffel energie am tag. das erklärt anderen, warum du absagst.', 'soup'),
    ] },
    { title: 'deine rechte mit endo', cells: [
        C('krankschreibung per telefon', 'kennt deine praxis dich schon, kann sie dich telefonisch bis zu fünf tage krankschreiben.', 'iphone'),
        C('bem nach sechs wochen', 'über sechs wochen krank in zwölf monaten? dann muss dein arbeitgeber dir ein bem anbieten.', 'laptop'),
        C('beckenboden physio', 'physio für den beckenboden kann als heilmittel verordnet werden. frag gezielt danach.', 'lotus'),
        C('therapie für schmerz', 'nicht weil es im kopf ist: chronischer schmerz verändert das nervensystem. dafür gibt es eigene therapie.', 'brain'),
        A('dein verlauf als beleg', 'für krankschreibung, bem oder antrag hilft ein verlauf über monate'),
        C('alles in einem programm', 'multimodale schmerztherapie verbindet medizin, physio und psyche. die kasse kann sie übernehmen.', 'puzzle_piece'),
        C('nachteilsausgleich', 'in schule, ausbildung und uni gibt es ihn bei chronischer krankheit, zum beispiel mehr zeit in prüfungen.', 'books'),
        C('zwei mythen', 'eine schwangerschaft heilt endo nicht. und ohne gebärmutter ist man sie nicht automatisch los.', 'crystal_ball'),
    ] },
];

const ODD = 'body and everyday hacks: pain, pelvic floor, breath, posture, heat, sleep, digestion, energy, planning around the cycle, collecting evidence';
const EVEN = 'deep dive: overlooked symptoms, how diagnosis really works, ultrasound and surgery questions, reports, rights at work, school and with the health insurance (Germany), myths';

const s = (v: unknown, fallback = ''): string => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
const BANNED = /\b(heilt|heilen|heilung|garantiert|auf jeden fall|immer hilft|hilft sicher|wundermittel|ibuprofen|paracetamol|naproxen|diclofenac|pille|dienogest|gestagen|hormontherapie|mg)\b/i;

function caption(part: number, title: string) {
    return `teil ${part}: ${title}. welcher tipp war neu für dich? schreib deinen in die kommentare. kein ersatz für ärztlichen rat.`;
}
const HASHTAGS = ['endometriose', 'endo', 'endowarrior', 'periodenschmerzen', 'chronischkrank', 'frauengesundheit'];

function buildPrompt(part: number, stickers: string[], previous: string[]) {
    const gold = ENDO_BANK.flatMap((p) => p.cells).map((c) => `${c.app ? 'APP CELL: ' : ''}${c.label} | ${c.body}`).join('\n');
    return `You write slide 2 of a German TikTok carousel for Endumi, an endometriosis app. It is a 3x3 grid: a short title and eight cells, each a label and a body. Readers are women with endometriosis in Germany who already know hot water bottles and tea; they save posts that teach them something they never heard.

This part's lane: ${part % 2 ? ODD : EVEN}.

Every cell is a REAL, concrete, non-obvious hack or fact someone with endo can act on. Not a reframe, not a feeling, not a platitude. Medically sound and checkable; rights must be correct for Germany.

Rules:
- German, all lowercase, speak to "du", no emoji, no dashes (no "-" or "–" between words; write "endo tagen" not "endo-tagen").
- label: 2 to 5 words. body: 10 to 20 words, one or two short sentences.
- Every effect is hedged: "kann helfen", "kann ... leichter machen", "kann entlasten". Never "hilft auf jeden fall", "heilt", "garantiert", no healing or cure words.
- No drug names, no hormones, no doses, no supplements.
- Exactly one cell has "app": true: a line about a pattern you only see when you write it down over months (pain, cycle, what helped, evidence for the doctor). Its body is 8 to 14 words, without a suffix.
- Every other cell picks one image name from this list that fits it literally: ${stickers.join(', ')}. Each name at most once.
- Title: 2 to 6 words, lowercase, promises value (examples: "speicher dir das", "bevor du zur ärztin gehst", "deine rechte mit endo").
- Never repeat one of these earlier labels or their idea: ${previous.join(' / ') || 'none'}.

Gold examples of the voice and depth (do not reuse them):
${gold}

Return only JSON: {"title": "...", "cells": [{"label": "...", "body": "...", "image": "name"} x7, {"label": "...", "body": "...", "app": true}]}`;
}

function validate(c: any, images: Set<string>, previous: Set<string>) {
    const f: string[] = [];
    if (!c || !Array.isArray(c.cells) || c.cells.length !== 8) return ['Return exactly 8 cells.'];
    if (!s(c.title) || words(s(c.title)) > 7) f.push('Title must be 2 to 6 words.');
    const apps = c.cells.filter((x: any) => x?.app === true);
    if (apps.length !== 1) f.push('Exactly one cell must have "app": true.');
    const used = new Set<string>();
    c.cells.forEach((x: any, i: number) => {
        const label = s(x?.label), body = s(x?.body);
        if (words(label) < 1 || words(label) > 6) f.push(`Cell ${i + 1}: label must be 2 to 5 words.`);
        if (words(body) < 7 || words(body) > 24) f.push(`Cell ${i + 1}: body must be 10 to 20 words.`);
        if (body.length > 110) f.push(`Cell ${i + 1}: body is ${body.length} characters, keep it under 110.`);
        if (/\s[-–—]\s|[–—]/.test(`${label} ${body}`)) f.push(`Cell ${i + 1}: no dashes.`);
        if (BANNED.test(`${label} ${body}`)) f.push(`Cell ${i + 1}: no healing promises, drug or hormone names.`);
        if (previous.has(normalizeSsSlideText(label))) f.push(`Cell ${i + 1}: label "${label}" was used before.`);
        if (x?.app !== true) {
            const img = s(x?.image);
            if (!images.has(img)) f.push(`Cell ${i + 1}: image "${img}" is not in the list.`);
            else if (used.has(img)) f.push(`Cell ${i + 1}: image "${img}" is used twice.`);
            used.add(img);
        }
    });
    return f;
}

export async function generateEndoDeep(params: { model?: string; part: number; previousLabels?: string[]; stickers: string[]; ANTHROPIC_API_KEY: string }) {
    const part = Math.max(1, Math.floor(params.part || 1));
    const series = part % 2 ? 'jenseits' : 'deepdive';
    const bank = ENDO_BANK[part - 1];
    if (bank) {
        // Bank parts need their stickers in the folder; a missing one is left empty rather than swapped blindly.
        const have = new Set(params.stickers);
        const cells = bank.cells.map((c) => (c.app || have.has(c.image!) ? c : { ...c, image: undefined }));
        return { series, part, source: 'bank', title: bank.title, cells, description: caption(part, bank.title), hashtags: HASHTAGS };
    }
    if (!params.ANTHROPIC_API_KEY) throw new Error('Anthropic API key is not configured on the server.');
    if (params.stickers.length < 12) throw new Error('The sticker folder has fewer than 12 images.');
    const model = ['claude-sonnet-5-5', 'claude-fable-5', 'claude-opus-5'].includes(params.model || '') ? params.model! : 'claude-sonnet-5-5';
    const sonnet55 = model === 'claude-sonnet-5-5';
    const previousList = [...ENDO_BANK.flatMap((p) => p.cells.map((c) => c.label)), ...(params.previousLabels || []).slice(-160)];
    const previous = new Set(previousList.map(normalizeSsSlideText));
    const images = new Set(params.stickers);
    const system = buildPrompt(part, params.stickers, previousList.slice(-130));
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: 'Schreib das Raster jetzt.' }];
    let parsed: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(170000),
            headers: { 'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', ...(sonnet55 ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}) },
            body: JSON.stringify({ model, max_tokens: 16000, system, messages, ...(sonnet55 ? { fallbacks: 'default', output_config: { effort: 'medium' } } : {}) }),
        });
        if (!response.ok) {
            const err = await response.text();
            if (response.status === 529 || err.includes('overloaded')) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
            throw new Error(`Anthropic API error ${response.status}`);
        }
        const data = await response.json() as any;
        logClaudeUsage('Endo Deep · copy', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validate(candidate, images, previous) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) { parsed = candidate; break; }
        console.warn(`[Endo Deep] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Schreib das GANZE Raster neu und behebe:\n${failures.map((x) => `- ${x}`).join('\n')}\nNur gültiges JSON.` });
    }
    if (!parsed) throw new Error('Generation failed.');
    const plain: Cell[] = [], app: Cell[] = [];
    for (const c of parsed.cells) {
        const body = s(c.body).replace(/\s*\(nutze endumi dafür\)\s*$/i, '').toLowerCase();
        if (c.app === true) app.push(A(s(c.label).toLowerCase(), body.replace(/\.$/, '')));
        else plain.push(C(s(c.label).toLowerCase(), body, s(c.image)));
    }
    const cells = [...plain.slice(0, 4), ...app, ...plain.slice(4)];
    const title = s(parsed.title).toLowerCase();
    return { series, part, source: 'claude', title, cells, description: caption(part, title), hashtags: HASHTAGS };
}
