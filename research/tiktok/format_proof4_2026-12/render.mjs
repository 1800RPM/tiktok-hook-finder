// Renders the four slides of a mock to its example folder (1080x1920).
// Run from the repo root: node research/tiktok/format_proof4_2026-12/render.mjs [mock_v2.html example_2]
import { chromium } from 'file:///G:/Projects/Tiktok_Hook_Finder/node_modules/playwright/index.mjs';
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';

const dir = path.dirname(fileURLToPath(import.meta.url));
const [mock = 'mock.html', out = 'example_1'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 6800, height: 1970 } });
page.on('requestfailed', (r) => console.log('MISSING', r.url()));
await page.goto(pathToFileURL(path.join(dir, mock)).href);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);
const count = await page.locator('.slide').count();
for (let n = 1; n <= count; n++) await page.locator(`#s${n}`).screenshot({ path: path.join(dir, out, `slide_${n}.jpg`), type: 'jpeg', quality: 92 });
await browser.close();
console.log('done');
