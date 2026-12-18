// "Endumi Foto-Dump" (2026-12-18): the 3 to 4 slide format built in
// research/tiktok/endumi_framework_2026-12 (render_v10.cjs, out_v10_hooks, FRAMEWORK.md §0a, HOOKS_v10.md).
// A woman who has endometriosis and uses Endumi posts it herself:
// - slide 1: one photo of her (a hook folder photo), the hook in pink Playfair italic, a pink line under it
// - slide 2: a casual photo-dump photo, an Endumi card (the 30-day card or the report card for the gyn), pink text
// - slides 3 and 4: casual photo-dump photos with pink text, or (rating family) a notes screenshot
// The app is never announced: the card shows it, and only the rating family names it once, in brackets.
// This file writes the words; client/story-slides.js draws the slides (look 'endodump').
import { extractJsonObject, firstTextBlock } from '../dbt/ss_slideshow';
import { logClaudeUsage } from '../../claude_usage';
import { drawBag } from '../../common/draw_bag';

export type DumpFamily = 'rating' | 'partner' | 'gyn';
export type DumpHook = { id: string; big: string; sub: string };
// Hook wordings per family, each rebuilt from a winner (HOOKS_v10.md has the sources and their numbers).
export const DUMP_HOOKS: Record<DumpFamily, DumpHook[]> = {
    // "Rating all the endometriosis treatments I've had" (479k at 1.1k followers), "Rating apps to study Japanese" (3.3M, 7.4% saves)
    rating: [
        { id: 'six-years', big: 'ich bewerte alles, was ich in 6 jahren endo probiert hab', sub: '(ehrlich. auch das, was alle empfehlen)' },
        { id: 'tried-rated', big: 'alles, was ich gegen meine endo-tage probiert hab, bewertet', sub: '(von einer, die wirklich viel probiert hat)' },
        { id: 'tips-rated', big: 'endo-tipps, die ich wirklich ausprobiert hab, bewertet', sub: '(auch die von meiner mama, sorry mama)' },
    ],
    // "Things I didn't understand about endo until I dated someone with it" (117k), "(this brought me significantly closer to my bf)" (615k, 6.6% saves)
    partner: [
        { id: 'had-to-learn', big: 'was mein freund über endo lernen musste', sub: '(hat uns echt näher gebracht 🥹)' },
        { id: 'didnt-get', big: 'was mein freund an meiner endo erst nicht verstanden hat', sub: '(jetzt ist er mein bester support 🫶)' },
        { id: 'if-yours', big: 'was mein freund über endo wissen musste', sub: '(falls deiner auch noch dabei ist zu lernen)' },
    ],
    // "5 things to say when your doctor dismisses your symptoms" (570k)
    gyn: [
        { id: 'three-sentences', big: '3 sätze beim gyn, wenn dich keiner ernst nimmt', sub: '(hätte ich die mal mit 19 gekannt…)' },
        { id: 'since', big: 'was ich beim gyn sag, seit ich nicht mehr abgewimmelt werd', sub: '(hat 6 jahre gedauert, bis ich das konnte)' },
        { id: 'helped', big: '3 sätze, die mir beim gyn-termin echt geholfen haben', sub: '(speicher dir das für deinen nächsten termin)' },
    ],
};
// Which folder the hook photo comes from: a couple photo for the partner post, a photo of her for the others.
export const DUMP_HOOK_PHOTO: Record<DumpFamily, 'hook' | 'couple'> = { rating: 'hook', partner: 'couple', gyn: 'hook' };
export const DUMP_HASHTAGS: Record<DumpFamily, string[]> = {
    rating: ['#endometriose', '#endo', '#periodenschmerzen', '#chronischkrank', '#endowarrior'],
    partner: ['#endometriose', '#endo', '#beziehung', '#endopartner', '#periodenschmerzen'],
    gyn: ['#endometriose', '#endo', '#frauenarzt', '#diagnose', '#endometrioseawareness'],
};
const FAMILIES: DumpFamily[] = ['rating', 'partner', 'gyn'];
const nextFamily = drawBag(FAMILIES);
const hookBags = new Map<DumpFamily, () => DumpHook>();
function nextHook(family: DumpFamily, id?: string): DumpHook {
    const asked = DUMP_HOOKS[family].find((h) => h.id === id);
    if (asked) return asked;
    if (!hookBags.has(family)) hookBags.set(family, drawBag(DUMP_HOOKS[family]));
    return hookBags.get(family)!();
}

