// Mood-proof format: four test variants with the round-5 chart card, laid out inside TikTok's safe zones.
// Safe zones: top 150, bottom from y 1470, right rail x > 930 between y 760 and 1470, 60 px left.
// The card code is copied from chart_lab5.mjs (data = the app's DEMO seed, not a real person's log).
// Run from the repo root:
//   node research/tiktok/format_proof4_2026-12/variants.mjs
//   node research/tiktok/format_proof4_2026-12/render.mjs variants.html variants
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));

const DAILY = [
  3, 4, 3, 2, null, 3, 4,
  4, 5, 3, 4, 5, null, 5,
  5, 4, 6, 5, 3, 5, 6,
  6, 5, null, 7, 6, 4, 5,
  6, 6, 7, 5, 7, null, 7,
  7, 6, 4, 6, 7, 7, 6,
  7, 8, 5, null, 7, 7, 8,
  8, 7, 8, 8, 7, 8, 8,
  8, 7, 8, 8,
];
const N = DAILY.length;
const pts = DAILY.map((v, i) => ({ i, v })).filter((p) => p.v !== null);
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const logged = pts.length;
const avg7 = mean(pts.filter((p) => p.i >= N - 7).map((p) => p.v));
const weeks = [];
for (let s0 = 0; s0 < N; s0 += 7) { const w = pts.filter((p) => p.i >= s0 && p.i < s0 + 7).map((p) => p.v); weeks.push({ lo: Math.min(...w), hi: Math.max(...w), avg: mean(w) }); }

const INK = '#231f2e', MUTED = '#9a919c', CORE = '#fffaf6';
// Two ordered ramps for mood 2..8. dusk: rough = lilac, ok = sand, good = peach (two hues, neutral middle).
// coral: one hue, light to deep.
const PAL = {
  dusk: { name: 'dusk to peach', ramp: { 2: '#8e84d8', 3: '#ada2e6', 4: '#cfc4ee', 5: '#ead7d2', 6: '#f8c4a6', 7: '#f49f79', 8: '#ea7650' }, glow: '#c9a2c8', mesh: ['#f7cdb5', '#d9cdf3'] },
  coral: { name: 'coral only', ramp: { 2: '#fbd3c0', 3: '#f8c0a8', 4: '#f4ab8d', 5: '#ef9473', 6: '#e87c58', 7: '#dc6440', 8: '#c94f2e' }, glow: '#f0a181', mesh: ['#f9cdb6', '#f6dccb'] },
};

const W = 984; // the plate's inner width

