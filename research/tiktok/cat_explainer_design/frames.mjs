// Download the top video of each design reference and pull 10 frames -> frames/<handle>/, sheet_<handle>.jpg
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const KEY = process.env.SC_KEY, API = "https://api.scrapecreators.com";
const found = JSON.parse(fs.readFileSync("found.json", "utf8"));
for (const h of process.argv.slice(2)) {
  const v = found.find((x) => x.author === h);
  if (!v) { console.log("none", h); continue; }
  const d = await (await fetch(`${API}/v2/tiktok/video?url=${encodeURIComponent(v.url)}`, { headers: { "x-api-key": KEY } })).json();
  const vid = d.aweme_detail?.video || {};
  const urls = [...(vid.download_no_watermark_addr?.url_list || []), ...(vid.play_addr?.url_list || []), ...(vid.download_addr?.url_list || [])];
  fs.mkdirSync(`frames/${h}`, { recursive: true });
  let ok = false;
  for (const u of urls) {
    const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0" } }).catch(() => null);
    if (!r?.ok) continue;
    const b = Buffer.from(await r.arrayBuffer());
    if (b.length < 200000) continue;
    fs.writeFileSync(`frames/${h}/v.mp4`, b); ok = true; break;
  }
  if (!ok) { console.log("no video", h); continue; }
  const dur = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", `frames/${h}/v.mp4`]).toString());
  const step = dur / 10;
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `frames/${h}/v.mp4`, "-vf", `fps=1/${step.toFixed(3)},scale=240:-2,tile=10x1`, "-frames:v", "1", `sheet_${h}.jpg`]);
  console.log("ok", h, v.plays, Math.round(dur) + "s", v.desc.slice(0, 60));
}
