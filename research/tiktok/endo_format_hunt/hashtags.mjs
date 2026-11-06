// Second pass: hashtag search (TikTok's photo-slideshow surface), merged into raw_tt.json, then re-rank.
import fs from "node:fs";
const KEY = process.env.SC_KEY, API = "https://api.scrapecreators.com";
const TAGS = ["endometriosis","endo","endowarrior","endometriosisawareness","adenomyosis","pcos","pcostips","pmdd",
  "chronicillness","chronicpain","spoonie","womenshealth","periodpain","endometriose","endometriosetipps","chronischkrank"];
const n = (v) => Number(v) || 0;
const T = JSON.parse(fs.readFileSync("raw_tt.json", "utf8"));
const have = new Set(T.map((v) => v.id));
for (const v of T) if (!v.photo && v.dur === 0) v.photo = true; // top-search photo posts carry no duration
await Promise.all(TAGS.map(async (tag) => {
  let cursor = 0;
  for (let p = 0; p < 3; p++) {
    const r = await fetch(`${API}/v1/tiktok/search/hashtag?hashtag=${tag}&cursor=${cursor}`, { headers: { "x-api-key": KEY } });
    if (!r.ok) break; const j = await r.json();
    for (const x of j.aweme_list || []) {
      const v = x.aweme_info || x; if (!v.aweme_id || have.has(v.aweme_id)) continue; have.add(v.aweme_id);
      const s = v.statistics || {};
      T.push({ id: v.aweme_id, q: "#" + tag, src: "tag", author: v.author?.unique_id, followers: n(v.author?.follower_count),
        desc: (v.desc || "").slice(0, 200), photo: !!v.image_post_info, slides: v.image_post_info?.images?.length || 0,
        dur: Math.round(n(v.video?.duration) / 1000), plays: n(s.play_count), likes: n(s.digg_count), shares: n(s.share_count),
        saves: n(s.collect_count), comments: n(s.comment_count), created: new Date(n(v.create_time) * 1000).toISOString().slice(0, 10),
        cover: v.image_post_info?.images?.[0]?.display_image?.url_list?.[0] || v.video?.origin_cover?.url_list?.[0] || v.video?.cover?.url_list?.[0],
        url: `https://www.tiktok.com/@${v.author?.unique_id}/${v.image_post_info ? "photo" : "video"}/${v.aweme_id}` });
    }
    if (!j.has_more) break; cursor = j.cursor;
  }
  console.log(tag);
}));
fs.writeFileSync("raw_tt.json", JSON.stringify(T, null, 1));
for (const v of T) v.score = (v.shares + v.saves) / Math.max(v.followers, 1000);
const ranked = T.filter((v) => v.plays >= 50_000).sort((a, b) => b.score - a.score);
fs.writeFileSync("ranked_tt.json", JSON.stringify(ranked, null, 1));
console.log("total", T.length, "photo", T.filter((v) => v.photo).length, "ranked", ranked.length, "ranked photo", ranked.filter((v) => v.photo).length);
