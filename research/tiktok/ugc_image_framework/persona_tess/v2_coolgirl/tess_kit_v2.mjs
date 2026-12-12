// Tess persona kit v2: same face, restyled as a "cool girl" (curtain bangs, thin glasses, baby tee, a bit edgy).
// Real phone photos in her own room, so the kit carries the style, not a passport-photo look.
// Usage: bun tess_kit_v2.mjs [slide ...]
import fs from 'fs';
import { generateNanoBanana } from 'G:/Projects/Tiktok_Hook_Finder/server/src/projects/dbt/nano_banana.ts';
const env = fs.readFileSync('G:/Projects/Tiktok_Hook_Finder/server/.env', 'utf8');
const D = { sendJSON: () => null, OUTLIER_DIR: 'G:/Projects/Tiktok_Hook_Finder/research/tiktok/outlier_finder', GEMINI_API_KEY: env.match(/^GEMINI_API_KEY=(.*)$/m)[1].trim() };
const P = 'G:/Projects/Tiktok_Hook_Finder/research/tiktok/ugc_image_framework/persona_tess/v1_plain/';
const jpg = (p) => ({ mimeType: 'image/jpeg', data: fs.readFileSync(P + p).toString('base64') });
const REFS = [jpg('front.jpg'), jpg('three_quarter.jpg'), jpg('profile.jpg')];

const WHO = 'Images 1 to 3 show Tess, 25. Keep her face exactly: same face shape, nose, eyes, eyebrow shape, light freckles, real skin texture. Do not copy the grey t-shirt, the white wall or the flat light of those images.';
const LOOK = 'Her new signature look, the same in every photo: honey blonde hair cut with curtain bangs that fall over her eyebrows and soft face-framing layers, a bit undone; thin gold wire-frame glasses; small gold hoops plus a second tiny stud and a thin gold chain; groomed fluffy brows, mascara, a little blush across the nose, brown lip liner with clear gloss; short nails painted dark red. She is pretty and confident, with a dry, slightly amused attitude, like a cool girl from a film-photo TikTok account. Do not make her slimmer or younger.';
const END = 'An ordinary iPhone photo from her camera roll, not a photoshoot: phone HDR look, real skin with pores, a few flyaway hairs, no retouching, no bokeh. No text, no stickers, no watermark.';

const shots = [
  { slide: 1, k: 'front selfie', p: 'Front-camera selfie at eye level, arm out, in her bedroom, looking straight into the lens with a dry half smile, one eyebrow slightly raised. Fitted cropped baby tee, faded black with a small cherry print. Behind her: a corner of her unmade bed with a striped duvet, a poster taped to the wall, a fairy-light string. Light: daylight from the window to her left, so one side of her face is brighter; the room behind is a bit darker.' },
  { slide: 2, k: 'three-quarter candid', p: 'Her friend took a photo of her head and shoulders from about 80 cm, her head turned 45 degrees to her left, looking past the camera and laughing at something, glasses slightly crooked. Hair half tucked behind one ear so the hoops show. A brown suede jacket over the baby tee. Background: a busy café wall, slightly blurred by motion, not by bokeh. Light: warm café ceiling bulbs from above, a bit yellow.' },
  { slide: 3, k: 'profile', p: 'Her friend took a photo of her in full side profile, facing the right edge of the frame, sitting on a bus seat by the window, looking out. Bangs falling over her glasses, hair down. Black knit cardigan, wired earphones in. Light: grey daylight from the bus window in front of her, the back of her head darker.' },
  { slide: 4, k: 'full body mirror', p: 'Mirror selfie in a full-length mirror leaning against her bedroom wall, phone held at chest height covering the lower half of her face, glasses and bangs visible above the phone. Full body: low-rise baggy grey jeans, the black cherry baby tee, chunky black loafers with white socks, a small black shoulder bag. Clothes on a chair behind her, a plant, a rug. Light: the ceiling light is on, warm and a bit dull, plus some daylight from the side.' },
  { slide: 5, k: 'hands', p: 'Photo looking down at her hands holding an iced coffee in a plastic cup on a café table: short dark red nails, a thin gold ring and a chunky silver ring, the cuff of the black cardigan. A phone face down and a lip gloss on the table. Her hands only, no face. Light: daylight from the café window, a little bright spot on the cup.' },
];

const only = process.argv.slice(2).map(Number);
const todo = only.length ? shots.filter((s) => only.includes(s.slide)) : shots;
let total = 0;
async function run(s) {
  const prompt = `Create a real photo of a young woman for her character kit, so she can be recognised in later photos.\n${WHO}\n${LOOK}\n${s.p}\n${END}`;
  let d; try { d = await generateNanoBanana(D, { itemId: 'persona-tess-kit-v2', slide: s.slide, aspectRatio: '9:16', prompt, refImages: REFS }); } catch (e) { d = { error: e.message }; }
  if (d.file) { total += d.costUsd || 0; console.log('ok', s.slide, s.k, d.costUsd, d.file); } else console.log('FAIL', s.slide, s.k, JSON.stringify(d).slice(0, 300));
}
const q = [...todo];
await Promise.all([0, 1, 2].map(async () => { while (q.length) await run(q.shift()); }));
console.log('total $', total.toFixed(4));
