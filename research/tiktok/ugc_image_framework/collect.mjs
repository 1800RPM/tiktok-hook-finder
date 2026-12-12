// Step 1: collect fresh UGC-style photo slideshows via ScrapeCreators search/top (1 credit per page).
// Keeps multi_photo posts with >= MIN_PLAYS plays, downloads up to 4 images per post into images/<author>_<id>/.
// Usage (from repo root): node research/tiktok/ugc_image_framework/collect.mjs
import fs from 'fs';
import path from 'path';
const ROOT = 'G:/Projects/Tiktok_Hook_Finder';
const OUT = ROOT + '/research/tiktok/ugc_image_framework';
const env = fs.readFileSync(ROOT + '/server/.env', 'utf8');
const KEY = env.match(/^SCRAPE_CREATORS_API_KEY=(.*)$/m)[1].trim();
const MIN_PLAYS = 50000, PER_POST = 4, PAGES = 2;
const QUERIES = [
  'things that helped my anxiety', 'healing era photo dump', 'little things that make me happy', 'cozy night in',
  'romanticize your life', 'self care night routine', 'signs you are healing', 'things my boyfriend does',
  'mental health tips', 'bpd tips', 'reset day routine', 'soft life habits', 'small habits that changed my life',
  'my therapist told me', 'things i do when im overwhelmed',
];
const posts = new Map();
let credits = null;
for (const q of QUERIES) {
  let cursor = 0;
  for (let page = 0; page < PAGES; page++) {
    const r = await fetch(`https://api.scrapecreators.com/v1/tiktok/search/top?query=${encodeURIComponent(q)}&cursor=${cursor}`, { headers: { 'x-api-key': KEY } });
    const j = await r.json();
    credits = j.credits_remaining ?? credits;
    for (const it of j.items || []) {
      if (it.content_type !== 'multi_photo' || !it.images?.length) continue;
      const s = it.statistics || {};
      if ((s.play_count || 0) < MIN_PLAYS || posts.has(it.id)) continue;
      posts.set(it.id, { id: it.id, author: it.author?.unique_id, desc: it.desc, query: q, url: it.url, created: it.create_time,
        plays: s.play_count, likes: s.digg_count, saves: s.collect_count, shares: s.share_count, comments: s.comment_count, imageCount: it.images.length, images: it.images });
    }
    if (!j.cursor || !(j.items || []).length) break;
    cursor = j.cursor;
  }
  console.log(q, '->', posts.size, 'posts so far, credits', credits);
}
const meta = [];
for (const p of posts.values()) {
  const dir = `${OUT}/images/${p.author}_${p.id}`;
  fs.mkdirSync(dir, { recursive: true });
  const files = [];
  for (let i = 0; i < Math.min(PER_POST, p.images.length); i++) {
    const url = Array.isArray(p.images[i]) ? p.images[i][0] : p.images[i];
    try {
      const r = await fetch(url);
      if (!r.ok) continue;
      const f = `${dir}/slide${i + 1}.webp`;
      fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
      files.push(path.relative(OUT, f).replace(/\\/g, '/'));
    } catch {}
  }
  const { images, ...rest } = p;
  meta.push({ ...rest, shareRate: p.plays ? p.shares / p.plays : 0, files });
}
fs.writeFileSync(`${OUT}/fresh_posts.json`, JSON.stringify(meta, null, 1));
console.log('posts', meta.length, 'images', meta.reduce((a, m) => a + m.files.length, 0), 'credits left', credits);
