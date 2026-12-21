// Renders carousels.json to out/<id>/1.png..6.png (1080x1920) with system Chrome.
// Usage: node render.mjs [id]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(fs.readFileSync(path.join(dir, 'carousels.json'), 'utf8'));
const only = process.argv[2];

const ICON = fs.readFileSync(path.join(dir,'..','assets','app_icon.png')).toString('base64');
const esc = (s = '') => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const css = `
@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Geist:wght@400;500&family=Geist+Mono:wght@500&display=block');
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px}
body{background:#F7F6F3;color:#1d1f20;font-family:'Geist',sans-serif;position:relative;overflow:hidden}
body:before{content:'';position:absolute;inset:0;background:
  radial-gradient(900px 700px at 85% 10%, rgba(214,190,150,.18), transparent 70%),
  repeating-linear-gradient(0deg, rgba(0,0,0,.035) 0 1px, transparent 1px 72px);}
.frame{position:absolute;inset:150px 96px 260px;display:flex;flex-direction:column}
.meta{font-family:'Geist Mono',monospace;font-size:30px;letter-spacing:.08em;text-transform:uppercase;color:#787774;display:flex;justify-content:space-between}
.tag{background:#EDF3EC;color:#346538;padding:10px 22px;border-radius:999px}
.hook h1{font-family:'Instrument Serif',serif;font-weight:400;font-size:168px;line-height:1.0;letter-spacing:-.03em;margin-top:auto}
.hook p{font-size:54px;color:#5b5d5e;margin-top:56px;line-height:1.35}
.hook .rule{height:2px;background:#1d1f20;width:140px;margin-top:70px;margin-bottom:auto}
.num{font-family:'Instrument Serif',serif;font-style:italic;font-size:300px;line-height:.8;color:#c9c2b4;margin-top:auto}
.step h2{font-family:'Instrument Serif',serif;font-weight:400;font-size:132px;line-height:1.02;letter-spacing:-.025em;margin-top:60px}
.step p{font-size:60px;line-height:1.4;color:#2F3437;margin-top:64px;margin-bottom:auto}
.end h2{font-family:'Instrument Serif',serif;font-style:italic;font-weight:400;font-size:124px;line-height:1.04;letter-spacing:-.025em;margin-top:auto}
.end p{font-size:56px;line-height:1.45;color:#2F3437;margin-top:64px}
.card{margin-top:80px;margin-bottom:auto;border:1px solid #e3e0d8;background:#fff;border-radius:12px;padding:34px 40px;display:flex;align-items:center;gap:28px}
.card .ic{width:96px;height:96px;border-radius:22px;background:url(data:image/png;base64,ICON) center/cover}
.card b{font-weight:500;font-size:44px;display:block}.card span{font-size:34px;color:#787774}
`.replace('ICON', ICON);

function slideHtml(c, s, i, total) {
  const meta = `<div class="meta"><span class="tag">${esc(c.skill)}</span><span>${i + 1} / ${total}</span></div>`;
  let body = '';
  if (s.kind === 'hook') body = `<div class="hook frame">${meta}<h1>${esc(s.head)}</h1><p>${esc(s.sub)}</p><div class="rule"></div></div>`;
  else if (s.kind === 'step') body = `<div class="step frame">${meta}<div class="num">${esc(s.n)}</div><h2>${esc(s.head)}</h2><p>${esc(s.body)}</p></div>`;
  else body = `<div class="end frame">${meta}<h2>${esc(s.head)}</h2><p>${esc(s.body)}</p><div class="card"><div class="ic"></div><div><b>DBT-Mind</b><span>search it in the app store</span></div></div></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`;
}

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
for (const c of data) {
  if (only && c.id !== only) continue;
  const out = path.join(dir, 'out', c.id);
  fs.mkdirSync(out, { recursive: true });
  for (const [i, s] of c.slides.entries()) {
    await page.setContent(slideHtml(c, s, i, c.slides.length), { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(out, `${i + 1}.png`) });
  }
  fs.writeFileSync(path.join(out, 'caption.txt'), c.caption);
  console.log('rendered', c.id);
}
await browser.close();
