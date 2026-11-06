// The "FP quiz" template: a quiz file (src/quiz/*.json) becomes a short send-to-your-person quiz video.
// A hook card, five A-D question cards, an optional app-notification bonus card and an App Store end card.
// A meme cat reacts under every card and the sky goes from day to night, so time visibly passes.
// Silent: the post gets its sound in the TikTok app.
//
//   node src/quiz.mjs src/quiz/fp-quiz-pt1.json [out-dir]
// Without out-dir it builds into quiz/, a HyperFrames project that links to this project's assets.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { mascot } from "./mascots.mjs";
import { doodle } from "./doodles.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const Q = JSON.parse(fs.readFileSync(path.resolve(process.argv[2] || "src/quiz/fp-quiz-pt1.json"), "utf8"));
const OUT = process.argv[3] ? path.resolve(process.argv[3]) : path.join(ROOT, "quiz");
const APP = JSON.parse(fs.readFileSync(path.join(ROOT, "src/app.json"), "utf8"));
const r3 = (x) => Math.round(x * 1000) / 1000;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const C = { ink: "#2B2140", cream: "#FFF6E9", accent: "#D93A63", sub: "#8E8E93", blue: "#0A84FF" };
const probe = (args) => execFileSync("ffprobe", ["-v", "error", ...args]).toString().trim();
const catSize = (n) => probe(["-show_entries", "stream=width,height", "-of", "csv=p=0", path.join(ROOT, `assets/cats/${n}_poster.png`)]).split(",").map(Number);
const clipLen = (n) => Number(probe(["-show_entries", "format=duration", "-of", "csv=p=0", path.join(ROOT, `assets/cats/${n}.webm`)]));

// ---------- schedule ----------
// each card holds long enough to read the question and skim the options; a bit under full reading
// time on purpose, quizzes like this live on pauses and rewatches
const REVEAL = 1.8;
const words = (x) => x.split(/\s+/).filter(Boolean).length;
const cards = [
  { kind: "hook", dur: 2.6, cat: Q.hookCat, faces: Q.hookFaces },
  // a question with "lie" (two truths and a lie) holds REVEAL seconds longer and marks the answers at the end
  ...Q.questions.map((q) => ({ kind: "q", dur: Math.max(3.2, 0.6 + 0.25 * words(q.q) + 0.08 * words(q.a.join(" "))) + (q.lie != null ? REVEAL : 0), cat: q.cat, faces: q.faces, q })),
  // optional: an app-notification card before the end card
  ...(Q.bonus ? [{ kind: "bonus", dur: 3.6, cat: Q.bonus.cat }] : []),
  { kind: "end", dur: 3.8, cat: Q.end.cat, faces: Q.end.faces },
];
let t = 0;
for (const c of cards) { c.start = r3(t); t += c.dur; c.dur = r3(c.dur); }
const D = r3(t);

