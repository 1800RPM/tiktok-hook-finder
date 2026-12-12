// Step C: tag every bank row with template, slots, mechanism, addressee, topicArea, bpdFit.
// Claude replies are cached in tags.jsonl (by row id), so a rerun only tags new rows.
// At the end bank.jsonl is rewritten with the tags; rows Claude marks as OCR junk are dropped,
// garbled-but-readable OCR gets a cleanHook.
// Run: node research/tiktok/hook_lab/tag.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ask, parseJson, readJsonl, HERE, spentSoFar } from './claude.mjs';

const BANK = path.join(HERE, 'bank.jsonl');
const TAGS = path.join(HERE, 'tags.jsonl');
const BATCH = 80, PARALLEL = 4;

const bank = readJsonl(BANK);
const tax = JSON.parse(fs.readFileSync(path.join(HERE, 'taxonomy.json'), 'utf8'));
const slugs = new Set(tax.map((t) => t.slug));
const MECHS = new Set([...tax.map((t) => t.mechanism), 'other']);
const ADDR = new Set(['none', 'viewer_you', 'a_specific_person', 'group']);
const AREAS = new Set(['relationships', 'self_help', 'mental_health', 'bpd', 'tools_apps', 'other']);

const cache = new Map();
if (fs.existsSync(TAGS)) for (const t of readJsonl(TAGS)) cache.set(t.id, t);

const system = `You tag TikTok photo-carousel hooks (slide-1 text) with a fixed template taxonomy. The project makes carousels for DBT-Mind, a DBT-skills app for people with BPD.

TEMPLATES (slug | mechanism | skeleton | description):
${tax.map((t) => `${t.slug} | ${t.mechanism} | ${t.skeleton} | ${t.description}`).join('\n')}

For every hook in the user message return one object:
{"i": <number of the hook>, "t": "<template slug from the list, or other>", "s": {<slot name>: "<the words the hook uses for it>", ...}, "m": "<mechanism: the template's mechanism unless this hook clearly works by another one from: ${[...MECHS].join(', ')}>", "a": "<addressee: none | viewer_you | a_specific_person | group>", "ta": "<topicArea: relationships | self_help | mental_health | bpd | tools_apps | other>", "f": <bpdFit 1-5>}
Optional keys: "j": 1 if the text is unreadable OCR garbage (mostly non-words, no recoverable sentence); "c": "<corrected hook>" only if the text is OCR-garbled but you can confidently recover it (fix only obvious OCR errors, keep the wording and case).

Definitions:
- slots: 1-4 short slot names taken from the template skeleton (e.g. "authority", "struggle", "credential", "things"), values copied from the hook. {} for other.
- addressee: viewer_you = speaks to the viewer ("you", "your"); a_specific_person = names a person to send it to or talks about one ("your boyfriend", "how to love someone who", "send this to your bestie"); group = addresses a group ("girls with bpd", "men", "anxious girlies"); none = first person or neutral statement.
- topicArea: bpd only if it names BPD or a clearly BPD-specific idea (favorite person, splitting, DBT); mental_health for anxiety/depression/healing/therapy; relationships for dating/love/partners/family; self_help for habits, productivity, life advice; tools_apps for apps, software, products.
- bpdFit: how naturally THIS hook's template could carry a BPD/DBT-skills message without stigma (5 = could be written for BPD with almost no change and stays warm, 1 = cannot carry it or would make BPD the punchline).

Reply with only a JSON array, one object per hook, in order.`;

const LIMIT = Number(process.argv[2]) || Infinity; // optional: tag only N rows (test run)
const todo = bank.filter((r) => !cache.has(r.id)).slice(0, LIMIT);
console.log(`rows ${bank.length}, cached ${cache.size}, to tag ${todo.length}, spent so far $${spentSoFar().toFixed(3)}`);
const batches = [];
for (let i = 0; i < todo.length; i += BATCH) batches.push(todo.slice(i, i + BATCH));

function clean(x, r) {
    const o = { id: r.id, template: slugs.has(x.t) ? x.t : 'other', slots: x.s && typeof x.s === 'object' ? x.s : {},
        mechanism: MECHS.has(x.m) ? x.m : (tax.find((t) => t.slug === x.t)?.mechanism || 'other'),
        addressee: ADDR.has(x.a) ? x.a : 'none', topicArea: AREAS.has(x.ta) ? x.ta : 'other',
        bpdFit: Math.max(1, Math.min(5, Math.round(Number(x.f) || 1))) };
    if (x.j) o.junk = true;
    if (typeof x.c === 'string' && x.c.trim() && x.c.trim() !== r.hook) o.cleanHook = x.c.trim();
    return o;
}

async function run(batch, k) {
    const user = batch.map((r, i) => `${i + 1}. ${r.hook}${r.bracket ? ' ' + r.bracket : ''}`).join('\n');
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const { text } = await ask({ system, user, maxTokens: 12000, step: 'tag', noThink: true });
            const arr = parseJson(text);
            const byI = new Map(arr.map((x) => [Number(x.i), x]));
            const lines = [];
            batch.forEach((r, i) => { const x = byI.get(i + 1); if (x) { const o = clean(x, r); cache.set(r.id, o); lines.push(JSON.stringify(o)); } });
            fs.appendFileSync(TAGS, lines.join('\n') + '\n');
            console.log(`batch ${k + 1}/${batches.length}: ${lines.length}/${batch.length} tagged, total $${spentSoFar().toFixed(3)}`);
            return;
        } catch (e) {
            console.log(`batch ${k + 1} attempt ${attempt + 1} failed: ${e.message}`);
            if (/budget/.test(e.message)) throw e;
        }
    }
}

let next = 0;
await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (next < batches.length) { const k = next++; await run(batches[k], k); }
}));

// merge into bank
let junk = 0, cleaned = 0, untagged = 0;
const out = [];
for (const r of bank) {
    const t = cache.get(r.id);
    if (!t) { untagged++; out.push(r); continue; }
    if (t.junk && r.source !== 'ours') { junk++; continue; }
    const { id, junk: _j, ...tags } = t;
    if (tags.cleanHook) cleaned++;
    const row = { ...r, ...tags };
    if (tags.cleanHook) { row.ocrHook = r.ocrHook || r.hook; row.hook = tags.cleanHook; }
    out.push(row);
}
fs.writeFileSync(BANK, out.map((o) => JSON.stringify(o)).join('\n') + '\n');
console.log({ rows: out.length, droppedJunk: junk, cleanedOcr: cleaned, untagged, spent: `$${spentSoFar().toFixed(3)}` });
