// Renders the round-5 Mood Progress card (from variants.html, slide 2) as a transparent PNG for the
// Batch tab's mood-proof format: client/assets/mood/mood_card.png, card at natural size (1012 px wide)
// with its soft shadow. Run from the repo root after variants.mjs:
//   node research/tiktok/format_proof4_2026-12/card_asset.mjs
import { chromium } from 'file:///G:/Projects/Tiktok_Hook_Finder/node_modules/playwright/index.mjs';
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';

const dir = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(dir, '../../../client/assets/mood/mood_card.png');
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 6800, height: 1970 } });
await page.goto(pathToFileURL(path.join(dir, 'variants.html')).href);
await page.evaluate(() => document.fonts.ready);
await page.addStyleTag({ content: 'body{background:transparent!important} .slide:not(#s2),.label{visibility:hidden!important} #s2{background:transparent!important;overflow:visible!important} #s2 .mesh,#s2 .grain,#s2 .vn{display:none!important} #s2 .cardwrap{transform:none!important;left:80px!important;top:60px!important}' });
await page.waitForTimeout(400);
const box = await page.locator('#s2 .tray').boundingBox();
const pad = { l: 70, r: 70, t: 50, b: 110 };
await page.screenshot({ path: out, omitBackground: true, clip: { x: box.x - pad.l, y: box.y - pad.t, width: box.width + pad.l + pad.r, height: box.height + pad.t + pad.b } });
await browser.close();
console.log(`card ${Math.round(box.width)}x${Math.round(box.height)}, pad ${JSON.stringify(pad)} -> ${out}`);