// ---------- markup ----------
const CAT_H = 600;
// "mascot": "bunny" puts our own pair (her left, him right) on the hill instead of a meme cat clip;
// each card then gives them a face pair: "faces": [her, him]
// "style": "notebook" (the default since 2026-11-06) draws the quiz on a spiral notebook page in blue
// ballpoint: handwritten text, checkbox answers and two doodles that react (her on the left, her
// person on the right: "partner": "her" for a girl, "him" for a boy). It reuses the deadpan layout.
const NOTEBOOK = Q.style === "notebook";
const MASCOT = NOTEBOOK ? "doodle" : Q.mascot || null;
// "style": "deadpan" swaps the bright cozy look for a muted night: grain, big lowercase Inter, frosted options
const DEADPAN = Q.style === "deadpan" || NOTEBOOK;
const ROTATE = [["smug", "shock"], ["side", "happy"], ["shock", "hearts"], ["hearts", "side"], ["hearts", "hearts"]];
const facesOf = (c, k) => c.faces || (c.kind === "end" ? ["happy", "happy"] : c.kind === "hook" ? ["smug", "shock"] : ROTATE[k % ROTATE.length]);
const catEl = (c, i) => {
  if (MASCOT) {
    const [f, m] = facesOf(c, i);
    const heart = (k) => `<svg class="fh" id="fh${i}-${k}" width="66" height="60" viewBox="-24 -22 48 44"><path d="M0 16 C-6 9 -20 4 -20 -6 C-20 -15 -8 -19 0 -10 C8 -19 20 -15 20 -6 C20 4 6 9 0 16 Z" fill="${NOTEBOOK ? "none" : "rgba(232,130,107,.35)"}" stroke="${NOTEBOOK ? "#E57AA6" : "#E8826B"}" stroke-width="4" stroke-linejoin="round"/></svg>`;
    if (NOTEBOOK) return `<div id="cat${i}" class="pair">${[0, 1, 2].map(heart).join("")}<div class="m">${doodle({ who: "me", face: f })}</div><div class="m">${doodle({ who: Q.partner === "him" ? "boy" : "girl", face: m })}</div></div>`;
    return `<div id="cat${i}" class="pair">${DEADPAN ? [0, 1, 2].map(heart).join("") : ""}<div class="m">${mascot({ species: MASCOT, gender: "f", face: f, size: DEADPAN ? 400 : 440, style: Q.style })}</div><div class="m">${mascot({ species: MASCOT, gender: "m", face: m, size: DEADPAN ? 400 : 440, style: Q.style })}</div></div>`;
  }
  const [w, h] = catSize(c.cat);
  const cw = Math.round((CAT_H * w) / h);
  const len = Math.min(clipLen(c.cat), c.dur);
  return `<div id="cat${i}" class="cat" style="width:${cw}px;margin-left:${-cw / 2}px">
    <video id="v${i}" class="clip" src="assets/cats/${c.cat}.webm" data-start="${c.start}" data-duration="${r3(len)}" muted playsinline></video></div>`;
};
const bubble = (id, text, big) => `<div id="${id}" class="bub${big ? " big" : ""}">${esc(text)}</div>`;
const cardEl = (c, i) => {
  let inner = "";
  if (c.kind === "hook" && NOTEBOOK) {
    // "bpd edition" leaves the hook and the sub line and gets its own red-pen stamp, circled by hand
    const hook = Q.hook.replace(/\s*[:·-]?\s*bpd edition\s*$/i, "");
    const sub = Q.sub.replace(/\s*·?\s*bpd edition\s*·?\s*/i, " ").trim();
    inner = `${bubble(`b${i}`, hook, true)}<div id="ed${i}" class="ed">bpd edition${CIRCLE}</div>${sub ? `<div id="s${i}" class="sub">${esc(sub)}</div>` : ""}`;
  } else if (c.kind === "hook") {
    inner = `${bubble(`b${i}`, Q.hook, true)}<div id="s${i}" class="sub">${esc(Q.sub)}</div>`;
  } else if (c.kind === "q") {
    const stamp = (k) => c.q.lie == null ? "" : k === c.q.lie ? `<i id="t${i}-${k}" class="stamp lie">lie</i>` : `<i id="t${i}-${k}" class="stamp tru">true</i>`;
    // "hl": one word of the question gets a yellow highlighter stroke (notebook look)
    let qh = esc(c.q.q);
    if (NOTEBOOK && c.q.hl) {
      const w = esc(c.q.hl).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      qh = qh.replace(new RegExp(`(^|[^a-z'])(${w})(?![a-z])`, "i"), `$1<span class="hl">$2</span>`);
    }
    inner = `<div id="chip${i}" class="chip">${esc(c.q.chip || Q.chip)}</div><div id="b${i}" class="bub">${qh}</div>
      <div class="opts${c.q.a.length === 2 ? " two" : ""}">${c.q.a.map((a, k) => `<div id="o${i}-${k}" class="opt"><b>${"ABCD"[k]}</b><span>${esc(a)}</span>${stamp(k)}</div>`).join("")}</div>`;
  } else if (c.kind === "bonus") {
    inner = `<div id="chip${i}" class="chip">bonus</div>
      <div id="n${i}" class="note"><img src="assets/cats/${APP.icon}"><div class="nt"><div class="nh"><span>${esc(Q.bonus.title)}</span><i>now</i></div><div class="nb">${esc(Q.bonus.body)}</div></div></div>
      <div id="s${i}" class="sub">${esc(Q.bonus.sub)}</div>`;
  } else {
    const full = Math.floor(APP.rating), part = APP.rating - full;
    const stars = Array.from({ length: 5 }, (_, k) => {
      const f = k < full ? 1 : k === full ? part : 0;
      return `<svg width="30" height="30" viewBox="0 0 24 24"><defs><linearGradient id="st${k}"><stop offset="${f}" stop-color="#8E8E93"/><stop offset="${f}" stop-color="#D1D1D6"/></linearGradient></defs><path d="M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8 5.7 21.4l1.5-7.1L1.8 9.4 9 8.6z" fill="url(#st${k})"/></svg>`;
    }).join("");
    inner = `${bubble(`b${i}`, Q.end.line, true)}<div id="s${i}" class="sub">${esc(APP.free)}</div>
      <div id="app${i}" class="app"><div class="q"><svg width="34" height="34" viewBox="0 0 40 40"><circle cx="16" cy="16" r="11" fill="none" stroke="#8E8E93" stroke-width="4"/><path d="M25 25 L35 35" stroke="#8E8E93" stroke-width="4" stroke-linecap="round"/></svg><span id="aq${i}"></span><i class="caret"></i></div>
        <div id="res${i}" class="res"><img src="assets/cats/${APP.icon}"><div><div class="an">${esc(APP.name)}</div><div class="a2">${esc(APP.line2)}</div><div class="ast">${stars}<span>${APP.count}</span></div></div><div id="get${i}" class="get">GET</div></div></div>`;
  }
  return `<div id="card${i}" class="card${c.kind === "end" ? " endc" : ""}">${inner}</div>`;
};

// deterministic star field for the night sky
const stars = Array.from({ length: 34 }, (_, k) => {
  const x = (k * 317) % 1040 + 20, y = (k * 193) % 760 + 30, s = 4 + (k % 3) * 3;
  return `<i style="left:${x}px;top:${y}px;width:${s}px;height:${s}px"></i>`;
}).join("");
const cloud = (id, x, y, s) => `<svg id="${id}" class="cloud" style="left:${x}px;top:${y}px" width="${300 * s}" height="${120 * s}" viewBox="0 0 300 120"><path d="M40 110 C0 110 0 60 40 60 C40 20 100 10 120 45 C140 0 220 5 225 55 C270 50 300 110 255 110 Z" fill="#fff"/></svg>`;

const plan = cards.map((c, i) => ({ i, kind: c.kind, start: c.start, dur: c.dur, opts: c.q ? c.q.a.length : 0, lie: c.q?.lie ?? null,
  // hearts float up when either of them has heart eyes, and on the end card
  love: !!MASCOT && !(NOTEBOOK && c.kind === "end") && (facesOf(c, i).includes("hearts") || (c.kind === "end" && !NOTEBOOK)), end: c.kind === "end" }));
const FONT = `@font-face{font-family:'Fredoka';src:url('assets/fonts/Fredoka.ttf') format('truetype');font-weight:300 700}
@font-face{font-family:'Kalam';src:url('assets/fonts/Kalam-Bold.ttf') format('truetype');font-weight:700}
@font-face{font-family:'Gloria';src:url('assets/fonts/GloriaHallelujah.ttf') format('truetype');font-weight:400}
@font-face{font-family:'Inter';src:url('assets/fonts/Inter.ttf') format('truetype');font-weight:300 900}`;

