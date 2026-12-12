// Step 4: group tagged images into shot clusters (shot x people x setting) and rank them by post share/save rate.
// Usage: node research/tiktok/ugc_image_framework/cluster.mjs  -> clusters.json + prints a summary
import fs from 'fs';
const OUT = 'G:/Projects/Tiktok_Hook_Finder/research/tiktok/ugc_image_framework';
const SRC = process.argv[2] || 'all';
const MIN_AUTHORS = SRC === 'ugcf' ? 2 : 3;
const rows = fs.readFileSync(`${OUT}/tags.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((r) => SRC === 'all' || r.source === SRC);
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const top = (a, n = 3) => Object.entries(a.reduce((m, v) => ((m[v] = (m[v] || 0) + 1), m), {})).sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, c]) => `${k} ${Math.round((100 * c) / a.length)}%`);

const imgs = [];
for (const r of rows) for (const t of r.tags || []) imgs.push({ ...t, postId: r.postId, author: r.author, source: r.source, plays: r.plays || 0, shareRate: r.plays ? (r.shares || 0) / r.plays : 0, saveRate: r.plays ? (r.saves || 0) / r.plays : 0, file: r.files?.[(t.slide || 1) - 1] });
const all = imgs.length;
const kinds = top(imgs.map((i) => i.kind), 8);
const real = imgs.filter((i) => i.kind === 'real_photo');
console.log('images', all, 'posts', rows.length, 'kinds', kinds.join(', '));
console.log('real photos', real.length, '| finish', top(real.map((i) => i.finish), 5).join(', '), '| light', top(real.map((i) => i.light), 6).join(', '));
console.log('tidiness', top(real.map((i) => String(i.tidiness)), 5).join(', '), '| mood', top(real.map((i) => i.mood), 6).join(', '), '| warmth', top(real.map((i) => i.warmth)).join(', '));
console.log('people', top(real.map((i) => i.people), 5).join(', '), '| taker', top(real.map((i) => i.taker), 4).join(', '));

// Cluster key: shot + coarse people + setting group
const peopleGroup = (p) => (p === 'face_visible' ? 'face' : p === 'none' ? 'nobody' : 'faceless');
const groups = {};
for (const i of real) {
  const k = `${i.shot} | ${peopleGroup(i.people)} | ${i.setting}`;
  (groups[k] ||= []).push(i);
}
const clusters = Object.entries(groups)
  .map(([key, a]) => {
    const posts = [...new Set(a.map((i) => i.postId))];
    const authors = [...new Set(a.map((i) => i.author))];
    return {
      key, images: a.length, posts: posts.length, authors: authors.length,
      medShareRate: med(a.map((i) => i.shareRate)), medSaveRate: med(a.map((i) => i.saveRate)), medPlays: med(a.map((i) => i.plays)),
      light: top(a.map((i) => i.light)), tidiness: top(a.map((i) => String(i.tidiness))), mood: top(a.map((i) => i.mood)), warmth: top(a.map((i) => i.warmth), 2),
      finish: top(a.map((i) => i.finish), 2), taker: top(a.map((i) => i.taker), 2), realness: med(a.map((i) => i.realness || 0)),
      textZones: [...new Set(a.map((i) => i.text_zone))].slice(0, 6), archetypes: top(a.map((i) => (i.archetype || '').toLowerCase()), 5),
      cues: a.map((i) => i.real_cues).filter(Boolean).slice(0, 6), props: top(a.flatMap((i) => i.props || []).map((p) => p.toLowerCase()), 10),
      examples: [...a].sort((x, y) => y.shareRate - x.shareRate).slice(0, 4).map((i) => i.file),
    };
  })
  .filter((c) => c.authors >= MIN_AUTHORS)
  .sort((a, b) => b.images - a.images);
fs.writeFileSync(SRC === 'all' ? `${OUT}/clusters.json` : `${OUT}/clusters_${SRC}.json`, JSON.stringify({ totals: { images: all, posts: rows.length, kinds }, clusters }, null, 1));
console.log('\nclusters with >=3 authors:', clusters.length);
for (const c of clusters.slice(0, 25)) console.log(`${c.images}img ${c.posts}p ${c.authors}a share ${(c.medShareRate * 100).toFixed(2)}% save ${(c.medSaveRate * 100).toFixed(2)}% | ${c.key} | ${c.light[0]} | tidy ${c.tidiness[0]} | ${c.mood[0]} | ${c.archetypes.slice(0, 2).join('; ')}`);
// Overall median share rate for real-photo posts vs text cards
const postKind = {};
for (const i of imgs) (postKind[i.postId] ||= { sr: i.shareRate, kinds: new Set() }).kinds.add(i.kind);
const pk = Object.values(postKind);
console.log('\nmedian share rate: posts with real photos', (med(pk.filter((p) => p.kinds.has('real_photo')).map((p) => p.sr)) * 100).toFixed(2) + '%', '| text-card-only', (med(pk.filter((p) => !p.kinds.has('real_photo')).map((p) => p.sr)) * 100).toFixed(2) + '%');
