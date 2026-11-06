// Kittie explainer, built on the KITTIE_HYPERFRAMES_WORKFLOW framework, German Endumi edition.
// Voiceover first: src/voice.py speaks approved_script.json and writes the cue sheet; this file turns
// the cue sheet into the HyperFrames job (scenes, captions, sound) and never estimates a time itself.
//
//   node src/build.mjs <job-dir>          (job-dir holds approved_script.json)
//   node src/build.mjs <job-dir> --no-voice   (reuse the job's cue sheet, e.g. after a visual fix)
//
// Per beat (one script line): background, Kittie reaction (cat), position, move (cut | slide | lift |
// zoom), optional UI archetype (chat, clock, meter, split, bubbles, impact, note, umi, app), optional
// reaction insert, optional SFX, optional native cat audio, the hook's one red word, one punch word.
// Writes index.html, compositions/kittie.html, audio_manifest.json, beat_plan.json, job.md.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const JOB = path.resolve(process.argv[2] || "");
if (!fs.existsSync(path.join(JOB, "approved_script.json"))) throw new Error(`no approved_script.json in ${JOB}`);
const S = JSON.parse(fs.readFileSync(path.join(JOB, "approved_script.json"), "utf8"));
const M = JSON.parse(fs.readFileSync(path.join(ROOT, "src/manifest.json"), "utf8"));
const r3 = (x) => Math.round(x * 1000) / 1000;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const norm = (s) => s.toLowerCase().replace(/[^\wäöüß]/g, "");

// ---------- job folder: its own HyperFrames project, shared assets linked in ----------
fs.mkdirSync(path.join(JOB, "assets"), { recursive: true });
fs.mkdirSync(path.join(JOB, "compositions"), { recursive: true });
for (const d of ["cats", "bg", "sfx", "ui", "fonts"]) {
  const link = path.join(JOB, "assets", d);
  if (!fs.existsSync(link)) fs.symlinkSync(path.join(ROOT, "assets", d), link, "junction");
}
for (const f of ["hyperframes.json", "meta.json", "package.json"]) if (!fs.existsSync(path.join(JOB, f))) fs.copyFileSync(path.join(ROOT, f), path.join(JOB, f));
fs.writeFileSync(path.join(JOB, "approved_script.txt"), S.beats.map((b) => b.text).join("\n") + "\n");

// ---------- voiceover + cue sheet ----------
if (!process.argv.includes("--no-voice") || !fs.existsSync(path.join(JOB, "cue.wordbyword.json"))) {
  execFileSync(process.env.KITTY_PYTHON || "python", [path.join(ROOT, "src/voice.py"), JOB], { stdio: "inherit" });
}
const CUE = JSON.parse(fs.readFileSync(path.join(JOB, "cue.wordbyword.json"), "utf8"));
if (CUE.fuzzy) throw new Error(`cue sheet has ${CUE.fuzzy} fuzzy tokens; render blocked`);
if (CUE.beats.length !== S.beats.length) throw new Error("cue sheet and script have a different number of beats");
CUE.beats.forEach((c, i) => { if (c.text !== S.beats[i].text) throw new Error(`beat ${i + 1}: cue text differs from the approved script`); });
const D = r3(CUE.duration);
// themes: "rooms" (photo backgrounds), "white" (calm white), "sketch" (white + the cat explainer look:
// handwritten ink captions with one red key word, bubbles, red numbers and arrows, flat outlined cards)
const THEME = S.theme || "rooms";
// "clean" (v8, 2026-11-06, the default): Luckiest Guy ink captions with one red key word, chat-style bubbles,
// iOS-widget cards with soft shadows, sticker numbers. It shares the explainer logic of "sketch".
const CLEAN = THEME === "clean";
const SKETCH = THEME === "sketch" || CLEAN;
const WHITE = THEME === "white" || SKETCH;
// Kittie, the recurring main character: the chubby white cat still with her bow (src/build makes no cutout)
M.cats.kittie = { file: "assets/cats/kittie_main.png", video: false, w: 325, h: 415, edges: CLEAN ? [] : ["bottom"], kittie: true };

// ---------- layout constants ----------
const W = 1080, H = 1920;
const CAP_TOP = 310;                       // caption lane: top, inside the title-safe box
const C = { ink: "#12100d", teal: "#2EC4C6", red: "#E5383B", note: "#FFE58A", blue: "#0A84FF" };
const UI_WITH_LOW_CAT = new Set(["chat", "clock", "meter", "split", "impact", "note", "list", "app", "number"]);

function catBox(cat, pos, hasUi) {
  const a = M.cats[cat];
  if (!a) throw new Error(`unknown cat "${cat}"`);
  // Kittie's still is small (265 px), so she is never blown up past ~2x or she turns soft
  const maxH = a.kittie ? (hasUi ? 560 : CLEAN ? 780 : 640) : hasUi ? 640 : pos === "high" ? 760 : 900, maxW = a.kittie ? (CLEAN ? 640 : 560) : hasUi ? 640 : 860;
  const k = Math.min(maxH / a.h, maxW / a.w);
  const w = Math.round(a.w * k), h = Math.round(a.h * k);
  // a body cut off by the clip's edge is docked to that screen edge (bottom, or one side), never floated
  const e = a.edges || [];
  const bottom = e.includes("bottom") ? H : a.kittie && CLEAN ? (hasUi ? 1760 : 1700) : hasUi ? 1800 : pos === "low" ? 1800 : pos === "high" ? 1380 : 1620;
  const side = e.includes("left") && !e.includes("right") ? 0 : e.includes("right") && !e.includes("left") ? W - w : Math.round((W - w) / 2);
  // clean: no cat reaches into the caption and title area (the hook block ends around y 720)
  if (CLEAN && bottom - h < 740) {
    const k2 = (bottom - 740) / h;
    return { w: Math.round(w * k2), h: Math.round(h * k2), x: side === 0 ? 0 : side === W - w ? W - Math.round(w * k2) : Math.round((W - w * k2) / 2), y: 740, a };
  }
  return { w, h, x: side, y: bottom - h, a };
}

