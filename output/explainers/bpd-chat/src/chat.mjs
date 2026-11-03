// The "BPD group chat" template: a topic file (src/topics/*.json) becomes a silent group-chat video.
// The brain parts are the members, a DBT skill joins the chat, the cats from the kit are avatars and
// reaction clips. Reading speed sets the timing; the post gets its sound in the TikTok app.
//
//   node src/chat.mjs src/topics/radical-acceptance-train.json [out-dir]
// Without out-dir the composition is written into this project; the web app passes a job folder
// that links to this project's assets.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const T = JSON.parse(fs.readFileSync(path.resolve(process.argv[2] || "src/topics/radical-acceptance-train.json"), "utf8"));
const OUT = process.argv[3] ? path.resolve(process.argv[3]) : ROOT;
const APP = JSON.parse(fs.readFileSync(path.join(ROOT, "src/app.json"), "utf8"));
const r3 = (x) => Math.round(x * 1000) / 1000;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const C = { blue: "#0A84FF", grey: "#E9E9EB", text: "#111111", sub: "#8E8E93", bar: "#F6F6F8", line: "#E2E2E6", coral: "#FF5A3C" };
const clipLen = (n) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path.join(ROOT, `assets/cats/${n}.webm`)]).toString().trim());

// ---------- schedule (reading speed) ----------
let t = 0.35;
const ev = [];
let prevFrom = null;
T.messages.forEach((m, i) => {
  const e = { i, m };
  const len = (m.text || m.card?.line || m.caption || "").length;
  if (m.system) {
    e.appear = t; t += 1.0;
  } else if (m.unsent) {
    e.typingStart = t; e.typingDur = m.unsent; e.appear = t + m.unsent; t = e.appear + 1.1;
  } else if (m.from === "me" && i === 0) {
    // the hook is already sent on frame 0, so the first frame (and the thumbnail) reads on its own
    e.appear = 0; t = 0.9 + len * 0.03;
  } else if (m.from === "me") {
    e.typeStart = t; e.typeDur = Math.min(1.5, Math.max(0.45, len / 26));
    e.appear = t + e.typeDur; t = e.appear + 0.38 + len * 0.027;
  } else {
    e.typingStart = t; e.typingDur = m.media || m.appcard ? 0.5 : Math.min(0.85, 0.45 + len * 0.008);
    e.appear = t + e.typingDur;
    t = e.appear + (m.appcard ? 3.4 : m.media ? 1.7 : m.card ? 2.4 : 0.34 + len * 0.034);
  }
  e.showName = !m.system && m.from !== "me" && m.from !== prevFrom;
  prevFrom = m.system ? null : m.from;
  if (m.react) e.reactAt = e.appear + 0.55;
  ev.push(e);
});
const D = r3(t + 1.6);

