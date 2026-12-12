// Linear (ridge) model on the post's percentile inside its own account, tested leave-one-account-out. Compare with kNN (scorer_eval2.mjs).
// Run: bun scorer_linear.mjs  -> writes scorer_model.json (weights used by post_scorer.ts)
import { readFileSync, writeFileSync } from 'fs';
const FEATS = ['send_to_someone','relatable','useful','funny','wholesome','emotional_intensity','surprise','ad_feel','text_amount'];
const FORMATS = ['tips_list','personal_story','relatable_meme','pov','quote_or_affirmation','product_showcase','before_after','love_or_relationship_note','question_or_quiz'];
const ADDR = ['viewer_you','a_specific_person','group'];
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const rank = (a) => { const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]); const r = new Array(a.length); for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2; i = j + 1; } return r; };
const pearson = (x, y) => { const n = x.length, mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return sxy / Math.sqrt(sx * sy); };
const spearman = (x, y) => pearson(rank(x), rank(y));
const vec = (f, slides) => [1, ...FEATS.map((k) => +f[k] || 0), ...FORMATS.map((k) => (f.format === k ? 1 : 0)), ...ADDR.map((k) => (f.addressee === k ? 1 : 0)), Math.min(+slides || 1, 15)];
const NAMES = ['bias', ...FEATS, ...FORMATS.map((k) => 'format:' + k), ...ADDR.map((k) => 'addressee:' + k), 'slides'];
function ridge(X, y, lam = 5) { const d = X[0].length; const A = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => X.reduce((s, x) => s + x[i] * x[j], 0) + (i === j && i > 0 ? lam : 0))); const b = Array.from({ length: d }, (_, i) => X.reduce((s, x, n) => s + x[i] * y[n], 0));
  for (let i = 0; i < d; i++) { let p = i; for (let r = i + 1; r < d; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let r = 0; r < d; r++) { if (r === i || !A[i][i]) continue; const c = A[r][i] / A[i][i]; for (let k = i; k < d; k++) A[r][k] -= c * A[i][k]; b[r] -= c * b[i]; } }
  return b.map((v, i) => (A[i][i] ? v / A[i][i] : 0)); }
const dot = (w, x) => w.reduce((s, v, i) => s + v * x[i], 0);
const tl = readFileSync(new URL('./timelines/feats.jsonl', import.meta.url), 'utf8').trim().split('\n').map(JSON.parse).filter((p) => p.plays > 0 && p.feats && !p.pinned);
const byA = {}; tl.forEach((p) => (byA[p.author] ??= []).push(p));
const accounts = Object.keys(byA).filter((a) => byA[a].length >= 8);
const M = { shares: (p) => p.shares / p.plays, saves: (p) => p.saves / p.plays, views: (p) => p.plays, comments: (p) => p.comments / p.plays };
// Target = percentile of the post inside its own account (0 = account's worst, 1 = best). Robust to zero-share posts.
const pctIn = (arr, v) => (arr.filter((x) => x < v).length + 0.5 * (arr.filter((x) => x === v).length - 1)) / Math.max(arr.length - 1, 1);
const rows = accounts.flatMap((a) => byA[a].map((p) => ({ a, x: vec(p.feats, p.imageCount), y: Object.fromEntries(Object.entries(M).map(([m, fn]) => [m, pctIn(byA[a].map(fn), fn(p))])) })));
const out = { posts: rows.length, accounts: accounts.length, test: {}, weights: {} };
for (const m of Object.keys(M)) {
  const pred = new Array(rows.length);
  for (const a of accounts) { const tr = rows.filter((r) => r.a !== a); const w = ridge(tr.map((r) => r.x), tr.map((r) => r.y[m]), 20); rows.forEach((r, i) => { if (r.a === a) pred[i] = dot(w, r.x); }); }
  let ok = 0, n = 0; for (const a of accounts) { const idx = rows.map((r, i) => i).filter((i) => rows[i].a === a); for (let x = 0; x < idx.length; x++) for (let y = x + 1; y < idx.length; y++) { const d1 = pred[idx[x]] - pred[idx[y]], d2 = rows[idx[x]].y[m] - rows[idx[y]].y[m]; if (!d1 || !d2) continue; n++; if (Math.sign(d1) === Math.sign(d2)) ok++; } }
  const s = [...pred].sort((a, b) => a - b), lo = s[Math.floor(s.length / 3)], hi = s[Math.floor(2 * s.length / 3)];
  out.test[m] = { liftRho: +spearman(pred, rows.map((r) => r.y[m])).toFixed(3), sameAccountPairsCorrect: +(ok / n).toFixed(3),
    meanAccountPercentile_predTop_vs_predBottom: [+(rows.filter((_, i) => pred[i] >= hi).reduce((s, r) => s + r.y[m], 0) / rows.filter((_, i) => pred[i] >= hi).length).toFixed(2), +(rows.filter((_, i) => pred[i] < lo).reduce((s, r) => s + r.y[m], 0) / rows.filter((_, i) => pred[i] < lo).length).toFixed(2)] };
  const w = ridge(rows.map((r) => r.x), rows.map((r) => r.y[m]), 20);
  out.weights[m] = Object.fromEntries(NAMES.map((k, i) => [k, +w[i].toFixed(3)]));
  const tr = rows.map((r) => dot(w, r.x)).sort((a, b) => a - b); out.weights[m]._predQuantiles = [0.1, 0.33, 0.5, 0.67, 0.9].map((q) => +tr[Math.floor(q * tr.length)].toFixed(3));
}
writeFileSync(new URL('./scorer_model.json', import.meta.url), JSON.stringify({ built: new Date().toISOString().slice(0, 10), names: NAMES, ...out }, null, 1));
console.log(JSON.stringify(out.test, null, 1)); console.log('shares weights', JSON.stringify(out.weights.shares));
// Learning curve: train on n accounts, test on the others (shares + saves, 20 repeats)
const curve = {};
for (const nA of [5, 10, 15, 20, 25, 30].filter((x) => x < accounts.length - 2)) { const r = { shares: [], saves: [] };
  for (let rep = 0; rep < 20; rep++) { const sh = [...accounts].sort(() => Math.random() - 0.5); const trA = new Set(sh.slice(0, nA)); const tr = rows.filter((x) => trA.has(x.a)), te = rows.filter((x) => !trA.has(x.a));
    for (const m of ['shares', 'saves']) { const w = ridge(tr.map((x) => x.x), tr.map((x) => x.y[m]), 20); r[m].push(spearman(te.map((x) => dot(w, x.x)), te.map((x) => x.y[m]))); } }
  curve[nA] = { posts: Math.round(rows.length * nA / accounts.length), shares: +(r.shares.reduce((a, b) => a + b) / 20).toFixed(3), saves: +(r.saves.reduce((a, b) => a + b) / 20).toFixed(3) }; }
console.log('CURVE', JSON.stringify(curve));
