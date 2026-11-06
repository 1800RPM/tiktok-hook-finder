// "Endo erklären" carousels for the German Endumi account, adapted from @fieflow's "How to
// explain endometriosis to people who just don't get it" (8K followers, 5.9M plays, 7 of its top
// 10 posts over 100K; research/tiktok/endo_format_hunt/REPORT.md). Text-only cards: a cover, then
// pairs of a question card ("Wie fühlt es sich an?") and an answer card, and a closing pair.
// The post is written to be SENT: each angle names the person who should finally get it.
//
// The model writes the questions and answers; the server fixes the cover from the angle, checks
// length, safety words and facts, and builds the slides for client/explain-cards.js.
//
// CTA modes, like the other Endo flows: "native" puts one Endumi line into one answer card,
// "slide" closes on an app card with the phone screenshot, "none" has no app anywhere.
import { buildDescription, buildTitle, extractJsonObject, firstTextBlock, normalizeSsSlideText } from '../dbt/ss_slideshow';
import { buildEndoHashtags } from './endo_meme_slideshow';
import { endoCtaMode, type EndoCtaMode } from './endo_ss_hacks';
import { logClaudeUsage } from '../../claude_usage';
import { drawBag } from '../../common/draw_bag';

const s = (v: unknown, fallback = ''): string => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;

// One post = one angle. "cover" is fixed copy (the proven hook shape), "who" is the person the
// post is written for, "sections" the questions the answer cards walk through.
type Angle = { id: string; cover: string[]; sub: string; who: string; sections: string };
export const EXPLAIN_ANGLES: Angle[] = [
    { id: 'allgemein', cover: ['So erklärst du *Endometriose*'], sub: 'an Leute, die es einfach nicht checken',
        who: 'anyone who says "ist doch nur Periode"', sections: 'what endo is, that it is not "just a bad period", how it feels, why it is so misunderstood, why it matters' },
    { id: 'partner', cover: ['So erklärst du deinem Partner *Endo-Tage*'], sub: 'damit er nicht mehr rät, was du brauchst',
        who: 'her boyfriend or girlfriend', sections: 'what a bad day really is, why she cancels or goes quiet, what helps (concrete things a partner can do), what does not help, what she wishes he knew' },
    { id: 'mama', cover: ['So erklärst du deiner Mama *Endometriose*'], sub: 'wenn sie sagt "das hatte ich früher auch"',
        who: 'her mum or family', sections: 'why it is not the same as normal period pain, how it feels, why it took so long to find out, what helps at family events, what she needs to hear' },
    { id: 'freundinnen', cover: ['Warum ich *schon wieder* absage'], sub: 'Endo erklärt für meine Freundinnen',
        who: 'her friends and the group chat', sections: 'why plans fall through, what a flare day looks like, what she wishes friends would say, how to include her anyway, why it is not about them' },
    { id: 'gefuehl', cover: ['Wie sich *Endo-Schmerzen* anfühlen'], sub: 'für alle, die denken, es sind nur Krämpfe',
        who: 'people who think it is only cramps', sections: 'the different kinds of pain in plain images, where it can hurt, why it does not stop when the period stops, what it does to a normal day, why you cannot see it' },
    { id: 'erschoepfung', cover: ['So erklärst du *Endo-Erschöpfung*'], sub: 'an Leute, die sagen "schlaf dich mal aus"',
        who: 'people who think she is just tired or lazy', sections: 'what the exhaustion feels like, why sleep does not fix it, what it costs on a normal day, what helps her, what she wishes people understood' },
    { id: 'nur_periode', cover: ['Warum Endo *nicht* "nur Periode" ist'], sub: 'erklärt in 5 Karten',
        who: 'anyone who says "stell dich nicht so an"', sections: 'what is different from normal period pain, what it can affect besides the period, why "normal" is the most common thing women hear, why it takes years to find out, what to say instead' },
    { id: 'endobelly', cover: ['So erklärst du den *Endobelly*'], sub: 'wenn wieder jemand fragt, ob du schwanger bist',
        who: 'people who comment on her belly', sections: 'what the Endobelly is in plain words, how fast it can come, how it feels, why comments hurt, what helps on those days (clothes, heat, rest)' },
    { id: 'arbeit', cover: ['So erklärst du Endo *im Job*'], sub: 'ohne dich zu rechtfertigen',
        who: 'her team lead or colleagues', sections: 'what she can say in one sentence, what a bad day means for work, what small things help at work, what she does not owe anyone, how to plan around bad days' },
    { id: 'arzttermin', cover: ['So beschreibst du deine Schmerzen *beim Arzt*'], sub: 'damit du ernst genommen wirst',
        who: 'herself before an appointment, and her friend who is still waiting to be believed', sections: 'why describing pain is hard, words that describe pain better than "es tut weh", what to note before the appointment (when, where, how long, what helped, what you had to cancel), how to bring it up, what to do if you feel unheard (ask again, bring notes, take someone along)' },
];