// ---------- UI archetypes: story-functional elements (framework part 9) ----------
function uiMarkup(ui, i, dur, box) {
  if (!ui) return { html: "", anim: [] };
  const id = `u${i}`, anim = [];
  switch (ui.type) {
    case "chat": {
      const rows = [];
      if (ui.out) rows.push(`<div id="${id}o" class="bub b-out">${esc(ui.out)}</div>`);
      if (ui.in) rows.push(`<div id="${id}i" class="bub b-in">${esc(ui.in)}</div>`);
      else rows.push(`<div id="${id}t" class="bub b-in typing"><i></i><i></i><i></i></div>`);
      anim.push({ sel: `#${id}o`, from: { autoAlpha: 0, y: 24 }, to: { autoAlpha: 1, y: 0, duration: 0.18, ease: "power3.out" }, at: 0.08 });
      anim.push({ sel: ui.in ? `#${id}i` : `#${id}t`, from: { autoAlpha: 0, y: 24 }, to: { autoAlpha: 1, y: 0, duration: 0.18, ease: "power3.out" }, at: Math.min(0.55, dur * 0.45) });
      return { html: `<div id="${id}" class="ui chat glass">${rows.join("")}</div>`, anim };
    }
    case "clock":
      anim.push({ sel: `#${id}h`, from: { rotation: 0 }, to: { rotation: 330, duration: Math.max(0.4, dur - 0.1), ease: "none" }, at: 0 });
      return { html: `<div id="${id}" class="ui clock glass"><div class="ring"><div id="${id}h" class="hand"></div><b></b></div><div class="lbl">${esc(ui.label || "")}</div></div>`, anim };
    case "meter": {
      const from = Math.max(0, Math.min(100, Number(ui.from ?? 80))), to = Math.max(0, Math.min(100, Number(ui.to ?? 15)));
      const col = to < 30 ? "#E5383B" : to < 60 ? "#F2B134" : "#3BB273";
      anim.push({ sel: `#${id}f`, from: { scaleX: from / 100 }, to: { scaleX: Math.max(0.02, to / 100), duration: Math.min(0.9, dur * 0.7), ease: "power2.inOut" }, at: 0.12 });
      return { html: `<div id="${id}" class="ui meter glass"><div class="lbl">${esc(ui.label || "")}</div><div class="bat"><div id="${id}f" class="fill" style="background:${col}"></div></div></div>`, anim };
    }
    case "split":
      anim.push({ sel: `#${id}m`, from: { x: 0 }, to: { x: 270, duration: Math.min(0.9, dur * 0.7), ease: "power2.inOut" }, at: 0.15 });
      return { html: `<div id="${id}" class="ui split"><span>${esc(ui.left || "")}</span><div class="line"><i id="${id}m"></i></div><span>${esc(ui.right || "")}</span></div>`, anim };
    case "bubbles": {
      const spots = [[80, 740], [540, 830], [110, 1000], [520, 1090]];
      const chips = (ui.words || []).slice(0, 4).map((w, k) => {
        anim.push({ sel: `#${id}c${k}`, from: { autoAlpha: 0, scale: 0.7 }, to: { autoAlpha: 1, scale: 1, duration: 0.16, ease: "back.out(2)" }, at: 0.1 + k * Math.min(0.22, dur / 6) });
        return `<div id="${id}c${k}" class="chip" style="left:${spots[k][0]}px;top:${spots[k][1]}px">${esc(w)}</div>`;
      }).join("");
      return { html: `<div id="${id}" class="ui bubbles">${chips}</div>`, anim };
    }
    case "impact":
      anim.push({ sel: `#${id}w`, from: { scale: 1.25, autoAlpha: 0 }, to: { scale: 1, autoAlpha: 1, duration: 0.16, ease: "power3.out" }, at: 0 });
      // the longest word decides the size, so nothing runs past the frame (Luckiest Guy is ~0.68 em wide per letter)
      const longest = Math.max(...String(ui.word || "").split(/\s+/).map((w) => w.length), 1);
      return { html: `<div id="${id}" class="ui impact"><div id="${id}w" style="font-size:${Math.min(150, Math.floor(960 / (longest * 0.68)))}px">${esc(ui.word || "")}</div></div>`, anim };
    case "note":
      anim.push({ sel: `#${id}n`, from: { y: 60, autoAlpha: 0, rotation: -6 }, to: { y: 0, autoAlpha: 1, rotation: -3, duration: 0.18, ease: "power3.out" }, at: 0.05 });
      return { html: `<div id="${id}" class="ui notewrap"><div id="${id}n" class="note glass">${esc(ui.text || "")}</div></div>`, anim };
    case "list": {
      // a value checklist: items before "done" are ticked, the newest tick lands on this beat
      const items = (ui.items || []).slice(0, 4), done = Math.max(0, Math.min(items.length, Number(ui.done ?? 1)));
      const rows = items.map((t, k) => {
        const on = k < done - 1, now = k === done - 1;
        if (now) {
          anim.push({ sel: `#${id}k${k}`, from: { scale: 0, autoAlpha: 0 }, to: { scale: 1, autoAlpha: 1, duration: 0.2, ease: "back.out(3)" }, at: 0.18 });
          anim.push({ sel: `#${id}r${k}`, from: { x: -14 }, to: { x: 0, duration: 0.2, ease: "power3.out" }, at: 0.18 });
        }
        return `<div id="${id}r${k}" class="row${on || now ? " on" : ""}${now ? " now" : ""}"><span class="box">${on || now ? `<b id="${id}k${k}">✓</b>` : ""}</span><span class="txt">${esc(t)}</span></div>`;
      }).join("");
      anim.push({ sel: `#${id}`, from: { y: 40, autoAlpha: 0 }, to: { y: 0, autoAlpha: 1, duration: 0.18, ease: "power3.out" }, at: 0 });
      return { html: `<div id="${id}" class="ui list glass"><div class="ttl">${esc(ui.title || "")}</div>${rows}</div>`, anim };
    }
    case "emoji": {
      const spots = [[110, 1020, -8], [790, 960, 7], [720, 1360, -5]];
      const imgs = (ui.items || []).slice(0, 3).filter((e) => M.emoji[e]).map((e, k) => {
        anim.push({ sel: `#${id}e${k}`, from: { scale: 0, rotation: spots[k][2] * 3, y: 40 }, to: { scale: 1, rotation: spots[k][2], y: 0, duration: 0.24, ease: "back.out(2.6)" }, at: 0.1 + k * 0.12 });
        anim.push({ sel: `#${id}e${k}`, from: { y: 0 }, to: { y: -16, duration: Math.max(0.3, (dur - 0.5) / 2), ease: "sine.inOut", yoyo: true, repeat: 1 }, at: 0.36 + k * 0.12 });
        return `<img id="${id}e${k}" class="emo" src="${M.emoji[e]}" style="left:${spots[k][0]}px;top:${spots[k][1]}px">`;
      }).join("");
      return { html: `<div id="${id}" class="ui emojis">${imgs}</div>`, anim };
    }
    case "say": case "think": {
      // a hand-drawn speech or thought bubble above the cat, its tail towards her
      const text = String(ui.text || ""), lines = Math.max(1, Math.ceil(text.length / 24));
      const bw = Math.min(700, 300 + Math.min(text.length, 26) * 15), bh = 70 + lines * 58;
      const cx = box.x + box.w / 2;
      const left = Math.max(50, Math.min(W - bw - 50, Math.round(cx - bw / 2 + (cx < W / 2 ? 60 : -60))));
      const top = Math.max(600, box.y - bh - 40);
      const tail = Math.max(60, Math.min(bw - 60, cx - left));
      const path = ui.type === "say"
        ? `M40 14 C 160 2, ${bw - 140} 4, ${bw - 34} 18 C ${bw - 4} 30, ${bw - 2} ${bh - 50}, ${bw - 34} ${bh - 22} C ${bw - 140} ${bh - 8}, ${tail + 60} ${bh - 10}, ${tail + 26} ${bh - 12} L ${tail} ${bh + 34} L ${tail - 6} ${bh - 12} C 120 ${bh - 10}, 30 ${bh - 18}, 16 ${bh - 50} C 2 ${bh - 90}, 6 26, 40 14 Z`
        : `M60 ${bh * 0.28} C 70 4, 150 2, 170 ${bh * 0.2} C 200 0, ${bw - 90} 4, ${bw - 70} ${bh * 0.26} C ${bw - 4} ${bh * 0.3}, ${bw - 4} ${bh * 0.8}, ${bw - 60} ${bh * 0.82} C ${bw - 90} ${bh + 6}, 180 ${bh + 8}, 150 ${bh * 0.86} C 90 ${bh + 6}, 10 ${bh * 0.9}, 30 ${bh * 0.62} C 0 ${bh * 0.5}, 20 ${bh * 0.26}, 60 ${bh * 0.28} Z`;
      const dots = ui.type === "think" ? `<circle cx="${tail}" cy="${bh + 22}" r="13" fill="#fff" stroke="${C.ink}" stroke-width="5"/><circle cx="${tail + (cx < left + bw / 2 ? -14 : 14)}" cy="${bh + 52}" r="8" fill="#fff" stroke="${C.ink}" stroke-width="4"/>` : "";
      anim.push({ sel: `#${id}`, from: { scale: 0.6, autoAlpha: 0, transformOrigin: `${tail}px ${bh}px` }, to: { scale: 1, autoAlpha: 1, duration: 0.18, ease: "back.out(2.2)" }, at: 0.08 });
      if (CLEAN) {
        // chat-style: a rounded white bubble (or a soft grey thought pill with two dots), the speaker above it
        const who = box.a.kittie && ui.type === "say" ? `<div class="speaker">Kittie</div>` : "";
        const tailLeft = Math.max(70, Math.min(bw - 110, tail - 22));
        const dotsC = ui.type === "think" ? `<i class="tdot" style="left:${tailLeft + 10}px;top:${bh + 14}px;width:30px;height:30px"></i><i class="tdot" style="left:${tailLeft + 30}px;top:${bh + 56}px;width:18px;height:18px"></i>` : "";
        return { html: `<div id="${id}" class="ui cbubble ${ui.type}" style="left:${left}px;top:${top}px;width:${bw}px;--tail:${tailLeft}px">${who}<div class="cbody">${esc(text)}</div>${dotsC}</div>`, anim };
      }
      return { html: `<div id="${id}" class="ui bubble" style="left:${left}px;top:${top}px;width:${bw}px;height:${bh}px"><svg viewBox="0 0 ${bw} ${bh}" width="${bw}" height="${bh}"><path d="${path}" fill="#fff" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round"/>${dots}</svg><span>${esc(text)}</span></div>`, anim };
    }
    case "number": {
      // a big red point number with the point in one handwritten line
      anim.push({ sel: `#${id}n`, from: { scale: 1.6, autoAlpha: 0, rotation: -8 }, to: { scale: 1, autoAlpha: 1, rotation: 0, duration: 0.22, ease: "back.out(2)" }, at: 0.05 });
      anim.push({ sel: `#${id}t`, from: { y: 24, autoAlpha: 0 }, to: { y: 0, autoAlpha: 1, duration: 0.18, ease: "power3.out" }, at: 0.22 });
      return { html: `<div id="${id}" class="ui numwrap"><div id="${id}n" class="num">${esc(String(ui.n || 1))}</div><div id="${id}t" class="numline">${esc(ui.text || "")}</div></div>`, anim };
    }
    case "arrow": {
      // a red hand-drawn arrow onto the cat with a short handwritten note
      const right = box.x + box.w / 2 < W / 2;
      const tx = right ? box.x + box.w * 0.82 : box.x + box.w * 0.18, ty = box.y + box.h * 0.42;
      const sx = right ? Math.min(W - 80, tx + 200) : Math.max(80, tx - 200), sy = Math.max(700, ty - 240);
      const mx = (sx + tx) / 2 + (right ? 70 : -70), my = (sy + ty) / 2 - 20;
      const ang = Math.atan2(ty - my, tx - mx), hl = 34;
      const h1 = `${tx - hl * Math.cos(ang - 0.5)} ${ty - hl * Math.sin(ang - 0.5)}`, h2 = `${tx - hl * Math.cos(ang + 0.5)} ${ty - hl * Math.sin(ang + 0.5)}`;
      anim.push({ sel: `#${id}p`, from: { strokeDashoffset: 600 }, to: { strokeDashoffset: 0, duration: 0.3, ease: "power2.out" }, at: 0.1 });
      anim.push({ sel: `#${id}h`, from: { autoAlpha: 0 }, to: { autoAlpha: 1, duration: 0.05 }, at: 0.38 });
      anim.push({ sel: `#${id}t`, from: { autoAlpha: 0, y: 10 }, to: { autoAlpha: 1, y: 0, duration: 0.16 }, at: 0.05 });
      return { html: `<div id="${id}" class="ui arrowwrap"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path id="${id}p" d="M${sx} ${sy} Q ${mx} ${my} ${tx} ${ty}" fill="none" stroke="${C.red}" stroke-width="10" stroke-linecap="round" stroke-dasharray="600"/><path id="${id}h" d="M${h1} L ${tx} ${ty} L ${h2}" fill="none" stroke="${C.red}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg><div id="${id}t" class="arrownote" style="left:${right ? sx - 60 : sx - 240}px;top:${sy - 78}px">${esc(ui.text || "")}</div></div>`, anim };
    }
    case "umi": {
      const u = M.ui[`umi_${ui.pose || "halten"}`] || M.ui.umi_halten;
      anim.push({ sel: `#${id}`, from: { autoAlpha: 0, scale: 0.6, y: 40 }, to: { autoAlpha: 1, scale: 1, y: 0, duration: 0.2, ease: "back.out(2)" }, at: 0.12 });
      return { html: `<img id="${id}" class="ui umi" src="${u.file}">`, anim };
    }
    case "app":
      // Upwell style: the Endumi app on a phone, the App Store header sticker above it
      anim.push({ sel: `#${id}p`, from: { y: 260, rotation: -9, autoAlpha: 0 }, to: { y: 0, rotation: -5, autoAlpha: 1, duration: 0.32, ease: "power3.out" }, at: 0.02 });
      anim.push({ sel: `#${id}s`, from: { y: -50, scale: 0.86, rotation: 6, autoAlpha: 0 }, to: { y: 0, scale: 1, rotation: 2.5, autoAlpha: 1, duration: 0.28, ease: "back.out(2)" }, at: 0.22 });
      anim.push({ sel: `#${id}p`, from: { y: 0 }, to: { y: -12, duration: Math.max(0.4, (dur - 0.6) / 2), ease: "sine.inOut", yoyo: true, repeat: 1 }, at: 0.36 });
      return { html: `<div id="${id}" class="ui app"><img id="${id}s" class="store" src="assets/ui/app_store_sticker.png"><img id="${id}p" class="phone" src="assets/ui/app_phone.png"></div>`, anim };
    default: throw new Error(`unknown ui "${ui.type}"`);
  }
}

