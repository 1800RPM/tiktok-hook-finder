// Four proof formats WITHOUT the mood chart (2026-12-18, user call: "completely different variations").
// Same idea as the friend's format (one picture of my own data + what i do about it), but each post
// shows a different piece of data, in the DBT-Mind card style of the round-5 chart (tray + plate,
// App Serif title, coral ramp, app mark). All numbers are demo data.
//   E skill ranking   "i rated every dbt skill i tried"   (app: MoodInsightsScreen skill effectiveness)
//   F tension day     "a bad day, hour by hour"           (app: TensionDayCurve)
//   G diary card      "the dbt homework that helped most" (app: DiaryCardWeekScreen)
//   H mood links      "what actually moves my mood"       (app: CorrelationModal)
// Safe zones as in variants.mjs: top 150, bottom 1470, right rail x > 930 from y 760.
// Run from the repo root:
//   node research/tiktok/format_proof4_2026-12/proof_formats.mjs
//   node research/tiktok/format_proof4_2026-12/render.mjs proof_formats.html proof_formats
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const INK = '#231f2e', MUTED = '#9a919c', CORAL = '#dc6440';
const RAMP = ['#fdf0e9', '#fbd3c0', '#f8c0a8', '#f4ab8d', '#ef9473', '#e87c58']; // 0..5
const F = 'file:///G:/Projects/DBT-Mind/dbt-mind/assets/fonts/';
const IMG = 'file:///G:/Projects/DBT-Mind%20Tiktok/Posts/Weird%20Hacks%20Slideshows/Images/';
const MIR = `${IMG}Mirror%20selfies/`;

const head = (title, sub) => `
  <div class="head">
    <div><div class="title">${title}</div><div class="sub">${sub}</div></div>
    <div class="mark"><img src="file:///G:/Projects/DBT-Mind/dbt-mind/assets/icon.png"><span>DBT-Mind</span></div>
  </div>`;
const tray = (inner) => `<div class="tray"><div class="plate">${inner}</div></div>`;

// E. Skill ranking: every skill with one dot per time she used it, filled = "it helped".
const SKILLS = [
  ['Paired muscle relaxation', 'push a wall, then let go', 9, 11],
  ['Opposite action', 'do the tiny opposite', 8, 11],
  ['Name it out loud', '“this is a dip, not day one”', 7, 10],
  ['Check the facts', 'feeling vs. what happened', 5, 9],
  ['Scroll until it passes', 'not a skill, i know', 2, 10],
];
const skillCard = () => tray(`${head('What helps me', 'Skills rated after use, last 60 days')}
  <div class="ranks">${SKILLS.map(([name, how, yes, all], i) => `
    <div class="rank${i === SKILLS.length - 1 ? ' low' : ''}">
      <div class="rn">${i + 1}</div>
      <div class="rb"><b>${name}</b><span>${how}</span>
        <div class="dots">${Array.from({ length: all }, (_, k) => `<i class="${k < yes ? 'on' : ''}"></i>`).join('')}<em>${yes} of ${all}</em></div></div>
    </div>`).join('')}
  </div>
  <div class="cheer"><div><b>Helped most: Paired muscle relaxation</b><span>You tapped “it helped” 9 of 11 times.</span></div></div>`);