// ---------- markup ----------
const member = (k) => T.members[k];
const avatarImg = (file) => `<img${file === APP.icon ? ' class="ic"' : ""} src="assets/cats/${file}">`;
const heart = (fill) => `<svg width="40" height="36" viewBox="-110 -140 220 220"><path d="M0 70 C-18 24 -100 0 -100 -64 C-100 -114 -46 -138 0 -100 C46 -138 100 -114 100 -64 C100 0 18 24 0 70 Z" fill="${fill}"/></svg>`;
const rows = ev.map((e) => {
  const m = e.m, id = `m${e.i}`;
  if (m.system) {
    return `<div id="${id}" class="row sys">${m.avatar ? `<span class="sav">${avatarImg(m.avatar)}</span>` : ""}${esc(m.system)}</div>`;
  }
  const rxInner = m.react === "haha" ? '<b class="rxt">HA</b>' : m.react === "bang" ? '<b class="rxt">!!</b>' : heart("#fff");
  const react = m.react ? `<div id="${id}-rx" class="rx">${rxInner}</div>` : "";
  let body;
  if (m.media) {
    const len = clipLen(m.media);
    const dur = r3(Math.min(len, D - e.appear));
    body = `<div class="bub media" style="width:${m.w}px;height:${m.h}px">
      <img id="${id}-p" class="poster" src="assets/cats/${m.media}_poster.png">
      <video id="${id}-v" class="clip vid" src="assets/cats/${m.media}.webm" data-start="${r3(e.appear)}" data-duration="${dur}" muted playsinline></video>
      ${m.caption ? `<div class="mcap">${esc(m.caption)}</div>` : ""}${react}</div>`;
  } else if (m.appcard) {
    const full = Math.floor(APP.rating), part = APP.rating - full;
    const stars = Array.from({ length: 5 }, (_, k) => {
      const fill = k < full ? 1 : k === full ? part : 0;
      return `<svg width="34" height="34" viewBox="0 0 24 24"><defs><linearGradient id="${id}-g${k}"><stop offset="${fill}" stop-color="#8E8E93"/><stop offset="${fill}" stop-color="#D1D1D6"/></linearGradient></defs><path d="M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8 5.7 21.4l1.5-7.1L1.8 9.4 9 8.6z" fill="url(#${id}-g${k})"/></svg>`;
    }).join("");
    const spark = (sid, x, y, sz) => `<svg id="${sid}" class="spk" style="left:${x}px;top:${y}px" width="${sz}" height="${sz}" viewBox="-50 -50 100 100"><path d="M0 -46 C6 -12 12 -6 46 0 C12 6 6 12 0 46 C-6 12 -12 6 -46 0 C-12 -6 -6 -12 0 -46 Z" fill="#FFD43B" stroke="#111" stroke-width="5" stroke-linejoin="round"/></svg>`;
    body = `<div class="bub app">
      <div class="q"><svg width="38" height="38" viewBox="0 0 40 40"><circle cx="16" cy="16" r="11" fill="none" stroke="#8E8E93" stroke-width="4"/><path d="M25 25 L35 35" stroke="#8E8E93" stroke-width="4" stroke-linecap="round"/></svg><span id="${id}-q"></span><i class="caret"></i></div>
      <div id="${id}-res" class="res"><img class="aic" src="assets/cats/${APP.icon}">
        <div class="ainfo"><div class="an">${esc(APP.name)}</div><div class="a2">${esc(APP.line2)}</div><div class="ast">${stars}<span>${APP.count}</span></div></div>
        <div id="${id}-get" class="get">GET</div>${spark(id + "-s1", 598, -6, 54)}${spark(id + "-s2", 760, 30, 44)}</div></div>`;
  } else if (m.card) {
    body = `<div class="bub card"><div class="ct">${esc(m.card.title)}</div><div class="cl">${esc(m.card.line).replace(/[=→]/, (x) => `<b>${x}</b>`)}</div>${react}</div>`;
  } else {
    body = `<div class="bub">${esc(m.text || "")}${react}</div>`;
  }
  if (m.from === "me") return `<div id="${id}" class="row out">${body}</div>`;
  const mem = member(m.from);
  if (m.unsent) {
    return `<div id="${id}" class="row in uns">
    <div class="line"><div class="mav">${avatarImg(mem.avatar)}</div><div class="slot"><div id="${id}-typ" class="typ"><i></i><i></i><i></i></div></div></div>
    <div id="${id}-u" class="unote">${esc(mem.name)} unsent a message</div></div>`;
  }
  return `<div id="${id}" class="row in">${e.showName ? `<div class="who">${esc(mem.name)}</div>` : ""}
    <div class="line"><div class="mav">${e.showName ? avatarImg(mem.avatar) : ""}</div><div class="slot"><div id="${id}-typ" class="typ"><i></i><i></i><i></i></div><div id="${id}-b" class="pre">${body}</div></div></div></div>`;
}).join("\n");