// ---------- captions: every word from the cue sheet, word by word (framework part 11) ----------
function captionMarkup(i, cue, beat) {
  const role = beat.role;
  const n = cue.words.length;
  const size = role === "hook" ? 84 : role === "punch" ? 80 : role === "turn" ? 64 : n > 8 ? 58 : n > 5 ? 66 : 74;
  const isRed = (w) => norm(w.token) === norm(role === "hook" ? beat.red || "" : beat.key || "");
  if (SKETCH && role === "hook") {
    // the hook as a handwritten title (up to the "?" or ":"), the rest as its subline; it stays up through
    // the signal line, which then appears under it like "explained by cats"
    const cut = cue.words.findIndex((w) => /[?:]$/.test(w.token));
    const split = cut >= 0 && cut < cue.words.length - 1 ? cut + 1 : cue.words.length;
    const span = (w, k) => `<span id="w${i}-${k}" class="w${isRed(w) ? " red" : ""}">${esc(w.token)}</span>`;
    const title = cue.words.slice(0, split).map((w, k) => span(w, k)).join(" ");
    const sub = cue.words.slice(split).map((w, k) => span(w, k + split)).join(" ");
    const until = CUE.beats[i + 1] && S.beats[i + 1]?.role === "signal" ? CUE.beats[i + 1].visual_end : cue.visual_end;
    const sig = S.beats[i + 1]?.role === "signal" ? String(S.beats[i + 1].text).replace(/[.!]$/, "").split(/\s+/) : [];
    const pill = CLEAN && sig.length ? `<div id="by${i}" class="by"><b>${esc(sig[0])}</b> ${esc(sig.slice(1).join(" "))}</div>` : "";
    return `<div id="c${i}" class="clip cap titlecap" data-start="${cue.start}" data-duration="${r3(until - cue.start)}" data-track-index="5"><div class="ttl">${title}</div>${sub ? `<div class="tsub">${sub}</div>` : ""}${pill}</div>`;
  }
  if (CLEAN && role === "signal") return "";
  if (SKETCH && role === "signal") {
    const words = cue.words.map((w, k) => `<span id="w${i}-${k}" class="w">${esc(w.token)}</span>`).join(" ");
    return `<div id="c${i}" class="clip cap signalcap" data-start="${cue.start}" data-duration="${r3(cue.visual_end - cue.start)}" data-track-index="5">${words}</div>`;
  }
  const words = cue.words.map((w, k) => `<span id="w${i}-${k}" class="w${(SKETCH ? isRed(w) : role === "hook" && isRed(w)) ? " red" : ""}">${esc(w.token)}</span>`).join(" ");
  return `<div id="c${i}" class="clip cap" data-start="${cue.start}" data-duration="${r3(cue.visual_end - cue.start)}" data-track-index="5" style="font-size:${SKETCH ? Math.round(size * 0.92) : size}px">${words}</div>`;
}

