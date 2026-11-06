// Endo format hunt: value-sharing formats in endo / women's-health / chronic-illness niches
// on TikTok (photo + video) and Instagram reels, ranked by shares+saves relative to followers.
//   SC_KEY=... node hunt.mjs   -> raw_tt.json, raw_ig.json, ranked_tt.json, ranked_ig.json
import fs from "node:fs";
const KEY = process.env.SC_KEY, API = "https://api.scrapecreators.com";
const TT = [
  "endometriosis tips", "endometriosis", "endo flare tips", "adenomyosis", "endometriosis symptoms",
  "things nobody tells you about endometriosis", "endometriosis doctor appointment", "endo belly",
  "pcos tips", "pcos", "pmdd", "period pain relief", "period cramps hack", "cycle syncing", "luteal phase",
  "hormone health women", "womens health facts", "chronic illness tips", "chronic pain hacks", "spoonie",
  "fibromyalgia tips", "chronic fatigue", "ibs tips", "bloating relief", "gut health tips",
  "pelvic floor", "heating pad", "doctor dismissed my pain", "invisible illness", "self care chronic illness",
  "endometriose", "endometriose tipps", "endometriose symptome", "pcos deutsch", "periodenschmerzen",
  "zyklus wissen", "frauengesundheit", "chronisch krank", "hormone frauen", "unterleibsschmerzen",
];
const IG = [
  "endometriosis", "endometriosis tips", "endo flare", "pcos tips", "period pain relief", "cycle syncing",
  "womens health", "hormone health", "chronic illness", "chronic pain", "pmdd", "spoonie", "gut health",
  "endometriose", "zyklus", "frauengesundheit", "periodenschmerzen", "pelvic pain", "adenomyosis", "luteal phase",
];
async function get(url) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(API + url, { headers: { "x-api-key": KEY } }); if (r.ok) return r.json(); } catch {}
  }
  throw new Error("fail " + url);
}
const n = (v) => Number(v) || 0;
const tt = new Map();
function addTT(v, q, src) {
  if (!v?.aweme_id && !v?.id) return;
  const id = v.aweme_id || v.id; if (tt.has(id)) return;
  const s = v.statistics || {};
  tt.set(id, {
    id, q, src, author: v.author?.unique_id, followers: n(v.author?.follower_count), desc: (v.desc || "").slice(0, 200),
    photo: !!v.image_post_info, slides: v.image_post_info?.images?.length || 0, dur: Math.round(n(v.video?.duration) / 1000),
    plays: n(s.play_count), likes: n(s.digg_count), shares: n(s.share_count), saves: n(s.collect_count), comments: n(s.comment_count),
    created: new Date(n(v.create_time) * 1000).toISOString().slice(0, 10),
    cover: v.video?.origin_cover?.url_list?.[0] || v.video?.cover?.url_list?.[0] || v.image_post_info?.images?.[0]?.display_image?.url_list?.[0],
    url: `https://www.tiktok.com/@${v.author?.unique_id}/${v.image_post_info ? "photo" : "video"}/${id}`,
  });
}
await Promise.all(TT.map(async (q) => {
  try {
    const a = await get(`/v1/tiktok/search/top?query=${encodeURIComponent(q)}`);
    (a.items || []).forEach((v) => addTT(v, q, "top"));
    const b = await get(`/v1/tiktok/search/keyword?query=${encodeURIComponent(q)}&sort_by=most-liked&date_posted=last-6-months`);
    (b.search_item_list || b.aweme_list || []).map((x) => x.aweme_info || x).forEach((v) => addTT(v, q, "kw"));
    console.log("tt", q, (a.items || []).length);
  } catch (e) { console.log(e.message); }
}));
const ig = new Map();
await Promise.all(IG.map(async (q) => {
  try {
    for (let page = 1; page <= 2; page++) {
      const j = await get(`/v2/instagram/reels/search?query=${encodeURIComponent(q)}&page=${page}`);
      for (const r of j.reels || []) if (!ig.has(r.shortcode)) ig.set(r.shortcode, {
        id: r.shortcode, q, author: r.owner?.username, caption: (r.caption || "").slice(0, 200), views: n(r.video_view_count),
        likes: n(r.like_count), comments: n(r.comment_count), dur: Math.round(n(r.video_duration)), cover: r.thumbnail_src, url: r.url,
        created: new Date(n(r.taken_at) * 1000).toISOString().slice(0, 10),
      });
    }
    console.log("ig", q);
  } catch (e) { console.log(e.message); }
}));
const T = [...tt.values()], I = [...ig.values()];
fs.writeFileSync("raw_tt.json", JSON.stringify(T, null, 1));
fs.writeFileSync("raw_ig.json", JSON.stringify(I, null, 1));
for (const v of T) v.score = (v.shares + v.saves) / Math.max(v.followers, 1000);
fs.writeFileSync("ranked_tt.json", JSON.stringify(T.filter((v) => v.plays >= 50_000).sort((a, b) => b.score - a.score), null, 1));
fs.writeFileSync("ranked_ig.json", JSON.stringify(I.sort((a, b) => b.likes - a.likes), null, 1));
console.log("tt", T.length, "photo", T.filter((v) => v.photo).length, "ig", I.length);
