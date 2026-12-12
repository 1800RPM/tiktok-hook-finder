// Step 2 of the image plan: reference library for Nano Banana (FRAMEWORK.md "Prompting method").
// Picks the best real photos per shot type from tags.jsonl (ugcformats weighted x2, by save rate),
// copies them to ref_library/<type>/, then asks Claude Haiku 5.5 for a camera + light recipe per photo.
// Output: ref_library/refs.json. Resumable (recipes already written are kept).
// Usage: node build_refs.mjs [--no-recipes]
import fs from 'fs';
import sharp from 'sharp';
const ROOT = 'G:/Projects/Tiktok_Hook_Finder';
const OUT = ROOT + '/research/tiktok/ugc_image_framework';
const LIB = OUT + '/ref_library';
const PER_TYPE = 6;

const TYPES = {
  S: { name: 'arm selfie', shots: ['selfie_arm'] },
  B: { name: 'mirror selfie', shots: ['mirror_selfie'] },
  A: { name: 'friend candid / from behind', shots: ['friend_candid', 'from_behind'] },
  F: { name: 'couple / partner', shots: ['partner_photo'] },
  C: { name: 'room, nobody', shots: ['room_wide'] },
  D: { name: 'object close-up', shots: ['object_closeup'] },
  E: { name: 'overhead flatlay', shots: ['overhead_flatlay'] },
  G: { name: 'scenery', shots: ['outdoor_scene'] },
  H: { name: 'POV hands / body', shots: ['pov_hands_holding', 'pov_looking_down_at_body'] },
};
const abs = (f) => (/^[A-Za-z]:/.test(f) ? f : `${ROOT}/${f}`);

const posts = fs.readFileSync(`${OUT}/tags.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const cands = [];
for (const p of posts) {
  const saveRate = p.plays ? (p.saves || 0) / p.plays : 0;
  (p.tags || []).forEach((t, i) => {
    const file = p.files[i];
    if (!file || t.kind !== 'real_photo' || (t.realness || 0) < 4 || t.tidiness < 2 || t.tidiness > 4) return;
    const type = Object.keys(TYPES).find((k) => TYPES[k].shots.includes(t.shot));
    if (!type) return;
    const textPenalty = { none: 1, small: 0.9, medium: 0.6, large: 0.25 }[t.overlay_text] ?? 0.5;
    const score = (saveRate + 0.002) * (p.source === 'ugcf' ? 2 : 1) * textPenalty * (t.realness === 5 ? 1.2 : 1);
    cands.push({ type, score, post: p, tag: t, slide: i + 1, file: abs(file), saveRate });
  });
}

const prev = fs.existsSync(`${LIB}/refs.json`) ? JSON.parse(fs.readFileSync(`${LIB}/refs.json`, 'utf8')) : [];
const prevById = new Map(prev.map((r) => [r.id, r]));
const refs = [];
for (const type of Object.keys(TYPES)) {
  const seenPost = new Set();
  const picked = cands.filter((c) => c.type === type).sort((a, b) => b.score - a.score).filter((c) => (seenPost.has(c.post.id) ? false : seenPost.add(c.post.id))).slice(0, PER_TYPE);
  fs.mkdirSync(`${LIB}/${type}`, { recursive: true });
  for (const c of picked) {
    const id = `${type}_${c.post.id}_${c.slide}`;
    const dest = `${LIB}/${type}/${id}.jpg`;
    if (!fs.existsSync(dest)) await sharp(c.file).jpeg({ quality: 90 }).toFile(dest);
    const t = c.tag;
    refs.push({
      id, type, typeName: TYPES[type].name, file: `ref_library/${type}/${id}.jpg`,
      source: c.post.source, url: c.post.url, author: c.post.author, plays: c.post.plays, saveRate: +c.saveRate.toFixed(4),
      shot: t.shot, setting: t.setting, light: t.light, finish: t.finish, mood: t.mood, people: t.people, overlay: t.overlay_text,
      realCues: t.real_cues, recipe: prevById.get(id)?.recipe || null,
    });
  }
}

const RECIPE = `This is a real phone photo from a TikTok slideshow. We use it ONLY as a camera and light reference for an image model, never its content.
Describe how it was taken, in plain English an image model can follow. Ignore any text overlay. Return JSON only, with these keys:
- "camera": who held the phone, distance to the subject in cm or m, height (below chin / eye level / above), angle, front or back camera, any wide-lens distortion
- "framing": where the subject sits in the frame, what is cut off by the edges, how much ceiling/floor/background shows
- "light": every light source you can infer (ceiling light, window, lamp, flash, sun, screen), its direction, which parts are bright and which fall into shadow, what is blown out or too dark
- "colour": the overall colour cast and any filter or edit look
- "pose": body pose, gaze (into lens or not), expression, what the hands do (or "no people")
- "texture": phone image quality (HDR, noise, motion blur, sharpness)
- "avoid": 1 short sentence on what would make an AI copy of this look fake
Each value at most 2 short sentences.`;

const env = fs.readFileSync(ROOT + '/server/.env', 'utf8');
const KEY = env.match(/^ANTHROPIC_API_KEY=(.*)$/m)[1].trim();
let inTok = 0, outTok = 0;
async function recipe(r) {
  const buf = await sharp(`${OUT}/${r.file}`).resize({ width: 768, withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 3000, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: buf.toString('base64') } }, { type: 'text', text: RECIPE }] }] }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(j).slice(0, 200));
  inTok += j.usage.input_tokens; outTok += j.usage.output_tokens;
  const txt = j.content.find((b) => b.type === 'text').text;
  return JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
}

if (!process.argv.includes('--no-recipes')) {
  const todo = refs.filter((r) => !r.recipe);
  const q = [...todo];
  await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) { const r = q.shift(); try { r.recipe = await recipe(r); } catch (e) { console.log('FAIL', r.id, e.message); } } }));
  console.log(`recipes: ${todo.length}, cost ~$${((inTok * 1 + outTok * 5) / 1e6).toFixed(3)}`);
}
fs.writeFileSync(`${LIB}/refs.json`, JSON.stringify(refs, null, 2));
const by = Object.keys(TYPES).map((k) => `${k}:${refs.filter((r) => r.type === k).length}`).join(' ');
console.log(`refs: ${refs.length} (${by})`);