// F. Tension over one day, 0 to 100, with the skills pinned where the curve drops.
const DAY = [[7, 38], [8, 52], [9, 71], [10, 82], [10.6, 64], [11.5, 47], [13, 44], [14, 58], [15, 74], [15.6, 55], [17, 41], [19, 50], [20.5, 66], [21.2, 45], [22.5, 28], [23, 24]];
const PINS = [[10.3, 'push a wall'], [15.3, 'name it'], [20.9, 'tiny opposite']];
function dayCard() {
  const W = 984, H = 560, PL = 120, PR = 56, top = 70, bot = 90;
  const x = (h) => PL + ((h - 7) / 16) * (W - PL - PR), y = (v) => top + (1 - v / 100) * (H - top - bot);
  const xy = DAY.map(([h, v]) => [x(h), y(v)]);
  let d = `M${xy[0][0]},${xy[0][1]}`;
  for (let k = 0; k < xy.length - 1; k++) {
    const p0 = xy[Math.max(0, k - 1)], p1 = xy[k], p2 = xy[k + 1], p3 = xy[Math.min(xy.length - 1, k + 2)];
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
  }
  const at = (h) => { let best = DAY[0]; for (const p of DAY) if (Math.abs(p[0] - h) < Math.abs(best[0] - h)) best = p; return best[1]; };
  const ticks = [[8, '8am'], [12, '12pm'], [16, '4pm'], [20, '8pm'], [23, '11pm']];
  return tray(`${head('Tension today', 'Tuesday, 0 to 100')}
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
    <defs><linearGradient id="tg" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y(90)}" y2="${y(20)}"><stop offset="0" stop-color="${RAMP[5]}"/><stop offset="1" stop-color="#d9cdf3"/></linearGradient>
      <linearGradient id="ta" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${RAMP[3]}" stop-opacity=".28"/><stop offset="1" stop-color="${RAMP[3]}" stop-opacity="0"/></linearGradient></defs>
    <line x1="${PL}" x2="${W - PR}" y1="${y(70)}" y2="${y(70)}" stroke="#f0ddd3" stroke-width="2" stroke-dasharray="8 8"/>
    <text x="${PL - 26}" y="${y(70) + 9}" text-anchor="end" class="ax">70</text>
    <text x="${PL - 26}" y="${y(100) + 9}" text-anchor="end" class="ax">100</text><text x="${PL - 26}" y="${y(0) + 9}" text-anchor="end" class="ax">0</text>
    <path d="${d} L${xy.at(-1)[0]},${y(0)} L${xy[0][0]},${y(0)} Z" fill="url(#ta)"/>
    <path d="${d}" fill="none" stroke="url(#tg)" stroke-width="10" stroke-linecap="round"/>
    ${PINS.map(([h, label]) => { const v = at(h) - 6, cx = x(h), cy = y(v); return `
      <circle cx="${cx}" cy="${cy}" r="13" fill="#fff" stroke="${CORAL}" stroke-width="5"/>
      <g transform="translate(${cx} ${cy - 46})"><rect x="${-label.length * 8.6 - 22}" y="-26" width="${label.length * 17.2 + 44}" height="48" rx="24" fill="${INK}"/><text y="7" text-anchor="middle" class="pin">${label}</text></g>`; }).join('')}
    ${ticks.map(([h, t]) => `<text x="${x(h)}" y="${H - 26}" text-anchor="middle" class="ax">${t}</text>`).join('')}
  </svg>
  <div class="foot"><div class="hero"><b>82</b><i></i><b>24</b></div><div class="cap">highest today,<br>and at bedtime</div><div class="side"><b>3</b>skills used</div></div>`);
}

// G. Diary card week: three feelings and one urge 0 to 5 as tinted cells, skills as ticks.
const DIARY = [
  ['Sad', [2, 3, 4, 2, 1, 2, 1]],
  ['Anxious', [3, 3, 5, 3, 2, 1, 2]],
  ['Shame', [1, 2, 4, 2, 1, 0, 1]],
  ['Urge to hide', [2, 3, 5, 2, 1, 1, 0]],
];
const SKILLROW = [1, 1, 2, 1, 0, 1, 1];
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const diaryCard = () => tray(`${head('Diary card', 'Week of Dec 8, 0 to 5')}
  <div class="grid">
    <div class="gl"></div>${DAYS.map((d, i) => `<div class="gd${i === 2 ? ' on' : ''}">${d}</div>`).join('')}
    ${DIARY.map(([name, vals], r) => `<div class="gl${r === 3 ? ' sep' : ''}">${name}</div>${vals.map((v) => `<div class="gc${r === 3 ? ' sep' : ''}" style="background:${RAMP[v]};color:${v >= 4 ? '#fff' : INK}">${v}</div>`).join('')}`).join('')}
    <div class="gl sep">Skills used</div>${SKILLROW.map((n) => `<div class="gc sep tick">${n ? '<span>✓</span>'.repeat(n) : '<span class="no">·</span>'}</div>`).join('')}
  </div>
  <div class="cheer"><div><b>Wednesday was your hardest day.</b><span>You still used 2 skills. Sleep that night: 5h.</span></div></div>`);