const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
// The checks every slide line goes through (FRAMEWORK.md §0a and the Endumi TikTok rules).
const AD_VOICE = /\b(app|apps|download\w*|runterlad\w*|herunterlad\w*|link in (der |meiner )?bio|kostenlos|gratis|empfehl\w*|must[- ]have|rabatt|code|store|probier(t)? (es|sie|die) aus)\b/i;
const CLAIM = /\b(heil\w*|geheilt|kurier\w*|garantiert|wundermittel|nie wieder|schmerzfrei|hilft immer|100 ?%|sofort weg|schmerzen (sind )?weg)\b/i;
const MED = /\b(ibu\w*|ibuprofen|paracetamol|novalgin|metamizol|tablette\w*|schmerzmittel|pille|hormon\w*|dosis|\d+ ?mg|cbd|alkohol|wein|diät\w*|abnehm\w*|ernährungsplan)\b/i;
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

// The card on slide 2 and what the post may say about it. The 30-day card (card_month.png) shows
// 14 of 30 days with pain, 6 days from level 7, 5 days off, 17 days of exhaustion. The report card
// (card_report.png) shows the last 30 days for the appointment: 14 of 30 days, 6 from level 7,
// mostly lower left abdomen, 5 days off.
const CARD_FACTS = {
    month: 'her own 30-day card: 14 of 30 days with pain, 6 days at level 7 or higher, 5 days she had to cancel everything, 17 days of exhaustion',
    report: 'her own report for the appointment: pain over the last 30 days, 14 of 30 days, 6 of them at level 7 or higher, mostly lower left belly, 5 days she had to cancel everything',
};

function familyBrief(family: DumpFamily): string {
    if (family === 'rating') return `THE POST: she rates everything she tried against endo days, like a tier list in words.
Slide 2 (photo + ${CARD_FACTS.month}): "card": {"thing": what she rates, which is writing her symptoms down (2 to 5 words, it says aufschreiben, mitschreiben, eintragen or notieren), "score": 7, 8 or 9, "sub": one honest line, 8 to 16 words: why not 10 (an honest flaw, she forgets it some days) and the moment it paid off (the gyn took her seriously for the first time, or she could finally show her mum). }
Slide 3 (a notes screenshot titled "der rest:"): "list": exactly 6 things she tried, each {"item": "the thing N/10", "note": "(a short bracket, 2 to 8 words)" or ""}. The score is written N/10 at the end of "item", N from 0 to 11. Everyday things only: heat, rest, movement, clothes, advice people give ("trink mal tee"), saying no, a warm bath, sleeping position, a heat patch for on the go, telling her boss. One of them is a piece of advice everyone gives that did nothing (0 to 3). One is something about her life, not her body (10/10). At most 3 of the 6 notes are filled.`;
    if (family === 'partner') return `THE POST: what her boyfriend had to learn about endo. Each point is something he learned, told as a small real moment between them.
"points": exactly 3, each {"head": "N. what he learned, 3 to 9 words", "sub": "the moment, 6 to 16 words"}.
Point 1 goes on slide 2 next to ${CARD_FACTS.month}. It is about him seeing it is real (she is not exaggerating): she showed him her month once, and his reaction (a small honest detail, he went quiet, he asked something). You may use one of the card's numbers. Never name the app or say "app": the card shows it.
Points 2 and 3: what he does now, concrete (what he says, what he brings, what he does not ask any more).`;
    return `THE POST: sentences she now says at the gyn, in quotes, the ones that got her taken seriously.
"points": exactly 3, each {"head": "N. „the sentence she says“ (3 to 12 words inside the quotes)", "sub": "6 to 16 words: what happened, or why she says it"}.
Sentence 1 goes on slide 2 next to ${CARD_FACTS.report}. It is about showing what she wrote down ("ich hab mitgeschrieben, hier sind die letzten 30 tage" in your own words), and the sub is the doctor's real reaction (a small honest detail). Never name the app or say "app": the card shows it.
Sentences 2 and 3 are things anyone can say (asking for it to go into the file, asking what to rule out next, asking for a referral to an endometriosis centre, asking to note a refusal). The sub never promises it works: "manchmal", "bei mir", "seitdem".`;
}