const DEADPAN_CSS = `
#root{font-family:Inter,sans-serif;background:#17161F}
#day,#dusk,.cloud,#hill,#hilldark,#shadow{display:none}
#night{opacity:1;background:radial-gradient(90% 34% at 50% 100%,rgba(232,130,107,.26),rgba(232,130,107,0) 70%),radial-gradient(70% 40% at 50% 82%,rgba(190,120,170,.16),rgba(0,0,0,0) 70%),radial-gradient(120% 70% at 70% 8%,#3E3656 0%,#27223A 45%,#1A1720 100%)}
#stars{opacity:.45}#stars i{background:#E9DFC9}
#moon{opacity:.9;right:150px;top:150px;width:90px;height:90px;box-shadow:-22px 10px 0 0 #E9DFC9}
#ground{position:absolute;left:-40px;right:-40px;bottom:-120px;height:420px;border-radius:50% 50% 0 0;background:#221E2C;border-top:2px solid #3E3448}
#grain{position:absolute;inset:0;opacity:.09;mix-blend-mode:overlay;z-index:5}
.pair{bottom:110px;gap:0}
.pair .m:first-of-type{margin-right:-18px}.pair .m:last-of-type{margin-left:-18px}
.fh{position:absolute;left:50%;bottom:360px;opacity:0;z-index:2}
#fh0-0,.fh[id$="-0"]{margin-left:-60px}.fh[id$="-1"]{margin-left:-14px}.fh[id$="-2"]{margin-left:30px}
.eyes{transform-box:fill-box;transform-origin:50% 50%}
.chip{left:96px;top:250px;transform:none;background:none;border:0;border-radius:0;padding:0;font:500 32px/1 Inter;color:#A8A2B8;letter-spacing:.04em}
.bub{left:96px;right:110px;top:306px;background:none;border:0;border-radius:0;box-shadow:none;padding:0;text-align:left;font:700 72px/1.08 Inter;letter-spacing:-.03em;color:#F3EEE6}
.bub::after{display:none}
.bub.big{top:400px;font-size:96px;padding:0;letter-spacing:-.035em}
.sub,#card0 .sub{transform-origin:0 50%;left:96px;right:96px;text-align:left;font:500 40px Inter;color:#A8A2B8;-webkit-text-stroke:0}
.opts{left:96px;right:96px;gap:18px}
.opts.two .opt{padding:34px 28px;font-size:48px}
.opt{gap:26px;padding:24px 30px;border-radius:22px;background:rgba(243,238,230,.07);border:1.5px solid rgba(243,238,230,.16);font:500 44px/1.2 Inter;letter-spacing:-.01em;color:#EDE7DD}
.opt b{width:54px;height:54px;border-radius:14px;border:0;background:#E8826B;color:#17161F;font:700 30px/1 Inter;text-transform:lowercase}
.stamp{font:700 30px/1 Inter;border:0;border-radius:10px;padding:10px 18px;right:-20px;top:-22px;transform:rotate(4deg)}
.stamp.tru{background:#3E8E6B}
.endc .bub.big{top:300px;font-size:84px}
.app{left:96px;right:96px;box-shadow:0 20px 50px rgba(0,0,0,.45)}
`;
// "bg" (deadpan only): "sky" (default since 2026-11-06, the calm meadow), "night" (the old look),
// "paper" or "butter". The type, layout and grain stay deadpan; the bright looks swap the sky and
// the ground and flip the text to warm ink.
const BG = NOTEBOOK ? "notebook" : DEADPAN ? (Q.bg || "sky") : "night";
const LIGHT_TEXT = `
#stars{display:none}
.chip{color:#8C7F70}
.bub{color:#2A2520}
.sub,#card0 .sub{color:#8C7F70}
.opt{background:rgba(255,255,255,.62);border:1.5px solid rgba(42,37,32,.10);color:#2A2520;box-shadow:0 6px 18px rgba(120,90,50,.08)}
.opt b{background:#E8826B;color:#fff}
#grain{opacity:.16}
.app{box-shadow:0 18px 44px rgba(120,90,50,.18)}`;
const BG_CSS = {
  night: "",
  // warm paper: off-white with a soft coral sun and a sand dune
  paper: `${LIGHT_TEXT}
#night{background:radial-gradient(60% 30% at 50% 100%,rgba(232,130,107,.14),rgba(232,130,107,0) 70%),radial-gradient(120% 70% at 25% 0%,#FFFDF8 0%,#F7F0E4 55%,#EFE5D3 100%)}
#moon{opacity:1;right:140px;top:150px;width:120px;height:120px;background:#F6C3AE;box-shadow:none}
#ground{background:#E7DAC4;border-top:2px solid #D8C7AB}`,
  // daytime meadow: blue sky, a turning sun, drifting clouds, birds passing, back hills, and
  // flowers, grass and a butterfly on the front hill (the scene markup is SKY_BACK / SKY_FRONT)
  sky: `${LIGHT_TEXT}
#night{background:linear-gradient(180deg,#9FD0F2 0%,#C9E5F6 42%,#EEF5EC 78%,#F7F0E1 100%)}
#moon,#stars{display:none}
#ground{background:#A9D48A;border-top:0;bottom:-150px;height:470px}
#sun{position:absolute;right:70px;top:70px;width:260px;height:260px}
#sun .core{position:absolute;inset:70px;border-radius:50%;background:#FFD66B;box-shadow:0 0 0 16px rgba(255,214,107,.28),0 0 70px 30px rgba(255,214,107,.35)}
#rays{position:absolute;inset:0}
.sk{position:absolute;opacity:.96}
#farhills{position:absolute;left:-60px;right:-60px;bottom:120px;height:420px}
.birds{position:absolute;left:0;top:0}
.bw{transform-box:fill-box;transform-origin:50% 100%}
.fl{position:absolute;transform-origin:50% 100%}
.tuft{position:absolute;transform-origin:50% 100%}
#bf{position:absolute;left:0;top:0;width:150px;height:120px}
#bf .wl,#bf .wr{transform-box:fill-box}
#bf .wl{transform-origin:100% 50%}#bf .wr{transform-origin:0% 50%}`,
  // notebook: a lined spiral-notebook page on a desk, blue ballpoint, yellow highlighter (NB_BACK)
  notebook: `
#root{font-family:'Kalam',cursive;background:#DCD6CC}
#night,#stars,#moon,#ground,#grain{display:none}
#page{position:absolute;left:28px;right:28px;top:120px;bottom:-20px;border-radius:6px;box-shadow:0 10px 30px rgba(60,40,20,.18);background:linear-gradient(90deg,rgba(0,0,0,0) 104px,#F2A0A0 104px,#F2A0A0 107px,rgba(0,0,0,0) 107px),repeating-linear-gradient(#FCFCF7 0 66px,#BCD5EA 66px 68px);background-color:#FCFCF7}
.ring{position:absolute;top:76px;width:26px;height:90px;border-radius:14px;border:6px solid #9A9AA4;border-bottom-color:rgba(0,0,0,0)}
.rh{position:absolute;top:150px;width:22px;height:22px;border-radius:50%;background:#C9C3B8}
#nbdeco{position:absolute;left:0;top:0}
.lab{position:absolute;font:400 36px 'Gloria';color:#8C8C9A}
.chip{left:170px;top:236px;font:400 32px/1 'Gloria';letter-spacing:0;color:#8C8C9A}
.bub{left:170px;right:90px;top:300px;font:700 74px/1.08 'Kalam';letter-spacing:0;color:#24317A}
.bub.big{top:380px;font-size:96px;letter-spacing:0}
.endc .bub.big{top:300px;font-size:84px}
.hl{background:linear-gradient(rgba(0,0,0,0) 22%,#FFE45C 22%,#FFE45C 88%,rgba(0,0,0,0) 88%);padding:0 6px;margin:0 -6px;border-radius:6px}
.sub,#card0 .sub{left:170px;right:90px;font:400 42px 'Gloria';color:#8C8C9A}
.opts{left:170px;right:90px;gap:12px}
.opt,.opts.two .opt{background:none;border:0;border-radius:0;box-shadow:none;padding:2px 0;gap:24px;font:400 46px/1.3 'Gloria';color:#24317A}
.opts.two .opt{flex-direction:row;justify-content:flex-start;text-align:left;font-size:50px}
.opt b{width:60px;height:60px;border-radius:4px 9px 5px 8px;border:5px solid #24317A;background:none;color:#24317A;font:400 30px/1 'Gloria';text-transform:lowercase}
.stamp{position:static;flex:none;margin-left:6px;background:none;border:4px solid currentColor;border-radius:50%;padding:8px 18px;font:400 32px/1 'Gloria';transform:rotate(-6deg)}
.stamp.lie,.stamp.tru{background:none}.stamp.lie{color:#D2372E}.stamp.tru{color:#2E8B57}
.note,.app{box-shadow:0 14px 34px rgba(60,40,20,.18)}
.pair{bottom:96px;gap:100px}
.pair .m:first-of-type,.pair .m:last-of-type{margin:0}
.fh{bottom:700px}
.ed{position:absolute;left:150px;display:inline-block;padding:20px 40px;font:400 88px/1 'Gloria';color:#D2372E;transform:rotate(-3deg);transform-origin:0 50%}
.ed svg{position:absolute;left:-6px;top:-4px;width:calc(100% + 12px);height:calc(100% + 8px);overflow:visible}
#edtag{position:absolute;right:70px;top:196px;padding:12px 24px;font:400 44px/1 'Gloria';color:#D2372E;transform:rotate(4deg);opacity:0}
#edtag svg{position:absolute;left:-4px;top:-3px;width:calc(100% + 8px);height:calc(100% + 6px);overflow:visible}`,
  // butter: warm yellow with a faint dot grid and a peach ground
  butter: `${LIGHT_TEXT}
#night{background:radial-gradient(circle,rgba(42,37,32,.07) 3px,rgba(0,0,0,0) 3.5px) 0 0/48px 48px,linear-gradient(180deg,#FFF4CF 0%,#FCE6A9 100%)}
#moon{display:none}
#ground{background:#F5C6A2;border-top:2px solid #EAAE85}`,
}[BG] ?? "";
const SKY = BG === "sky";
// the meadow scene: behind the ground (sun, clouds, birds, back hills) and on it (flowers, grass, butterfly)
const rays = Array.from({ length: 12 }, (_, k) => `<rect x="126" y="6" width="8" height="40" rx="4" fill="#FFD66B" opacity=".75" transform="rotate(${k * 30} 130 130)"/>`).join("");
const skyCloud = (id, x, y, s, o = 1) => `<svg id="${id}" class="sk" style="left:${x}px;top:${y}px;opacity:${o}" width="${300 * s}" height="${120 * s}" viewBox="0 0 300 120"><path d="M40 110 C0 110 0 60 40 60 C40 20 100 10 120 45 C140 0 220 5 225 55 C270 50 300 110 255 110 Z" fill="#fff"/></svg>`;
const birds = (id, y, s) => `<svg id="${id}" class="birds" style="top:${y}px" width="${190 * s}" height="${70 * s}" viewBox="0 0 190 70">${[[10, 30], [70, 10], [120, 40]].map(([x, yy]) => `<g transform="translate(${x} ${yy})"><path class="bw" d="M0 14 Q12 0 24 12" fill="none" stroke="#4A5A6A" stroke-width="5" stroke-linecap="round"/><path class="bw" d="M24 12 Q36 0 48 14" fill="none" stroke="#4A5A6A" stroke-width="5" stroke-linecap="round"/></g>`).join("")}</svg>`;
const daisy = (k, x, b, s, petal) => `<svg id="fl${k}" class="fl" style="left:${x}px;bottom:${b}px" width="${60 * s}" height="${120 * s}" viewBox="0 0 60 120"><path d="M30 120 Q26 80 30 46" stroke="#5E9E4A" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M29 92 Q14 84 12 72 Q26 74 29 86" fill="#6DB257"/>${Array.from({ length: 8 }, (_, j) => `<ellipse cx="30" cy="22" rx="7" ry="15" fill="${petal}" transform="rotate(${j * 45} 30 34)"/>`).join("")}<circle cx="30" cy="34" r="9" fill="#FFC94D"/></svg>`;
const tuft = (k, x, b, s) => `<svg id="tf${k}" class="tuft" style="left:${x}px;bottom:${b}px" width="${70 * s}" height="${50 * s}" viewBox="0 0 70 50"><path d="M10 50 Q14 24 6 6 M26 50 Q26 20 34 2 M40 50 Q44 26 58 12 M52 50 Q56 34 66 28" stroke="#79B95F" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;
const SKY_BACK = SKY ? `<div id="sun"><svg id="rays" viewBox="0 0 260 260">${rays}</svg><div class="core"></div></div>
${skyCloud("sk1", 40, 110, 1.0)}${skyCloud("sk2", 470, 40, 0.55, 0.9)}${skyCloud("sk3", -120, 1060, 0.85, 0.85)}${skyCloud("sk4", 720, 1180, 0.6, 0.8)}
${birds("bd1", 1010, 1.8)}
<svg id="farhills" viewBox="0 0 1200 420" preserveAspectRatio="none"><path d="M0 170 C180 90 330 110 470 150 C640 200 760 80 940 110 C1060 130 1130 160 1200 150 L1200 420 L0 420 Z" fill="#CBE6B4"/><path d="M0 260 C220 200 420 230 600 240 C820 250 980 190 1200 230 L1200 420 L0 420 Z" fill="#B8DC9C"/></svg>` : "";
const SKY_FRONT = SKY ? `${daisy(0, 40, 150, 1.1, "#fff")}${daisy(1, 150, 100, 0.85, "#FFB7C9")}${daisy(2, 880, 140, 1.0, "#fff")}${daisy(3, 975, 90, 0.8, "#FFB7C9")}
${tuft(0, 90, 60, 1)}${tuft(3, 930, 40, 1)}${tuft(4, 520, 20, 0.9)}
<svg id="bf" viewBox="0 0 70 56"><path class="wl" d="M35 28 C20 4 2 6 4 22 C6 36 24 38 35 30 Z M35 30 C22 36 12 50 22 52 C30 54 34 42 35 32 Z" fill="#FF9DB5" stroke="#2B2140" stroke-width="3" stroke-linejoin="round"/><path class="wr" d="M35 28 C50 4 68 6 66 22 C64 36 46 38 35 30 Z M35 30 C48 36 58 50 48 52 C40 54 36 42 35 32 Z" fill="#FF9DB5" stroke="#2B2140" stroke-width="3" stroke-linejoin="round"/><path d="M35 18 L35 44" stroke="#2B2140" stroke-width="4" stroke-linecap="round"/></svg>` : "";
// the hand-drawn red loop around "bpd edition" (the big stamp on the hook card and the small one after it)
const CIRCLE = `<svg viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M60 3 C88 2 99 12 98 21 C97 33 74 38 50 38 C22 38 2 32 2 20 C2 9 24 3 52 3 C62 3 70 5 74 8" fill="none" stroke="#D2372E" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke-width:5px"/></svg>`;
// the notebook page: desk, page, spiral rings, margin doodles, "me" / "her" labels with arrows, and the
// line-boil filter the doodles share (its seed steps on twos so the ink lines shimmer like hand animation)
const NB_BACK = NOTEBOOK ? `<div id="page"></div>
${Array.from({ length: 14 }, (_, k) => `<div class="ring" style="left:${70 + k * 68}px"></div><div class="rh" style="left:${72 + k * 68}px"></div>`).join("")}
<svg id="nbdeco" width="1080" height="1920" viewBox="0 0 1080 1920" fill="none" stroke-linecap="round" stroke-linejoin="round">
<filter id="boil" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence id="boilT" type="fractalNoise" baseFrequency=".035" numOctaves="1" seed="1" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5"/></filter>
<path d="M150 1590 c20 -40 50 -60 80 -64 M228 1526 l-20 -2 M228 1526 l-8 18" stroke="#8C8C9A" stroke-width="4"/>
<path d="M930 1590 c-20 -40 -40 -60 -66 -66 M864 1524 l20 -4 M864 1524 l6 18" stroke="#8C8C9A" stroke-width="4"/>
<path d="M70 1270 l8 18 l20 2 l-15 12 l5 20 l-18 -10 l-18 10 l5 -20 l-15 -12 l20 -2z" stroke="#E57AA6" stroke-width="4"/>
<path d="M972 1180 c-20 -30 -60 -6 -40 20 l40 36 l40 -36 c20 -26 -20 -50 -40 -20z" stroke="#E57AA6" stroke-width="4"/>
</svg>
<div id="edtag">bpd edition${CIRCLE}</div>
<div class="lab" style="left:120px;top:1610px">me</div><div class="lab" style="left:880px;top:1610px">${Q.partner === "him" ? "him" : "her"}</div>` : "";
fs.mkdirSync(path.join(OUT, "compositions"), { recursive: true });
fs.writeFileSync(path.join(OUT, "compositions/quiz.html"), `<template>
<style>${FONT}
#root{position:absolute;inset:0;overflow:hidden;font-family:'Fredoka',sans-serif;background:#8EC5FF}
.sky{position:absolute;inset:0}
#day{background:linear-gradient(180deg,#7DB9FF 0%,#B9DCFF 55%,#FFE6C4 100%)}
#dusk{background:linear-gradient(180deg,#6F73D6 0%,#C88BC9 50%,#FFB48A 100%);opacity:0}
#night{background:linear-gradient(180deg,#141A45 0%,#2E2A6E 55%,#5B4A9A 100%);opacity:0}
#stars{position:absolute;inset:0;opacity:0}
#stars i{position:absolute;border-radius:50%;background:#FFF6D8}
#moon{position:absolute;right:120px;top:140px;width:130px;height:130px;border-radius:50%;box-shadow:-34px 14px 0 0 #FFF1B8;opacity:0}
.cloud{position:absolute;opacity:.9}
#hill{position:absolute;left:-60px;right:-60px;bottom:-40px;height:420px}
#hilldark{position:absolute;left:-60px;right:-60px;bottom:-40px;height:420px;opacity:0}
.cat{position:absolute;left:50%;bottom:150px;height:${CAT_H}px;opacity:0}
.cat video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:50% 100%}
#shadow{position:absolute;left:50%;bottom:118px;width:420px;height:70px;margin-left:-210px;border-radius:50%;background:rgba(43,33,64,.18)${MASCOT ? ";display:none" : ""}}
.pair{position:absolute;left:0;right:0;bottom:70px;display:flex;justify-content:center;gap:0;opacity:0}
.pair .m{transform-origin:50% 92%}
.card{position:absolute;left:0;right:0;top:0;height:1200px;opacity:0}
.chip{position:absolute;left:50%;top:190px;transform:translateX(-50%);background:${C.cream};border:5px solid ${C.ink};border-radius:22px;padding:10px 34px;font:600 36px/1 'Fredoka';color:${C.ink};white-space:nowrap}
.bub{position:absolute;left:90px;right:90px;top:300px;background:#fff;border:6px solid ${C.ink};border-radius:52px;padding:40px 44px 44px;text-align:center;font:600 64px/1.12 'Fredoka';color:${C.ink};text-wrap:balance;box-shadow:0 12px 0 rgba(43,33,64,.16)}
.bub::after{content:"";position:absolute;left:50%;bottom:-34px;width:52px;height:52px;margin-left:-26px;background:#fff;border-right:6px solid ${C.ink};border-bottom:6px solid ${C.ink};transform:rotate(45deg);border-bottom-right-radius:10px}
.bub.big{top:420px;font-size:80px;padding:50px 50px 56px}
.sub{position:absolute;left:0;right:0;top:820px;text-align:center;font:600 44px 'Fredoka';color:#fff;-webkit-text-stroke:10px ${C.ink};paint-order:stroke fill}
.opts{position:absolute;left:120px;right:120px;top:640px;display:flex;flex-direction:column;gap:22px}
/* this-or-that and pick cards: two answers side by side, letters on top */
.opts.two{display:grid;grid-template-columns:1fr 1fr;align-items:stretch}
.opts.two .opt{flex-direction:column;justify-content:center;text-align:center;gap:16px;text-wrap:balance}
.opt{display:flex;align-items:center;gap:22px;background:#fff;border:5px solid ${C.ink};border-radius:40px;padding:14px 30px 14px 16px;font:500 44px/1.15 'Fredoka';color:${C.ink};opacity:0}
.opt{position:relative}
.stamp{position:absolute;right:-44px;top:-34px;font:700 40px/1 'Fredoka';font-style:normal;color:#fff;padding:12px 24px;border-radius:18px;border:4px solid ${C.ink};transform:rotate(8deg);opacity:0}
.stamp.lie{background:#C8283F}.stamp.tru{background:#2E8B57}
.opt b{flex:none;width:62px;height:62px;border-radius:50%;background:${C.accent};color:#fff;display:grid;place-items:center;font:700 38px/1 'Fredoka';border:4px solid ${C.ink}}
.note{position:absolute;left:70px;right:70px;top:330px;display:flex;gap:26px;align-items:center;background:rgba(255,255,255,.94);border-radius:44px;padding:30px 34px;box-shadow:0 16px 40px rgba(20,26,69,.25);font-family:'Inter',sans-serif}
.note img{width:110px;height:110px;border-radius:26px;flex:none}
.nt{flex:1}.nh{display:flex;justify-content:space-between;font:600 34px 'Inter';color:${C.sub};text-transform:uppercase;letter-spacing:.02em}.nh i{font-style:normal;text-transform:none}
.nb{font:600 44px/1.2 'Inter';color:#111;margin-top:8px}
.card .note + .sub{top:560px}
#card0 .sub{font-size:56px}
/* the end card sits higher so the App Store card clears the cat */
.endc .bub.big{top:280px}.endc .sub{top:690px}.endc .app{top:780px}
.app{position:absolute;left:90px;right:90px;top:920px;background:#fff;border-radius:44px;padding:30px 32px 34px;box-shadow:0 16px 40px rgba(20,26,69,.3);font-family:'Inter',sans-serif;opacity:0}
.q{height:80px;border-radius:22px;background:#EEEEF0;display:flex;align-items:center;gap:16px;padding:0 24px;font:500 40px 'Inter';color:#111}
.caret{display:block;width:4px;height:44px;background:${C.blue};margin-left:-10px}
.res{display:flex;align-items:center;gap:26px;margin-top:30px;opacity:0}
.res img{width:150px;height:150px;border-radius:34px;border:2px solid #E2E2E6;flex:none}
.an{font:700 44px/1.1 'Inter';color:#111}.a2{font:500 32px/1.3 'Inter';color:${C.sub}}
.ast{display:flex;align-items:center;gap:2px;margin-top:8px;font:500 28px 'Inter';color:${C.sub}}.ast span{margin-left:8px}
.get{margin-left:auto;background:${C.blue};color:#fff;font:800 38px/1 'Inter';padding:20px 40px;border-radius:40px}
${DEADPAN ? DEADPAN_CSS : ""}${BG_CSS}</style>
<div id="root" data-composition-id="quiz" data-width="1080" data-height="1920" data-layout-allow-overlap>
<div id="day" class="sky"></div><div id="dusk" class="sky"></div><div id="night" class="sky"></div>
<div id="stars">${stars}</div><div id="moon"></div>
${cloud("c1", 60, 170, 1.1)}${cloud("c2", 700, 90, 0.8)}${cloud("c3", 620, 1180, 0.6)}
<svg id="hill" viewBox="0 0 1200 420" preserveAspectRatio="none"><path d="M0 120 C250 30 450 40 600 70 C780 105 950 20 1200 90 L1200 420 L0 420 Z" fill="#BFE3A6"/><path d="M0 200 C300 140 500 170 700 160 C900 150 1050 120 1200 170 L1200 420 L0 420 Z" fill="#A6D68C"/></svg>
<svg id="hilldark" viewBox="0 0 1200 420" preserveAspectRatio="none"><path d="M0 120 C250 30 450 40 600 70 C780 105 950 20 1200 90 L1200 420 L0 420 Z" fill="#3E4F7A"/><path d="M0 200 C300 140 500 170 700 160 C900 150 1050 120 1200 170 L1200 420 L0 420 Z" fill="#33426B"/></svg>
${SKY_BACK}${NB_BACK}<div id="shadow"></div>${DEADPAN ? `<div id="ground"></div>${SKY_FRONT}<svg id="grain" width="1080" height="1920"><filter id="gn"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0"/></filter><rect width="100%" height="100%" filter="url(#gn)"/></svg>` : ""}
${cards.map(catEl).join("\n")}
${cards.map(cardEl).join("\n")}
</div>
<script>
const tl = gsap.timeline({ paused: true });
const PLAN = ${JSON.stringify(plan)};
const QUERY = ${JSON.stringify(APP.query)};
const MASCOT = ${JSON.stringify(MASCOT)};
const DEADPAN = ${DEADPAN};
const D = ${D};
document.fonts.ready.then(() => {
  // the options sit right under the question bubble, however many lines it wraps to
  for (const o of document.querySelectorAll(".opts")) {
    const b = o.parentElement.querySelector(".bub");
    o.style.top = (b.offsetTop + b.offsetHeight + 80) + "px";
  }
  // deadpan text has no bubble box, so the sub line and the App Store card follow the text height
  if (DEADPAN) for (const card of document.querySelectorAll(".card")) {
    const b = card.querySelector(".bub"), s = card.querySelector(".sub"), a = card.querySelector(".app"), ed = card.querySelector(".ed");
    if (b && ed) ed.style.top = (b.offsetTop + b.offsetHeight + 40) + "px";
    if (ed && s) s.style.top = (ed.offsetTop + ed.offsetHeight + 40) + "px";
    else if (b && s) s.style.top = (b.offsetTop + b.offsetHeight + 36) + "px";
    if (s && a) a.style.top = (s.offsetTop + s.offsetHeight + 60) + "px";
  }
  // day -> dusk across the middle questions, dusk -> night for the last ones (the deadpan night stays put)
  if (!DEADPAN) {
  const at = (k) => PLAN[Math.min(k, PLAN.length - 1)].start;
  tl.to("#dusk", { opacity: 1, duration: at(4) - at(2), ease: "none" }, at(2));
  tl.to("#night", { opacity: 1, duration: at(6) - at(4), ease: "none" }, at(4));
  tl.to("#hilldark", { opacity: 1, duration: at(6) - at(3), ease: "none" }, at(3));
  tl.to("#stars", { opacity: 1, duration: 1.6, ease: "none" }, at(5));
  tl.to("#moon", { opacity: 1, duration: 1.2, ease: "none" }, at(5) + 0.4);
  tl.to(".cloud", { opacity: 0.25, duration: at(6) - at(3), ease: "none" }, at(3));
  [["#c1", 140], ["#c2", -120], ["#c3", 90]].forEach(([c, x]) => tl.to(c, { x, duration: D, ease: "none" }, 0));
  tl.to("#shadow", { opacity: 0.5, duration: at(6) - at(3), ease: "none" }, at(3));
  }

  for (const p of PLAN) {
    const c = "#card" + p.i, cat = "#cat" + p.i, end = p.start + p.dur, last = p.i === PLAN.length - 1;
    const first = p.i === 0;
    // the hook card is up on frame 0, so the thumbnail reads on its own
    if (first) { tl.set(c, { opacity: 1 }, 0); tl.set(cat, { opacity: 1 }, 0); }
    else if (MASCOT) {
      // the pair stays on the hill; only their faces change, and they hop when a new card comes in
      tl.set(c, { opacity: 1 }, p.start);
      tl.set(cat, { opacity: 1 }, p.start);
      tl.fromTo(cat + " .m", { y: 0, scaleY: 1 }, { y: -50, scaleY: 1.04, duration: 0.17, yoyo: true, repeat: 1, ease: "power2.out", stagger: 0.09 }, p.start);
    } else {
      tl.set(c, { opacity: 1 }, p.start);
      tl.fromTo(cat, { opacity: 0, y: 60, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: "back.out(1.8)" }, p.start);
    }
    if (!last) { tl.set(c, { opacity: 0 }, end); tl.set(cat, { opacity: 0 }, end); }
    if (MASCOT) {
      // a slow sway in opposite directions while the card is up
      const sways = Math.max(1, Math.floor((p.dur - 0.4) / 0.7));
      // a blink a beat after each card lands, him a little after her
      if (DEADPAN) [0, 1].forEach((k) => tl.fromTo(cat + " .m:nth-of-type(" + (k + 1) + ") .eyes", { scaleY: 1 }, { scaleY: 0.1, duration: 0.07, yoyo: true, repeat: 1, ease: "power1.inOut", immediateRender: false }, p.start + 1.1 + k * 0.25));
      if (DEADPAN && p.love) for (let k = 0; k < 3; k++) for (let t0 = p.start + 0.5 + k * 0.45; t0 < p.start + p.dur - 0.6; t0 += 1.5)
        tl.fromTo("#fh" + p.i + "-" + k, { opacity: 0, y: 0, scale: 0.6 }, { keyframes: [{ opacity: 0.9, y: -60, scale: 1, duration: 0.45 }, { opacity: 0, y: -170, duration: 0.75 }], ease: "sine.out", immediateRender: false }, t0);
      if (DEADPAN && p.end) { tl.to(cat + " .m:first-of-type", { x: 26, duration: 0.6, ease: "power2.out" }, p.start + 0.6); tl.to(cat + " .m:last-of-type", { x: -26, duration: 0.6, ease: "power2.out" }, p.start + 0.6); }
      tl.fromTo(cat + " .m:first-of-type", { rotation: 0 }, { rotation: 3, duration: 0.35, yoyo: true, repeat: sways, ease: "sine.inOut" }, p.start + 0.4);
      tl.fromTo(cat + " .m:last-of-type", { rotation: 0 }, { rotation: -3, duration: 0.35, yoyo: true, repeat: sways, ease: "sine.inOut" }, p.start + 0.4);
    }
    const pop = (sel, d) => first ? null : tl.fromTo(sel, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }, p.start + d);
    if (p.kind === "hook" && ${NOTEBOOK}) {
      // the stamp gives one firm pulse; the small tag takes over on every card after the hook
      tl.fromTo("#ed0", { scale: 1 }, { scale: 1.1, duration: 0.25, yoyo: true, repeat: 1, ease: "sine.inOut" }, 0.9);
      tl.set("#edtag", { opacity: 1 }, p.dur);
    } else if (p.kind === "hook") {
      tl.fromTo("#s0", { scale: 1 }, { scale: 1.08, duration: 0.25, yoyo: true, repeat: 1, ease: "sine.inOut" }, 0.9);
    } else if (p.kind === "q") {
      pop("#chip" + p.i, 0); pop("#b" + p.i, 0.05);
      for (let k = 0; k < p.opts; k++)
        tl.fromTo("#o" + p.i + "-" + k, { opacity: 0, x: k % 2 ? 50 : -50 }, { opacity: 1, x: 0, duration: 0.28, ease: "power3.out" }, p.start + 0.3 + k * 0.1);
      if (p.lie != null) {
        // the reveal: the lie turns red and gets struck through, the truths get a green stamp
        const at = p.start + p.dur - ${REVEAL};
        const lie = "#o" + p.i + "-" + p.lie;
        tl.to(lie, { backgroundColor: ${NOTEBOOK} ? "rgba(255,166,200,.35)" : DEADPAN ? "rgba(200,40,63,.3)" : "#FFD9DF", duration: 0.2 }, at);
        tl.set(lie + " span", { textDecoration: "line-through", textDecorationThickness: "5px" }, at);
        tl.fromTo("#t" + p.i + "-" + p.lie, { opacity: 0, scale: 2 }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }, at);
        for (let k = 0; k < p.opts; k++) if (k !== p.lie)
          tl.fromTo("#t" + p.i + "-" + k, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.25, ease: "back.out(2)" }, at + 0.35 + k * 0.08);
      }
    } else if (p.kind === "bonus") {
      pop("#chip" + p.i, 0);
      tl.fromTo("#n" + p.i, { opacity: 0, y: -220 }, { opacity: 1, y: 0, duration: 0.45, ease: "back.out(1.4)" }, p.start + 0.1);
      tl.fromTo("#s" + p.i, { opacity: 0 }, { opacity: 1, duration: 0.3 }, p.start + 0.7);
    } else {
      pop("#b" + p.i, 0);
      tl.fromTo("#s" + p.i, { opacity: 0 }, { opacity: 1, duration: 0.3 }, p.start + 0.35);
      tl.fromTo("#app" + p.i, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, p.start + 0.5);
      for (let k = 0; k <= QUERY.length; k++) tl.set("#aq" + p.i, { textContent: QUERY.slice(0, k) }, p.start + 0.9 + (0.6 * k) / QUERY.length);
      tl.fromTo("#res" + p.i, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.35, ease: "back.out(1.6)" }, p.start + 1.65);
      tl.fromTo("#get" + p.i, { scale: 1 }, { scale: 1.12, duration: 0.18, yoyo: true, repeat: 1, ease: "sine.inOut", immediateRender: false }, p.start + 2.3);
    }
  }
  // the meadow moves calmly the whole video so the quiz stays easy to read: the sun turns slowly,
  // clouds drift, one flock crosses once, flowers and grass sway gently, a butterfly loops around
  // the bunnies
  if (${SKY}) {
    const loops = (d) => Math.ceil(D / d);
    tl.to("#rays", { rotation: 15, duration: D, ease: "none", transformOrigin: "50% 50%" }, 0);
    [["#sk1", 120], ["#sk2", -100], ["#sk3", 150], ["#sk4", -90]].forEach(([c, x]) => tl.to(c, { x, duration: D, ease: "none" }, 0));
    tl.fromTo("#bd1", { x: -260 }, { x: 1300, duration: 11, ease: "none" }, 3);
    tl.fromTo(".bw", { scaleY: 1 }, { scaleY: -0.4, duration: 0.28, yoyo: true, repeat: loops(0.28), ease: "sine.inOut" }, 0);
    tl.fromTo(".fl", { rotation: -3 }, { rotation: 3, duration: 1.9, yoyo: true, repeat: loops(1.9), ease: "sine.inOut", stagger: 0.3 }, 0);
    tl.fromTo(".tuft", { rotation: 2.5 }, { rotation: -2.5, duration: 1.7, yoyo: true, repeat: loops(1.7), ease: "sine.inOut", stagger: 0.25 }, 0);
    tl.fromTo("#bf", { x: 120, y: 1420 }, { keyframes: [
      { x: 260, y: 1300, duration: D * 0.14 }, { x: 430, y: 1240, duration: D * 0.14 }, { x: 640, y: 1290, duration: D * 0.14 },
      { x: 860, y: 1220, duration: D * 0.16 }, { x: 760, y: 1380, duration: D * 0.14 }, { x: 420, y: 1330, duration: D * 0.14 }, { x: 160, y: 1250, duration: D * 0.14 },
    ], ease: "sine.inOut" }, 0);
    tl.fromTo("#bf .wl, #bf .wr", { scaleX: 1 }, { scaleX: 0.25, duration: 0.12, yoyo: true, repeat: loops(0.12), ease: "sine.inOut" }, 0);
  }
  // notebook: the ink lines of the doodles boil on twos (a new noise seed every 0.16 s)
  if (${NOTEBOOK}) for (let k = 0, t0 = 0; t0 < D; k++, t0 += 0.16) tl.set("#boilT", { attr: { seed: (k % 4) + 1 } }, t0);
  tl.set({}, {}, D);
  window.__timelines["quiz"] = tl;
});
</script>
</template>
`);

fs.writeFileSync(path.join(OUT, "index.html"), `<!doctype html>
<html lang="en" data-resolution="portrait">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1080px; height: 1920px; overflow: hidden; background: #8EC5FF; }
      #root { position: relative; width: 1080px; height: 1920px; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${D}" data-width="1080" data-height="1920">
      <div id="quiz" data-composition-id="quiz" data-composition-src="compositions/quiz.html" data-start="0" data-duration="${D}" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920"></div>
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`);
// the build folder is its own HyperFrames project that links to this project's assets
for (const f of ["hyperframes.json", "meta.json", "package.json"]) if (!fs.existsSync(path.join(OUT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
if (!fs.existsSync(path.join(OUT, "assets"))) fs.symlinkSync(path.join(ROOT, "assets"), path.join(OUT, "assets"), "junction");
console.log(`quiz: ${cards.length} cards, ${D}s`, cards.map((c) => c.start).join(" "));
