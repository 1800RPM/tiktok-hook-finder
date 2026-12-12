import fs from 'fs';
const F = 'G:/Projects/Tiktok_Hook_Finder/research/tiktok/ugc_image_framework/beauty_sonnet.jsonl';
const rows = fs.readFileSync(F, 'utf8').trim().split('\n').map(JSON.parse);
const rank = (a) => { const s = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]); const r = Array(a.length); for (let i = 0; i < s.length;) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++; for (let k = i; k <= j; k++) r[s[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
const pear = (x, y) => { const n = x.length, mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return sxy / Math.sqrt(sx * sy); };
const spear = (x, y) => pear(rank(x), rank(y));
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const perm = (x, y, obs) => { let c = 0; const N = 4000; const yy = [...y]; for (let k = 0; k < N; k++) { for (let i = yy.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [yy[i], yy[j]] = [yy[j], yy[i]]; } if (Math.abs(spear(x, yy)) >= Math.abs(obs)) c++; } return c / N; };
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };

const posts = rows.map((p) => {
  const r1 = p.ratings.find((r) => r.slide === 1);
  const main = r1 || p.ratings.reduce((a, b) => (b.looks > a.looks ? b : a));
  return { ...p, looks: main.looks, style: main.style, gender: main.gender, face: main.face, slide1: !!r1,
    shareR: p.shares / p.plays, saveR: p.saves / p.plays, likeR: p.likes / p.plays, logPlays: Math.log10(p.plays) };
}).filter((p) => p.plays > 0 && typeof p.looks === 'number');

const out = [];
const block = (name, set) => {
  out.push(`\n## ${name} (n=${set.length})`);
  for (const k of ['looks', 'style']) for (const m of ['logPlays', 'likeR', 'saveR', 'shareR']) {
    const x = set.map((p) => p[k]), y = set.map((p) => p[m]);
    const rho = spear(x, y); out.push(`${k} vs ${m}: rho=${rho.toFixed(2)} p=${perm(x, y, rho).toFixed(3)}`);
  }
  const buckets = [['1-4', (v) => v <= 4], ['5-6', (v) => v >= 5 && v <= 6], ['7', (v) => v === 7], ['8-10', (v) => v >= 8]];
  for (const [b, f] of buckets) { const s = set.filter((p) => f(p.looks)); out.push(`looks ${b}: n=${s.length} medPlays=${Math.round(med(s.map((p) => p.plays)))} medLike=${(med(s.map((p) => p.likeR)) * 100).toFixed(1)}% medShare=${(med(s.map((p) => p.shareR)) * 100).toFixed(2)}% medSave=${(med(s.map((p) => p.saveR)) * 100).toFixed(2)}%`); }
};
const dist = {}; for (const p of posts) dist[p.looks] = (dist[p.looks] || 0) + 1;
out.push('looks distribution ' + JSON.stringify(dist));
out.push('gender ' + JSON.stringify(posts.reduce((a, p) => ((a[p.gender] = (a[p.gender] || 0) + 1), a), {})));
block('all', posts);
block('face visible', posts.filter((p) => p.face === 'visible'));
block('fresh search posts (>=200k plays)', posts.filter((p) => p.source === 'fresh'));
block('ugcformats brand posts', posts.filter((p) => p.source === 'ugcf'));
const wf = posts.filter((p) => p.followers > 0);
if (wf.length > 15) { const x = wf.map((p) => p.looks), y = wf.map((p) => Math.log10(p.plays / p.followers)); const rho = spear(x, y); out.push(`\nlooks vs plays-per-follower (ugcf, n=${wf.length}): rho=${rho.toFixed(2)} p=${perm(x, y, rho).toFixed(3)}`); }
console.log(out.join('\n'));
