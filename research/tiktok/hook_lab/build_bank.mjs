// Step A: normalize all hook sources into bank.jsonl (one row per post).
// Run: node research/tiktok/hook_lab/build_bank.mjs
// Re-running keeps tags from an existing bank.jsonl (matched by id) so tag.mjs need not rerun.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TT = path.resolve(HERE, '..');
const ROOT = path.resolve(TT, '../..');
const DBT = path.join(ROOT, 'server/src/projects/dbt');
const readJsonl = (p) => fs.readFileSync(p, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));

// ---------- text cleaning ----------
const KEEP_SHORT = new Set(['i', 'a', 'my', 'me', 'we', 'to', 'in', 'on', 'of', 'is', 'it', 'be', 'do', 'if', 'or', 'so', 'no', 'up', 'at', 'as', 'an', 'by', 'he', 'us', 'am', 'go', 'vs', 'bf', 'gf', 'ok', 'oh', 'pov', '5', '3', '4', '6', '7', '10']);

function splitBracket(raw) {
    let t = String(raw || '').replace(/\s+/g, ' ').trim();
    // a sub line in brackets: first "(" that is not at position 0 ... to its ")" or end
    let bracket = null;
    const i = t.indexOf('(');
    if (i > 0) {
        const j = t.indexOf(')', i);
        bracket = (j > 0 ? t.slice(i, j + 1) : t.slice(i) + ')').trim();
        const rest = j > 0 ? t.slice(j + 1).trim() : '';
        t = t.slice(0, i).trim();
        // a second bracket line right after the first, e.g. "(x) (y)"
        if (rest.startsWith('(')) bracket += ' ' + rest;
    } else if (i === 0) {
        // whole text is a bracket line -> no main hook
        const j = t.indexOf(')');
        if (j > 0 && j < t.length - 2) { bracket = t.slice(0, j + 1); t = t.slice(j + 1).trim(); }
    }
    return { hook: t, bracket };
}

// OCR leftovers: short capitalised junk tokens at the start, 1-2 letter non-words at the end
function trimOcr(t, known) {
    let w = t.split(' ');
    while (w.length > 2 && /^[A-Za-z]{1,2}$/.test(w[0]) && !KEEP_SHORT.has(w[0].toLowerCase()) && !known.has(w[0].toLowerCase())) w.shift();
    while (w.length > 2 && /^[^\s]{1,2}$/.test(w[w.length - 1]) && !KEEP_SHORT.has(w[w.length - 1].toLowerCase().replace(/[^a-z0-9]/g, ''))) w.pop();
    return w.join(' ').trim();
}

function tokens(t) { return t.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean); }

// ---------- sources ----------
const rows = [];

// 1. niche timelines
for (const r of readJsonl(path.join(TT, 'ugc_image_framework/timelines/feats.jsonl'))) {
    if (!r.feats?.hook) continue;
    const { hook, bracket } = splitBracket(r.feats.hook);
    rows.push({ id: `niche:${r.postId}`, rawHook: r.feats.hook, hook, bracket, source: 'niche', account: r.author, followers: r.followers ?? null,
        plays: r.plays ?? null, shares: r.shares ?? null, saves: r.saves ?? null, pinned: !!r.pinned });
}

// 2. Vent Now network
const net = JSON.parse(fs.readFileSync(path.join(TT, 'format_hunt_2026-10/raw/ventnow_network_hooks.json'), 'utf8'));
net.forEach((r, k) => {
    const { hook, bracket } = splitBracket(r.hook_ocr);
    rows.push({ id: `network:${r.account}:${k}`, rawHook: r.hook_ocr, hook, bracket, source: 'network', account: r.account, followers: null,
        plays: r.plays ?? null, shares: r.shares ?? null, saves: r.saves ?? null, pinned: false, title: r.title || null });
});

// 3. ugcformats app carousels
for (const r of readJsonl(path.join(TT, 'ugc_image_framework/ugcf_library/carousels.jsonl'))) {
    const { hook, bracket } = splitBracket(r.hook);
    rows.push({ id: `ugcf:${r.id}`, rawHook: r.hook, hook, bracket, source: 'ugcf', account: r.handle, followers: r.followers ?? null,
        plays: r.views ?? null, shares: r.shares ?? null, saves: r.saves ?? null, pinned: false, brand: r.brand || null });
}