function buildPrompt(family: DumpFamily, hook: DumpHook, previous: string[]): string {
    const avoid = previous.length ? `\n\nALREADY POSTED on this account. Do not use these again, not even in new words:\n${previous.slice(-60).map((t) => `- ${t}`).join('\n')}` : '';
    return `You write the words of one German TikTok photo carousel. She is about 26, lives in Germany, has endometriosis and posts about it regularly. She uses Endumi, a symptom diary for endo, but this is her post, not an ad: she never defends or announces the app.

THE HOOK (fixed, slide 1): "${hook.big} ${hook.sub}"

${familyBrief(family)}

"description": the caption under the post, 6 to 16 words, her voice, lowercase, may end with one emoji, never about an app.

VOICE: German as typed into TikTok: all lowercase, casual, short, contractions ("hab", "nix", "ich sag's"), honest and a little funny, never preachy. No hashtags on slides, no dashes of any kind (use a comma or a full stop; "-2" for a minus is fine), no exclamation marks in a row. At most one emoji in a whole slide, only in a "sub". A 15 year old understands every word.
NEVER: healing or cure promises, "hilft immer", medication or hormones or the pill, doses, diets, alcohol. Nothing that tells others what to take. Stigma or drama about her body. The word "app", download, link in bio, recommending a product.${avoid}

Before you answer: would someone with endo send this to her boyfriend or her best friend because one line is exactly her life? If not, make that line more specific.

Return ONLY the JSON${family === 'rating' ? ': {"card": {"thing": "...", "score": 8, "sub": "..."}, "list": [{"item": "...", "note": "..."}, ...6], "description": "..."}' : ': {"points": [{"head": "1. ...", "sub": "..."}, ...3], "description": "..."}'}`;
}

// Every line a slide shows, with where it is, for the shared checks.
function lines(family: DumpFamily, c: any): Array<[string, string]> {
    if (family === 'rating') return [
        ['Card thing', s(c?.card?.thing)], ['Card sub', s(c?.card?.sub)],
        ...(Array.isArray(c?.list) ? c.list : []).flatMap((it: any, i: number) => [[`List item ${i + 1}`, s(it?.item)], [`List note ${i + 1}`, s(it?.note)]] as Array<[string, string]>),
    ];
    return (Array.isArray(c?.points) ? c.points : []).flatMap((p: any, i: number) => [[`Point ${i + 1} head`, s(p?.head)], [`Point ${i + 1} sub`, s(p?.sub)]] as Array<[string, string]>);
}

