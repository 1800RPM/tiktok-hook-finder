// Pinterest pins (1000x1500) for the /tools pages, in the dbt-mind.com brand
// (Playfair Display + Plus Jakarta Sans, cream, orange underline) with a real
// mobile screenshot of each tool. Usage: node render.mjs [slug]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const pins = JSON.parse(fs.readFileSync(path.join(dir, 'pins.json'), 'utf8'));
const only = process.argv[2];
const esc = (s = '') => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const ICON = fs.readFileSync(path.join(dir, '..', 'assets', 'app_icon.png')).toString('base64');

const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
fs.mkdirSync(path.join(dir, 'shots'), { recursive: true });
fs.mkdirSync(path.join(dir, 'out'), { recursive: true });

// 1) real screenshot of the tool card (cookie banner declined, first example loaded)
const site = await b.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
for (const p of pins) {
  if (only && p.slug !== only) continue;
  await site.goto('https://dbt-mind.com/tools/' + p.slug, { waitUntil: 'networkidle' });
  const decline = site.getByRole('button', { name: 'Decline' });
  if (await decline.count()) await decline.first().click();
  await site.addStyleTag({ content: 'header,nav,[class*=sticky],[class*=fixed]{display:none!important}' });
  // optional per pin: click a button first (e.g. load a filled-in example) and start the shot at a heading
  // click may be one button name or a list; {"type": "..."} entries type into the focused field + Enter
  for (const c of [].concat(p.click || [])) {
    if (c.wait) await site.waitForTimeout(c.wait);
    else if (typeof c === 'object' && c.type) { await site.keyboard.type(c.type); await site.keyboard.press('Enter'); await site.waitForTimeout(150); }
    else { await site.getByRole('button', { name: c }).first().click(); await site.waitForTimeout(300); }
  }
  const top = p.scrollTo ? await site.evaluate(([t, above]) => {
    const h = [...document.querySelectorAll('h2, p')].find(e => e.textContent?.trim().startsWith(t));
    return h ? h.getBoundingClientRect().top + window.scrollY - above : 0;
  }, [p.scrollTo, p.above || 30]) : await site.evaluate(() => {
    const el = [...document.querySelectorAll('main *')].find(e => /^Try an example/.test(e.textContent?.trim() || '') && e.children.length < 6);
    if (el) {
      const card = el.closest('section, div[class*=rounded]') || el;
      return Math.max(0, card.getBoundingClientRect().top + window.scrollY - 16);
    }
    // no example chips: start below the hero headline and its intro paragraph
    const h1 = document.querySelector('h1');
    let bottom = h1.getBoundingClientRect().bottom;
    let n = h1.nextElementSibling;
    while (n && n.tagName === 'P') { bottom = n.getBoundingClientRect().bottom; n = n.nextElementSibling; }
    return bottom + window.scrollY + 8;
  });
  await site.evaluate(y => window.scrollTo(0, y), top);
  await site.waitForTimeout(400);
  await site.screenshot({ path: path.join(dir, 'shots', p.slug + '.png'), clip: { x: 0, y: 0, width: 390, height: 900 } });
}

// 2) compose the pin
const css = `
@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Plus+Jakarta+Sans:wght@500;600;700&display=block');
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1000px;height:1500px;overflow:hidden}
body{font-family:'Plus Jakarta Sans',sans-serif;color:#1b2127;position:relative;
 background:radial-gradient(800px 600px at 90% 0%, var(--t1) 0%, transparent 70%),
            radial-gradient(700px 500px at 0% 30%, var(--t2) 0%, transparent 70%), var(--bg)}
.wrap{position:absolute;inset:84px 80px 150px 80px;display:flex;flex-direction:column}
.pill{align-self:flex-start;background:#fff;border-radius:999px;padding:14px 28px;font-weight:600;font-size:28px;box-shadow:0 2px 14px rgba(190,120,70,.12)}
.pill b{color:#2f8f5b}
h1{font-family:'Playfair Display',serif;font-weight:700;font-size:86px;line-height:1.1;letter-spacing:-.01em;margin-top:40px;font-variant-numeric:lining-nums}
h1 u{text-decoration:none;white-space:nowrap;background:linear-gradient(transparent 82%, #ff9a5c 82%, #ff9a5c 93%, transparent 93%);padding-bottom:6px}
.sub{font-size:36px;color:#4a5560;margin-top:26px;line-height:1.35;font-weight:500}
.phone{margin-top:52px;flex:1;border-radius:44px;overflow:hidden;background:#fff;
 box-shadow:0 30px 70px rgba(120,90,60,.2), 0 0 0 10px #fff;position:relative}
.phone:after{content:'';position:absolute;left:0;right:0;bottom:0;height:260px;background:linear-gradient(rgba(255,255,255,0),#fff 85%)}
.phone img{width:100%;display:block}
.bar{position:absolute;left:80px;right:80px;bottom:56px;text-align:center}
.bar b{white-space:nowrap;font-size:38px;font-weight:700;color:#1b2127}.bar b span{color:#e2733a}
`;
const TINT = { much: ['#fde3cf', '#f8ece2', '#fdf8f4'], decide: ['#dfe6f5', '#eceff8', '#f7f8fc'], people: ['#dcefe0', '#ebf4ec', '#f6faf6'], prepare: ['#f3e3c4', '#f6eddc', '#fcf8f0'], track: ['#e3e2f3', '#efeef8', '#f8f8fc'] };
const pg = await b.newPage({ viewport: { width: 1000, height: 1500 } });
for (const p of pins) {
  if (only && p.slug !== only) continue;
  const shot = fs.readFileSync(path.join(dir, 'shots', p.slug + '.png')).toString('base64');
  const head = esc(p.head).replace(esc(p.mark), `<u>${esc(p.mark)}</u>`);
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body style="--t1:${TINT[p.group][0]};--t2:${TINT[p.group][1]};--bg:${TINT[p.group][2]}">
  <div class="wrap"><div class="pill"><b>Free</b> DBT tool, no sign-up</div><h1>${head}</h1><div class="sub">${esc(p.sub)}</div>
  <div class="phone"><img src="data:image/png;base64,${shot}"></div></div>
  <div class="bar"><b style="${p.slug.length > 30 ? 'font-size:27px' : p.slug.length > 22 ? 'font-size:32px' : ''}">dbt-mind.com<span>/tools/${p.slug}</span></b></div></body></html>`;
  await pg.setContent(html, { waitUntil: 'networkidle' });
  await pg.evaluate(() => document.fonts.ready);
  await pg.screenshot({ path: path.join(dir, 'out', p.slug + '.png') });
  console.log('pin', p.slug);
}
await b.close();
