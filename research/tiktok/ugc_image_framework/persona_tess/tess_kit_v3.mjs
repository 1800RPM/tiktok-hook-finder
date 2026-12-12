// Tess persona kit v3: v2 cool-girl look + permanent personal marks + 3 specific details per shot,
// extreme camera positions, things cut by the frame edges, no genre defaults (see DETAIL_COMPARISON.md).
// Usage: bun tess_kit_v3.mjs [slide ...]
import fs from 'fs';
import { generateNanoBanana } from 'G:/Projects/Tiktok_Hook_Finder/server/src/projects/dbt/nano_banana.ts';
const env = fs.readFileSync('G:/Projects/Tiktok_Hook_Finder/server/.env', 'utf8');
const D = { sendJSON: () => null, OUTLIER_DIR: 'G:/Projects/Tiktok_Hook_Finder/research/tiktok/outlier_finder', GEMINI_API_KEY: env.match(/^GEMINI_API_KEY=(.*)$/m)[1].trim() };
const P = 'G:/Projects/Tiktok_Hook_Finder/research/tiktok/ugc_image_framework/persona_tess/v2_coolgirl/';
const jpg = (p) => ({ mimeType: 'image/jpeg', data: fs.readFileSync(P + p).toString('base64') });
const REFS = [jpg('front.jpg'), jpg('three_quarter.jpg'), jpg('profile.jpg')];

const WHO = 'Images 1 to 3 show Tess, 25. Keep her face exactly (face shape, nose, eyes, brows, freckles, skin texture) and her look: honey blonde hair with curtain bangs, thin gold wire-frame glasses, small gold hoops, a tiny second stud. Do not copy the rooms, clothes or light of those images.';
const MARKS = 'Her permanent marks, visible whenever that body part is in frame: a small dark mole under her left eye; a tiny fine-line tattoo of a crescent moon on the inside of her left wrist; short nails with dark red polish chipped at the tips; her phone is in a clear case with a scratched green frog sticker on the back. Make-up clearly visible: mascara, blush across the nose, brown lip liner with gloss.';
const END = 'An ordinary iPhone photo from her camera roll, not a photoshoot: phone HDR look, real skin with pores, flyaway hairs, no retouching, no bokeh. Any text in the scene is spelled exactly as given and readable. No captions, stickers or watermark added on top.';

const shots = [
  { slide: 1, k: 'arm selfie laundromat', p: 'Front-camera selfie with her arm stretched far out and a bit above her, so her forearm looms large and slightly distorted at the bottom left edge and the camera looks down on her. She sits on a plastic chair in a laundromat waiting, a black hair tie held between her teeth while she gathers her hair with her other hand, eyebrows raised at the lens. Faded red zip hoodie. Behind her: a row of front-loading dryers, one open door cutting into the right edge, a yellow paper sign taped to a machine that reads "OUT OF ORDER — SORRY!", a blue IKEA bag full of laundry on the floor. Light: flat cold fluorescent tubes from the ceiling, slightly greenish, her face no brighter than the room.' },
  { slide: 2, k: 'friend across table, noodle bar', p: 'Her friend took a photo across a small table in a busy late-night noodle bar. The friend\'s bowl of ramen fills the bottom third of the frame, very close and a bit out of focus, chopsticks resting on it. Tess sits behind it mid-laugh, mouth half full, holding a soup spoon, glasses pushed up onto her head, a grey striped long-sleeve top. On the table: a small paper order ticket that reads "No. 47", a chilli oil jar with a sticky lid. The friend\'s elbow in a green jacket cuts into the left edge. Behind her: a steamy window with a red neon sign seen backwards and other guests. Light: warm yellow pendant lamp above the table, the edges of the room darker.' },
  { slide: 3, k: 'close from below, supermarket', p: 'Selfie from very close and from below, the phone at chest height pointing up, so her chin, nose and glasses fill the frame and the top of her head is cut off by the top edge. She stands in a supermarket aisle comparing two cartons of oat milk held up in her hand, squinting at the label with a doubtful face. The shelf label behind her reads "HAFERDRINK 1,49 €" in yellow. Black puffer jacket collar up, hair in a messy claw clip. The supermarket ceiling lights in a long row above her. Light: hard white supermarket ceiling light from above, shadows under her brows and nose.' },
  { slide: 4, k: 'fitting room mirror', p: 'Mirror selfie in a cramped vintage shop fitting room, the curtain half open and cutting into the left side of the frame. She is trying on an oversized brown leather jacket that is too big, sleeves over her hands, a cardboard price tag hanging from the sleeve that reads "€38". Phone held at face height, the frog sticker on the case visible in the mirror, her face partly visible beside the phone, smirking. Under the jacket: the faded red hoodie, baggy black jeans. A pile of tried-on clothes on a small stool, someone else\'s sneakers visible under the next curtain. The mirror has fingerprints and a crack in one corner. Light: one bare warm bulb above the cubicle, bright on her head, her legs darker.' },
  { slide: 5, k: 'POV hands on the train', p: 'Photo looking straight down at her own lap while sitting on a regional train: her left hand holds her phone screen-down so the clear case with the scratched frog sticker shows, the crescent moon tattoo on the inside of her wrist clearly visible, while her right hand peels a clementine, peel pieces on her knee. Chipped dark red nails. Her knees in black jeans, a crumpled paper train ticket on the seat beside her that reads "DB 2. KLASSE" in red. The edge of the seat and the window ledge cut into the top of the frame. Light: grey daylight from the train window on the left, the right side of her lap in shadow.' },
];

const only = process.argv.slice(2).map(Number);
const todo = only.length ? shots.filter((s) => only.includes(s.slide)) : shots;
let total = 0;
async function run(s) {
  const prompt = `Create a real photo from a young woman's camera roll, for her character kit.\n${WHO}\n${MARKS}\n${s.p}\n${END}`;
  let d; try { d = await generateNanoBanana(D, { itemId: 'persona-tess-kit-v3', slide: s.slide, aspectRatio: '9:16', prompt, refImages: REFS }); } catch (e) { d = { error: e.message }; }
  if (d.file) { total += d.costUsd || 0; console.log('ok', s.slide, s.k, d.costUsd, d.file); } else console.log('FAIL', s.slide, s.k, JSON.stringify(d).slice(0, 300));
}
const q = [...todo];
await Promise.all([0, 1, 2].map(async () => { while (q.length) await run(q.shift()); }));
console.log('total $', total.toFixed(4));
