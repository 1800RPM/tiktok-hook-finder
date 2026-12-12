// Step 1b: ugcformats.com app photo carousels (from MCP search_posts results saved as JSON) -> images_ugcf/ + ugcf_posts.json
// Usage: node ugcf_collect.mjs <search_result.json> [...more]
import fs from 'fs';
const OUT = 'G:/Projects/Tiktok_Hook_Finder/research/tiktok/ugc_image_framework';
const posts = new Map();
for (const f of process.argv.slice(2)) {
  let raw = fs.readFileSync(f, 'utf8'); let j;
  try { j = JSON.parse(raw); } catch { j = JSON.parse(raw.slice(raw.indexOf('{'))); }
  if (Array.isArray(j)) j = JSON.parse(j.find((x) => x.type === 'text').text);
  for (const p of j.posts || []) posts.set(p.slug, p);
}
const meta = [];
for (const p of posts.values()) {
  const id = p.slug.split('-').pop();
  const dir = `${OUT}/images_ugcf/${id}`; fs.mkdirSync(dir, { recursive: true });
  const files = [];
  for (const [i, u] of (p.media?.slides || []).slice(0, 4).entries()) {
    const fn = `${dir}/slide${i + 1}.webp`;
    if (!fs.existsSync(fn)) { try { const r = await fetch(u); if (!r.ok) continue; fs.writeFileSync(fn, Buffer.from(await r.arrayBuffer())); } catch { continue; } }
    files.push(`images_ugcf/${id}/slide${i + 1}.webp`);
  }
  meta.push({ id, slug: p.slug, author: (p.creator || '').replace('@', ''), brand: p.brand, topic: p.topic, industry: p.industry, hookType: p.hookType, desc: `${p.title || ''} | hook: ${p.hook || ''}`, url: p.postUrl, followers: p.creatorFollowers,
    plays: p.views, likes: p.likes, saves: p.saves, shares: p.shares, comments: p.comments, shareRate: p.views ? p.shares / p.views : 0, files });
}
fs.writeFileSync(`${OUT}/ugcf_posts.json`, JSON.stringify(meta, null, 1));
console.log('posts', meta.length, 'images', meta.reduce((a, m) => a + m.files.length, 0));