// The only numbers and medical statements the cards may use, so nothing is invented.
const FACTS = `FACTS YOU MAY USE (the only medical statements and numbers allowed, phrase them simply):
- Endometriose betrifft etwa 1 von 10 Frauen und menstruierenden Menschen.
- Gewebe, das der Gebärmutterschleimhaut ähnlich ist, wächst außerhalb der Gebärmutter, zum Beispiel an Eierstöcken, Bauchfell, Blase oder Darm.
- Es ist eine chronische, entzündliche Erkrankung.
- Wie stark die Schmerzen sind, sagt nichts darüber aus, wie viel Endometriose da ist.
- Bis zur Diagnose vergehen in Deutschland oft viele Jahre, häufig genannt werden 7 bis 10.
- Beschwerden können auch außerhalb der Periode kommen: beim Sex, beim Toilettengang, im Alltag.
- Erschöpfung (Fatigue) gehört für viele dazu.
Everything else is lived experience in her own words ("bei mir fühlt es sich an wie ..."), never a medical claim.`;

const SAFETY = `SAFETY (hard rules, a health app's account):
- Never medication, painkillers, hormones, the pill, dosages, supplements, diets, surgery or any
  treatment. No product names. Help is only everyday comfort, organisation and communication:
  heat, rest, positions, comfy clothes, planning, notes, telling people, asking for help.
- No diagnosis ("wenn du X hast, hast du Endo"), no cure or "nicht heilbar", no promises.
- Doctors are never villains. Being unheard is described as a common experience, never as
  "Ärzte sind schlecht".`;

const VOICE = `LANGUAGE: German, du-form, warm and plain, like a 28-year-old with endo explaining it to
someone she loves. Short sentences. No Ratgeber tone, no "liebe Endo-Kriegerinnen", no medical
jargon beyond the facts list, no motivational slogans, no emoji, no hashtags in cards.
No dashes anywhere (no em dash, en dash or double hyphen): use a comma, a period or a colon.`;

const BANNED = ['ibuprofen', 'paracetamol', 'schmerzmittel', 'tablette', 'medikament', 'hormon', 'pille', 'dosis', ' mg ', 'operation', ' op ', 'heilt', 'heilung', 'heilbar', 'garantiert', 'nahrungsergänzung', 'magnesium', 'diät', 'kriegerin', 'warrior'];
const APP_NAME = 'Endumi';
const APP_FEATURES = `ENDUMI, real features only (pick ONE): a diary entry in three taps and under thirty seconds;
appointment preparation with her questions sorted, the most important first; Mein Muster with up
to twelve cycles stacked day by day; the Vorgeschichte as a one or two page PDF for a new
practice; free Relief audios (calm breathing, a body scan, a twenty-minute heat timer, one for
lying awake at night). Never invent a feature, a price, a rating or a result.`;

function ctaRule(mode: EndoCtaMode): string {
    if (mode === 'none') return 'NO APP: Endumi and every other app are never mentioned anywhere.';
    const how = `Written exactly as "${APP_NAME}", as a passing detail of what she does, naming ONE real feature. Never "download", "link in bio", "kostenlos", "probier", praise or promises.`;
    if (mode === 'native') return `APP MENTION: exactly one answer card (not the first, not the last) contains one sentence that mentions ${APP_NAME}. ${how} Nowhere else.`;
    return `APP CARD: also write "app": { "q": a short question card headline in the post's voice (like "Was mir beim Erklären hilft"), "body": 1 to 3 short sentences about one real thing she does with ${APP_NAME}, ${how} }. The answer cards never mention any app.`;
}