// 4. ours
const ours = [];
const addOurs = (hook, bracket, tier, note, account) => ours.push({ hook: hook.trim(), bracket: bracket ? bracket.trim() : null, tier: tier || null, note, account });
{
    // ss_proven.ts: { id, tier, ..., hook: '...', brackets: ['...', ...], ..., source: '...' }
    const src = fs.readFileSync(path.join(DBT, 'ss_proven.ts'), 'utf8');
    const body = src.slice(src.indexOf('export const PROVEN_TOPICS'));
    const str = `(?:'((?:[^'\\\\]|\\\\.)*)'|"((?:[^"\\\\]|\\\\.)*)")`;
    const blocks = body.split(/\n\s*\{ id: /).slice(1);
    for (const b of blocks) {
        const id = b.match(/^'([^']+)'/)?.[1];
        const tier = b.match(/tier: '([ABC])'/)?.[1];
        const hm = b.match(new RegExp(`hook: ${str}`));
        if (!hm) continue;
        const hook = (hm[1] ?? hm[2]).replace(/\\'/g, "'");
        const bm = b.match(/brackets: \[([\s\S]*?)\]/);
        const brs = bm ? [...bm[1].matchAll(new RegExp(str, 'g'))].map((m) => (m[1] ?? m[2]).replace(/\\'/g, "'")) : [];
        const sm = b.match(new RegExp(`source: ${str}`));
        addOurs(hook, brs[0] || null, tier, `ss_proven ${id}; source ${sm ? (sm[1] ?? sm[2]) : '?'}${brs.length > 1 ? `; alt bracket ${brs.slice(1).join(' | ')}` : ''}`, 'ours:proven');
    }
}
{
    // weird_hacks.ts: fixed hook + the two best bracket lines named in the prompt
    addOurs('Weird hacks from my therapist for BPD splitting', '(that actually help me see the gray)', null, 'weird_hacks fixed hook "Weird hacks from my therapist for [topic]"; gold bracket', 'ours:weird_hacks');
    addOurs('Weird hacks from my therapist for BPD identity confusion', '(that actually help me know who I am)', null, 'weird_hacks fixed hook; gold bracket', 'ours:weird_hacks');
}
{
    // couple_story.ts gold hooks written by the couple
    for (const h of ['pov: some girls get flowers, i got an app', 'pov: instead of putting a ring on my finger he built me an app', 'the most romantic thing he ever did wasn\'t a ring'])
        addOurs(h, null, null, 'couple_story gold hook (written by the couple)', 'ours:couple_story');
}
{
    // meme_slideshow.ts PASSES examples (the two FAILS are skipped)
    const src = fs.readFileSync(path.join(DBT, 'meme_slideshow.ts'), 'utf8');
    const m = src.match(/PROMPT_EXAMPLE_HOOKS = \[([\s\S]*?)\];/);
    for (const x of [...m[1].matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)]) addOurs(x[1] ?? x[2], '(subtitle introduces the BPD cat)', null, 'meme_slideshow two-second-test PASS example', 'ours:meme');
}
{
    const hj = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/data/healing_hooks.json'), 'utf8'));
    for (const h of hj.hooks) addOurs(h.hook, null, null, `healing_hooks weight ${h.weight}`, 'ours:healing');
}
{
    // starter_pack.ts covers + first subtitle
    const src = fs.readFileSync(path.join(DBT, 'starter_pack.ts'), 'utf8');
    for (const b of src.split(/\n\s*\{ id: /).slice(1)) {
        const id = b.match(/^'([^']+)'/)?.[1];
        const tier = b.match(/tier: '([ABC])'/)?.[1];
        const cm = b.match(/covers: \[([^\]]*)\]/);
        if (!cm) continue;
        const sub = b.match(/subtitles: \[([^\]]*)\]/);
        const q = (s) => [...s.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)].map((x) => x[1] ?? x[2]);
        const subs = sub ? q(sub[1]) : [];
        const source = b.match(/source: '([^']*)'/)?.[1] || '';
        q(cm[1]).forEach((c, k) => addOurs(c, subs[k % Math.max(1, subs.length)] || null, tier, `starter_pack ${id}; ${source}`, 'ours:starter_pack'));
    }
}
ours.forEach((o, k) => rows.push({ id: `ours:${k}`, rawHook: o.hook, hook: o.hook, bracket: o.bracket, source: 'ours', account: o.account, followers: null,
    plays: null, shares: null, saves: null, pinned: false, tier: o.tier, note: o.note }));

// ---------- clean, junk, dedupe ----------
// vocabulary = tokens that appear in >= 3 different hooks (OCR junk rarely repeats)
const df = new Map();
for (const r of rows) for (const w of new Set(tokens(r.rawHook))) df.set(w, (df.get(w) || 0) + 1);
const known = new Set([...df].filter(([, n]) => n >= 3).map(([w]) => w));
for (const k of KEEP_SHORT) known.add(k);

