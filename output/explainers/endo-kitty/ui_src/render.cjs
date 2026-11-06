// Renders the Endumi app visuals for the Kittie app beat (Upwell style: the app on a phone plus an
// App Store header sticker): ui_src/phone.html -> assets/ui/app_phone.png (transparent),
// ui_src/sticker.html -> assets/ui/app_store_sticker.png (listing: "Endumi: Endometriose-Tagebuch",
// "Schmerztagebuch & Endo-Akte", from G:/Projects/Endumi/app/docs/aso-store-texte.md).
//   node ui_src/render.cjs
const path = require('path');
const { chromium } = require('G:/Projects/Tiktok_Hook_Finder/node_modules/playwright');
const url = (f) => 'file:///' + path.join(__dirname, f).replace(/\\/g, '/');
const out = (f) => path.join(__dirname, '..', 'assets', 'ui', f);

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  let page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 500, height: 1000 } });
  await page.goto(url('phone.html'));
  await page.waitForLoadState('networkidle');
  await page.locator('#phone').screenshot({ path: out('app_phone.png'), omitBackground: true });
  page = await browser.newPage({ deviceScaleFactor: 3, viewport: { width: 420, height: 280 } });
  await page.goto(url('sticker.html'));
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  // skip the status bar: start just above the back and share buttons, like the healing sticker
  await page.screenshot({ path: out('app_store_sticker.png'), clip: { x: 0, y: 56, width: 390, height: 197 } });
  await browser.close();
  console.log('rendered app_phone.png and app_store_sticker.png');
})();