const avg1 = weeks[0].avg;
const softPath = (xy) => {
  let d = `M${xy[0][0].toFixed(1)},${xy[0][1].toFixed(1)}`;
  for (let k = 0; k < xy.length - 1; k++) {
    const p0 = xy[Math.max(0, k - 1)], p1 = xy[k], p2 = xy[k + 1], p3 = xy[Math.min(xy.length - 1, k + 2)];
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
};
const rampStops = (p) => Object.entries(p.ramp).sort((a, b) => b[0] - a[0]).map(([v, c]) => `<stop offset="${((8 - v) / 6).toFixed(3)}" stop-color="${c}"/>`).join(''); // 8 at the top, 2 at the bottom
const progressFoot = () => `
  <div class="foot">
    <div class="hero"><b>${avg1.toFixed(1)}</b><i></i><b>${weeks.at(-1).avg.toFixed(1)}</b></div>
    <div class="cap">my average day,<br>week one and now</div>
    <div class="side">${logged} check-ins<br>in 60 days</div>
  </div>`;

// D. Soft line: every check-in on one line. The line takes the colour of its height.
function line(p, id) {
  const H = 470, top = 56, bot = 96, PL = 138, PR = 64;
  const x = (i) => PL + (i / (N - 1)) * (W - PL - PR);
  const y = (v) => top + (1 - (v - 1) / 8) * (H - top - bot);
  const xy = pts.map((q) => [x(q.i), y(q.v)]);
  const d = softPath(xy), area = `${d} L${xy.at(-1)[0]},${H - bot + 30} L${xy[0][0]},${H - bot + 30} Z`;
  const dips = pts.filter((q, k) => k > 0 && k < pts.length - 1 && q.v < pts[k - 1].v && q.v <= pts[k + 1].v && Math.max(...pts.slice(Math.max(0, k - 3), k).map((r) => r.v)) - q.v >= 2);
  const last = pts.at(-1);
  return `<div class="tray"><div class="plate">${head('every check-in<br>of the last 60 days')}
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
    <defs>
      <linearGradient id="g${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y(8)}" y2="${y(2)}">${rampStops(p)}</linearGradient>
      <linearGradient id="fade${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <mask id="m${id}"><rect width="${W}" height="${H}" fill="url(#fade${id})"/></mask>
      <filter id="soft${id}" x="-10%" y="-30%" width="120%" height="170%"><feGaussianBlur stdDeviation="14"/></filter>
    </defs>
    <text x="${PL - 38}" y="${y(8) + 9}" text-anchor="end" class="ax">good</text><text x="${PL - 38}" y="${y(2) + 9}" text-anchor="end" class="ax">rough</text>
    <path d="${area}" fill="url(#g${id})" mask="url(#m${id})"/>
    <path d="${d}" fill="none" stroke="url(#g${id})" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" filter="url(#soft${id})" opacity=".6" transform="translate(0 20)"/>
    <path d="${d}" fill="none" stroke="url(#g${id})" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    ${dips.map((q) => `<circle cx="${x(q.i)}" cy="${y(q.v)}" r="11" fill="#fff" stroke="url(#g${id})" stroke-width="5"/>`).join('')}
    <circle cx="${x(last.i)}" cy="${y(last.v)}" r="26" fill="${p.ramp[8]}" fill-opacity=".2"/><circle cx="${x(last.i)}" cy="${y(last.v)}" r="14" fill="${p.ramp[8]}" stroke="#fff" stroke-width="5"/>
    <text x="${x(0)}" y="${H - 22}" text-anchor="start" class="ax on">week 1</text><text x="${x(N - 1)}" y="${H - 22}" text-anchor="end" class="ax on">now</text>
    <text x="${(x(0) + x(N - 1)) / 2}" y="${H - 22}" text-anchor="middle" class="ax">a ring = a dip</text>
  </svg>${progressFoot()}</div></div>`;
}

const head = (sub) => `
  <div class="head">
    <div><div class="title">Mood Progress</div><div class="sub">${sub}</div></div>
    <div class="mark"><img src="file:///G:/Projects/DBT-Mind/dbt-mind/assets/icon.png"><span>DBT-Mind</span></div>
  </div>`;

// B. Week bars: one capsule per week, worst day to best day. The fill is the mood scale itself.
function bars(p, id) {
  const H = 470, top = 56, bot = 96, PL = 138, PR = 50;
  const y = (v) => top + (1 - (v - 1) / 8) * (H - top - bot);
  const step = (W - PL - PR) / weeks.length, bw = 64, cx = (k) => PL + step * (k + 0.5);
  const stops = Object.entries(p.ramp).sort((a, b) => b[0] - a[0]).map(([v, c]) => `<stop offset="${((8 - v) / 6).toFixed(3)}" stop-color="${c}"/>`).join(''); // 8 at the top, 2 at the bottom
  const caps = weeks.map((w, k) => `<rect x="${cx(k) - bw / 2}" y="${y(w.hi) - bw / 2}" width="${bw}" height="${y(w.lo) - y(w.hi) + bw}" rx="${bw / 2}"`);
  let g = '';
  g += `<text x="${PL - 34}" y="${y(8) + 9}" text-anchor="end" class="ax">Good</text><text x="${PL - 34}" y="${y(2) + 9}" text-anchor="end" class="ax">Rough</text>`;
  g += `<g filter="url(#soft${id})" opacity=".55" transform="translate(0 22)">${caps.map((c) => `${c} fill="url(#g${id})"/>`).join('')}</g>`;
  g += caps.map((c) => `${c} fill="url(#g${id})"/>`).join('');
  g += caps.map((c) => `${c} fill="url(#sheen)"/>`).join('');
  g += `<path d="${softPath(weeks.map((w, k) => [cx(k), y(w.avg)]))}" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`;
  weeks.forEach((w, k) => {
    g += `<circle cx="${cx(k)}" cy="${y(w.avg)}" r="11" fill="#fff" stroke="${INK}" stroke-width="4.5"/>`;
    g += `<text x="${cx(k)}" y="${H - 22}" text-anchor="middle" class="ax${k === 0 || k === weeks.length - 1 ? ' on' : ''}">${k === 0 ? 'Week 1' : k === weeks.length - 1 ? 'Now' : k + 1}</text>`;
  });
  const f = weeks[0], l = weeks.at(-1);
  return `<div class="tray"><div class="plate">${head('Last 60 days')}
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
    <defs>
      <linearGradient id="g${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y(8)}" y2="${y(2)}">${stops}</linearGradient>
      <linearGradient id="sheen" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <filter id="soft${id}" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="20"/></filter>
    </defs>${g}
  </svg>
  <div class="legend"><span><i class="pill" style="background:linear-gradient(180deg, ${p.ramp[7]}, ${p.ramp[3]})"></i>Lowest to highest day</span><span><i class="ln"></i>Weekly average</span></div>
  <div class="foot">
    <div class="hero"><b>${avg1.toFixed(1)}</b><i></i><b>${weeks.at(-1).avg.toFixed(1)}</b></div>
    <div class="cap">Weekly average<br><em>Week 1 to now</em></div>
    <div class="side"><b>${logged}</b>Check-ins</div>
  </div>
  <div class="cheer"><svg viewBox="0 0 24 24" width="40" height="40"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="none" stroke="${p.ramp[7]}" stroke-width="1.6" stroke-linejoin="round"/></svg>
    <div><b>Your rough days are lighter now.</b><span>Your lowest day went from ${weeks[0].lo} to ${weeks.at(-1).lo}. Keep showing up.</span></div></div>
</div></div>`;
}


const F = 'file:///G:/Projects/DBT-Mind/dbt-mind/assets/fonts/';


const IMG = 'file:///G:/Projects/DBT-Mind%20Tiktok/Posts/Weird%20Hacks%20Slideshows/Images/';
const MIR = `${IMG}Mirror%20selfies/`;
const card = (top, scale, left = 60) => `<div class="cardwrap" style="left:${left}px; top:${top}px; transform:scale(${scale})">${bars(PAL.coral, `c${top}${scale}`.replace('.', ''))}</div>`;
const paras = (ps) => ps.map((p) => `<p>${p}</p>`).join('');
const grain = (n) => `<svg class="grain" width="1080" height="1920"><filter id="n${n}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${n}"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .22  0 0 0 .5 0"/></filter><rect width="100%" height="100%" filter="url(#n${n})"/></svg>`;

let n = 0;
const photo = (src, dim, body, pos = '50% 50%') => `<div class="slide" id="s${++n}"><img class="bg" style="object-position:${pos}" src="${src}"><div class="dim" style="opacity:${dim}"></div>${body}</div>`;
const cream = (body) => `<div class="slide cream" id="s${++n}"><div class="mesh"></div>${body}${grain(n)}</div>`;
const tip = (ps, top = 46) => `<div class="vn" style="top:${top}%">${paras(ps)}</div>`;
const ink = (ps, top) => `<div class="vn ink" style="top:${top}px">${paras(ps)}</div>`;
const label = (t) => `<div class="label">${t}</div>`;

// A tip slide: headline, when to use it, the move, why it works (hedged, never a promise).
const move = (head, when, body, why, top = 46) => `<div class="vn" style="top:${top}%"><p>${head}</p><p class="when">${when}</p>${paras(body)}<p class="why">${why}</p></div>`;
// The last slide: a plan to screenshot. Each item = when + what.
const plan = (title, items, foot) => cream(`
  <div class="plan">
    <div class="ptitle">${title}</div>
    ${items.map(([w, t]) => `<div class="pitem"><i></i><div><b>${w}</b>${t}</div></div>`).join('')}
    <div class="pfoot">${foot}</div>
  </div>`);

const V = [];
// A. The dip. 7 slides.
V.push(['A &middot; the dip (7 slides)', [
  photo(`${MIR}mirror_878905683507866300.jpg`, .12, `
    <div class="big soft" style="top:178px"><div class="l1">what getting better</div><div class="l1">actually looks like</div><div class="l2">with bpd</div></div>
    <div class="scrim" style="left:150px; top:1290px; width:780px; height:130px"></div>
    <div class="teaser soft" style="top:1290px">(spoiler: it still dips.<br>here&rsquo;s what i do when it does)</div>`, '50% 6%'),
  cream(card(170, .86) + ink(['my mood chart since i started dbt', 'the drops are still there.<br>but my bad days now are<br>what my ok days used to be'], 1130)),
  photo(`${IMG}Images/18a6602e0fcc4502a120e66d307019c0.jpg`, .45, move('1) say it out loud', 'when: the dip hits and my brain<br>goes &ldquo;so nothing worked&rdquo;',
    ['&ldquo;this is a dip. not day one.&rdquo;', 'yes out loud. to my plant.<br>i felt so dumb the first time.'],
    'why: putting a feeling into words<br>can turn its volume down a bit')),
  photo(`${IMG}Images/e3047236e8f05f91b83404499a952f32.jpg`, .45, move('2) push a wall', 'when: jaw tight, shoulders up,<br>can&rsquo;t sit still',
    ['both hands. as hard as you can.<br>count to 20. then let go.', 'my therapist showed me this<br>and i genuinely laughed at her.'],
    'why: tensing hard then letting go<br>can help your body drop the tension')),
  photo('example_2/assets/sink.jpg', .5, move('3) do the small opposite', 'when: the dip says<br>&ldquo;stay in bed, cancel everything&rdquo;',
    ['so i shower. or make toast.<br>just toast.', 'i never feel like it.<br>i do the tiny version anyway'],
    'why: acting against the urge<br>can slowly shrink the feeling.<br>dbt calls it opposite action')),
  photo(`${IMG}Images/her-moments/4c93d8bc9534de6ea262e7438c2e84ce.jpg`, .4, move('4) look at where i started', 'when: i&rsquo;m sure nothing has changed',
    ['i scroll back to week 1.<br>past me would&rsquo;ve called<br>today a good day.', '(i log my mood before bed,<br>takes like 2 seconds lol)'],
    'why: in a dip you mostly remember<br>the bad days. the chart has all of them', 42)),
  plan('my bad day plan', [
    ['brain says &ldquo;nothing worked&rdquo;', 'say out loud: &ldquo;this is a dip, not day one&rdquo;'],
    ['body tense, can&rsquo;t sit still', 'push a wall for 20 seconds, let go'],
    ['urge to hide all day', 'do the tiny opposite: shower or toast'],
    ['sure nothing has changed', 'scroll back to week 1'],
    ['every night', 'log my mood, 2 seconds'],
  ], 'screenshot this for your next bad day'),
]]);

// B. Chart as the hook. 5 slides.
V.push(['B &middot; chart is the hook (5 slides)', [
  cream(ink(['60 days of logging my mood<br>with bpd'], 178).replace('vn ink', 'vn ink hookink') + card(330, .8, 103) + ink(['it didn&rsquo;t go up in a straight line.<br>these 3 things moved it &rarr;'], 1230)),
  photo(`${IMG}Images/7f98c4ca3aa788996c451bc0935633a6.jpg`, .45, move('1) the 2 second check-in', 'when: every night, even (especially)<br>on the bad ones',
    ['one number before bed. that&rsquo;s it.', 'that&rsquo;s why the chart<br>shows the dips too.'],
    'why: you can&rsquo;t see a pattern<br>you never wrote down')),
  photo(`${IMG}Images/her-moments/3313113428643636f19a4236e76eba0e.jpg`, .48, move('2) cold water on my face', 'when: i&rsquo;m at a 3 or lower<br>and it&rsquo;s climbing fast',
    ['bowl of cold water, hold my breath,<br>face in for 15 seconds.', 'it&rsquo;s the T in TIPP (a dbt skill).'],
    'why: cold water on your face can slow<br>your heart rate within seconds.<br>it&rsquo;s called the dive reflex')),
  photo(`${IMG}Images/5ffec356cddda11aa31f2afc7e34b07e.jpg`, .42, move('3) one tiny plan for tomorrow', 'when: before bed on a 4 or lower',
    ['not a routine. one thing.', '&ldquo;walk to the corner and back.&rdquo;'],
    'why: a plan made tonight means<br>no decisions on a heavy morning', 42)),
  plan('the 3 things, in order', [
    ['every night', 'log one number, even on bad days'],
    ['3 or lower and climbing', 'cold water on your face, 15 seconds'],
    ['before bed on a 4 or lower', 'write down one tiny thing for tomorrow'],
  ], 'screenshot this for your next bad day'),
]]);

// C. Then vs now. 6 slides.
V.push(['C &middot; then vs now (6 slides)', [
  photo(`${MIR}mirror_1109433689602052842.jpg`, .14, `
    <div class="big soft" style="top:178px"><div class="l1">a bad day with bpd</div><div class="l2" style="font-size:150px">then vs now</div></div>`, '50% 10%'),
  cream(card(170, .86) + ink(['the bad days didn&rsquo;t stop.<br>they just land higher now.', 'here&rsquo;s what changed &rarr;'], 1130)),
  photo(`${IMG}Images/032005aa15096ce3cfb109fc8cdb5f7a.jpg`, .5, move('then: one bad morning<br>= the whole day is ruined', 'now, the second i notice it:',
    ['i name it.<br>&ldquo;ok. rough morning. not a rough life.&rdquo;'],
    'why: naming a feeling can stop it<br>from snowballing into a story')),
  photo(`${IMG}Images/her-moments/b18e227d7c212fb84f16fa0606f56f18.jpg`, .48, move('then: i waited until<br>i felt like doing things', 'now, when i can&rsquo;t get going:',
    ['i do the 2 minute version.', 'one dish. one text back.<br>one song with the window open.'],
    'why: starting is the hardest part.<br>the feeling often shows up after')),
  photo(`${IMG}Images/journaling/7d99aca16779ff536e2fcf95767b209c.jpg`, .45, move('then: &ldquo;nothing ever changes&rdquo;', 'now, when that thought shows up:',
    ['i scroll back on my chart<br>and look at week 1.', 'my worst day now<br>was a good day back then.'],
    'why: a dip makes the past look<br>worse than it was. data doesn&rsquo;t', 42)),
  plan('my bad day, now', [
    ['rough morning', 'name it: &ldquo;rough morning, not a rough life&rdquo;'],
    ['can&rsquo;t get going', 'do the 2 minute version of one thing'],
    ['&ldquo;nothing ever changes&rdquo;', 'look at week 1 on the chart'],
  ], 'screenshot this for your next bad day'),
]]);

// D. The skeptic. 5 slides.
V.push(['D &middot; the skeptic (5 slides)', [
  photo(`${IMG}Images/journaling/a0c6d1213caa7abcf56b7bdd5e339965.jpg`, .3, `
    <div class="big soft" style="top:178px"><div class="l1" style="font-size:70px">i thought mood tracking</div><div class="l1" style="font-size:70px">was pointless</div></div>
    <div class="scrim" style="left:150px; top:1290px; width:780px; height:130px"></div>
    <div class="teaser soft" style="top:1290px">then i scrolled back 60 days</div>`),
  cream(card(170, .86) + ink(['week 1 vs now.', 'i genuinely didn&rsquo;t believe it<br>until i saw the pills.'], 1130)),
  photo(`${IMG}Images/1270c24de58b8ecaab37571d5be0e3b2.jpg`, .45, move('what i noticed', 'when i compared week 1 to now:',
    ['the dips didn&rsquo;t disappear.<br>they got shallower.', 'my lowest day used to be a 2.<br>now it&rsquo;s a 7.'],
    'why it matters: in the moment<br>a dip still feels like rock bottom.<br>on paper it&rsquo;s not')),
  photo(`${IMG}Images/47e1b1178b1a88c2de3018b7ccbfb4f6.jpg`, .42, move('how i do it', 'when: before bed, same time every night',
    ['one quick check-in.<br>no journaling, no essays.', 'if you think &ldquo;nothing is working&rdquo;:<br>log it for a month first.'],
    'why: memory is moody.<br>a number from that night isn&rsquo;t', 42)),
  plan('how to start tracking', [
    ['same time every night', 'one number for your mood, that&rsquo;s it'],
    ['on bad days', 'log anyway. those count the most'],
    ['for 30 days', 'don&rsquo;t judge it, just log'],
    ['after a month', 'compare week 1 to now'],
  ], 'screenshot this and start tonight'),
]]);

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Mood-proof format: 4 test variants (demo data)</title>
<style>
@font-face { font-family: 'TikTok Sans'; src: url('../../../client/assets/font/TikTok_Sans/static/TikTokSans-Medium.ttf'); font-weight: 500; }
@font-face { font-family: 'Explain Serif'; src: url('../../../client/assets/font/Playfair/PlayfairDisplay-Italic.ttf'); font-weight: 400 900; font-style: italic; }
@font-face { font-family: 'TikTok Native'; src: url('../../../client/assets/font/TikTok_Sans/static/TikTokSans_28pt-SemiBold.ttf'); font-weight: 600; }
@font-face { font-family: 'App Serif'; src: url('${F}PlayfairDisplay-Regular.ttf'); font-style: normal; }
@font-face { font-family: 'App Serif'; src: url('${F}PlayfairDisplay-Italic.ttf'); font-style: italic; }
@font-face { font-family: 'App Sans'; src: url('${F}PlusJakartaSans-Medium.ttf'); font-weight: 500; }
@font-face { font-family: 'App Sans'; src: url('${F}PlusJakartaSans-SemiBold.ttf'); font-weight: 600; }
* { box-sizing: border-box; margin: 0; }
body { background: #222; display: flex; gap: 24px; padding: 24px; }
.slide { position: relative; width: 1080px; height: 1920px; overflow: hidden; flex: none; background: #f7ece5; }
.mesh { position: absolute; inset: 0; background:
  radial-gradient(900px 760px at 8% 4%, var(--m1), transparent 70%),
  radial-gradient(820px 900px at 100% 46%, var(--m2), transparent 68%),
  radial-gradient(900px 700px at 20% 100%, var(--m1), transparent 72%); opacity: .85; }
.grain { position: absolute; inset: 0; opacity: .16; mix-blend-mode: multiply; pointer-events: none; }
.tag { position: absolute; left: 50px; top: 34px; font: 600 26px 'App Sans', sans-serif; color: #b08f86; letter-spacing: .02em; }
/* Card as tray + plate: a soft outer shell, the content on its own surface inside. */
.tray { position: relative; margin: 88px 34px 0; padding: 14px; border-radius: 74px; background: rgba(255,255,255,.42);
        box-shadow: 0 0 0 1.5px rgba(255,255,255,.7), 0 60px 90px -50px rgba(150,86,70,.42), 0 18px 36px -24px rgba(150,86,70,.18); }
.plate { border-radius: 60px; background: ${CORE}; padding-bottom: 40px; box-shadow: inset 0 2px 0 rgba(255,255,255,.9), 0 0 0 1px rgba(170,120,100,.08); }
.plate svg { display: block; }
.head { display: flex; justify-content: space-between; align-items: flex-start; padding: 46px 46px 8px 54px; }
.eyebrow { display: inline-block; font: 600 20px/1 'App Sans', sans-serif; letter-spacing: .2em; text-transform: uppercase; color: #a3857b; background: #f8ebe4; border-radius: 99px; padding: 11px 18px 12px; }
.title { font: 400 62px/1 'App Serif', serif; color: ${INK}; letter-spacing: -.8px; margin-top: 4px; }
.sub { font: 500 28px/1 'App Sans', sans-serif; color: ${MUTED}; margin-top: 16px; }
.legend { display: flex; gap: 44px; padding: 18px 54px 28px; font: 500 24px/1 'App Sans', sans-serif; color: #8d8490; }
.legend span { display: flex; align-items: center; gap: 12px; }
.legend i.pill { width: 18px; height: 34px; border-radius: 9px; }
.legend i.ln { width: 40px; height: 4.5px; border-radius: 3px; background: ${INK}; }
.cheer { display: flex; align-items: center; gap: 22px; margin: 30px 46px 0; padding: 24px 28px; border-radius: 34px; background: #fdf0e9; }
.cheer svg { flex: none; }
.cheer b { display: block; font: 600 30px/1.2 'App Sans', sans-serif; color: ${INK}; }
.cheer span { display: block; font: 500 25px/1.35 'App Sans', sans-serif; color: #8d8490; margin-top: 6px; }
.cap em { font-style: normal; color: ${MUTED}; }
.side b { display: block; font: 600 40px/1.1 'App Sans', sans-serif; color: ${INK}; }
.mark { display: flex; align-items: center; gap: 12px; background: #fff; border-radius: 99px; padding: 9px 24px 9px 9px; box-shadow: 0 10px 24px -14px rgba(150,86,70,.5), 0 0 0 1px rgba(170,120,100,.1); }
.mark img { width: 50px; height: 50px; border-radius: 50%; }
.mark span { font: 600 28px/1 'App Sans', sans-serif; color: ${INK}; letter-spacing: -.2px; }
.ax { font: 500 24px 'App Sans', sans-serif; fill: #b3a8ad; }
.ax.on { fill: ${INK}; font-weight: 600; }
.foot { display: flex; align-items: center; gap: 26px; margin: 6px 54px 0; padding-top: 30px; border-top: 1.5px solid #f3e6df; }
.hero { display: flex; align-items: center; gap: 20px; }
.hero b { font: 400 104px/.9 'App Serif', serif; font-variant-numeric: lining-nums; font-feature-settings: 'lnum'; color: ${INK}; letter-spacing: -2px; }
.hero i { width: 62px; height: 2.5px; border-radius: 2px; background: ${INK}; opacity: .35; position: relative; top: 8px; }
.hero i::after { content: ''; position: absolute; right: -1px; top: -7px; width: 15px; height: 15px; border-top: 2.5px solid ${INK}; border-right: 2.5px solid ${INK}; transform: rotate(45deg); }
.cap { font: 500 27px/1.3 'App Sans', sans-serif; color: ${INK}; opacity: .78; }
.side { margin-left: auto; text-align: right; font: 500 24px/1.5 'App Sans', sans-serif; color: ${MUTED}; }
.side.key { display: flex; align-items: center; gap: 14px; }
.side.key span { width: 170px; height: 18px; border-radius: 9px; }

.row { display: flex; gap: 24px; }
.col { display: flex; flex-direction: column; gap: 16px; }
.label { font: 600 40px 'App Sans', sans-serif; color: #eee; }
.slide.cream { background: #f7ece5; --m1: ${PAL.coral.mesh[0]}; --m2: ${PAL.coral.mesh[1]}; }
.slide > img.bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.dim { position: absolute; inset: 0; background: #000; }
.cardwrap { position: absolute; width: 1012px; transform-origin: 0 0; }
.cardwrap .tray { margin: 0; }
.soft { text-shadow: 0 3px 34px rgba(0,0,0,.34), 0 1px 7px rgba(0,0,0,.4); }
.big { position: absolute; left: 60px; right: 150px; text-align: center; font-family: 'Explain Serif', serif; font-style: italic; font-weight: 600; color: #f8f1e2; }
.big .l1 { font-size: 84px; line-height: 1.02; }
.big .l2 { font-size: 168px; line-height: .98; }
.teaser { position: absolute; left: 60px; right: 150px; text-align: center; font: 500 46px/1.25 'TikTok Sans', sans-serif; color: #fff; }
.scrim { position: absolute; background: #000; filter: blur(60px); opacity: .28; }
.vn { position: absolute; left: 60px; right: 150px; top: 46%; transform: translateY(-50%); text-align: center; padding: 0 30px;
      font: 600 45px/1.21 'TikTok Native', sans-serif; color: #fff; text-shadow: 0 1px 3px rgba(0,0,0,.5), 0 0 26px rgba(0,0,0,.42); }
.vn p + p { margin-top: 1.21em; }
.vn.ink { color: #1d1b1a; text-shadow: none; transform: none; font-size: 43px; }
.vn.hookink { font-size: 58px; line-height: 1.15; }
.vn p.when { font-size: 37px; opacity: .88; margin-top: .5em; }
.vn p.why { font-size: 36px; opacity: .9; margin-top: 1.5em; }
.plan { position: absolute; left: 84px; top: 230px; width: 790px; padding: 64px 58px 54px; border-radius: 44px; background: #fffdf9; transform: rotate(-1.2deg);
        box-shadow: 0 50px 80px -46px rgba(150,86,70,.45), 0 0 0 1px rgba(170,120,100,.1); font-family: 'TikTok Native', sans-serif; color: #1d1b1a; }
.ptitle { font: 600 60px/1.1 'TikTok Native', sans-serif; margin-bottom: 40px; }
.pitem { display: flex; gap: 26px; align-items: flex-start; padding: 26px 0; border-top: 2px dashed #ecdcd3; font: 600 38px/1.25 'TikTok Native', sans-serif; }
.pitem i { flex: none; width: 40px; height: 40px; border-radius: 50%; border: 4px solid #dc6440; margin-top: 2px; }
.pitem b { display: block; font: 600 30px/1.2 'TikTok Native', sans-serif; color: #c25a3a; margin-bottom: 8px; text-transform: lowercase; }
.pfoot { margin-top: 30px; font: 600 32px/1.2 'TikTok Native', sans-serif; color: #9a8a85; text-align: center; }
</style></head>
<body><div class="col">
${V.map(([t, slides]) => `${label(t)}<div class="row">${slides.join('')}</div>`).join('\n')}
</div></body></html>
`;
fs.writeFileSync(path.join(dir, 'variants.html'), html);
console.log(`variants.html written: ${n} slides`);
