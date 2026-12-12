// Scorer test on the timeline dataset (whole account timelines, flops included).
// Target "lift" = post rate / median rate of the same account (removes the account effect).
// Accounts are held out as a group: a test account's posts never act as neighbours.
// Run: bun scorer_eval2.mjs
import { readFileSync, existsSync } from 'fs';
const FEATS = ['send_to_someone','relatable','useful','funny','wholesome','emotional_intensity','surprise','ad_feel','text_amount'];
const load = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const rank = (a) => { const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]); const r = new Array(a.length); for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2; i = j + 1; } return r; };
const pearson = (x, y) => { const n = x.length, mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return sxy / Math.sqrt(sx * sy); };
const spearman = (x, y) => pearson(rank(x), rank(y));
const dist = (a, b) => Math.sqrt(FEATS.reduce((s, k) => s + ((+a.f[k] || 0) - (+b.f[k] || 0)) ** 2, 0)) + (a.format === b.format ? 0 : 1.5);
const METRICS = { shares: (p) => p.shares / p.plays, saves: (p) => p.saves / p.plays, comments: (p) => p.comments / p.plays, views: (p) => p.plays };

const tl = load('./timelines/feats.jsonl').filter((p) => p.plays > 0 && p.feats && !p.pinned);
const byA = {}; tl.forEach((p) => (byA[p.author] ??= []).push(p));
const accounts = Object.keys(byA).filter((a) => byA[a].length >= 8);
const rows = accounts.flatMap((a) => byA[a]).map((p) => ({ id: p.postId, author: p.author, followers: p.followers, f: p.feats, format: String(p.feats.format || 'other'), raw: p }));
for (const [m, fn] of Object.entries(METRICS)) { for (const a of accounts) { const med = median(byA[a].map(fn)); rows.filter((r) => r.author === a).forEach((r) => { r[m] = fn(r.raw); r['lift_' + m] = Math.log((fn(r.raw) + 1e-9) / (med + 1e-9)); }); } }

const out = { posts: rows.length, accounts: accounts.length, postsPerAccount: median(accounts.map((a) => byA[a].length)),
  flops: { shareOfPostsUnder10kPlays: +(rows.filter((r) => r.raw.plays < 10000).length / rows.length).toFixed(2), medianPlays: median(rows.map((r) => r.raw.plays)) } };
// Account effect in this dataset
for (const m of ['shares', 'views']) { const lg = rows.map((r) => Math.log(r[m] + 1e-9)); const mu = lg.reduce((a, b) => a + b) / lg.length; const tot = lg.reduce((s, v) => s + (v - mu) ** 2, 0); const within = rows.reduce((s, r) => s + (Math.log(r[m] + 1e-9) - (Math.log(median(byA[r.author].map(METRICS[m])) + 1e-9))) ** 2, 0); out['accountShareOfVariance_' + m] = +(1 - within / tot).toFixed(2); }

const K = 25;
const res = {};
for (const m of Object.keys(METRICS)) {
  const key = 'lift_' + m;
  const pred = rows.map((q) => median(rows.filter((r) => r.author !== q.author).sort((a, b) => dist(a, q) - dist(b, q)).slice(0, K).map((r) => r[key])));
  let ok = 0, n = 0; const perAcc = [];
  for (const a of accounts) { const idx = rows.map((r, i) => i).filter((i) => rows[i].author === a);
    if (idx.length >= 5) perAcc.push(spearman(idx.map((i) => pred[i]), idx.map((i) => rows[i][key])));
    for (let x = 0; x < idx.length; x++) for (let y = x + 1; y < idx.length; y++) { const d1 = pred[idx[x]] - pred[idx[y]], d2 = rows[idx[x]][key] - rows[idx[y]][key]; if (!d1 || !d2) continue; n++; if (Math.sign(d1) === Math.sign(d2)) ok++; } }
  // Flop detection: of the posts predicted in the bottom third, how many really were in the account's bottom third?
  const terc = (v, arr) => { const s = [...arr].sort((a, b) => a - b); return v < s[Math.floor(s.length / 3)] ? 0 : v < s[Math.floor(2 * s.length / 3)] ? 1 : 2; };
  const pt = pred.map((v) => terc(v, pred)), at = rows.map((r) => terc(r[key], rows.map((x) => x[key])));
  const predBottom = pt.map((t, i) => [t, i]).filter(([t]) => t === 0).map(([, i]) => i);
  res[m] = { liftRho: +spearman(pred, rows.map((r) => r[key])).toFixed(3), sameAccountPairsCorrect: +(ok / n).toFixed(3), pairs: n,
    medianRhoInsideAccount: +median(perAcc).toFixed(3),
    predictedBottomThirdReallyBottom: +(predBottom.filter((i) => at[i] === 0).length / predBottom.length).toFixed(2),
    realLift_predTop_vs_predBottom: [+Math.exp(median(rows.filter((_, i) => pt[i] === 2).map((r) => r[key]))).toFixed(2), +Math.exp(median(rows.filter((_, i) => pt[i] === 0).map((r) => r[key]))).toFixed(2)] };
}
out.kNN_lift = res;
// Learning curve (shares lift): train on n accounts, test on the rest
const curve = {};
for (const nA of [5, 10, 15, 20, 25].filter((x) => x < accounts.length - 3)) { const rh = [];
  for (let rep = 0; rep < 20; rep++) { const sh = [...accounts].sort(() => Math.random() - 0.5); const tr = new Set(sh.slice(0, nA)); const train = rows.filter((r) => tr.has(r.author)), test = rows.filter((r) => !tr.has(r.author));
    const k = Math.min(K, Math.max(5, Math.round(train.length / 16)));
    rh.push(spearman(test.map((q) => median([...train].sort((a, b) => dist(a, q) - dist(b, q)).slice(0, k).map((r) => r.lift_shares))), test.map((r) => r.lift_shares))); }
  curve[nA + '_accounts'] = { trainPosts: Math.round(rows.length * nA / accounts.length), meanRho: +(rh.reduce((a, b) => a + b) / rh.length).toFixed(3) }; }
out.learningCurve_sharesLift = curve;
// Single-feature drivers of lift inside accounts
const drv = {}; for (const k of FEATS) drv[k] = Object.fromEntries(['shares', 'saves', 'views'].map((m) => [m, +spearman(rows.map((r) => +r.f[k] || 0), rows.map((r) => r['lift_' + m])).toFixed(2)]));
out.featureVsLift = drv;
const fmt = {}; for (const r of rows) (fmt[r.format] ??= []).push(r);
out.formatLift = Object.fromEntries(Object.entries(fmt).filter(([, v]) => v.length >= 15).map(([k, v]) => [k, { n: v.length, shares: +Math.exp(median(v.map((r) => r.lift_shares))).toFixed(2), saves: +Math.exp(median(v.map((r) => r.lift_saves))).toFixed(2), views: +Math.exp(median(v.map((r) => r.lift_views))).toFixed(2) }]));
console.log(JSON.stringify(out, null, 1));
