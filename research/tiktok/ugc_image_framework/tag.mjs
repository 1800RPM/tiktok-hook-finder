// Step 3: tag every slideshow image with Claude Haiku 5.5 vision on one fixed schema.
// Sources: fresh images (fresh_posts.json) + refs/ + refs_apps/ (stats from *_ranked.json).
// One API call per post (up to 6 slides, downscaled to 512 px). Resumable: skips posts already in tags.jsonl.
// Usage (from repo root): node research/tiktok/ugc_image_framework/tag.mjs
import fs from 'fs';
import sharp from 'sharp';
const ROOT = 'G:/Projects/Tiktok_Hook_Finder';
const T = ROOT + '/research/tiktok';
const OUT = T + '/ugc_image_framework';
const env = fs.readFileSync(ROOT + '/server/.env', 'utf8');
const KEY = env.match(/^ANTHROPIC_API_KEY=(.*)$/m)[1].trim();
const MODEL = 'claude-haiku-5-5';
const MAX_SLIDES = 4;

const stats = new Map();
for (const f of ['slideshows_ranked.json', 'app_slideshows_ranked.json']) for (const p of JSON.parse(fs.readFileSync(`${T}/${f}`, 'utf8'))) stats.set(String(p.id), p);
const posts = [];
for (const p of JSON.parse(fs.readFileSync(`${OUT}/fresh_posts.json`, 'utf8'))) if (p.files.length && p.plays >= 200000) posts.push({ source: 'fresh', ...p, files: p.files.map((f) => `${OUT}/${f}`) });
if (fs.existsSync(`${OUT}/ugcf_posts.json`)) for (const p of JSON.parse(fs.readFileSync(`${OUT}/ugcf_posts.json`, 'utf8'))) if (p.files.length) posts.push({ source: 'ugcf', ...p, files: p.files.map((f) => `${OUT}/${f}`) });
for (const src of ['refs', 'refs_apps']) {
  for (const d of fs.readdirSync(`${T}/${src}`)) {
    const id = d.split('_').pop();
    const files = fs.readdirSync(`${T}/${src}/${d}`).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort((a, b) => parseInt(a.replace(/\D/g, '')) - parseInt(b.replace(/\D/g, ''))).map((f) => `${T}/${src}/${d}/${f}`);
    const s = stats.get(id) || {};
    if (files.length) posts.push({ source: src, id, author: s.author || d.replace(/_\d+$/, ''), desc: s.desc, url: s.url, plays: s.plays, likes: s.likes, saves: s.saves, shares: s.shares, comments: s.comments, shareRate: s.plays ? s.shares / s.plays : 0, files });
  }
}

const SCHEMA = `For EACH image return one JSON object with exactly these keys:
- "slide": number (1-based, in the order given)
- "kind": one of real_photo | screenshot | text_card | meme | illustration | collage | ai_generated_look
- "shot": one of selfie_arm | mirror_selfie | pov_looking_down_at_body | pov_hands_holding | overhead_flatlay | friend_candid | from_behind | partner_photo | object_closeup | room_wide | outdoor_scene | screen_or_app | text_only | other
- "taker": self | friend_or_partner | none_object | unclear
- "people": none | hands_or_feet_only | body_no_face | face_turned_or_hidden | face_visible
- "setting": bed | sofa | kitchen | bathroom | desk | car | cafe_restaurant | outdoor_nature | street_city | shop | gym | other | none
- "light": daylight_window | overcast | direct_sun | golden_hour | flash | warm_lamp | night_dark | screen_glow | mixed | none
- "tidiness": 1-5 (1 messy/lived-in, 3 normal home, 5 styled/staged)
- "mood": cozy | calm | playful | romantic | sad | chaotic | aesthetic | nostalgic | funny | neutral
- "warmth": warm | neutral | cool
- "finish": phone_snapshot | phone_aesthetic_edit | professional | ai_looking | graphic
- "overlay_text": none | small | medium | large  (text burned into the image)
- "text_zone": where overlay text sits or would fit naturally, e.g. "top over plain wall", "middle over bedsheet", "none"
- "props": up to 5 visible objects
- "realness": 1-5 (5 = clearly a real camera-roll photo)
- "real_cues": short phrase, what makes it feel real (or "n/a")
- "archetype": 2-5 word name for this kind of shot, reusable across posts (e.g. "pov legs under blanket", "boyfriend flash candid", "iced coffee desk flatlay")
Return ONLY a JSON array, no prose.`;

const done = new Set(fs.existsSync(`${OUT}/tags.jsonl`) ? fs.readFileSync(`${OUT}/tags.jsonl`, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).postId) : []);
const todo = posts.filter((p) => !done.has(p.id));
console.log('posts', posts.length, 'todo', todo.length);
let inTok = 0, outTok = 0;

async function tagPost(p) {
  const files = p.files.slice(0, MAX_SLIDES);
  const content = [];
  for (const [i, f] of files.entries()) {
    try {
      const buf = await sharp(f).resize({ width: 512, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
      content.push({ type: 'text', text: `Slide ${i + 1}:` }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: buf.toString('base64') } });
    } catch (e) { content.push({ type: 'text', text: `Slide ${i + 1}: (could not load)` }); }
  }
  content.push({ type: 'text', text: `These are the slides of one TikTok photo slideshow. Caption: ${JSON.stringify((p.desc || '').slice(0, 300))}\n${SCHEMA}` });
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 4000, messages: [{ role: 'user', content }] }),
    });
    const j = await r.json();
    if (!r.ok) { console.log('HTTP', r.status, JSON.stringify(j).slice(0, 200)); await new Promise((s) => setTimeout(s, 5000 * (attempt + 1))); continue; }
    inTok += j.usage?.input_tokens || 0; outTok += j.usage?.output_tokens || 0;
    const text = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    const m = text.match(/\[[\s\S]*\]/);
    if (!m) continue;
    try {
      const tags = JSON.parse(m[0]);
      const { files: _f, ...meta } = p;
      fs.appendFileSync(`${OUT}/tags.jsonl`, JSON.stringify({ postId: p.id, ...meta, files: files.map((f) => f.replace(ROOT + '/', '')), tags }) + '\n');
      return;
    } catch {}
  }
  console.log('FAIL', p.id);
}
const q = [...todo];
let n = 0;
await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) { await tagPost(q.shift()); if (++n % 10 === 0) console.log(n, 'done, tokens in/out', inTok, outTok); } }));
console.log('finished; tokens in/out', inTok, outTok, 'approx $', ((inTok * 1 + outTok * 5) / 1e6).toFixed(2));
