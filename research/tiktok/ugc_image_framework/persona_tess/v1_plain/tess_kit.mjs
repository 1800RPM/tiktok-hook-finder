// Step 3: Tess persona kit. Fixed identity images that every later slide gets as refs.
// Plain phone photos in soft window daylight, so face shape, skin, hair and build read clearly.
// Usage: bun tess_kit.mjs [slide ...]
import fs from 'fs';
import { generateNanoBanana } from 'G:/Projects/Tiktok_Hook_Finder/server/src/projects/dbt/nano_banana.ts';
const env = fs.readFileSync('G:/Projects/Tiktok_Hook_Finder/server/.env', 'utf8');
const D = { sendJSON: () => null, OUTLIER_DIR: 'G:/Projects/Tiktok_Hook_Finder/research/tiktok/outlier_finder', GEMINI_API_KEY: env.match(/^GEMINI_API_KEY=(.*)$/m)[1].trim() };
const IMG = 'G:/Projects/Tiktok_Hook_Finder/research/tiktok/outlier_finder/studio/images/';
const jpg = (p) => ({ mimeType: 'image/jpeg', data: fs.readFileSync(IMG + p).toString('base64') });
const REFS = [jpg('persona-tess-v2/slide-2-1796929263405.jpg'), jpg('persona-tess-v2/slide-1-1796929260474.jpg'), jpg('framework-test-v3/slide-1-1796989049621.jpg')];

const WHO = 'Images 1 to 3 all show the same woman, Tess, 25. Keep her exactly: same face shape, nose, eyes, eyebrows, light freckles, skin texture with small blemishes, honey blonde hair, small gold hoops, average build. Do not copy the backgrounds, clothes or light of those images, and do not make her prettier, younger or slimmer.';
const LIGHT = 'Light: only soft daylight from a window to her left, on an overcast day. The window side of her face is a bit brighter, the other side gently shadowed. No ring light, no flash, no studio or beauty light.';
const END = 'An ordinary iPhone photo, not a photoshoot: plain off-white wall behind her, phone HDR look, real skin with pores, a few stray hairs, no retouching, no bokeh. No text, no stickers, no watermark.';

const shots = [
  { slide: 1, k: 'face front', p: 'A friend took a photo of her face and shoulders from the front at eye level, about 60 cm away. She looks straight into the lens with a neutral, slightly tired face, mouth closed. Hair down behind her shoulders. Plain grey t-shirt.' },
  { slide: 2, k: 'face three-quarter', p: 'A friend took a photo of her head and shoulders from about 60 cm, her head turned about 45 degrees to her left, eyes looking past the camera, a small half smile. Hair down, tucked behind one ear so the gold hoop shows. Plain grey t-shirt.' },
  { slide: 3, k: 'face profile', p: 'A friend took a photo of her head and shoulders in full side profile, facing to the right of the frame, looking at something off camera. Hair pulled back in a low loose ponytail, so her ear, jaw line and nose profile are clearly visible. Plain grey t-shirt.' },
  { slide: 4, k: 'full body', p: 'A friend took a full body photo of her standing in her hallway, from about 2.5 m at chest height, feet to head in frame. Relaxed stance, weight on one leg, arms hanging loosely, looking at the camera without posing. Straight-leg blue jeans, plain white t-shirt, white trainers. Hair down.' },
  { slide: 5, k: 'hands', p: 'A photo looking down at her two hands resting on a wooden table, palms down, fingers relaxed. Short natural nails, no polish, a thin gold ring on one finger, a small scratch on one knuckle, sleeves of a grey jumper at the wrists. Her hands only, no face.' },
];

const only = process.argv.slice(2).map(Number);
const todo = only.length ? shots.filter((s) => only.includes(s.slide)) : shots;
let total = 0;
async function run(s) {
  const prompt = `Create a plain reference photo of a woman for a character sheet, so she can be recognised in later photos.\n${WHO}\n${s.p}\n${LIGHT}\n${END}`;
  let d; try { d = await generateNanoBanana(D, { itemId: 'persona-tess-kit', slide: s.slide, aspectRatio: '9:16', prompt, refImages: REFS }); } catch (e) { d = { error: e.message }; }
  if (d.file) { total += d.costUsd || 0; console.log('ok', s.slide, s.k, d.costUsd, d.file); } else console.log('FAIL', s.slide, s.k, JSON.stringify(d).slice(0, 300));
}
const q = [...todo];
await Promise.all([0, 1, 2].map(async () => { while (q.length) await run(q.shift()); }));
console.log('total $', total.toFixed(4));