// H. Mood links: what moved her average day up or down, two hues and a neutral zero line.
const LINKS = [
  ['Slept 7 hours or more', 1.6], ['Used a skill', 1.1], ['Saw someone in person', 0.9],
  ['Skipped breakfast', -0.7], ['Phone in bed after 11pm', -1.3],
];
const linksCard = () => tray(`${head('What moves my mood', '60 days of check-ins')}
  <div class="links">${LINKS.map(([t, v]) => `
    <div class="lk"><span>${t}</span><div class="lb"><i style="${v > 0 ? `left:50%;width:${v * 28}%;background:${RAMP[5]}` : `right:50%;width:${-v * 28}%;background:#a99fd6`}"></i></div><b class="${v > 0 ? 'up' : 'dn'}">${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}</b></div>`).join('')}
  </div>
  <div class="legend"><span>points on a 1 to 10 mood day, compared to days without it</span></div>`);

// Slides.
let n = 0;
const photo = (src, dim, body, pos = '50% 50%') => `<div class="slide" id="s${++n}"><img class="bg" style="object-position:${pos}" src="${src}"><div class="dim" style="opacity:${dim}"></div>${body}</div>`;
const grain = (k) => `<svg class="grain" width="1080" height="1920"><filter id="n${k}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${k}"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .22  0 0 0 .5 0"/></filter><rect width="100%" height="100%" filter="url(#n${k})"/></svg>`;
const cream = (body) => `<div class="slide cream" id="s${++n}"><div class="mesh"></div>${body}${grain(n)}</div>`;
const card = (html, top, scale, left = 60) => `<div class="cardwrap" style="left:${left}px; top:${top}px; transform:scale(${scale})">${html}</div>`;
const paras = (ps) => ps.map((p) => `<p>${p}</p>`).join('');
const ink = (ps, top, cls = '') => `<div class="vn ink ${cls}" style="top:${top}px">${paras(ps)}</div>`;
const move = (h, when, body, why, top = 46) => `<div class="vn" style="top:${top}%"><p>${h}</p><p class="when">${when}</p>${paras(body)}<p class="why">${why}</p></div>`;
const plan = (title, items, foot) => cream(`<div class="plan"><div class="ptitle">${title}</div>${items.map(([w, t]) => `<div class="pitem"><i></i><div><b>${w}</b>${t}</div></div>`).join('')}<div class="pfoot">${foot}</div></div>`);
const serifHook = (lines, big, teaser) => `<div class="big soft" style="top:178px">${lines.map((l) => `<div class="l1">${l}</div>`).join('')}${big ? `<div class="l2">${big}</div>` : ''}</div>${teaser ? `<div class="scrim" style="left:150px; top:1290px; width:780px; height:130px"></div><div class="teaser soft" style="top:1290px">${teaser}</div>` : ''}`;
const ttHook = (ps, top) => `<div class="vn tt" style="top:${top}px">${paras(ps)}</div>`;

const V = [];
V.push(['E &middot; skill ranking (7 slides)', [
  photo(`${IMG}Images/her-moments/4c93d8bc9534de6ea262e7438c2e84ce.jpg`, .3, serifHook(['i rated every dbt skill', 'i tried for 60 days'], '', '(the last one hurt to see)')),
  cream(card(skillCard(), 150, .86) + ink(['i tap &ldquo;did it help?&rdquo; after every skill.', 'here&rsquo;s the top 3 and how i do them &rarr;'], 1235)),
  photo(`${IMG}Images/e3047236e8f05f91b83404499a952f32.jpg`, .45, move('1) push a wall', 'when: jaw tight, can&rsquo;t sit still',
    ['both hands on the wall. push as hard as i can, count to 20. let go.', 'did it in a uni bathroom once. no regrets.'],
    'why: tensing hard then letting go<br>can help your body drop the tension')),
  photo(`${IMG}Images/032005aa15096ce3cfb109fc8cdb5f7a.jpg`, .5, move('2) the tiny opposite', 'when: the urge says hide all day',
    ['it says stay in bed, so i sit up and open the curtain.', 'just that. bed is allowed after.'],
    'why: acting against the urge can<br>shrink it a bit. dbt calls it opposite action')),
  photo(`${IMG}Images/18a6602e0fcc4502a120e66d307019c0.jpg`, .45, move('3) name it out loud', 'when: my brain says &ldquo;nothing worked&rdquo;',
    ['&ldquo;this is a dip. not day one.&rdquo;', 'out loud. to my plant, usually.'],
    'why: putting a feeling into words<br>can turn its volume down a bit')),
  photo(`${IMG}Images/6b5987884a886b0daba440573d6c65c9.jpg`, .55, `<div class="vn" style="top:46%"><p>and the one i did the most</p><p class="when">scrolling until it passes</p><p>2 of 10. it never passed.<br>i just got tired and sadder.</p><p class="why">i still do it sometimes. now i set a<br>5 minute timer, then push a wall</p></div>`),
  plan('my top 3, in order', [['body tense, can&rsquo;t sit still', 'push a wall for 20 seconds, let go'], ['urge to hide', 'one tiny opposite, like the curtain'], ['&ldquo;nothing worked&rdquo;', 'say out loud: this is a dip'], ['after every skill', 'note if it helped, yes or no']], 'screenshot this for your next bad day'),
]]);