const dropped = { empty: 0, garbage: 0, dupe: 0 };
let kept = [];
for (const r of rows) {
    if (r.source !== 'ours') {
        r.hook = trimOcr(r.hook, known);
        if (r.bracket) r.bracket = r.bracket.replace(/\s+[^\s()]{1,2}\)$/, ')');
    }
    // an unbalanced quote at either end is OCR residue
    if ((r.hook.match(/["“”]/g) || []).length % 2 === 1) r.hook = r.hook.replace(/^["“”]\s*|\s*["“”]$/g, '');
    r.hook = r.hook.trim();
    if (!r.hook || r.hook.replace(/[^a-z]/gi, '').length < 3) {
        if (r.bracket && r.bracket.replace(/[^a-z]/gi, '').length > 8) { r.hook = r.bracket.replace(/^\(|\)$/g, ''); r.bracket = null; }
        else { dropped.empty++; continue; }
    }
    const tk = tokens(r.hook + ' ' + (r.bracket || ''));
    const knownShare = tk.length ? tk.filter((w) => known.has(w)).length / tk.length : 0;
    // non-latin noise counts as garbage too
    const nonLatin = (r.hook.match(/[^\x00-\x7F’‘“”…—–😀-🙏🌀-🗿🤀-🧿❤️✨🫶🥺🫀🗝]/gu) || []).length / r.hook.length;
    if (r.source !== 'ours' && (knownShare < 0.5 || nonLatin > 0.2)) { dropped.garbage++; continue; }
    r.ocrSuspect = r.source !== 'ours' && knownShare < 0.75;
    kept.push(r);
}
// dedupe exact hooks within an account: keep the one with most plays
const byKey = new Map();
for (const r of kept) {
    const key = r.account + '|' + (r.hook + ' ' + (r.bracket || '')).toLowerCase().replace(/[^a-z0-9]/g, '');
    const prev = byKey.get(key);
    if (!prev) byKey.set(key, r);
    else { dropped.dupe++; if ((r.plays || 0) > (prev.plays || 0)) byKey.set(key, r); }
}
kept = [...byKey.values()];

// ---------- rates + in-account percentiles ----------
for (const r of kept) {
    r.shareRate = r.plays > 0 && r.shares != null ? r.shares / r.plays : null;
    r.saveRate = r.plays > 0 && r.saves != null ? r.saves / r.plays : null;
    r.pctShares = r.pctSaves = r.pctViews = null;
}
function pctRank(list, key, out) {
    const xs = list.filter((r) => r[key] != null);
    if (xs.length < 2) return;
    const sorted = [...xs].sort((a, b) => a[key] - b[key]);
    // average rank for ties, scaled 0..1
    let i = 0;
    while (i < sorted.length) {
        let j = i;
        while (j + 1 < sorted.length && sorted[j + 1][key] === sorted[i][key]) j++;
        const p = ((i + j) / 2) / (sorted.length - 1);
        for (let k = i; k <= j; k++) sorted[k][out] = Math.round(p * 1000) / 1000;
        i = j + 1;
    }
}
const accounts = new Map();
for (const r of kept) {
    if (r.source === 'ours' || r.pinned || !(r.plays > 0)) continue;
    const k = r.source + '|' + r.account;
    if (!accounts.has(k)) accounts.set(k, []);
    accounts.get(k).push(r);
}
let pctAccounts = 0;
for (const list of accounts.values()) {
    if (list.length < 15) continue;
    pctAccounts++;
    pctRank(list, 'shareRate', 'pctShares');
    pctRank(list, 'saveRate', 'pctSaves');
    pctRank(list, 'plays', 'pctViews');
}

// ---------- keep earlier tags ----------
const OUT = path.join(HERE, 'bank.jsonl');
const prevTags = new Map();
if (fs.existsSync(OUT)) for (const r of readJsonl(OUT)) if (r.template) prevTags.set(r.id, r);
const TAG_KEYS = ['template', 'slots', 'mechanism', 'addressee', 'topicArea', 'bpdFit', 'cleanHook'];

const order = { niche: 0, network: 1, ugcf: 2, ours: 3 };
kept.sort((a, b) => order[a.source] - order[b.source] || a.account.localeCompare(b.account) || (b.plays || 0) - (a.plays || 0));
const out = kept.map((r) => {
    const o = { id: r.id, hook: r.hook, bracket: r.bracket, source: r.source, account: r.account, followers: r.followers,
        plays: r.plays, shares: r.shares, saves: r.saves, shareRate: r.shareRate, saveRate: r.saveRate,
        pctShares: r.pctShares, pctSaves: r.pctSaves, pctViews: r.pctViews, pinned: r.pinned || undefined, ocrSuspect: r.ocrSuspect || undefined };
    if (r.source === 'ours') { o.tier = r.tier; o.note = r.note; }
    if (r.title) o.title = r.title;
    if (r.brand) o.brand = r.brand;
    const p = prevTags.get(r.id);
    if (p) for (const k of TAG_KEYS) if (p[k] !== undefined) o[k] = p[k];
    return o;
});
fs.writeFileSync(OUT, out.map((o) => JSON.stringify(o)).join('\n') + '\n');
const counts = {};
for (const o of out) counts[o.source] = (counts[o.source] || 0) + 1;
fs.writeFileSync(path.join(HERE, 'bank_stats.json'), JSON.stringify({ built: new Date().toISOString(), inputRows: rows.length, kept: out.length, counts, dropped, pctAccounts,
    withPct: out.filter((o) => o.pctShares != null).length }, null, 2));
console.log({ inputRows: rows.length, kept: out.length, counts, dropped, pctAccounts, withPct: out.filter((o) => o.pctShares != null).length, keptTags: prevTags.size });