// ---------- assemble beats ----------
const layers = [], anims = [], plan = [];
let bgRun = null;
const closeBg = (end) => {
  if (!bgRun) return;
  const dur = r3(end - bgRun.start);
  layers.push(`<div id="bg${bgRun.i}" class="clip bg" data-start="${bgRun.start}" data-duration="${dur}" data-track-index="1"><img id="bgi${bgRun.i}" src="${M.bg[bgRun.bg]}"></div>`);
  anims.push({ sel: `#bgi${bgRun.i}`, from: { scale: 1.0 }, to: { scale: 1.045, duration: dur, ease: "none" }, at: bgRun.start, abs: true });
  bgRun = null;
};

S.beats.forEach((b, i) => {
  const cue = CUE.beats[i];
  const start = cue.start, end = cue.visual_end, dur = r3(end - start);
  if (!M.bg[b.bg]) throw new Error(`beat ${i + 1}: unknown background "${b.bg}"`);
  // theme "white" (user, 2026-11-06): one calm white background for the whole video, no rooms
  if (!WHITE && (!bgRun || bgRun.bg !== b.bg)) { closeBg(start); bgRun = { i, bg: b.bg, start }; }
  const ui = b.ui || null;
  const lowCat = ui && UI_WITH_LOW_CAT.has(ui.type);
  const box = catBox(b.cat, b.pos || "center", lowCat);
  // clean: under the hook block (title, subline and pill reach about y 820) the cat starts lower
  if (CLEAN && ["hook", "signal"].includes(b.role) && box.y < 860) {
    const k2 = (box.y + box.h - 860) / box.h, cx = box.x + box.w / 2;
    box.w = Math.round(box.w * k2); box.h = Math.round(box.h * k2); box.y = 860;
    box.x = box.x === 0 ? 0 : box.x + box.w / k2 >= W - 1 ? W - box.w : Math.round(cx - box.w / 2);
  }
  if (ui?.type === "app") { const k = Math.min(560 / box.a.h, 460 / box.a.w); box.w = Math.round(box.a.w * k); box.h = Math.round(box.a.h * k); box.x = W - box.w - 10; box.y = H - box.h; }
  const U = uiMarkup(ui, i, dur, box);
  if (!WHITE && ui && ui.type !== "emoji" && ui.type !== "umi") {
    layers.push(`<div id="bb${i}" class="clip bgb" data-start="${start}" data-duration="${dur}" data-track-index="1"><img id="bbi${i}" src="${M.bg_blur[b.bg]}"></div>`);
    anims.push({ sel: `#bbi${i}`, from: { opacity: 0 }, to: { opacity: 1, duration: 0.14, ease: "power1.out" }, at: start, abs: true });
  }
  // the scene: still cat + UI on a timed layer; a video cat is its own timed element in an untimed wrapper
  const bow = box.a.kittie ? `<img class="bow" src="assets/ui/emoji/ribbon.png" style="left:${Math.round(box.x + box.w * (CLEAN ? 0.35 : 0.27))}px;top:${Math.round(box.y + box.w * (CLEAN ? 0.0 : -0.02))}px;width:${Math.round(box.w * (CLEAN ? 0.19 : 0.16))}px">` : "";
  const grounded = CLEAN && !(box.a.edges || []).includes("bottom") ? `<div class="ground" style="left:${Math.round(box.x + box.w * 0.08)}px;top:${Math.round(box.y + box.h - 26)}px;width:${Math.round(box.w * 0.84)}px"></div>` : "";
  const still = box.a.video ? grounded : `${grounded}<img class="cat" src="${box.a.file}" style="left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px">${bow}`;
  layers.push(`<div id="s${i}" class="clip scene" data-start="${start}" data-duration="${dur}" data-track-index="2"><div id="si${i}" class="in">${still}</div></div>`);
  const movers = [`#si${i}`];
  // UI sits above every cat (its own layer), and moves with the scene
  if (U.html) { layers.push(`<div id="ul${i}" class="clip uil" data-start="${start}" data-duration="${dur}" data-track-index="6"><div id="uli${i}" class="in">${U.html}</div></div>`); movers.push(`#uli${i}`); }
  if (box.a.video) {
    layers.push(`<div id="vw${i}" class="vw" style="left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px"><video id="v${i}" class="clip" src="${box.a.file}" data-start="${start}" data-duration="${r3(Math.min(dur, box.a.dur))}" data-track-index="3" muted playsinline></video></div>`);
    movers.push(`#vw${i}`);
  }
  // cut grammar (framework part 8): the new beat lands exactly on the cue start
  // the hook punches in on frame 0 (scroll stop); the whole hook line is already on screen there
  const move = i === 0 ? "zoom" : b.move || "cut";
  const dir = i % 2 ? -1 : 1;
  for (const sel of movers) {
    if (move === "slide") anims.push({ sel, from: { autoAlpha: 0, x: dir * 70, scale: 1.012 }, to: { autoAlpha: 1, x: 0, scale: 1, duration: 0.2, ease: "power3.out" }, at: start, abs: true });
    else if (move === "lift") anims.push({ sel, from: { autoAlpha: 0, y: 60 }, to: { autoAlpha: 1, y: 0, duration: 0.15, ease: "power3.out" }, at: start, abs: true });
    else if (move === "zoom") anims.push({ sel, from: { scale: 1.08 }, to: { scale: 1, duration: 0.18, ease: "power2.out" }, at: start, abs: true });
    else if (move === "whip") anims.push({ sel, from: { x: dir * 1150 }, to: { x: 0, duration: 0.24, ease: "expo.out" }, at: start, abs: true });
    // panic beats shake the frame for a moment (part 10: a short jolt, never permanent wobble)
    if (b.role === "escalation") anims.push({ sel, from: { x: dir * 14 }, to: { x: 0, duration: 0.32, ease: "elastic.out(1.4, 0.25)" }, at: start + 0.01, abs: true });
    // Kittie as the actor (part 10): a jolt on panic beats, a barely visible float in long calm holds
    if (["payoff", "punch", "soft", "cta"].includes(b.role) && dur > 1.6) anims.push({ sel, from: { y: 0 }, to: { y: -10, duration: (dur - 0.3) / 2, ease: "sine.inOut", yoyo: true, repeat: 1 }, at: start + 0.25, abs: true });
  }
  for (const a of U.anim) anims.push({ ...a, at: start + a.at, abs: true });
  // no flash on the hook: frame 0 is the thumbnail
  if (i > 0 && (move === "zoom" || move === "whip")) {
    layers.push(`<div id="fl${i}" class="clip flash" data-start="${start}" data-duration="0.2" data-track-index="7"><div id="fli${i}"></div></div>`);
    anims.push({ sel: `#fli${i}`, from: { opacity: move === "whip" ? 0.35 : 0.5 }, to: { opacity: 0, duration: 0.18, ease: "power2.out" }, at: start, abs: true });
  }
  // reaction insert (part 8.5): a short editorial cutaway inside a longer beat
  let insert = null;
  if (b.insert && M.cats[b.insert] && dur > 1.2) {
    const ia = M.cats[b.insert];
    const k = Math.min(380 / ia.h, 380 / ia.w), iw = Math.round(ia.w * k), ih = Math.round(ia.h * k);
    const ist = r3(start + 0.4), idur = r3(Math.min(0.9, end - 0.12 - ist));
    if (idur > 0.3) {
      const x = dir > 0 ? W - iw - 70 : 70, y = 760;
      if (ia.video) layers.push(`<div id="iw${i}" class="vw insert" style="left:${x}px;top:${y}px;width:${iw}px;height:${ih}px"><video id="iv${i}" class="clip" src="${ia.file}" data-start="${ist}" data-duration="${r3(Math.min(idur, ia.dur))}" data-track-index="4" muted playsinline></video></div>`);
      else layers.push(`<div id="iw${i}" class="clip insert" data-start="${ist}" data-duration="${idur}" data-track-index="4" style="left:${x}px;top:${y}px;width:${iw}px;height:${ih}px"><img src="${ia.file}"></div>`);
      anims.push({ sel: `#iw${i}`, from: { scale: 0.6, rotation: dir * 6 }, to: { scale: 1, rotation: dir * 3, duration: 0.16, ease: "back.out(2.5)" }, at: ist, abs: true });
      insert = { cat: b.insert, start: ist, dur: idur };
    }
  }
  layers.push(captionMarkup(i, cue, b));
  // clean: the signal line has no caption of its own; the pill in the hook block pops in instead
  if (CLEAN && b.role === "signal") {
    anims.push({ sel: `#by${i - 1}`, from: { opacity: 0, scale: 0.8, y: 10 }, to: { opacity: 1, scale: 1, y: 0, duration: 0.2, ease: "back.out(2)" }, at: start, abs: true });
  }
  // word-by-word: a word appears at its start, is teal while spoken, then stays ink (or red)
  if (!(CLEAN && b.role === "signal")) cue.words.forEach((w, k) => {
    const at = Math.max(start, w.start);
    // the hook stands complete from frame 0 (thumbnail + scroll stop); every other line builds word by word
    if (b.role === "hook") anims.push({ set: `#w${i}-${k}`, vals: { opacity: 1 }, at: start, abs: true });
    else if (SKETCH) anims.push({ sel: `#w${i}-${k}`, from: { opacity: 0, y: 8 }, to: { opacity: 1, y: 0, duration: 0.1, ease: "power2.out" }, at, abs: true });
    else anims.push({ sel: `#w${i}-${k}`, from: { opacity: 0, scale: 0.6, y: 14 }, to: { opacity: 1, scale: 1, y: 0, duration: 0.13, ease: "back.out(2.2)" }, at, abs: true });
    const red = b.role === "hook" && b.red && norm(w.token) === norm(b.red);
    // sketch: no karaoke pill (the cat explainers keep captions calm)
    if (!red && !SKETCH) {
      anims.push({ set: `#w${i}-${k}`, vals: { backgroundColor: C.teal, color: "#ffffff" }, at, abs: true });
      anims.push({ set: `#w${i}-${k}`, vals: { backgroundColor: "rgba(46,196,198,0)", color: C.ink }, at: Math.max(at + 0.08, w.end), abs: true });
    }
    if (b.punch && b.role !== "hook" && norm(w.token) === norm(b.punch)) anims.push({ sel: `#w${i}-${k}`, from: { scale: 1.12 }, to: { scale: 1, duration: 0.16, ease: "power2.out" }, at: w.start, abs: true });
  });
  plan.push({ n: i + 1, role: b.role, text: b.text, start, visual_end: end, cat: b.cat, bg: b.bg, pos: b.pos || "center", move, ui: ui?.type || null, insert, sfx: b.sfx || null, native: !!b.native });
});
closeBg(D);
if (WHITE) layers.unshift(`<div id="bgw" class="clip bgw" data-start="0" data-duration="${D}" data-track-index="1"></div>`);