V.push(['F &middot; tension day, chart is the hook (5 slides)', [
  cream(ink(['a bad day with bpd,<br>hour by hour'], 172, 'hookink') + card(dayCard(), 340, .86) + ink(['every dip in the line is a skill.', 'here&rsquo;s what i did at each spike &rarr;'], 1270)),
  photo(`${IMG}Images/7f98c4ca3aa788996c451bc0935633a6.jpg`, .5, move('10am, at an 82', 'when: one email and my chest went tight',
    ['i pushed the wall in the hallway. 20 seconds, twice.', 'it went down to 64 in about ten minutes.'],
    'why: tensing then letting go can<br>pull your body out of alarm a bit')),
  photo(`${IMG}Images/journaling/7d99aca16779ff536e2fcf95767b209c.jpg`, .5, move('3pm, at a 74', 'when: the &ldquo;everyone is annoyed with me&rdquo; spiral',
    ['i named it out loud. &ldquo;this is a feeling. i have no facts.&rdquo;', 'then i wrote down what actually happened. two lines.'],
    'why: check the facts can pull<br>feelings and facts apart')),
  photo(`${IMG}Images/her-moments/b18e227d7c212fb84f16fa0606f56f18.jpg`, .5, move('8:30pm, at a 66', 'when: tired, heavy, wanted to cancel tomorrow',
    ['the tiny opposite. i laid out clothes for tomorrow instead.', 'bedtime it was a 24.'],
    'why: one small action can make<br>the next morning feel lighter', 44)),
  plan('when it spikes', [['above 70, body tight', 'push a wall, 20 seconds, twice'], ['spiral starts', 'say it&rsquo;s a feeling, write the facts'], ['heavy at night', 'one tiny thing for tomorrow']], 'screenshot this for your next spike'),
]]);

V.push(['G &middot; diary card (7 slides)', [
  photo(`${IMG}Images/journaling/a0c6d1213caa7abcf56b7bdd5e339965.jpg`, .35, ttHook(['the dbt homework that<br>helped me the most', '(it takes 2 minutes a night)'], 300)),
  cream(card(diaryCard(), 150, .86) + ink(['my diary card this week.', 'yes, wednesday was rough. here&rsquo;s how to make one &rarr;'], 1000)),
  photo(`${IMG}Images/47e1b1178b1a88c2de3018b7ccbfb4f6.jpg`, .48, move('1) rate 3 feelings, 0 to 5', 'when: every night, same time',
    ['pick the 3 that show up most for you. mine: sad, anxious, shame.', 'a number, no essay.'],
    'why: a number from tonight is more<br>honest than memory next week')),
  photo(`${IMG}Images/1270c24de58b8ecaab37571d5be0e3b2.jpg`, .48, move('2) rate the urge, not what you did', 'when: an urge was there, acted on or not',
    ['urge to hide was a 5 on wednesday. i still went to class.', 'both count.'],
    'why: seeing urge and action apart<br>can show how much you held')),
  photo(`${IMG}Images/5ffec356cddda11aa31f2afc7e34b07e.jpg`, .45, move('3) tick every skill you tried', 'when: even if it didn&rsquo;t work',
    ['a tick for trying. the &ldquo;did it help&rdquo; part comes later.', 'some weeks the ticks are the only win.'],
    'why: you can only learn what helps<br>if you write down what you tried')),
  photo(`${IMG}Images/journaling/7d99aca16779ff536e2fcf95767b209c.jpg`, .5, move('4) sunday: look for one pattern', 'when: once a week, 5 minutes',
    ['mine: every high shame day came after less than 6 hours of sleep.', 'so sleep is my skill now, lol.'],
    'why: patterns often hide in single days<br>and show up in a week', 44)),
  plan('copy this for your own card', [['every night', 'rate 3 feelings, 0 to 5'], ['every night', 'rate your biggest urge, 0 to 5'], ['every night', 'tick each skill you tried'], ['every sunday', 'circle one pattern']], 'screenshot this and start tonight'),
]]);