export function validateDump(family: DumpFamily, c: any): string[] {
    const f: string[] = [];
    if (family === 'rating') {
        const thing = s(c?.card?.thing), sub = s(c?.card?.sub), score = c?.card?.score;
        if (!thing || !sub) f.push('"card" needs "thing", "score" and "sub".');
        if (words(thing) < 2 || words(thing) > 6) f.push(`"card.thing" has ${words(thing)} words; 2 to 5.`);
        if (thing && !/(aufschreib|aufgeschrieb|mitschreib|mitgeschrieb|eintrag|eingetrag|notier|tagebuch|track)/i.test(thing)) f.push('"card.thing" is writing her symptoms down (aufschreiben, mitschreiben, eintragen, notieren).');
        if (![7, 8, 9].includes(score)) f.push('"card.score" is 7, 8 or 9.');
        if (words(sub) < 6 || words(sub) > 18) f.push(`"card.sub" has ${words(sub)} words; 8 to 16, the slide is read in 2 seconds.`);
        const list = Array.isArray(c?.list) ? c.list : [];
        if (list.length !== 6) f.push('"list" has exactly 6 things.');
        let notes = 0;
        list.forEach((it: any, i: number) => {
            const item = s(it?.item), note = s(it?.note);
            if (!/ (\d|10|11)\/10$/.test(item)) f.push(`List item ${i + 1} ends with its score, like "wärmflasche 9/10".`);
            if (words(item) > 8) f.push(`List item ${i + 1} has ${words(item)} words; 7 at most with the score.`);
            if (note) { notes++; if (!/^\(.*\)$/.test(note)) f.push(`List note ${i + 1} is in brackets.`); if (words(note) > 9) f.push(`List note ${i + 1} has ${words(note)} words; 2 to 8.`); }
        });
        if (notes > 3) f.push(`${notes} notes are filled; 3 at most, the rest "".`);
    } else {
        const pts = Array.isArray(c?.points) ? c.points : [];
        if (pts.length !== 3) return ['"points" has exactly 3 points.'];
        pts.forEach((p: any, i: number) => {
            const head = s(p?.head), sub = s(p?.sub);
            if (!head || !sub) { f.push(`Point ${i + 1} needs "head" and "sub".`); return; }
            if (!head.startsWith(`${i + 1}. `)) f.push(`Point ${i + 1}: "head" starts with "${i + 1}. ".`);
            const inner = family === 'gyn' ? head.match(/„([^“]+)“/)?.[1] || '' : head.slice(3);
            if (family === 'gyn' && !inner) f.push(`Point ${i + 1}: the sentence is in German quotes „…“.`);
            if (words(inner) < 3 || words(inner) > (family === 'gyn' ? 13 : 10)) f.push(`Point ${i + 1}: "head" has ${words(inner)} words after the number; ${family === 'gyn' ? '3 to 12' : '3 to 9'}.`);
            if (words(sub) < 5 || words(sub) > 18) f.push(`Point ${i + 1}: "sub" has ${words(sub)} words; 6 to 16, the slide is read in 2 seconds.`);
        });
    }
    let emoji = 0;
    for (const [where, text] of lines(family, c)) {
        if (!text) continue;
        // The rating card names the app once, in brackets, the way a user would: "(ich nutz endumi)" is added by shapeDump.
        if (/endumi/i.test(text)) f.push(`${where} names Endumi; the card shows it, the words never do.`);
        if (/[–—]|\s-\s/.test(text)) f.push(`${where} uses a dash; use a comma or a full stop.`);
        if (/#\w/.test(text)) f.push(`${where} has a hashtag.`);
        if (/[A-ZÄÖÜ]/.test(text)) f.push(`${where} has capitals; everything is lowercase.`);
        if (EMOJI.test(text)) { emoji++; if (!/sub|note/i.test(where)) f.push(`${where} has an emoji; only a sub may have one.`); }
        const ad = text.match(AD_VOICE); if (ad) f.push(`${where} says "${ad[0]}"; no ad voice, no app.`);
        const claim = text.match(CLAIM); if (claim) f.push(`${where} promises too much ("${claim[0]}").`);
        const med = text.match(MED); if (med) f.push(`${where} brings in "${med[0]}"; nothing about medication, hormones, diets or alcohol.`);
    }
    if (emoji > 2) f.push(`${emoji} emoji on the slides; 2 at most in the whole post.`);
    const d = s(c?.description);
    if (!d) f.push('"description" is missing.');
    else if (words(d) > 18 || AD_VOICE.test(d) || /endumi/i.test(d) || CLAIM.test(d)) f.push('"description" is 6 to 16 words in her voice and never about an app.');
    return f;
}

// What the client gets: one entry per slide. text = the main line, an empty line, the pink line under it.
export function shapeDump(family: DumpFamily, hook: DumpHook, c: any) {
    const hookSlide = { role: 'hook', text: `${hook.big}\n\n${hook.sub}` };
    let slides: any[];
    let moves: string[];
    if (family === 'rating') {
        slides = [hookSlide,
            { role: 'card', card: 'month', text: `${s(c.card.thing)} (ich nutz endumi): ${c.card.score}/10\n\n${s(c.card.sub)}` },
            { role: 'notes', text: `der rest:\n\n${c.list.map((it: any) => [s(it.item), s(it.note)].filter(Boolean).join(' | ')).join('\n')}` }];
        moves = c.list.map((it: any) => s(it.item).replace(/ \d+\/10$/, ''));
    } else {
        slides = [hookSlide, ...c.points.map((p: any, i: number) => ({ role: i ? 'story' : 'card', ...(i ? {} : { card: family === 'gyn' ? 'report' : 'month' }), text: `${s(p.head)}\n\n${s(p.sub)}` }))];
        moves = c.points.map((p: any) => s(p.head).replace(/^\d\.\s*/, ''));
    }
    console.log(`[Endo dump] ${family}/${hook.id}: ${moves.join(' | ')}`);
    return { family, hookId: hook.id, hookPhoto: DUMP_HOOK_PHOTO[family], slides, moves, title: hook.big.slice(0, 60), description: s(c.description), hashtags: DUMP_HASHTAGS[family] };
}

export async function generateEndoDump(params: { family?: string; hookId?: string; previousMoves?: string[]; model?: string; ANTHROPIC_API_KEY: string }) {
    const family: DumpFamily = FAMILIES.includes(params.family as DumpFamily) ? params.family as DumpFamily : nextFamily();
    const hook = nextHook(family, params.hookId);
    const previous = (Array.isArray(params.previousMoves) ? params.previousMoves : []).filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim().slice(0, 120)).slice(-60);
    const system = buildPrompt(family, hook, previous);
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: 'Schreib den Post jetzt.' }];
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(170000),
            headers: { 'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
            body: JSON.stringify({ model: params.model || 'claude-sonnet-5-5', max_tokens: 16000, system, messages }),
        });
        if (!response.ok) {
            const err = await response.text();
            if (response.status === 529 || err.includes('overloaded')) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
            throw new Error(`Anthropic API error ${response.status}`);
        }
        const data = await response.json() as any;
        logClaudeUsage('Endo Slideshows · Foto-Dump', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validateDump(family, candidate) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) return shapeDump(family, hook, candidate);
        console.warn(`[Endo dump] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(leer)' }, { role: 'user', content: `Fix every issue and return the full JSON again:\n${failures.map((x) => `- ${x}`).join('\n')}` });
    }
    throw new Error('Generation failed.');
}