// ---------- sound (framework part E) ----------
const audio = [], amanifest = [];
const addAudio = (id, file, start, maxDur, volume, fade, reason, beat, srcDur, mediaStart = 0) => {
  const dur = r3(Math.min(srcDur - mediaStart, maxDur));
  if (dur < 0.12) return;
  audio.push(`<audio id="${id}" class="clip" src="${file}" data-start="${r3(start)}" data-duration="${dur}"${mediaStart ? ` data-media-start="${r3(mediaStart)}"` : ""} data-volume="${volume}" data-fade-out="${fade}" data-track-index="${10 + audio.length}"></audio>`);
  amanifest.push({ asset: file, beat, start: r3(start), duration: dur, volume, fade_out: fade, reason });
};
const RESERVED = new Set(["wohoo_for_kitty_doesnt_gatekeep"]);
const SFX_VOL = { whoosh_slide_transition: 0.32, whoosh_slide_transition_2: 0.32, pop_sound: 0.34, funny_boing_sound: 0.34, notification_sound_boing: 0.36, soft_bell_ding: 0.32, bell_ding: 0.3, keyboard_typing: 0.28, aww_cute_reaction: 0.38, oh_no_whispered_funny_voice: 0.42, thud_sound_effect: 0.34, cat_meow_cute: 0.3, cat_meow_annoyed: 0.3 };
let whooshTurn = 0;
S.beats.forEach((b, i) => {
  const cue = CUE.beats[i], start = cue.start, end = cue.visual_end;
  const room = end - start - 0.05;
  const native = b.native && M.cats[b.cat]?.audio;
  // whooshes (user, 2026-11-06: more of them): every moving transition, every scene change and every UI
  // card that comes in, never on the hook's first frame or the punch; the two files alternate (part 17)
  const prev = S.beats[i - 1];
  const moving = b.move && b.move !== "cut";
  const sceneChange = prev && prev.bg !== b.bg;
  const uiIn = b.ui && !["emoji", "umi"].includes(b.ui.type) && !(prev && prev.ui && prev.ui.type === b.ui.type);
  if (i >= 1 && b.role !== "punch" && !native && (moving || sceneChange || uiIn)) {
    const wid = whooshTurn++ % 2 ? "whoosh_slide_transition_2" : "whoosh_slide_transition";
    addAudio(`wh${i}`, `assets/sfx/${wid}.mp3`, start, room, SFX_VOL[wid], 0.12, `transition whoosh (${moving ? b.move : sceneChange ? "scene change" : "ui in"})`, i + 1, M.sfx[wid]);
  }
  if (b.role === "gatekeep") {
    addAudio(`gk${i}`, "assets/sfx/wohoo_for_kitty_doesnt_gatekeep.mp3", start + 0.02, Math.max(room, 1.2), 0.5, 0.15, "reserved gatekeep whoohoo", i + 1, M.sfx.wohoo_for_kitty_doesnt_gatekeep);
  } else if (native) {
    // native reaction audio: from the local beat start, under the voice, faded before the next beat (part 19)
    const a = M.cats[b.cat];
    addAudio(`na${i}`, a.audio, start + 0.02, room, 0.16, 0.1, `native audio of ${b.cat}`, i + 1, a.audioDur);
  } else if (b.sfx && M.sfx[b.sfx] && !RESERVED.has(b.sfx) && !["cta", "punch"].includes(b.role)) {
    const off = b.sfx === "keyboard_typing" ? 0.05 : 0.03;
    addAudio(`fx${i}`, `assets/sfx/${b.sfx}.mp3`, start + off, room - off, SFX_VOL[b.sfx] ?? 0.28, 0.1, `beat sfx: ${b.sfx}`, i + 1, M.sfx[b.sfx]);
  } else if (b.ui?.type === "list") {
    // the tick that lands on this beat
    addAudio(`tk${i}`, "assets/sfx/pop_sound.mp3", start + 0.18, room - 0.18, 0.3, 0.08, "checklist tick", i + 1, M.sfx.pop_sound);
  } else if (b.ui?.type === "impact") {
    // (the thud sounds like thunder, the user rejected it: impact words get a pop)
    addAudio(`im${i}`, "assets/sfx/pop_sound.mp3", start + 0.02, room, 0.32, 0.08, "impact frame", i + 1, M.sfx.pop_sound);
  } else if (b.ui?.type === "say" || b.ui?.type === "think") {
    addAudio(`bu${i}`, "assets/sfx/pop_sound.mp3", start + 0.08, room - 0.08, 0.28, 0.08, "bubble pops up", i + 1, M.sfx.pop_sound);
  } else if (b.ui?.type === "number") {
    // a point number lands with a bell ding (the user: bell, not the thunder-like thud)
    addAudio(`nu${i}`, "assets/sfx/bell_ding.mp3", start + 0.05, room - 0.05, 0.3, 0.12, "point number lands", i + 1, M.sfx.bell_ding);
  } else if (b.ui?.type === "chat") {
    addAudio(`nt${i}`, "assets/sfx/notification_sound_boing.mp3", start + 0.08, room - 0.08, 0.3, 0.1, "chat message lands", i + 1, M.sfx.notification_sound_boing);
  }
  // a reaction insert pops in with a small sound of its own
  if (b.insert && plan[i]?.insert && !b.sfx) addAudio(`ip${i}`, "assets/sfx/pop_sound.mp3", plan[i].insert.start, plan[i].insert.dur, 0.26, 0.06, "reaction insert pops in", i + 1, M.sfx.pop_sound);
});

