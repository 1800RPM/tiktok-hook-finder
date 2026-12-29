// "how to explain bpd to your dad (he only speaks car)" (2026-12-28), the format of the brand account @dbtmind.
//
// The 20 topics (explain_bpd_topics.ts) are used one after the other, in their order, whatever account the post is for.
// After number 20 it starts again at number 1. The place in that order lives in a file on the server, so it is the same in
// every browser. The first round uses the hand-written posts and costs nothing. From the second round on Claude writes a
// new post for the topic, about the photos the topic has, and gets the older texts so nothing comes back.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { extractJsonObject, firstTextBlock } from './ss_slideshow';
import { logClaudeUsage } from '../../claude_usage';
import { EXPLAIN_TOPICS, type ExplainText, type ExplainTopic } from './explain_bpd_topics';

export const EXPLAIN_HASHTAGS = ['#bpd', '#dbt', '#dbtmind', '#mentalhealth'];

// EXPLAIN_BPD_HISTORY_PATH points test runs at their own file.
const historyPath = () => process.env.EXPLAIN_BPD_HISTORY_PATH || join(import.meta.dir, '..', '..', '..', 'data', 'explain_bpd_history.json');
// used = posts made so far. texts = what each topic's posts said, the newest last.
type History = { used: number; texts: Record<string, ExplainText[]> };
export function readHistory(): History {
    try { const x = existsSync(historyPath()) ? JSON.parse(readFileSync(historyPath(), 'utf8')) : null; return { used: Number.isInteger(x?.used) && x.used >= 0 ? x.used : 0, texts: x?.texts || {} }; }
    catch { return { used: 0, texts: {} }; }
}
function saveHistory(x: History) { mkdirSync(dirname(historyPath()), { recursive: true }); writeFileSync(historyPath(), JSON.stringify(x, null, 1)); }
export const topicAt = (used: number): { topic: ExplainTopic; number: number; round: number } => {
    const n = EXPLAIN_TOPICS.length, i = used % n;
    return { topic: EXPLAIN_TOPICS[i]!, number: i + 1, round: Math.floor(used / n) + 1 };
};

const FIELDS = ['feel', 'app', 'help', 'stay', 'them', 'me'] as const;
const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
const UNSAFE = /\b(self[- ]harm\w*|cut(ting)? (myself|yourself)|blade|razor|suicid\w*|kill\w*|overdos\w*|pills?|medication|meds|hospital\w*|scars?|bleed\w*|drunk|alcohol|beer|wine|weed|guns?|shoot(ing)?|die|dead)\b/i;
const CLAIM = /\b(cure[sd]?|heal(s|ed|ing)?|fix(es)? (me|my bpd|it all)|instead of therapy|for free|free app|download|link in bio|best app|game[- ]changer)\b/i;
const STIGMA = /\b(crazy|psycho|toxic|manipulat\w*|obsess\w*|clingy|jealous\w*|favou?rite person|abandon\w*|drama(tic)?|overreact\w*|unstable|mood swings?|meltdown|rage|explode\w*|dangerous|burden|too much for)\b/i;
export function validateExplain(x: any, previous: ExplainText[] = []): string[] {
    const out: string[] = [], text = Object.fromEntries(FIELDS.map((f) => [f, s(x?.[f])])) as ExplainText;
    const limits = { feel: [16, 38], app: [16, 38], help: [14, 36], stay: [8, 32], them: [2, 11], me: [2, 9] } as const;
    for (const f of FIELDS) {
        const t = text[f], n = words(t), [lo, hi] = limits[f];
        if (n < lo || n > hi) out.push(`"${f}" has ${n} words, it needs ${lo} to ${hi}.`);
        if (/[–—]| - /.test(t)) out.push(`"${f}": no dashes as punctuation.`);
        if (/[A-Z]/.test(t)) out.push(`"${f}": all lowercase.`);
        if (/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}#]/u.test(t)) out.push(`"${f}": no emoji and no hashtag.`);
        for (const [re, why] of [[UNSAFE, 'does not belong on these slides'], [CLAIM, 'sounds like an advert or a promise'], [STIGMA, 'is a bpd stereotype']] as const) { const hit = t.match(re); if (hit) out.push(`"${f}": "${hit[0]}" ${why}.`); }
        if (f !== 'app' && /dbt-?mind|\bapp\b/i.test(t)) out.push(`"${f}": the app is only in "app".`);
        if (previous.some((p) => s(p[f]).toLowerCase() === t.toLowerCase())) out.push(`"${f}" was already posted, write a new one.`);
    }
    if (!/\bdbt\b(?!-mind)/.test(text.app) || (text.app.match(/my app \(dbt-mind\)/g) || []).length !== 1) out.push('"app" says what dbt is like and says "my app (dbt-mind)" once.');
    return [...new Set(out)];
}

