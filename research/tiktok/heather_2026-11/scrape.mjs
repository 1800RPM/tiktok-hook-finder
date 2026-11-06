// Last 20 posts of @heather.xoxo (Vent Now network): download slides, transcribe overlay text with Claude vision.
// Run from repo root: node research/tiktok/heather_2026-11/scrape.mjs  (needs ANTHROPIC_API_KEY in env)
import fs from "node:fs";
import path from "node:path";
const DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1"));
const posts = [...JSON.parse(fs.readFileSync(path.join(DIR, "page1.json"))).aweme_list,
  ...JSON.parse(fs.readFileSync(path.join(DIR, "page2.json"))).aweme_list];
fs.mkdirSync(path.join(DIR, "slides"), { recursive: true });
const prevFile = path.join(DIR, "posts.json");
const prev = fs.existsSync(prevFile) ? Object.fromEntries(JSON.parse(fs.readFileSync(prevFile)).map((p) => [p.id, p.slides])) : {};

const PROMPT = `These are the slides of one TikTok photo carousel, in order. Transcribe the overlay text of EVERY slide exactly as written: keep spelling, lowercase, punctuation, emojis and line breaks (one "\\n" per visual line break, "\\n\\n" for an empty line). Ignore text that is part of the photo itself (signs, shirts). If a slide has no overlay text, return "". Also add one short note per slide on what the photo shows (max 8 words).
Return ONLY JSON: {"slides":[{"text":"...","photo":"..."}]}`;

async function transcribe(files) {
  const content = files.map((f) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: fs.readFileSync(f).toString("base64") } }));
  content.push({ type: "text", text: PROMPT });
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-5-5", max_tokens: 8000, messages: [{ role: "user", content }] }),
  }).then((r) => r.json());
  const txt = (r.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
  const start = txt.indexOf("{");
  if (start < 0) throw new Error("no json: " + JSON.stringify(r).slice(0, 300));
  for (let end = txt.lastIndexOf("}"); end > start; end = txt.lastIndexOf("}", end - 1)) {
    try { return JSON.parse(txt.slice(start, end + 1)).slides; } catch {}
  }
  throw new Error("unparseable: " + txt.slice(0, 300));
}

const out = await Promise.all(posts.map(async (v, i) => {
  const imgs = v.image_post_info?.images || [];
  const files = await Promise.all(imgs.map(async (im, j) => {
    const url = im.display_image.url_list.find((u) => u.endsWith(".jp")) || im.display_image.url_list.at(-1);
    const f = path.join(DIR, "slides", `${String(i + 1).padStart(2, "0")}_${v.aweme_id}_${j + 1}.jpg`);
    if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(await (await fetch(url)).arrayBuffer()));
    return f;
  }));
  let slides = prev[v.aweme_id] || [];
  if (!slides.length) try { slides = await transcribe(files); } catch (e) { console.error(v.aweme_id, e.message); }
  const s = v.statistics;
  return { n: i + 1, id: v.aweme_id, url: `https://www.tiktok.com/@heather.xoxo/photo/${v.aweme_id}`,
    date: new Date(v.create_time * 1000).toISOString().slice(0, 10), pinned: !!v.is_top,
    plays: s.play_count, likes: s.digg_count, shares: s.share_count, saves: s.collect_count, comments: s.comment_count,
    caption: v.desc, music: v.music?.title, slides };
}));
fs.writeFileSync(path.join(DIR, "posts.json"), JSON.stringify(out, null, 1));

const k = (x) => x >= 1e6 ? (x / 1e6).toFixed(1) + "M" : x >= 1e3 ? Math.round(x / 1e3) + "K" : x;
let md = `# @heather.xoxo — last 20 posts (scraped 2026-11-06)\n\nSlide texts transcribed by Claude vision from the original slides in \`slides/\`.\n\n`;
for (const p of out) {
  md += `## ${p.n}. ${k(p.plays)} plays · ${k(p.shares)} shares · ${k(p.saves)} saves · ${p.date}${p.pinned ? " · pinned" : ""}\n${p.url}\n\n`;
  p.slides.forEach((s, j) => { md += `**Slide ${j + 1}** _(${s.photo})_\n\n${(s.text || "—").split("\n").map((l) => "> " + l).join("\n")}\n\n`; });
  md += `Caption: ${p.caption}\n\n---\n\n`;
}
fs.writeFileSync(path.join(DIR, "SLIDES.md"), md);
console.log("done", out.length, "posts,", out.reduce((a, p) => a + p.slides.length, 0), "slides");