// ---------- write the composition ----------
fs.writeFileSync(path.join(JOB, "compositions/kittie.html"), `<template>
<style>
@font-face{font-family:'Luckiest Guy';src:url('assets/fonts/LuckiestGuy.ttf') format('truetype')}
#root{position:absolute;inset:0;overflow:hidden;background:#1a1612}
.bg{position:absolute;inset:0;z-index:0}
.bg img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform-origin:50% 45%}
.scene{position:absolute;inset:0;z-index:2}
.in{position:absolute;inset:0;transform-origin:540px 1300px}
.cat,.vw video{filter:drop-shadow(5px 0 0 #fff) drop-shadow(-5px 0 0 #fff) drop-shadow(0 5px 0 #fff) drop-shadow(0 -5px 0 #fff) drop-shadow(0 26px 34px rgba(0,0,0,.38))}
.cat{position:absolute;object-fit:contain}
.bgb{position:absolute;inset:0;z-index:1}
.bgb img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.flash{position:absolute;inset:0;z-index:8}
.flash div{position:absolute;inset:0;background:#fff}
.vw{position:absolute;transform-origin:50% 100%;z-index:3}
.vw video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.insert{position:absolute;z-index:4}
.uil{position:absolute;inset:0;z-index:5}
.insert img{width:100%;height:100%;object-fit:contain}
.cap{position:absolute;left:80px;right:80px;top:${CAP_TOP}px;text-align:center;z-index:7;font-family:'Luckiest Guy',sans-serif;line-height:1.12;letter-spacing:.01em}
.w{display:inline-block;opacity:0;padding:.04em .14em .0em;margin:0 -.04em;border-radius:.22em;color:${C.ink};background-color:rgba(46,196,198,0);-webkit-text-stroke:5px #fff;paint-order:stroke fill;text-shadow:0 12px 22px rgba(0,0,0,.30);transform-origin:50% 70%}
.w.red{color:#fff;background-color:${C.red};-webkit-text-stroke:5px ${C.ink}}
.ui{position:absolute;z-index:5}
.glass{background:linear-gradient(160deg,rgba(255,255,255,.26),rgba(255,255,255,.10));border:1.5px solid rgba(255,255,255,.42);backdrop-filter:blur(26px) saturate(1.5);-webkit-backdrop-filter:blur(26px) saturate(1.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 24px 60px rgba(0,0,0,.32)}
.list{left:110px;right:110px;top:690px;padding:40px 44px;border-radius:44px}
.list .ttl{font:400 50px/1 'Luckiest Guy';color:#fff;-webkit-text-stroke:4px ${C.ink};paint-order:stroke fill;margin-bottom:26px}
.list .row{display:flex;align-items:center;gap:24px;padding:14px 0;opacity:.62}
.list .row.on{opacity:1}
.list .box{flex:0 0 56px;height:56px;border-radius:18px;background:rgba(255,255,255,.22);border:3px solid rgba(255,255,255,.8);display:flex;align-items:center;justify-content:center}
.list .row.on .box{background:${C.teal};border-color:${C.teal}}
.list .box b{font:900 36px/1 Arial,sans-serif;color:#fff}
.list .txt{font:700 42px/1.15 -apple-system,'Segoe UI',Arial,sans-serif;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.35)}
.list .row.now .txt{color:#fff}
.emojis{inset:0}
.emo{position:absolute;width:190px;filter:drop-shadow(0 18px 24px rgba(0,0,0,.35))}
.tag{display:block;margin:0 auto 18px;width:max-content;padding:8px 22px;border-radius:30px;background:${C.teal};font:400 30px/1 'Luckiest Guy';font-style:normal;color:#fff;letter-spacing:.06em}
.chat{left:110px;right:110px;top:700px;display:flex;flex-direction:column;gap:22px;padding:34px;border-radius:48px}
.bub{max-width:76%;padding:22px 30px;border-radius:34px;font:600 40px/1.25 -apple-system,'Segoe UI',Arial,sans-serif;color:#fff}
.bub.b-out{align-self:flex-end;background:${C.blue};border-bottom-right-radius:10px}
.bub.b-in{align-self:flex-start;background:#3a3a3e;border-bottom-left-radius:10px}
.typing{display:flex;gap:10px;padding:28px 30px}
.typing i{width:16px;height:16px;border-radius:50%;background:#b8b8bd}
.clock{left:250px;right:250px;top:690px;padding:40px 0 34px;border-radius:48px;display:flex;flex-direction:column;align-items:center;gap:22px}
.ring{position:relative;width:280px;height:280px;border-radius:50%;border:12px solid #fff;background:rgba(18,16,13,.35)}
.ring b{position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px;border-radius:50%;background:#fff}
.hand{position:absolute;left:50%;top:50%;width:10px;height:108px;margin-left:-5px;margin-top:-108px;border-radius:6px;background:#F2B134;transform-origin:50% 100%}
.lbl{font:400 46px/1.1 'Luckiest Guy';color:#fff;-webkit-text-stroke:4px ${C.ink};paint-order:stroke fill;text-align:center}
.meter{left:150px;right:150px;top:700px;padding:38px 0 46px;border-radius:48px;display:flex;flex-direction:column;align-items:center;gap:26px}
.bat{position:relative;width:520px;height:150px;border:12px solid #fff;border-radius:34px;padding:12px;box-shadow:0 18px 40px rgba(0,0,0,.35)}
.bat::after{content:'';position:absolute;right:-34px;top:46px;width:20px;height:54px;border-radius:0 10px 10px 0;background:#fff}
.fill{width:100%;height:100%;border-radius:18px;transform-origin:0 50%}
.split{left:70px;right:70px;top:760px;display:flex;align-items:center;gap:24px}
.split span{flex:0 0 31%;font:400 46px/1.05 'Luckiest Guy';color:#fff;-webkit-text-stroke:5px ${C.ink};paint-order:stroke fill;text-align:center}
.split .line{position:relative;flex:1;height:10px;border-radius:5px;background:linear-gradient(90deg,#3BB273,#F2B134,#E5383B)}
.split .line i{position:absolute;left:-12px;top:-17px;width:44px;height:44px;border-radius:50%;background:#fff;box-shadow:0 6px 14px rgba(0,0,0,.35)}
.bubbles{inset:0}
.chip{position:absolute;max-width:470px;white-space:normal;line-height:1.15;padding:18px 32px;border-radius:40px;background:rgba(255,255,255,.88);border:1.5px solid rgba(255,255,255,.9);backdrop-filter:blur(16px);font:600 40px/1 -apple-system,'Segoe UI',Arial,sans-serif;color:${C.ink};box-shadow:0 12px 26px rgba(0,0,0,.3);white-space:nowrap}
.impact{left:40px;right:40px;top:760px;text-align:center}
.impact div{font:400 150px/1 'Luckiest Guy';color:#FFE58A;-webkit-text-stroke:9px ${C.ink};paint-order:stroke fill;text-shadow:0 16px 30px rgba(0,0,0,.4)}
.notewrap{left:0;right:0;top:720px;display:flex;justify-content:center}
.note{width:700px;padding:44px 46px 46px;border-radius:48px;font:400 58px/1.12 'Luckiest Guy';color:#fff;-webkit-text-stroke:4px ${C.ink};paint-order:stroke fill;text-align:center}
.umi{left:690px;top:1240px;width:300px}
.app{inset:0}
.app .store{position:absolute;left:150px;top:520px;width:780px;border-radius:40px;box-shadow:0 26px 60px rgba(0,0,0,.42)}
.app .phone{position:absolute;left:70px;top:960px;width:520px;filter:drop-shadow(0 34px 50px rgba(0,0,0,.5))}
${WHITE ? `
/* white theme: a calm white stage, solid white cards with a soft warm shadow, ink text */
#root{background:#F7F4EF}
.bgw{position:absolute;inset:0;z-index:0;background:radial-gradient(120% 80% at 50% 38%,#FFFFFF 0%,#FBF9F5 55%,#F1ECE4 100%)}
.glass{background:#FFFFFF;border:1.5px solid #ECE5DB;backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:0 22px 50px rgba(70,50,30,.12)}
.lbl,.note,.split span,.list .ttl{color:${C.ink};-webkit-text-stroke:0}
.list .txt,.list .row.now .txt{color:${C.ink};text-shadow:none}
.list .row{opacity:.5}.list .row.on{opacity:1}
.list .box{background:#F3EFE9;border-color:#D8D0C4}
.bat{border-color:${C.ink}}.bat::after{background:${C.ink}}
.ring{border-color:${C.ink};background:#FFFFFF}.ring b{background:${C.ink}}
.split .line i{background:${C.ink}}
.chip{border:1.5px solid #E6DED3;box-shadow:0 12px 26px rgba(70,50,30,.12)}
.chat{background:#FFFFFF}
.bub.b-in{background:#ECE8E2;color:${C.ink}}
.w{text-shadow:0 6px 14px rgba(0,0,0,.10)}
.app .store{border:1.5px solid #E7E1D9}
.cat,.vw video{filter:drop-shadow(0 22px 26px rgba(70,50,30,.22))}
.flash div{background:#2EC4C6}` : ""}
${SKETCH ? `
/* sketch: the cat explainer look (research/tiktok/cat_explainer_design) */
@font-face{font-family:'Kalam';src:url('assets/fonts/Kalam-Bold.ttf') format('truetype');font-weight:700}
@font-face{font-family:'Brush';src:url('assets/fonts/CaveatBrush-Regular.ttf') format('truetype')}
@font-face{font-family:'Hand';src:url('assets/fonts/PatrickHand-Regular.ttf') format('truetype')}
#root{background:#FFFFFF}
.bgw{background:#FFFFFF}
.cap{font-family:'Kalam',cursive;font-weight:700;line-height:1.14;letter-spacing:-.5px}
.w{color:${C.ink};-webkit-text-stroke:0;text-shadow:none;padding:0;margin:0;background:none!important}
.w.red{color:${C.red};background:none!important;-webkit-text-stroke:0}
.titlecap{top:330px}
.titlecap .ttl{font:104px/1.0 'Brush',cursive}
.titlecap .tsub{margin-top:26px;font:700 54px/1.2 'Kalam',cursive}
.signalcap{top:655px;font:700 44px/1 'Kalam',cursive}
.signalcap .w{color:#6E6A64}
.cat,.vw video{filter:none}
.bow{position:absolute;transform:rotate(-14deg)}
.glass{background:#FFFFFF;border:4px solid ${C.ink};box-shadow:none}
.chat{border-radius:40px}
.bub.b-out{background:#FFFFFF;color:${C.ink};border:3px solid ${C.ink}}
.bub.b-in{background:#F1EEEA;color:${C.ink};border:3px solid ${C.ink}}
.bub{font:400 44px/1.2 'Hand',cursive}
.list .ttl,.lbl,.split span{font-family:'Kalam',cursive;font-weight:700;color:${C.ink};-webkit-text-stroke:0}
.list .txt{font:400 46px/1.15 'Hand',cursive}
.list .row.on .box{background:#FFFFFF;border-color:${C.ink}}
.list .box b{color:${C.red};font:700 44px/1 'Kalam'}
.note{font:700 58px/1.12 'Kalam',cursive;color:${C.ink};-webkit-text-stroke:0}
.impact div{font:170px/1 'Brush',cursive;color:${C.red};-webkit-text-stroke:0;text-shadow:none}
.chip{background:#FFFFFF;border:3px solid ${C.ink};box-shadow:none;font:400 44px/1.15 'Hand',cursive}
.bubble{position:absolute;display:flex;align-items:center;justify-content:center;text-align:center;font:46px/1.15 'Hand',cursive;color:${C.ink}}
.bubble svg{position:absolute;inset:0;overflow:visible}
.bubble span{position:relative;padding:0 36px;margin-top:-6px}
.numwrap{left:0;right:0;top:460px;text-align:center}
.num{font:300px/1 'Brush',cursive;color:${C.red}}
.numline{margin:24px auto 0;max-width:860px;font:700 62px/1.16 'Kalam',cursive;color:${C.ink}}
.arrowwrap{inset:0}
.arrowwrap svg{position:absolute;inset:0;overflow:visible}
.arrownote{position:absolute;width:300px;text-align:center;font:700 50px/1.05 'Kalam',cursive;color:${C.red};transform:rotate(-6deg)}
.app .store{box-shadow:none;border:4px solid ${C.ink}}
.app .phone{filter:none}` : ""}
${CLEAN ? `
/* clean (v8): modern components on a flat warm-white stage */
@font-face{font-family:'Inter';src:url('assets/fonts/Inter.ttf') format('truetype');font-weight:100 900}
#root,.bgw{background:#FAF9F7}
.cap{font-family:'Luckiest Guy',sans-serif;font-weight:400;line-height:1.12;letter-spacing:.5px}
.w{color:${C.ink};-webkit-text-stroke:0;text-shadow:none}
.w.red{color:#E8433A}
.titlecap{top:320px;display:flex;flex-direction:column;align-items:center;gap:26px}
.titlecap .ttl{font:96px/1.04 'Luckiest Guy',sans-serif}
.titlecap .tsub{margin:0;font:56px/1.1 'Luckiest Guy',sans-serif}
.by{opacity:0;margin-top:6px;padding:14px 30px;border-radius:999px;background:#fff;box-shadow:var(--sh);font:600 34px/1 'Inter';color:#8C8780;white-space:nowrap}
.by b{color:${C.ink};font-weight:700}
:root{--sh:0 1px 2px rgba(22,20,18,.04),0 6px 14px rgba(22,20,18,.06),0 24px 48px rgba(22,20,18,.09)}
#root{--sh:0 1px 2px rgba(22,20,18,.04),0 6px 14px rgba(22,20,18,.06),0 24px 48px rgba(22,20,18,.09)}
.cat,.vw video{filter:drop-shadow(0 18px 22px rgba(22,20,18,.16))}
.ground{position:absolute;height:46px;border-radius:50%;background:radial-gradient(closest-side,rgba(22,20,18,.16),rgba(22,20,18,0))}
.glass{background:#fff;border:0;border-radius:56px;box-shadow:var(--sh);backdrop-filter:none}
.lbl,.list .ttl{font:700 28px/1 'Inter';letter-spacing:2.4px;text-transform:uppercase;color:#8C8780;-webkit-text-stroke:0}
.list{padding:44px 52px}
.list .ttl{margin-bottom:10px}
.list .row{opacity:1;padding:14px 0}
.list .txt{font:650 44px/1.12 'Inter';letter-spacing:-.6px;color:${C.ink};text-shadow:none}
.list .row:not(.on) .txt{color:#B5AFA7}
.list .box{flex:0 0 60px;height:60px;border-radius:50%;border:0;background:transparent;box-shadow:inset 0 0 0 4px #DDD7CE}
.list .row.on .box{background:#E8433A;box-shadow:none}
.list .box b{color:#fff;font:800 32px/1 'Inter'}
.meter{padding:44px 52px 50px;gap:30px}
.bat{width:100%;height:34px;border:0;border-radius:999px;padding:0;background:#F0EDE8;box-shadow:none;overflow:hidden}
.bat::after{display:none}
.fill{border-radius:999px;background:linear-gradient(90deg,#F6B26B,#E8433A)!important}
.clock{padding:44px 0 40px}
.ring{width:260px;height:260px;border:16px solid #F0EDE8;background:#fff}
.ring b{background:${C.ink}}
.hand{background:#E8433A;width:12px;margin-left:-6px}
.clock .lbl{font:700 46px/1 'Inter';letter-spacing:-1px;text-transform:none;color:${C.ink}}
.split{left:110px;right:110px;padding:40px 46px;background:#fff;border-radius:56px;box-shadow:var(--sh);gap:22px}
.split span{font:700 42px/1.05 'Inter';letter-spacing:-.8px;color:${C.ink};-webkit-text-stroke:0}
.split .line{height:14px;background:linear-gradient(90deg,#F6B26B,#E8433A)}
.split .line i{background:#fff;box-shadow:0 2px 8px rgba(22,20,18,.25)}
.notewrap .note{width:760px;padding:44px 52px;border-radius:56px;font:700 52px/1.15 'Inter';letter-spacing:-1px;color:${C.ink};-webkit-text-stroke:0}
.chip{background:#fff;border:0;box-shadow:var(--sh);font:600 40px/1.15 'Inter';letter-spacing:-.5px;color:${C.ink};border-radius:999px;padding:20px 34px}
.chat{padding:40px;border-radius:56px}
.bub{font:600 42px/1.22 'Inter';letter-spacing:-.6px}
.bub.b-out{background:#0A84FF;color:#fff;border:0}
.bub.b-in{background:#ECE9E4;color:${C.ink};border:0}
.impact div{font:170px/1 'Luckiest Guy',sans-serif;color:#E8433A;-webkit-text-stroke:16px #fff;paint-order:stroke fill;text-shadow:none;filter:drop-shadow(0 18px 26px rgba(22,20,18,.14))}
.num{font:330px/1 'Luckiest Guy',sans-serif;color:#E8433A;-webkit-text-stroke:16px #fff;paint-order:stroke fill;filter:drop-shadow(0 18px 26px rgba(22,20,18,.14))}
.numline{font:64px/1.1 'Luckiest Guy',sans-serif;color:${C.ink}}
.cbubble{position:absolute}
.cbubble .speaker{margin:0 0 12px 24px;font:600 28px/1 'Inter';color:#8C8780}
.cbubble .cbody{position:relative;background:#fff;border-radius:48px;box-shadow:var(--sh);padding:34px 44px;font:600 46px/1.22 'Inter';letter-spacing:-.6px;color:${C.ink}}
.cbubble.say .cbody::after{content:'';position:absolute;left:var(--tail);bottom:-14px;width:44px;height:44px;background:#fff;border-radius:0 0 22px 0;transform:rotate(45deg) skew(8deg,8deg)}
.cbubble.think .cbody{background:#EFECE7;box-shadow:none;color:#3E3A35;font-style:italic;text-align:center}
.tdot{position:absolute;border-radius:50%;background:#EFECE7}
.app .store{border:0;box-shadow:var(--sh)}
.app .phone{filter:drop-shadow(0 30px 44px rgba(22,20,18,.22))}
.flash div{background:#fff}` : ""}
</style>
<div id="root" data-composition-id="kittie" data-start="0" data-duration="${D}" data-width="1080" data-height="1920" data-layout-allow-overlap data-layout-allow-overflow>
${layers.join("\n")}
</div>
<script>
const tl = gsap.timeline({ paused: true });
const A = ${JSON.stringify(anims)};
for (const a of A) {
  if (a.set) tl.set(a.set, a.vals, a.at);
  else tl.fromTo(a.sel, a.from, a.to, a.at);
}
window.__timelines = window.__timelines || {};
window.__timelines["kittie"] = tl;
</script>
</template>
`);

fs.writeFileSync(path.join(JOB, "index.html"), `<!doctype html>
<html lang="de" data-resolution="portrait">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1080px; height: 1920px; overflow: hidden; background: #1a1612; }
      #root { position: relative; width: 1080px; height: 1920px; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${D}" data-width="1080" data-height="1920">
      <div id="kittie" class="clip" data-composition-id="kittie" data-composition-src="compositions/kittie.html" data-start="0" data-duration="${D}" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920"></div>
      <audio id="voice" class="clip" src="assets/voiceover.mp3" data-start="0" data-duration="${D}" data-volume="1" data-track-index="9"></audio>
      ${audio.join("\n      ")}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`);

fs.writeFileSync(path.join(JOB, "audio_manifest.json"), JSON.stringify({ voice: { asset: "assets/voiceover.mp3", duration: D, volume: 1 }, events: amanifest }, null, 1));
fs.writeFileSync(path.join(JOB, "beat_plan.json"), JSON.stringify(plan, null, 1));
const uiCount = plan.filter((p) => p.ui).length, archetypes = new Set(plan.map((p) => p.ui || (p.insert ? "insert" : "plain")));
let plainRun = 0, maxPlain = 0;
for (const p of plan) { plainRun = !p.ui && !p.insert ? plainRun + 1 : 0; maxPlain = Math.max(maxPlain, plainRun); }
fs.writeFileSync(path.join(JOB, "job.md"), `# ${S.title}

- topic: ${S.topic?.lane || S.topic || ""} · hook: ${S.beats[0].text} · cta: ${S.cta || ""}
- share mechanic: ${S.topic?.share || ""}
- voice: ${S.provider || "edge"} ${S.voice || ""} · duration ${D}s · beats ${plan.length} · fuzzy tokens ${CUE.fuzzy}
- UI beats: ${uiCount}/${plan.length} (${Math.round((100 * uiCount) / plan.length)}%) · frame archetypes: ${archetypes.size} (${[...archetypes].join(", ")})
- longest run of plain cat beats: ${maxPlain}
- sound events: ${amanifest.length} (${amanifest.filter((a) => a.reason.startsWith("transition")).length} whooshes, ${amanifest.filter((a) => a.reason.startsWith("native")).length} native, ${amanifest.filter((a) => a.reason.startsWith("beat sfx")).length} beat sfx)
- final: final.mp4 (after render + qa)
`);
console.log(`kittie: ${plan.length} beats, ${D}s, ${archetypes.size} archetypes, ${amanifest.length} sound events, max plain run ${maxPlain}`);
