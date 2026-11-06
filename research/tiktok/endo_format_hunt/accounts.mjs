// Repeatability check: top-10 posts of each non-UGC candidate account -> accounts.json
import fs from "node:fs";
const KEY = process.env.SC_KEY, API = "https://api.scrapecreators.com";
const H = process.argv.slice(2);
const n = (v) => Number(v) || 0;
const out = {};
await Promise.all(H.map(async (h) => {
  const [pv, pr] = await Promise.all([
    fetch(`${API}/v3/tiktok/profile/videos?handle=${h}&sort_by=popular&region=US`, { headers: { "x-api-key": KEY } }).then((r) => r.json()).catch(() => ({})),
    fetch(`${API}/v1/tiktok/profile?handle=${h}`, { headers: { "x-api-key": KEY } }).then((r) => r.json()).catch(() => ({})),
  ]);
  const top = (pv.aweme_list || []).slice(0, 10).map((v) => ({ desc: (v.desc || "").replace(/#\S+/g, "").trim().slice(0, 90),
    plays: n(v.statistics?.play_count), shares: n(v.statistics?.share_count), saves: n(v.statistics?.collect_count),
    photo: !!v.image_post_info, dur: Math.round(n(v.video?.duration) / 1000) }));
  const plays = top.map((t) => t.plays).sort((a, b) => a - b);
  out[h] = { followers: n(pr.stats?.followerCount ?? pr.statsV2?.followerCount), posts: n(pr.stats?.videoCount),
    median: plays[Math.floor(plays.length / 2)] || 0, over100k: plays.filter((p) => p >= 1e5).length, top };
}));
fs.writeFileSync("accounts.json", JSON.stringify(out, null, 1));
const k = (x) => x >= 1e6 ? (x / 1e6).toFixed(1) + "M" : x >= 1e3 ? Math.round(x / 1e3) + "K" : x;
for (const [h, a] of Object.entries(out)) {
  console.log(`\n@${h} fol ${k(a.followers)} posts ${a.posts} median ${k(a.median)} >100K ${a.over100k}/10`);
  a.top.slice(0, 4).forEach((t) => console.log(`   ${t.photo ? "PH" : "V" + t.dur} ${k(t.plays)} sh ${k(t.shares)} sv ${k(t.saves)} | ${t.desc}`));
}
