// Timeline dataset: rate each timeline carousel on the same share-trigger features as share_rate.mjs (Sonnet 5.5 vision).
// Output: timelines/feats.jsonl (resumable). Run a copy from the scratchpad so Bun auto-installs sharp.
import fs from 'fs';
import sharp from 'sharp';
import heicConvert from 'heic-convert';
// Many TikTok slides are HEIC (HEVC), which prebuilt sharp cannot decode: convert those to JPEG first.
const toJpeg = async (f) => { try { return await sharp(f).resize({ width: 512, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer(); } catch { const j = Buffer.from(await heicConvert({ buffer: fs.readFileSync(f), format: 'JPEG', quality: 0.9 })); return sharp(j).resize({ width: 512, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer(); } };
const ROOT = 'G:/Projects/Tiktok_Hook_Finder';
const OUT = ROOT + '/research/tiktok/ugc_image_framework';
const KEY = fs.readFileSync(ROOT + '/server/.env', 'utf8').match(/^ANTHROPIC_API_KEY=(.*)$/m)[1].trim();
const posts = Object.values(JSON.parse(fs.readFileSync(OUT + '/timelines/posts.json', 'utf8'))).flat().filter((p) => p.plays > 0 && p.files.length);
const outFile = OUT + '/timelines/feats.jsonl';
const done = new Set(fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).postId) : []);

const PROMPT = (desc) => `These are the first slides of a TikTok photo carousel. Caption: """${(desc || '').slice(0, 400)}"""
Read the text on the slides and judge the post as a whole. Do NOT look at any view or share counts (you have none). Return ONLY one JSON object:
- "hook": the slide 1 overlay text verbatim ("" if none)
- "format": one of tips_list | personal_story | relatable_meme | pov | quote_or_affirmation | product_showcase | before_after | love_or_relationship_note | question_or_quiz | other
- "topic": 1-3 words
- "addressee": who the text speaks to: none | viewer_you | a_specific_person (bestie, boyfriend, mom, "someone who...") | group (girls, introverts...)
- "send_to_someone": 1-5 how much a viewer would feel "I need to send this to X" (5 = clearly made to be forwarded/tagged)
- "relatable": 1-5 "this is so me" identity recognition
- "useful": 1-5 practical value worth saving
- "funny": 1-5
- "wholesome": 1-5 warm, cute, love, awww
- "emotional_intensity": 1-5
- "surprise": 1-5 novel, unexpected, "wait what"
- "ad_feel": 1-5 how much it feels like an ad (5 = obvious brand promo)
- "text_amount": 1-5 (1 = a few words, 5 = paragraphs)
- "share_reason": one short phrase, the main reason someone would share it`;

let n = 0, inTok = 0, outTok = 0;
async function score(p) {
  const content = [];
  for (const [i, f] of p.files.slice(0, 4).entries()) {
    if (!fs.existsSync(f)) continue;
    const buf = await toJpeg(f);
    content.push({ type: 'text', text: `Slide ${i + 1}:` }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: buf.toString('base64') } });
  }
  if (!content.length) return;
  content.push({ type: 'text', text: PROMPT(p.desc) });
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 4000, messages: [{ role: 'user', content }] }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(j).slice(0, 200));
  inTok += j.usage.input_tokens; outTok += j.usage.output_tokens;
  const txt = j.content.find((c) => c.type === 'text').text;
  const feats = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
  const { files, desc, ...meta } = p;
  fs.appendFileSync(outFile, JSON.stringify({ ...meta, source: 'timeline', feats }) + '\n');
  n++;
}
const todo = posts.filter((p) => !done.has(p.postId));
console.log('todo', todo.length);
for (let i = 0; i < todo.length; i += 6) await Promise.all(todo.slice(i, i + 6).map((p) => score(p).catch((e) => console.log('err', p.postId, e.message))));
console.log('scored', n, 'of', todo.length, 'usd', ((inTok * 3 + outTok * 15) / 1e6).toFixed(2));
