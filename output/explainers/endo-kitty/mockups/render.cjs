// Renders the frames f1..fN of a mockup page to <name>_<i>.png (1080x1920) with the installed Chrome.
//   node mockups/render.cjs [mockup.html] [frames]
const path = require('path');
const { chromium } = require('G:/Projects/Tiktok_Hook_Finder/node_modules/playwright');
const file = process.argv[2] || 'mockup.html';
const count = Number(process.argv[3] || 3);
const base = file.replace(/\.html$/, '');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.goto('file:///' + path.join(__dirname, file).split(path.sep).join('/'));
  await page.evaluate(() => document.fonts.ready);
  for (let i = 1; i <= count; i++) await page.locator('#f' + i).screenshot({ path: path.join(__dirname, `${base}_${i}.png`) });
  await browser.close();
  console.log('ok', count);
})();