const baseMembers = Object.entries(T.members).filter(([, v]) => !v.joins);
const joiners = Object.entries(T.members).filter(([, v]) => v.joins);
const stackW = 82, n0 = baseMembers.length;
const stackLeft = (n) => 540 - (96 + (n - 1) * stackW) / 2;
const header = `
<div id="top" data-layout-allow-occlusion>
 <div class="status"><span>${esc(T.clock || "9:41")}</span>
  <svg class="sb" width="150" height="40" viewBox="0 0 150 40"><rect x="0" y="22" width="9" height="14" rx="2" fill="#111"/><rect x="14" y="16" width="9" height="20" rx="2" fill="#111"/><rect x="28" y="9" width="9" height="27" rx="2" fill="#111"/><rect x="42" y="2" width="9" height="34" rx="2" fill="#111"/>
   <rect x="78" y="6" width="58" height="28" rx="8" fill="none" stroke="#111" stroke-width="3"/><rect x="83" y="11" width="38" height="18" rx="4" fill="#111"/><rect x="139" y="15" width="5" height="10" rx="2" fill="#111"/></svg></div>
 <svg class="back" width="40" height="60" viewBox="0 0 40 60"><path d="M32 6 L8 30 L32 54" fill="none" stroke="${C.blue}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>
 <div id="stack" data-layout-allow-overflow style="left:${stackLeft(n0 + joiners.length)}px">${baseMembers.map(([k, v], i) => `<div class="av" style="left:${i * stackW}px">${avatarImg(v.avatar)}</div>`).join("")}
  ${joiners.map(([k, v], i) => `<div id="av-${k}" class="av join" style="left:${(n0 + i) * stackW}px">${avatarImg(v.avatar)}</div>`).join("")}</div>
 <div class="gname">${esc(T.group)}</div>
 <div id="gsub" class="gsub">${esc(baseMembers.map(([, v]) => v.name).join(", "))}</div>
</div>`;
const bar = `
<div id="bar" data-layout-allow-occlusion>
 <svg class="plus" width="70" height="70" viewBox="0 0 70 70"><circle cx="35" cy="35" r="32" fill="${C.grey}"/><path d="M35 20 L35 50 M20 35 L50 35" stroke="${C.sub}" stroke-width="6" stroke-linecap="round"/></svg>
 <div class="field"><span id="ph">iMessage</span><span id="ftx"></span></div>
 <svg id="send" width="72" height="72" viewBox="0 0 72 72"><circle cx="36" cy="36" r="34" fill="${C.blue}"/><path d="M36 52 L36 22 M24 33 L36 21 L48 33" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>
</div>`;

// what the browser needs to build the timeline once fonts are in and rows can be measured
const plan = ev.map((e) => ({
  id: `m${e.i}`, kind: e.m.system ? "sys" : e.m.unsent ? "unsent" : e.m.from === "me" ? "out" : "in",
  appear: r3(e.appear), typingStart: e.typingStart != null ? r3(e.typingStart) : null, typingDur: e.typingDur ? r3(e.typingDur) : null,
  typeStart: e.typeStart != null ? r3(e.typeStart) : null, typeDur: e.typeDur ? r3(e.typeDur) : null, text: e.m.from === "me" ? e.m.text : null,
  reactAt: e.reactAt ? r3(e.reactAt) : null, join: e.m.join || null,
  vidEnd: e.m.media ? r3(e.appear + Math.min(clipLen(e.m.media), D - e.appear)) : null,
  app: e.m.appcard ? { query: APP.query, end: D } : null,
}));
const joinNames = Object.fromEntries(joiners.map(([k, v]) => [k, v.name]));
const joinedNames = {};
{ const names = baseMembers.map(([, v]) => v.name); for (const e of ev) if (e.m.join) { names.push(T.members[e.m.join].name); joinedNames[e.m.join] = names.join(", "); } }

