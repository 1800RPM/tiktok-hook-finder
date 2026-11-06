// Top cat explainer videos (any language) for the design study -> found.json
import fs from "node:fs";
const KEY = process.env.SC_KEY, API = "https://api.scrapecreators.com";
const Q = ["explained by cats", "explained with cats", "cat explains", "kitty explains", "cats explain", "explained by cat memes", "cat meme explainer", "erklärt mit katzen", "cat memes explaining", "bpd explained by cats"];
const n = (v) => Number(v) || 0, seen = new Map();
await Promise.all(Q.map(async (q) => {
  for (const sort of ["most-liked", "relevance"]) {
    try {
      const r = await fetch(`${API}/v1/tiktok/search/keyword?query=${encodeURIComponent(q)}&sort_by=${sort}`, { headers: { "x-api-key": KEY } });
      const j = await r.json();
      for (const x of (j.search_item_list || j.aweme_list || [])) {
        const v = x.aweme_info || x; if (!v?.aweme_id || seen.has(v.aweme_id) || v.image_post_info) continue;
        seen.set(v.aweme_id, { id: v.aweme_id, q, author: v.author?.unique_id, plays: n(v.statistics?.play_count), shares: n(v.statistics?.share_count), dur: Math.round(n(v.video?.duration) / 1000), desc: (v.desc || "").slice(0, 100), url: `https://www.tiktok.com/@${v.author?.unique_id}/video/${v.aweme_id}` });
      }
    } catch (e) { console.log("fail", q, e.message); }
  }
}));
const all = [...seen.values()].filter((v) => v.dur >= 15).sort((a, b) => b.plays - a.plays);
fs.writeFileSync("found.json", JSON.stringify(all, null, 1));
const best = new Map();
for (const v of all) if (!best.has(v.author)) best.set(v.author, v);
[...best.values()].slice(0, 25).forEach((v) => console.log((v.plays / 1e6).toFixed(2) + "M", v.dur + "s", "@" + v.author, "|", v.desc));