const nextAngle = drawBag(EXPLAIN_ANGLES);

function buildPrompt(angle: Angle, sectionCount: number, mode: EndoCtaMode) {
    return `You write German TikTok photo carousels for Endumi, an endometriosis app.

THE FORMAT ("Endo erklären", proven by an English account with 5.9M plays): plain text cards, no
photos. The cover is fixed. Then ${sectionCount} pairs follow: a QUESTION card with only a short question
(2 to 6 words, like "Wie fühlt es sich an?" or "Was hilft wirklich?") and an ANSWER card that
answers it. The last pair is the closing ("Warum das wichtig ist" or a question in the same spirit
for THIS post) and ends on one calm sentence the reader can say or send. The post is useful enough
to save and clear enough to send to ${angle.who}. The cards never ask for shares or follows.

THIS POST: cover "${angle.cover[0].replace(/\*/g, '')}", subline "${angle.sub}".
Walk through these questions in your own order and words: ${angle.sections}.

ANSWER CARDS:
- 25 to 65 words each. Mix: a short opening line, then either 2 to 5 bullets or 1 to 2 short paragraphs.
- Formatting: lines separated by \\n, a bullet line starts with "- ", **double asterisks** mark 1 to 3
  key words per card (never a whole sentence). Nothing else (no headings, no numbering, no emoji).
- Concrete and specific. Images for pain are welcome ("wie ein Krampf, der nicht loslässt"),
  told as her experience. At least one card holds something practical the reader can do or say.
- The QUESTION cards may put ONE word in *single asterisks* to set it in italic (like "Wie fühlt es sich *an*?").

${FACTS}

${SAFETY}

${ctaRule(mode)}

${VOICE}

ALSO WRITE:
- "title": a TikTok title of at most 7 words, German, no hashtags.
- "description": the caption, 2 to 4 short sentences in her voice. It may end with a soft line
  like "schick es jemandem, der es verstehen sollte". No hashtags.
- "hashtags": 4 to 6 German or common endo hashtags without #.

Return ONLY JSON:
{ "sections": [ { "q": "...", "body": "..." } ],${mode === 'slide' ? ' "app": { "q": "...", "body": "..." },' : ''} "title": "...", "description": "...", "hashtags": ["..."] }`;
}

const words = (t: string) => t.replace(/[*\-]/g, ' ').split(/\s+/).filter(Boolean).length;

function validate(v: any, sectionCount: number, mode: EndoCtaMode, previous: string[]): string[] {
    const f: string[] = [];
    const sections = Array.isArray(v?.sections) ? v.sections : [];
    if (sections.length !== sectionCount) f.push(`Write exactly ${sectionCount} sections, you wrote ${sections.length}.`);
    const all: string[] = [];
    sections.forEach((sec: any, i: number) => {
        const q = s(sec?.q), body = s(sec?.body);
        if (!q || !body) { f.push(`Section ${i + 1} needs "q" and "body".`); return; }
        if (words(q) > 7) f.push(`Question ${i + 1} ("${q}") has ${words(q)} words. Keep questions to 2 to 6 words.`);
        const w = words(body);
        if (w < 18 || w > 75) f.push(`Answer ${i + 1} has ${w} words. Write 25 to 65.`);
        if (body.split('\n').filter((l: string) => l.trim()).length > 7) f.push(`Answer ${i + 1} has too many lines. At most 6 lines.`);
        all.push(q, body);
    });
    if (mode === 'slide') {
        if (!s(v?.app?.q) || !s(v?.app?.body)) f.push('The "app" card is missing.');
        else if (!/endumi/i.test(v.app.body)) f.push('The app card body must name Endumi.');
    }
    const appCount = sections.filter((sec: any) => /endumi/i.test(`${sec?.q} ${sec?.body}`)).length;
    if (mode === 'native' && appCount !== 1) f.push(`Exactly one answer card mentions Endumi. Now ${appCount} do.`);
    if (mode === 'native' && appCount === 1 && (/endumi/i.test(sections[0]?.body) || /endumi/i.test(sections.at(-1)?.body))) f.push('The Endumi line may not be in the first or the last answer.');
    if (mode !== 'native' && appCount) f.push('No answer card may mention Endumi in this post.');
    const text = ` ${[...all, s(v?.title), s(v?.description), s(v?.app?.body)].join(' ').toLowerCase()} `;
    const banned = BANNED.filter((b) => text.includes(b));
    if (banned.length) f.push(`Banned words (treatment, cure or slogans): ${banned.join(', ')}. Remove them.`);
    if (/[–—]|--/.test(text)) f.push('Remove every dash (em dash, en dash, double hyphen). Use a comma, period or colon.');
    if (/\b\d{2,3}\s?%|\b(?!7\b|10\b|1\b)\d+ von \d+/.test(text)) f.push('A number is not from the facts list. Only use the numbers given there.');
    if (/\bteil(e|t)? (das|diesen post)\b|\bfolg(e|t)? mir\b|\blike\b|\bspeicher(e|t)? (das|dir)\b/i.test(all.join(' '))) f.push('The cards ask for shares, likes or follows. Remove that (the caption may nudge softly).');
    const seen = new Set(previous.map(normalizeSsSlideText));
    if (all.filter((_, i) => i % 2 === 1).some((b) => seen.has(normalizeSsSlideText(b)))) f.push('An answer repeats an earlier post word for word. Rewrite it.');
    if (words(s(v?.title)) > 8) f.push('The title has more than 7 words.');
    return f;
}