export function buildExplainPrompt(topic: ExplainTopic, previous: ExplainText[], photos: string[]): string {
    const others = EXPLAIN_TOPICS.filter((t) => t.id !== topic.id), i = EXPLAIN_TOPICS.indexOf(topic);
    const show = (t: ExplainText) => FIELDS.map((f) => `${f}: ${t[f]}`).join('\n');
    return `You write one TikTok photo carousel for people of 16 to 28 with bpd. The writer is a girl with bpd who is funny, warm and a bit deadpan. She types it on her phone in lowercase. The post is sent to the person it is about.

THE POST: "how to explain bpd to ${topic.cover} ${topic.speaks}". She explains bpd with things only that person's world has. Six slides, one funny pet or object photo each. You write slides 2 to 6:
- feel: how her feelings work (fast, strong, slow to settle), through one exact thing from that world. It must be true there: a person who loves it would nod. Not "someone said one small thing and i fell apart", that is what every post like this says: good news, waiting, excitement, the hours after or a nice sentence count just as much. 20 to 34 words.
- app: compares learning dbt with something from that world. Then what "my app (dbt-mind)", word for word, does: she tells it how bad it is from 0 to 100, it lists skills for that number, she picks one, does it with a timer and rates again. Do not write "dbt is like finally". Say one or two of these in words from that world, nothing else about the app, no praise. 18 to 34 words.
- help: a rule that person already follows in their world, and then the same rule for her when she is upset. It is one clear thing they can do, and better something other than waiting some minutes. 16 to 32 words.
- stay: they do not need the right words, there is one small thing they can do with her, from that world. Do not start with "and you don’t have to" or "you don’t need the right words", it can just be the thing itself. 9 to 28 words.
- them: what they say when they half get it, in their own language, 2 to 10 words.
- me: her dry or sweet answer, 2 to 8 words.

RULES: all lowercase, apostrophes like ’, single quotes ‘ ’ for things people say. Flowing sentences joined with and, but, so, when, no "statement. punchline." No dashes as punctuation, no emoji, no hashtags, no therapy words, no life lesson. American words. Nothing about self-harm, hospital, medication, alcohol, weapons or death. She is never dangerous, a burden, clingy or crazy, and nothing promises that something works or goes away.

TWO POSTS OF THIS LEVEL (other people, never reuse them):
${[others[(i + 1) % others.length]!, others[(i + 7) % others.length]!].map((t) => `how to explain bpd to ${t.cover} ${t.speaks}\n${show(t.first)}`).join('\n\n')}

ALREADY POSTED FOR THIS PERSON, use other things from their world, not one of these again:
${previous.map(show).join('\n\n')}

THE PHOTOS, slide 1 to 6. The text of a slide must fit its photo:
${photos.map((p, n) => `${n + 1}: ${p}`).join('\n')}

Return ONLY this JSON: {"feel":"","app":"","help":"","stay":"","them":"","me":""}`;
}

// "s2__cat-in-a-plant-pot__f12-48-55__12345678.jpg" -> "cat in a plant pot"
export const shown = (name: string) => (String(name).split('__')[1] || '').replace(/[-_]+/g, ' ').trim();

// Two posts of one batch must not get the same topic, so the next one waits until the first is written down.
let queue: Promise<unknown> = Promise.resolve();
// listPhotos: the file names in a topic's folder ("Explain BPD Photos/<id>" in the image library).
export type ExplainParams = { listPhotos: (topicId: string) => string[]; model?: string; ANTHROPIC_API_KEY: string };
// One photo per slide. A slide with two photos (s1a__, s1b__) uses the second one in the second round, and so on.
export function pickPhotos(names: string[], round: number): string[] {
    return [1, 2, 3, 4, 5, 6].map((n) => { const own = names.filter((x) => new RegExp(`^s${n}[a-z]?__`).test(x)).sort(); return own.length ? own[(round - 1) % own.length]! : ''; });
}
export function generateExplain(params: ExplainParams) {
    const run = queue.then(() => next(params));
    queue = run.catch(() => {});
    return run;
}
async function next(params: ExplainParams) {
    const history = readHistory(), { topic, number, round } = topicAt(history.used), before = history.texts[topic.id] || [];
    const photos = pickPhotos(params.listPhotos(topic.id), round);
    if (photos.some((n) => !n)) throw new Error(`Photos are missing in "Explain BPD Photos/${topic.id}".`);
    const text = round === 1 ? topic.first : await write(topic, [topic.first, ...before.filter((t) => t.feel !== topic.first.feel)].slice(-8), photos.map(shown), params);
    // Written down only when the post is there: a failed try does not use up a topic.
    saveHistory({ used: history.used + 1, texts: { ...history.texts, [topic.id]: [...before, text].slice(-20) } });
    return { topic: topic.id, number, round, of: EXPLAIN_TOPICS.length, cover: topic.cover, speaks: topic.speaks, name: topic.name, card: topic.card, text, photos, title: `how to explain bpd to ${topic.cover} ${topic.speaks}`, description: topic.description, hashtags: EXPLAIN_HASHTAGS };
}

async function write(topic: ExplainTopic, previous: ExplainText[], photos: string[], params: ExplainParams): Promise<ExplainText> {
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: 'Write the post now.' }];
    const system = buildExplainPrompt(topic, previous, photos);
    let last = '';
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(170000),
            headers: { 'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
            body: JSON.stringify({ model: params.model || 'claude-sonnet-5-5', max_tokens: 12000, system, messages }),
        });
        if (!response.ok) {
            const err = await response.text(); last = `Anthropic API error ${response.status}`;
            if (response.status === 529 || err.includes('overloaded')) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
            throw new Error(last);
        }
        const data = await response.json() as any;
        logClaudeUsage('Slideshows · explain bpd', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let x: any; try { x = extractJsonObject(raw); } catch { x = null; }
        if (x) for (const f of FIELDS) x[f] = s(x[f]).replace(/^["“]|["”]$/g, '').replace(/(^|[\s(])'/g, '$1‘').replace(/'/g, '’').replace(/\.$/, '');
        const failures = x ? validateExplain(x, previous) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) return Object.fromEntries(FIELDS.map((f) => [f, x[f]])) as ExplainText;
        last = failures.join(' ');
        console.warn(`[Explain BPD] check failed (attempt ${attempt + 1}):`, last);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Fix every issue and return the full JSON again:\n${failures.map((f) => `- ${f}`).join('\n')}` });
    }
    throw new Error(`Generation failed three times. Last reasons: ${last}`);
}
