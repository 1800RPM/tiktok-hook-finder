import fs from 'fs';
const rows = fs.readFileSync('G:/Projects/Tiktok_Hook_Finder/research/tiktok/ugc_image_framework/share_feats.jsonl', 'utf8').trim().split('\n').map(JSON.parse).filter((p) => p.plays > 0);
const rank = (a) => { const s = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]); const r = Array(a.length); for (let i = 0; i < s.length;) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++; for (let k = i; k <= j; k++) r[s[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
const pear = (x, y) => { const n = x.length, mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return sxy / Math.sqrt(sx * sy); };
const spear = (x, y) => pear(rank(x), rank(y));
let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const perm = (x, y, obs) => { let c = 0; const N = 3000, yy = [...y]; for (let k = 0; k < N; k++) { for (let i = yy.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [yy[i], yy[j]] = [yy[j], yy[i]]; } if (Math.abs(spear(x, yy)) >= Math.abs(obs)) c++; } return c / N; };
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const pct = (v) => (v * 100).toFixed(2) + '%';
for (const p of rows) { p.sr = p.shares / p.plays; p.svr = p.saves / p.plays; p.f = p.feats; }
const out = [];
const NUM = ['send_to_someone', 'relatable', 'useful', 'funny', 'wholesome', 'emotional_intensity', 'surprise', 'ad_feel', 'text_amount'];
const block = (name, set) => {
  out.push(`\n## ${name} (n=${set.length}, median share ${pct(med(set.map((p) => p.sr)))})`);
  const res = NUM.map((k) => { const s = set.filter((p) => typeof p.f[k] === 'number'); const x = s.map((p) => p.f[k]), y = s.map((p) => p.sr); const rho = spear(x, y); return [k, rho, perm(x, y, rho), s]; }).sort((a, b) => b[1] - a[1]);
  for (const [k, rho, pv, s] of res) {
    const lo = s.filter((p) => p.f[k] <= 2), hi = s.filter((p) => p.f[k] >= 4);
    out.push(`${k}: rho=${rho.toFixed(2)} p=${pv.toFixed(3)} | score1-2 ${pct(med(lo.map((p) => p.sr)))} n${lo.length} vs score4-5 ${pct(med(hi.map((p) => p.sr)))} n${hi.length}`);
  }
  for (const k of ['format', 'addressee']) {
    const g = {}; for (const p of set) (g[p.f[k]] ??= []).push(p.sr);
    out.push(`${k}: ` + Object.entries(g).filter(([, v]) => v.length >= 6).sort((a, b) => med(b[1]) - med(a[1])).map(([n, v]) => `${n} ${pct(med(v))} n${v.length}`).join(' | '));
  }
};
block('all', rows);
block('fresh search posts', rows.filter((p) => p.source === 'fresh'));
block('ugcformats brand posts', rows.filter((p) => p.source === 'ugcf'));
out.push('\n## top 20 by share rate (plays>=100k)');
for (const p of rows.filter((p) => p.plays >= 1e5).sort((a, b) => b.sr - a.sr).slice(0, 20)) out.push(`${pct(p.sr)} | ${p.f.format} | ${p.f.addressee} | send ${p.f.send_to_someone} | "${(p.f.hook || '').replace(/\s+/g, ' ').slice(0, 90)}" | ${p.f.share_reason}`);
out.push('\n## bottom 10 by share rate (plays>=100k)');
for (const p of rows.filter((p) => p.plays >= 1e5).sort((a, b) => a.sr - b.sr).slice(0, 10)) out.push(`${pct(p.sr)} | ${p.f.format} | send ${p.f.send_to_someone} | "${(p.f.hook || '').replace(/\s+/g, ' ').slice(0, 90)}"`);
console.log(out.join('\n'));
