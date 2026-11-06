// Top post of each pick: slides (photo) or cover + transcript (video) -> picks/<handle>/
import fs from "node:fs";

const KEY = process.env.SC_KEY, API = "https://api.scrapecreators.com";
const get = (u) => fetch(API + u, { headers: { "x-api-key": KEY } }).then((r) => r.json());
async function save(url, p) {
  const b = Buffer.from(await (await fetch(url)).arrayBuffer());

  fs.writeFileSync(p, b);
}
const out = {};
for (const h of process.argv.slice(2)) {
  const j = await get(`/v3/tiktok/profile/videos?handle=${h}&sort_by=popular&region=US`);
  const v = (j.aweme_list || [])[0]; if (!v) continue;
  fs.mkdirSync(`picks/${h}`, { recursive: true });
  const url = `https://www.tiktok.com/@${h}/video/${v.aweme_id}`;
  const imgs = v.image_post_info?.images || [];
  for (let i = 0; i < Math.min(imgs.length, 10); i++) await save(imgs[i].display_image.url_list.at(-1), `picks/${h}/slide_${i + 1}.jpg`).catch(() => {});
  let transcript = "";
  if (!imgs.length) {
    const d = await get(`/v2/tiktok/video?url=${encodeURIComponent(url)}&get_transcript=true`);
    transcript = (d.transcript || "").replace(/WEBVTT|\d\d:\d\d[:.\d]* --> [\d:.]+/g, " ").replace(/\s+/g, " ").trim();
    const c = v.video?.origin_cover?.url_list?.[0] || v.video?.cover?.url_list?.[0];
    if (c) await save(c, `picks/${h}/cover.jpg`).catch(() => {});
  }
  out[h] = { url, desc: v.desc, slides: imgs.length, plays: v.statistics?.play_count, transcript: transcript.slice(0, 1200) };
  console.log(h, imgs.length, transcript.length);
}
fs.writeFileSync("picks.json", JSON.stringify(out, null, 1));