V.push(['H &middot; what moves my mood (6 slides)', [
  photo(`${MIR}mirror_878905683507866300.jpg`, .14, serifHook(['i tracked my mood', 'for 60 days'], 'with bpd', 'here&rsquo;s what actually moves it<br>(not what i expected)'), '50% 6%'),
  cream(card(linksCard(), 170, .86) + ink(['sleep beat everything.', 'and my phone in bed was the worst thing on the list.'], 990)),
  photo(`${IMG}Images/sky-nature/3afae75b04c7b9781939859eb1d80c03.jpg`, .45, move('1) sleep was +1.6', 'what i changed:',
    ['alarm at 10:30pm that says &ldquo;start winding down&rdquo;.', 'lights low, same time every night. boring. works.'],
    'why: a fixed wind down can help<br>your body expect sleep')),
  photo(`${IMG}Images/c3d27c2207a283bc9e2797e02684dffc.jpg`, .5, move('2) phone in bed was &minus;1.3', 'what i changed:',
    ['phone charges on the desk now. old alarm clock by the bed.', 'the first 3 nights were weird. now it&rsquo;s fine.'],
    'why: late scrolling often keeps<br>the mind busy when it should slow down')),
  photo(`${IMG}Images/her-moments/3313113428643636f19a4236e76eba0e.jpg`, .48, move('3) seeing someone was +0.9', 'what i changed:',
    ['one in person thing a week, even 20 minutes.', 'coffee with my sister counts. so does the gym with a friend.'],
    'why: time with people can lift<br>a mood a bit, even when you don&rsquo;t want to go', 44)),
  plan('my 3 changes', [['10:30pm', 'wind down alarm, lights low'], ['bedtime', 'phone charges on the desk'], ['once a week', 'one thing with a person, 20 minutes']], 'screenshot this for your own 60 days'),
]]);

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Proof formats E to H (demo data)</title>
<style>
@font-face { font-family: 'TikTok Sans'; src: url('../../../client/assets/font/TikTok_Sans/static/TikTokSans-Medium.ttf'); font-weight: 500; }
@font-face { font-family: 'Explain Serif'; src: url('../../../client/assets/font/Playfair/PlayfairDisplay-Italic.ttf'); font-weight: 400 900; font-style: italic; }
@font-face { font-family: 'TikTok Native'; src: url('../../../client/assets/font/TikTok_Sans/static/TikTokSans_28pt-SemiBold.ttf'); font-weight: 600; }
@font-face { font-family: 'App Serif'; src: url('${F}PlayfairDisplay-Regular.ttf'); }
@font-face { font-family: 'App Sans'; src: url('${F}PlusJakartaSans-Medium.ttf'); font-weight: 500; }
@font-face { font-family: 'App Sans'; src: url('${F}PlusJakartaSans-SemiBold.ttf'); font-weight: 600; }
* { box-sizing: border-box; margin: 0; }
body { background: #222; padding: 24px; }
.col { display: flex; flex-direction: column; gap: 16px; } .row { display: flex; gap: 24px; }
.label { font: 600 40px 'App Sans', sans-serif; color: #eee; }
.slide { position: relative; width: 1080px; height: 1920px; overflow: hidden; flex: none; background: #f7ece5; }
.slide.cream { --m1: #f9cdb6; --m2: #f6dccb; }
.mesh { position: absolute; inset: 0; background: radial-gradient(900px 760px at 8% 4%, var(--m1), transparent 70%), radial-gradient(820px 900px at 100% 46%, var(--m2), transparent 68%), radial-gradient(900px 700px at 20% 100%, var(--m1), transparent 72%); opacity: .85; }
.grain { position: absolute; inset: 0; opacity: .16; mix-blend-mode: multiply; pointer-events: none; }
.slide > img.bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.dim { position: absolute; inset: 0; background: #000; }
.cardwrap { position: absolute; width: 1012px; transform-origin: 0 0; }
.tray { position: relative; padding: 14px; border-radius: 74px; background: rgba(255,255,255,.42); box-shadow: 0 0 0 1.5px rgba(255,255,255,.7), 0 60px 90px -50px rgba(150,86,70,.42), 0 18px 36px -24px rgba(150,86,70,.18); }
.plate { border-radius: 60px; background: #fffaf6; padding-bottom: 40px; box-shadow: inset 0 2px 0 rgba(255,255,255,.9), 0 0 0 1px rgba(170,120,100,.08); }
.plate svg { display: block; }
.head { display: flex; justify-content: space-between; align-items: flex-start; padding: 46px 46px 8px 54px; }
.title { font: 400 62px/1 'App Serif', serif; color: ${INK}; letter-spacing: -.8px; margin-top: 4px; }
.sub { font: 500 28px/1 'App Sans', sans-serif; color: ${MUTED}; margin-top: 16px; }
.mark { display: flex; align-items: center; gap: 12px; background: #fff; border-radius: 99px; padding: 9px 24px 9px 9px; box-shadow: 0 10px 24px -14px rgba(150,86,70,.5), 0 0 0 1px rgba(170,120,100,.1); }
.mark img { width: 50px; height: 50px; border-radius: 50%; } .mark span { font: 600 28px/1 'App Sans', sans-serif; color: ${INK}; }
.ax { font: 500 24px 'App Sans', sans-serif; fill: #b3a8ad; }
.pin { font: 600 26px 'App Sans', sans-serif; fill: #fff; }
.cheer { margin: 30px 46px 0; padding: 24px 30px; border-radius: 34px; background: #fdf0e9; }
.cheer b { display: block; font: 600 30px/1.2 'App Sans', sans-serif; color: ${INK}; }
.cheer span { display: block; font: 500 25px/1.35 'App Sans', sans-serif; color: #8d8490; margin-top: 6px; }
.foot { display: flex; align-items: center; gap: 26px; margin: 6px 54px 0; padding-top: 30px; border-top: 1.5px solid #f3e6df; }
.hero { display: flex; align-items: center; gap: 20px; }
.hero b { font: 400 104px/.9 'App Serif', serif; font-feature-settings: 'lnum'; color: ${INK}; letter-spacing: -2px; }
.hero i { width: 62px; height: 2.5px; background: ${INK}; opacity: .35; position: relative; top: 8px; }
.hero i::after { content: ''; position: absolute; right: -1px; top: -7px; width: 15px; height: 15px; border-top: 2.5px solid ${INK}; border-right: 2.5px solid ${INK}; transform: rotate(45deg); }
.cap { font: 500 27px/1.3 'App Sans', sans-serif; color: ${INK}; opacity: .78; }
.side { margin-left: auto; text-align: right; font: 500 24px/1.5 'App Sans', sans-serif; color: ${MUTED}; }
.side b { display: block; font: 600 40px/1.1 'App Sans', sans-serif; color: ${INK}; }
/* E */
.ranks { padding: 18px 46px 0 54px; }
.rank { display: flex; gap: 26px; padding: 22px 0; border-top: 1.5px solid #f3e6df; }
.rank:first-child { border-top: none; }
.rn { flex: none; width: 58px; height: 58px; border-radius: 50%; background: ${INK}; color: #fff; font: 400 34px/58px 'App Serif', serif; text-align: center; }
.rank.low .rn { background: #e9dfe4; color: ${MUTED}; }
.rb b { display: block; font: 600 34px/1.15 'App Sans', sans-serif; color: ${INK}; }
.rb > span { display: block; font: 500 25px/1.3 'App Sans', sans-serif; color: ${MUTED}; margin-top: 4px; }
.dots { display: flex; align-items: center; gap: 9px; margin-top: 14px; }
.dots i { width: 22px; height: 22px; border-radius: 50%; border: 3px solid #f1c7b5; }
.dots i.on { background: ${CORAL}; border-color: ${CORAL}; }
.rank.low .dots i.on { background: #b9adb6; border-color: #b9adb6; }
.dots em { font: 600 25px 'App Sans', sans-serif; font-style: normal; color: ${INK}; margin-left: 12px; }
/* G */
.grid { display: grid; grid-template-columns: 250px repeat(7, 1fr); gap: 10px; padding: 26px 46px 0 54px; align-items: center; }
.gl { font: 600 28px/1.1 'App Sans', sans-serif; color: ${INK}; }
.gd { font: 600 26px 'App Sans', sans-serif; color: ${MUTED}; text-align: center; padding-bottom: 6px; }
.gd.on { color: ${CORAL}; }
.gc { height: 72px; border-radius: 20px; display: flex; align-items: center; justify-content: center; font: 600 30px 'App Sans', sans-serif; }
.sep { margin-top: 14px; }
.gc.tick { background: #fff; box-shadow: inset 0 0 0 2px #f3e6df; color: ${CORAL}; font-size: 26px; gap: 2px; }
.gc.tick .no { color: #d3c7cc; }
/* H */
.links { padding: 26px 46px 6px 54px; }
.lk { display: grid; grid-template-columns: 1fr 300px 96px; align-items: center; gap: 22px; padding: 22px 0; border-top: 1.5px solid #f3e6df; }
.lk:first-child { border-top: none; }
.lk span { font: 600 31px/1.2 'App Sans', sans-serif; color: ${INK}; }
.lb { position: relative; height: 26px; }
.lb::before { content: ''; position: absolute; left: 50%; top: -10px; bottom: -10px; width: 2px; background: #e6d7cf; }
.lb i { position: absolute; top: 0; height: 26px; border-radius: 13px; }
.lk b { font: 400 46px/1 'App Serif', serif; text-align: right; font-feature-settings: 'lnum'; }
.lk b.up { color: #c94f2e; } .lk b.dn { color: #6f64ad; }
.legend { padding: 14px 54px 4px; font: 500 24px/1.3 'App Sans', sans-serif; color: #8d8490; }
/* text */
.soft { text-shadow: 0 3px 34px rgba(0,0,0,.34), 0 1px 7px rgba(0,0,0,.4); }
.big { position: absolute; left: 60px; right: 150px; text-align: center; font-family: 'Explain Serif', serif; font-style: italic; font-weight: 600; color: #f8f1e2; }
.big .l1 { font-size: 84px; line-height: 1.02; } .big .l2 { font-size: 168px; line-height: .98; }
.teaser { position: absolute; left: 60px; right: 150px; text-align: center; font: 500 46px/1.25 'TikTok Sans', sans-serif; color: #fff; }
.scrim { position: absolute; background: #000; filter: blur(60px); opacity: .28; }
.vn { position: absolute; left: 60px; right: 150px; top: 46%; transform: translateY(-50%); text-align: center; padding: 0 30px; font: 600 45px/1.21 'TikTok Native', sans-serif; color: #fff; text-shadow: 0 1px 3px rgba(0,0,0,.5), 0 0 26px rgba(0,0,0,.42); }
.vn p + p { margin-top: 1.21em; }
.vn.ink { color: #1d1b1a; text-shadow: none; transform: none; font-size: 43px; }
.vn.hookink { font-size: 58px; line-height: 1.15; }
.vn.tt { transform: none; font-size: 62px; line-height: 1.16; }
.vn.tt p + p { font-size: 44px; margin-top: .8em; }
.vn p.when { font-size: 37px; opacity: .88; margin-top: .5em; }
.vn p.why { font-size: 36px; opacity: .9; margin-top: 1.5em; }
.plan { position: absolute; left: 84px; top: 230px; width: 790px; padding: 64px 58px 54px; border-radius: 44px; background: #fffdf9; transform: rotate(-1.2deg); box-shadow: 0 50px 80px -46px rgba(150,86,70,.45), 0 0 0 1px rgba(170,120,100,.1); color: #1d1b1a; }
.ptitle { font: 600 60px/1.1 'TikTok Native', sans-serif; margin-bottom: 40px; }
.pitem { display: flex; gap: 26px; align-items: flex-start; padding: 26px 0; border-top: 2px dashed #ecdcd3; font: 600 38px/1.25 'TikTok Native', sans-serif; }
.pitem i { flex: none; width: 40px; height: 40px; border-radius: 50%; border: 4px solid ${CORAL}; margin-top: 2px; }
.pitem b { display: block; font: 600 30px/1.2 'TikTok Native', sans-serif; color: #c25a3a; margin-bottom: 8px; }
.pfoot { margin-top: 30px; font: 600 32px/1.2 'TikTok Native', sans-serif; color: #9a8a85; text-align: center; }
</style></head>
<body><div class="col">
${V.map(([t, slides]) => `<div class="label">${t}</div><div class="row">${slides.join('')}</div>`).join('\n')}
</div></body></html>
`;
fs.writeFileSync(path.join(dir, 'proof_formats.html'), html);
console.log(`proof_formats.html written: ${n} slides`);
