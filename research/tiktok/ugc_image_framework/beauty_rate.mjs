// Rate the visible person in each tagged UGC photo (1-10 looks, 1-10 style) with Haiku 5.5 vision.
// Output: research/tiktok/ugc_image_framework/beauty_sonnet.jsonl (resumable).
import fs from 'fs';
import sharp from 'sharp';
const ROOT = 'G:/Projects/Tiktok_Hook_Finder';
const OUT = ROOT + '/research/tiktok/ugc_image_framework';
const KEY = fs.readFileSync(ROOT + '/server/.env', 'utf8').match(/^ANTHROPIC_API_KEY=(.*)$/m)[1].trim();
const PEOPLE = ['face_visible', 'face_turned_or_hidden', 'body_no_face'];
const posts = fs.readFileSync(OUT + '/tags.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const outFile = OUT + '/beauty_sonnet.jsonl';
const done = new Set(fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).postId) : []);

const PROMPT = `Each image is a slide from a TikTok photo carousel that shows a person. For EACH image rate the main person as a typical TikTok viewer would see them at a glance.
Return ONLY a JSON array, one object per image, keys:
- "slide": the slide number given
- "looks": 1-10 conventional attractiveness of the person as visible (5 = average person, 8 = model-like, use the whole range honestly; if the face is hidden judge what is visible)
- "style": 1-10 how cool/stylish/aspirational the person and outfit look (5 = ordinary)
- "gender": female | male | unclear
- "face": visible | partly | hidden`;

const resolveFile = (f) => (f.startsWith('research/') ? ROOT + '/' + f : f);
let n = 0, inTok = 0, outTok = 0;
const todo = posts.filter((p) => !done.has(p.postId));
async function rate(p) {
  const ppl = (p.tags || []).filter((t) => t.kind === 'real_photo' && PEOPLE.includes(t.people));
  if (!ppl.length) return;
  const content = [];
  for (const t of ppl.slice(0, 4)) {
    const f = resolveFile(p.files[t.slide - 1] || '');
    if (!f || !fs.existsSync(f)) continue;
    const buf = await sharp(f).resize({ width: 512, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
    content.push({ type: 'text', text: `Slide ${t.slide}:` }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: buf.toString('base64') } });
  }
  if (!content.length) return;
  content.push({ type: 'text', text: PROMPT });
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 3000, messages: [{ role: 'user', content }] }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(j).slice(0, 200));
  inTok += j.usage.input_tokens; outTok += j.usage.output_tokens;
  const txt = j.content.find((c) => c.type === 'text').text;
  const ratings = JSON.parse(txt.slice(txt.indexOf('['), txt.lastIndexOf(']') + 1));
  fs.appendFileSync(outFile, JSON.stringify({ postId: p.postId, source: p.source, author: p.author, plays: p.plays, likes: p.likes, saves: p.saves, shares: p.shares, comments: p.comments, followers: p.followers, ratings, shots: ppl.map((t) => ({ slide: t.slide, shot: t.shot, people: t.people })) }) + '\n');
  n++;
}
const pool = 6;
for (let i = 0; i < todo.length; i += pool) {
  await Promise.all(todo.slice(i, i + pool).map((p) => rate(p).catch((e) => console.log('err', p.postId, e.message))));
}
console.log('rated', n, 'in', inTok, 'out', outTok, 'usd', ((inTok * 3 + outTok * 15) / 1e6).toFixed(3));