const FONT = `@font-face{font-family:'Inter';src:url('assets/fonts/Inter.ttf') format('truetype');font-weight:300 900}`;
fs.mkdirSync(path.join(OUT, "compositions"), { recursive: true });
fs.writeFileSync(path.join(OUT, "compositions/chat.html"), `<template>
<style>${FONT}
#root{position:absolute;inset:0;background:#fff;font-family:'Inter',sans-serif;overflow:hidden}
#top{position:absolute;left:0;right:0;top:0;height:400px;background:${C.bar};border-bottom:2px solid ${C.line};z-index:3}
.status{position:absolute;left:70px;right:60px;top:34px;font:600 40px/1 'Inter';color:#111;display:flex;justify-content:space-between;align-items:center}
.back{position:absolute;left:40px;top:180px}
#stack{position:absolute;top:150px;height:100px}
.av{position:absolute;top:0;width:96px;height:96px;border-radius:50%;overflow:hidden;background:${C.grey};border:4px solid ${C.bar}}
.av img,.mav img,.sav img{position:absolute;left:50%;top:50%;height:150%;transform:translate(-50%,-38%)}
.join{opacity:0}
.gname{position:absolute;left:0;right:0;top:268px;text-align:center;font:650 44px 'Inter';color:#111}
.gsub{position:absolute;left:60px;right:60px;top:326px;text-align:center;font:500 29px 'Inter';color:${C.sub};white-space:nowrap}
#col{position:absolute;left:0;right:0;top:430px;display:flex;flex-direction:column;gap:14px;padding-bottom:40px}
.row{opacity:0;position:relative}
.row.out{align-self:flex-end;margin-right:40px;max-width:780px;transform-origin:100% 100%}
.row.in{margin-left:40px;max-width:860px}
.row.sys{align-self:center;font:500 31px/1.2 'Inter';color:${C.sub};margin:14px 0;display:flex;align-items:center;gap:14px}
.sav{position:relative;width:52px;height:52px;border-radius:50%;overflow:hidden;background:${C.grey};display:inline-block}
.who{font:500 28px 'Inter';color:${C.sub};margin:10px 0 6px 118px}
.line{display:flex;align-items:flex-end;gap:22px}
.mav{position:relative;flex:none;width:86px;height:86px;border-radius:50%;overflow:hidden}
.mav:not(:empty){background:${C.grey}}
.slot{position:relative}
.bub{position:relative;font:500 52px/1.22 'Inter';padding:26px 40px;border-radius:48px;max-width:720px}
.in .bub{background:${C.grey};color:${C.text}}
.out .bub{background:${C.blue};color:#fff}
.pre{opacity:0;transform-origin:0 100%}
.typ{position:absolute;left:0;top:0;width:150px;height:96px;border-radius:48px;background:${C.grey};display:flex;align-items:center;justify-content:center;gap:12px;opacity:0}
.typ i{display:block;width:20px;height:20px;border-radius:50%;background:#A2A2A8}
.media{padding:0;overflow:hidden;background:#DCEBFF !important}
.media .poster,.media .vid{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain;object-position:50% 100%}
.mcap{position:absolute;left:0;right:0;bottom:30px;text-align:center;font:900 62px/1 'Inter';color:#fff;text-shadow:0 0 0 #111,4px 4px 0 #111,-4px 4px 0 #111,4px -4px 0 #111,-4px -4px 0 #111}
img.ic{left:0 !important;top:0 !important;width:100%;height:100% !important;transform:none !important;object-fit:cover}
.app{background:#fff !important;border:3px solid ${C.line};width:820px;max-width:820px !important;padding:30px 32px 36px;border-radius:44px}
.q{height:84px;border-radius:24px;background:#EEEEF0;display:flex;align-items:center;gap:16px;padding:0 24px;font:500 42px 'Inter';color:#111}
.caret{display:block;width:4px;height:46px;background:${C.blue};margin-left:-10px}
.res{position:relative;display:flex;align-items:center;gap:30px;margin-top:34px;opacity:0}
.aic{width:170px;height:170px;border-radius:38px;border:2px solid ${C.line};flex:none}
.an{font:700 46px/1.1 'Inter';color:#111}.a2{font:500 34px/1.3 'Inter';color:${C.sub};margin-top:4px}
.ast{display:flex;align-items:center;gap:2px;margin-top:12px;font:500 30px 'Inter';color:${C.sub}}.ast span{margin-left:10px}
.get{margin-left:auto;background:${C.blue};color:#fff;font:800 40px/1 'Inter';padding:22px 44px;border-radius:44px}
.spk{position:absolute;opacity:0}
.card{background:#fff !important;border:3px solid ${C.line};padding:30px 40px 34px}
.ct{font:600 32px 'Inter';color:${C.sub};margin-bottom:12px}
.cl{font:750 54px/1.15 'Inter';color:#111}
.cl b{color:${C.coral}}
.rxt{font:900 30px/1 'Inter';color:#fff;letter-spacing:-.02em}
.uns{align-self:stretch;margin-right:40px;max-width:none !important}
.uns .slot{height:96px;width:150px}
.unote{position:absolute;left:-40px;right:-40px;top:30px;text-align:center;font:500 31px 'Inter';color:${C.sub};opacity:0}
.rx{position:absolute;right:-22px;top:-30px;width:74px;height:74px;border-radius:50%;background:${C.blue};border:5px solid #fff;display:grid;place-items:center;opacity:0}
#bar{position:absolute;left:0;right:0;bottom:0;height:210px;background:${C.bar};border-top:2px solid ${C.line};z-index:3}
.plus{position:absolute;left:44px;top:46px}
.field{position:absolute;left:136px;right:130px;top:40px;min-height:84px;border:2px solid #D1D1D6;border-radius:42px;font:500 40px/80px 'Inter';color:#111;padding:0 34px;white-space:nowrap;overflow:hidden}
#ph{color:${C.sub};position:absolute;left:34px}
#send{position:absolute;right:40px;top:46px;opacity:0}
</style>
<div id="root" data-composition-id="chat" data-width="1080" data-height="1920" data-layout-allow-overlap>
<div id="col" data-layout-allow-overflow>
${rows}
</div>
${header}
${bar}
</div>
<script>
const tl = gsap.timeline({ paused: true });
const PLAN = ${JSON.stringify(plan)};
const JOIN = ${JSON.stringify(joinNames)};
const SUBS = ${JSON.stringify(joinedNames)};
const VIEW = 1920 - 210 - 430 - 26; // visible height of the message column
document.fonts.ready.then(() => {
  const col = document.getElementById("col");
  let scroll = 0;
  const reveal = (row, at) => {
    const need = row.offsetTop + row.offsetHeight - VIEW;
    if (need > scroll) {
      tl.to("#col", { y: -need, duration: 0.34, ease: "power2.out" }, at);
      scroll = need;
    }
  };
  for (const p of PLAN) {
    const row = document.getElementById(p.id);
    const sel = "#" + p.id;
    if (p.kind === "sys") {
      reveal(row, p.appear - 0.05);
      tl.fromTo(sel, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" }, p.appear);
      if (p.join) {
        tl.fromTo("#av-" + p.join, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(2)" }, p.appear + 0.1);
        tl.set("#gsub", { textContent: SUBS[p.join] }, p.appear + 0.1);
      }
    } else if (p.kind === "unsent") {
      reveal(row, p.typingStart - 0.05);
      tl.set(sel, { opacity: 1 }, p.typingStart);
      tl.fromTo(sel + "-typ", { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(2)" }, p.typingStart);
      const dots = row.querySelectorAll(".typ i");
      for (let k = 0; k * 0.3 < p.typingDur - 0.1; k++)
        dots.forEach((d, j) => tl.fromTo(d, { y: 0 }, { y: -10, duration: 0.12, yoyo: true, repeat: 1, ease: "sine.inOut", immediateRender: false }, p.typingStart + k * 0.3 + j * 0.08));
      tl.to(sel + " .line", { opacity: 0, duration: 0.2 }, p.appear);
      tl.fromTo(sel + "-u", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" }, p.appear + 0.1);
    } else if (p.kind === "out" && p.typeStart == null) {
      tl.set(sel, { opacity: 1 }, 0);
    } else if (p.kind === "out") {
      tl.set("#ph", { opacity: 0 }, p.typeStart);
      tl.set("#send", { opacity: 1 }, p.typeStart);
      for (let i = 0; i <= p.text.length; i++) tl.set("#ftx", { textContent: p.text.slice(0, i) }, Math.min(p.appear - 0.02, p.typeStart + (p.typeDur * i) / p.text.length));
      tl.set("#ftx", { textContent: "" }, p.appear);
      tl.set("#ph", { opacity: 1 }, p.appear);
      tl.set("#send", { opacity: 0 }, p.appear);
      reveal(row, p.appear - 0.05);
      tl.fromTo(sel, { opacity: 0, y: 40, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "back.out(1.6)" }, p.appear);
    } else {
      reveal(row, p.typingStart - 0.05);
      tl.set(sel, { opacity: 1 }, p.typingStart);
      const who = row.querySelector(".who"), mav = row.querySelector(".mav");
      if (who) tl.fromTo(who, { opacity: 0 }, { opacity: 1, duration: 0.2 }, p.typingStart);
      tl.fromTo(sel + "-typ", { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(2)" }, p.typingStart);
      const dots = row.querySelectorAll(".typ i");
      for (let k = 0; k * 0.3 < p.typingDur - 0.1; k++) {
        dots.forEach((d, j) => tl.fromTo(d, { y: 0 }, { y: -10, duration: 0.12, yoyo: true, repeat: 1, ease: "sine.inOut", immediateRender: false }, p.typingStart + k * 0.3 + j * 0.08));
      }
      tl.set(sel + "-typ", { opacity: 0 }, p.appear);
      tl.fromTo(sel + "-b", { opacity: 0, scale: 0.9, y: 20 }, { opacity: 1, scale: 1, y: 0, duration: 0.3, ease: "back.out(1.6)" }, p.appear);
    }
    // the poster shows through the clip's transparent parts, so it only stands in before and after the clip
    if (p.vidEnd) {
      tl.set(sel + "-p", { opacity: 0 }, p.appear);
      tl.set(sel + "-p", { opacity: 1 }, p.vidEnd);
    }
    if (p.app) {
      const q = p.query;
      for (let i = 0; i <= p.app.query.length; i++) tl.set(sel + "-q", { textContent: p.app.query.slice(0, i) }, p.appear + 0.3 + (0.6 * i) / p.app.query.length);
      tl.fromTo(sel + "-res", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.35, ease: "back.out(1.6)" }, p.appear + 1.05);
      tl.fromTo(sel + "-get", { scale: 1 }, { scale: 1.12, duration: 0.18, yoyo: true, repeat: 1, ease: "sine.inOut", immediateRender: false }, p.appear + 1.7);
      // the two sparkles twinkle by the GET button until the end
      [["-s1", 0], ["-s2", 0.35]].forEach(([s, off]) => {
        tl.fromTo(sel + s, { opacity: 0, scale: 0.3, rotation: -30 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.3, ease: "back.out(2)" }, p.appear + 1.3 + off);
        for (let k = p.appear + 1.8 + off; k < p.app.end - 0.4; k += 0.7)
          tl.fromTo(sel + s, { scale: 1, rotation: 0 }, { scale: 0.7, rotation: 20, duration: 0.35, yoyo: true, repeat: 1, ease: "sine.inOut", immediateRender: false }, k);
      });
    }
    if (p.reactAt) tl.fromTo(sel + "-rx", { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(2.4)" }, p.reactAt);
  }
  tl.set({}, {}, ${D});
  window.__timelines["chat"] = tl;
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
      html, body { width: 1080px; height: 1920px; overflow: hidden; background: #fff; }
      #root { position: relative; width: 1080px; height: 1920px; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${D}" data-width="1080" data-height="1920">
      <div id="chat" data-composition-id="chat" data-composition-src="compositions/chat.html" data-start="0" data-duration="${D}" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920"></div>
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`);
console.log(`chat: ${ev.length} messages, ${D}s`);
