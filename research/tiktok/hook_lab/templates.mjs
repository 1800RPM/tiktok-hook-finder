// Step D + E: aggregate tagged bank.jsonl into templates.json and write README.md (counts, spend, findings).
// Run: node research/tiktok/hook_lab/templates.mjs
import fs from 'node:fs';
import path from 'node:path';
import { readJsonl, HERE, spentSoFar } from './claude.mjs';

const bank = readJsonl(path.join(HERE, 'bank.jsonl'));
const tax = JSON.parse(fs.readFileSync(path.join(HERE, 'taxonomy.json'), 'utf8'));
const stats = JSON.parse(fs.readFileSync(path.join(HERE, 'bank_stats.json'), 'utf8'));
const MIN_PCT_N = 8;

const median = (xs) => {
    const v = xs.filter((x) => x != null && !Number.isNaN(x)).sort((a, b) => a - b);
    if (!v.length) return null;
    const m = Math.floor(v.length / 2);
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
const r3 = (x) => (x == null ? null : Math.round(x * 1000) / 1000);
const r5 = (x) => (x == null ? null : Math.round(x * 100000) / 100000);
const real = bank.filter((r) => r.source !== 'ours');
const show = (r) => ({ hook: r.hook, bracket: r.bracket, account: r.account, source: r.source, plays: r.plays, shares: r.shares, saves: r.saves,
    shareRate: r5(r.shareRate), saveRate: r5(r.saveRate), pctShares: r.pctShares, pctSaves: r.pctSaves, pctViews: r.pctViews });

const templates = tax.map((t) => {
    const rows = real.filter((r) => r.template === t.slug);
    const withPct = rows.filter((r) => r.pctShares != null);
    const enough = withPct.length >= MIN_PCT_N;
    const pick = (k) => (enough ? r3(median(withPct.map((r) => r[k]))) : null);
    const o = {
        slug: t.slug, skeleton: t.skeleton, mechanism: t.mechanism, description: t.description,
        n: rows.length, nWithPct: withPct.length, accounts: new Set(rows.map((r) => r.source + ':' + r.account)).size,
        medPctShares: pick('pctShares'), medPctSaves: pick('pctSaves'), medPctViews: pick('pctViews'),
        medShareRate: r5(median(rows.map((r) => r.shareRate))), medSaveRate: r5(median(rows.map((r) => r.saveRate))),
        medBpdFit: median(rows.map((r) => r.bpdFit)),
    };
    if (!enough) o.lowEvidence = true;
    const best = { shares: o.medPctShares, saves: o.medPctSaves, views: o.medPctViews };
    o.bestFor = enough ? Object.entries(best).sort((a, b) => b[1] - a[1])[0][0] : null;
    const sorted = [...withPct].sort((a, b) => b.pctShares - a.pctShares);
    o.examples = (sorted.length ? sorted : [...rows].sort((a, b) => (b.shareRate || 0) - (a.shareRate || 0))).slice(0, 6).map(show);
    o.flops = sorted.length > 6 ? sorted.slice(-3).reverse().map(show) : [];
    o.ours = bank.filter((r) => r.source === 'ours' && r.template === t.slug).map((r) => ({ hook: r.hook, bracket: r.bracket, tier: r.tier, note: r.note }));
    return o;
});
templates.sort((a, b) => (b.medPctShares ?? -1) - (a.medPctShares ?? -1) || b.n - a.n);
fs.writeFileSync(path.join(HERE, 'templates.json'), JSON.stringify(templates, null, 2));

// ---------- observations ----------
const P = real.filter((r) => r.pctShares != null);
const grp = (fn) => {
    const m = new Map();
    for (const r of P) { const k = fn(r); if (k == null) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
    return [...m].map(([k, xs]) => ({ k, n: xs.length, sh: r3(median(xs.map((r) => r.pctShares))), sa: r3(median(xs.map((r) => r.pctSaves))), vi: r3(median(xs.map((r) => r.pctViews))) }));
};
const words = (r) => r.hook.split(/\s+/).filter(Boolean).length;
const wb = (r) => { const w = words(r); return w <= 3 ? 'a 1-3' : w <= 6 ? 'b 4-6' : w <= 9 ? 'c 7-9' : w <= 13 ? 'd 10-13' : 'e 14+'; };
const obs = {
    bracket: grp((r) => (r.bracket ? 'with bracket' : 'no bracket')),
    words: grp(wb).sort((a, b) => a.k.localeCompare(b.k)),
    addressee: grp((r) => r.addressee).sort((a, b) => b.sh - a.sh),
    mechanism: grp((r) => r.mechanism).sort((a, b) => b.sh - a.sh),
    topicArea: grp((r) => r.topicArea).sort((a, b) => b.sh - a.sh),
    number: grp((r) => (/^\s*\d+\b/.test(r.hook) ? 'starts with a number' : 'no leading number')),
    caps: grp((r) => (/\b[A-Z]{4,}\b/.test(r.hook) ? 'has a CAPS word' : 'no CAPS word')),
    source: grp((r) => r.source),
};
fs.writeFileSync(path.join(HERE, 'observations.json'), JSON.stringify(obs, null, 2));

// ---------- README ----------
const counts = {};
for (const r of bank) counts[r.source] = (counts[r.source] || 0) + 1;
const fmtT = (t, k) => `| ${t.slug} | \`${t.skeleton.replace(/\|/g, '/')}\` | ${t.n} | ${t.nWithPct} | ${t.accounts} | ${t.medPctShares ?? '-'} | ${t.medPctSaves ?? '-'} |`;
const ok = templates.filter((t) => !t.lowEvidence && t.slug !== 'other');
const topSh = [...ok].sort((a, b) => b.medPctShares - a.medPctShares).slice(0, 8);
const topSa = [...ok].sort((a, b) => b.medPctSaves - a.medPctSaves).slice(0, 8);
const tbl = (xs) => ['| slug | skeleton | n | nWithPct | accounts | medPctShares | medPctSaves |', '|---|---|---|---|---|---|---|', ...xs.map(fmtT)].join('\n');
const line = (xs) => xs.map((g) => `${g.k}: ${g.sh} shares / ${g.sa} saves / ${g.vi} views (n=${g.n})`).join('; ');
const spend = fs.readFileSync(path.join(HERE, 'spend.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const bySteps = {};
for (const s of spend) bySteps[s.step] = (bySteps[s.step] || 0) + s.usd;
const otherShare = real.filter((r) => r.template === 'other').length / real.length;

const notes = fs.existsSync(path.join(HERE, 'notes.md')) ? fs.readFileSync(path.join(HERE, 'notes.md'), 'utf8') : '';
const readme = `# hook_lab

Hook database for the planned hook tool. Built ${new Date().toISOString().slice(0, 10)}. Everything here is generated by the scripts in this folder.

## Files
- \`build_bank.mjs\` -> \`bank.jsonl\`, \`bank_stats.json\`: step A, every hook normalized (hook, bracket line, metrics, rates, in-account percentiles). Keeps earlier tags by id.
- \`taxonomy.mjs\` -> \`taxonomy.json\` (+ \`taxonomy_raw.txt\`): step B, ${tax.length} templates Claude derived from a stratified sample (top/middle/bottom by pctShares from niche + network, 50 ugcf, all ours).
- \`tag.mjs\` -> \`tags.jsonl\` (cache of Claude tags by row id) and the tag fields in \`bank.jsonl\`: step C. Rows Claude flags as OCR junk are dropped; garbled-but-readable OCR is corrected (\`hook\` = corrected, \`ocrHook\` = original).
- \`templates.mjs\` -> \`templates.json\`, \`observations.json\`, this README: steps D and E.
- \`claude.mjs\`: Messages API helper (model claude-sonnet-5-5); every call is logged to \`spend.jsonl\`.
- Rerun order: build_bank -> tag (cached, only new rows cost money) -> templates. taxonomy only if you want new templates (then delete tags.jsonl and retag).

## Fields (bank.jsonl)
id, hook, bracket, source (niche | network | ugcf | ours), account, followers, plays, shares, saves, shareRate, saveRate (fractions of plays), pctShares / pctSaves / pctViews (percentile 0..1 of the post's share rate / save rate / plays within its own account; only accounts with >=15 non-pinned posts, pinned posts excluded), tier + note (ours), ocrSuspect (heuristic), template, slots, mechanism, addressee, topicArea, bpdFit (1-5).

## Rows
- input rows: ${stats.inputRows}; dropped before tagging: ${stats.dropped.empty} empty, ${stats.dropped.garbage} garbage OCR, ${stats.dropped.dupe} exact duplicates within an account
- final bank: ${bank.length} rows = ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}
- rows with in-account percentiles: ${P.length} (from ${stats.pctAccounts} accounts; ugcf accounts have 1-2 posts each, so ugcf has no percentiles)
- template "other": ${(otherShare * 100).toFixed(1)}% of real hooks

## Spend
${spend.length} Claude calls, $${spentSoFar().toFixed(2)} total (${Object.entries(bySteps).map(([k, v]) => `${k} $${v.toFixed(2)}`).join(', ')}). Prices: $3/M input, $15/M output, cache read $0.30/M, cache write $3.75/M.

## Findings
Medians of in-account percentiles (0.5 = an average post for that account). Only templates with >=${MIN_PCT_N} posts with percentiles.

### Top 8 templates for shares
${tbl(topSh)}

### Top 8 templates for saves
${tbl(topSa)}

### Simple splits (median pctShares / pctSaves / pctViews)
- bracket line: ${line(obs.bracket)}
- hook word count: ${line(obs.words)}
- addressee: ${line(obs.addressee)}
- mechanism: ${line(obs.mechanism)}
- topic area: ${line(obs.topicArea)}
- leading number: ${line(obs.number)}
- CAPS emphasis word: ${line(obs.caps)}

${notes}`;
fs.writeFileSync(path.join(HERE, 'README.md'), readme);
console.log(readme);
