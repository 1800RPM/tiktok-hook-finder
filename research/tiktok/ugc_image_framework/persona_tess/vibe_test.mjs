// Vibe test (VIBE_ASSESSMENT.md): photos she CHOSE to post, 3:4, iPhone processing words instead of "pores",
// a different edit per photo, faces either posing for the lens or unaware. Usage: bun vibe_test.mjs [slide ...]
import fs from 'fs';
import { generateNanoBanana } from 'G:/Projects/Tiktok_Hook_Finder/server/src/projects/dbt/nano_banana.ts';
const env = fs.readFileSync('G:/Projects/Tiktok_Hook_Finder/server/.env', 'utf8');
const D = { sendJSON: () => null, OUTLIER_DIR: 'G:/Projects/Tiktok_Hook_Finder/research/tiktok/outlier_finder', GEMINI_API_KEY: env.match(/^GEMINI_API_KEY=(.*)$/m)[1].trim() };
const F = 'G:/Projects/Tiktok_Hook_Finder/research/tiktok/ugc_image_framework/';
const img = (p) => ({ mimeType: 'image/jpeg', data: fs.readFileSync(F + p).toString('base64') });
const KIT = [img('persona_tess/selfie_laundromat.jpg'), img('persona_tess/mirror_fittingroom.jpg')];
const kit = JSON.parse(fs.readFileSync(F + 'persona_tess/kit.json', 'utf8'));

const REFS = 'Image 1 is a real photo from a TikTok slideshow. Copy only how it was taken: camera angle and distance, crop, how flattering it is, brightness, colour and phone quality. Do not copy its person, clothes, room, objects or text. Images 2 and 3 are Tess: she must clearly be the same woman. Do not copy their places, clothes or props.';
const WHO = `Tess, 25: ${kit.identity}. Her look: ${kit.look}. Her marks, when in frame: ${kit.marks}.`;
const PHONE = 'It looks exactly like a photo straight from an iPhone: the phone smoothed her skin a little, edges slightly over-sharpened, the brightest areas (lamps, windows, sky) blown out to white, the darkest areas a bit muddy. No studio light, no bokeh. No text, captions or stickers.';

const shots = [
  { slide: 1, k: 'posted selfie, getting ready', ref: 'ref_library/S/S_7591954101659897120_1.jpg', p: 'This is the selfie she chose to post out of twenty because she thinks her hair and make-up look really good tonight. Front camera, arm up a little above her face, chin slightly down, her better side. She looks straight into the lens with a calm, confident, slightly bored stare, lips relaxed, no smile. Make-up done for going out: winged liner, lashes, blush, glossy lips. Black fitted halter top, gold hoops, glasses on. She is in her bedroom before going out; behind her a plain wall and the edge of a wardrobe door. Light: her warm bedside lamp to one side and the ceiling light, a little yellow. Edit: none, plain iPhone photo.' },
  { slide: 2, k: 'posted mirror outfit', ref: 'ref_library/B/B_7505426082363870495_2.jpg', p: 'This is the mirror selfie she chose to post because she loves this cosy Sunday outfit. Full-length mirror in her hallway, phone at face height covering part of her face, one hip out, one knee bent, her free hand tugging the sleeve. Oversized grey knit cardigan over a white ribbed tank, black wide-leg lounge trousers, fluffy slippers, hair in a loose claw clip with the bangs out. Behind her: the front door, a coat rack with too many jackets, a shoe pile, a tote bag on a hook. Light: the hallway ceiling light, warm. Edit: she put a soft warm film filter on it, slightly faded blacks, a little grain.' },
  { slide: 3, k: 'unaware, friend took it', ref: 'ref_library/S/S_7621611093403700498_2.jpg', p: 'Her friend took this from very close and slightly below while Tess did not notice, and Tess posted it because she looks pretty in it. Tess sits at an outdoor café table in late afternoon sun, looking away at the street, sipping an iced matcha through a paper straw, relaxed, not posing. Her face fills most of the frame, the top of her head cut off. Cream knit vest over a white shirt, glasses on, hoops. Behind her: a blurred street and a striped awning. Light: low warm sun from the side, glowing on her cheek, the sky blown out. Edit: a little warmer and more contrast, like the iPhone "Vibrant" style.' },
];

const only = process.argv.slice(2).map(Number);
const todo = only.length ? shots.filter((s) => only.includes(s.slide)) : shots;
let total = 0;
async function run(s) {
  const prompt = `Create a real photo from a young woman's camera roll, used as a TikTok slideshow photo.\n${REFS}\n${WHO}\n${s.p}\n${PHONE}`;
  let d; try { d = await generateNanoBanana(D, { itemId: 'tess-vibe-test', slide: s.slide, aspectRatio: '3:4', prompt, refImages: [img(s.ref), ...KIT] }); } catch (e) { d = { error: e.message }; }
  if (d.file) { total += d.costUsd || 0; console.log('ok', s.slide, s.k, d.costUsd, d.file); } else console.log('FAIL', s.slide, s.k, JSON.stringify(d).slice(0, 300));
}
await Promise.all(todo.map(run));
console.log('total $', total.toFixed(4));