export type ExplainSlide =
    | { role: 'hook'; title: string; sub: string }
    | { role: 'question'; q: string }
    | { role: 'answer'; body: string }
    | { role: 'cta'; q: string; body: string };

export async function generateEndoExplain(params: { model?: string; previousTexts?: string[]; recentTopics?: string[]; topic?: string; cta?: unknown; ANTHROPIC_API_KEY: string }) {
    const model = ['claude-sonnet-5-5', 'claude-fable-5', 'claude-opus-5'].includes(params.model || '') ? params.model! : 'claude-sonnet-5-5';
    const sonnet55 = model === 'claude-sonnet-5-5';
    const mode = endoCtaMode(params.cta);
    const recent = new Set(params.recentTopics || []);
    const allowed = EXPLAIN_ANGLES.map((a, i) => (recent.has(a.id) ? -1 : i)).filter((i) => i >= 0);
    const angle = EXPLAIN_ANGLES.find((a) => a.id === params.topic) || nextAngle(allowed.length ? allowed : undefined);
    // 4 or 5 pairs: 9 or 11 cards, plus the app card. @fieflow runs 15, but German copy is longer.
    const sectionCount = 4 + Math.floor(Math.random() * 2);
    const previous = (params.previousTexts || []).filter((t) => typeof t === 'string').slice(-150);
    console.log(`[Endo explain] angle: ${angle.id} · ${sectionCount} pairs · cta: ${mode}`);
    const system = buildPrompt(angle, sectionCount, mode);
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: 'Write the carousel now.' }];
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
        logClaudeUsage('Endo explain · copy', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validate(candidate, sectionCount, mode, previous) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) { parsed = candidate; break; }
        console.warn(`[Endo explain] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Rewrite the FULL carousel. Fix every issue:\n${failures.map((x) => `- ${x}`).join('\n')}\nReturn valid JSON only.` });
    }
    if (!parsed) throw new Error('Generation failed.');
    const slides: ExplainSlide[] = [{ role: 'hook', title: pick(angle.cover), sub: angle.sub }];
    for (const sec of parsed.sections) slides.push({ role: 'question', q: s(sec.q) }, { role: 'answer', body: s(sec.body) });
    if (mode === 'slide') slides.push({ role: 'cta', q: s(parsed.app.q), body: s(parsed.app.body) });
    return {
        theme: angle.id, cta: mode, slides,
        title: buildTitle(parsed.title, [{ text: angle.cover[0].replace(/\*/g, '') }]),
        description: buildDescription(parsed.description),
        // "Warrior" is on the banned list for the cards, so it stays out of the tags too.
        hashtags: buildEndoHashtags((Array.isArray(parsed.hashtags) ? parsed.hashtags : []).filter((h: unknown) => !/warrior|kriegerin/i.test(String(h)))),
    };
}
