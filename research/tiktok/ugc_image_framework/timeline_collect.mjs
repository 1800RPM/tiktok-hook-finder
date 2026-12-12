// Bigger scorer dataset: whole recent timelines (flops included) of niche carousel accounts.
// Phase probe: 1 page per candidate, keep accounts with >= MIN_CAR carousels of 10.
// Phase full: up to PAGES pages per kept account, carousels older than 7 days, 4 slides downloaded.
// Usage: bun timeline_collect.mjs probe | full
import fs from 'fs';
const ROOT = 'G:/Projects/Tiktok_Hook_Finder', OUT = ROOT + '/research/tiktok/ugc_image_framework', TL = OUT + '/timelines';
const KEY = fs.readFileSync(ROOT + '/server/.env', 'utf8').match(/^SCRAPE_CREATORS_API_KEY=(.*)$/m)[1].trim();
const CANDIDATES = ['mia.mentalhealth','charlotte_psychology','kozyapp','secret_1234617','yoursisterkacey','forlovergirlz','dayswithdenny','rae.vents','selfcaremastermind','get_better_book','goodhealthmindset','pearl.dock','innerbalancelab2','pausewithava','quotes.cite','hrts.angelette','sarahealz','heal.yourself.first','cuteandhealed','feeling.better10','mycoupleoftips','painhub35646','rods_prodgeny','kenzie.shops2','lifewithbpd479','bpdtips','borderline.bug','bpddiary5','inside.thebrain','therapy.steph','selflove.workbook','free.debrah','noliedfinds','thefoolsphilosophy','healingwhispers_','are_you_okay66','fruchttv','head___space','theangerbook','liefgirls','thiss.stranger','catzy_app','worthfit.app','zoeluglan','mentaljourneygirl','talkwithtaylorkc','overcome_asit','cognitivemoments','myrealversion16','pnsdns3','mentalhealth.with.justly','selfbysarah','sarah.dates','withlove.emma','yourlifestyle.guide','plan.your.grow','subliminal_siren','thrivewithsam'];
const MIN_CAR = 5, PAGES = 5, MIN_AGE_S = 7 * 86400;
let credits = null;
async function page(handle, cursor) {
  const u = `https://api.scrapecreators.com/v3/tiktok/profile/videos?handle=${encodeURIComponent(handle)}&sort_by=latest${cursor ? '&max_cursor=' + cursor : ''}`;
  const r = await fetch(u, { headers: { 'x-api-key': KEY } }); const j = await r.json(); credits = j.credits_remaining ?? credits; return j;
}
const isCar = (it) => !!(it.image_post_info?.images?.length);
const mode = process.argv[2];
if (mode === 'probe') {
  const res = {};
  for (const h of CANDIDATES) {
    try { const j = await page(h); const items = j.aweme_list || []; res[h] = { n: items.length, car: items.filter(isCar).length, followers: items[0]?.author?.follower_count ?? null, cursor: j.max_cursor, has_more: j.has_more, first: items };
      console.log(h, res[h].car + '/' + res[h].n, 'followers', res[h].followers); } catch (e) { console.log(h, 'err', e.message); }
  }
  fs.writeFileSync(TL + '/probe.json', JSON.stringify(res));
  console.log('kept', Object.values(res).filter((r) => r.car >= MIN_CAR).length, 'credits', credits);
}
if (mode === 'full') {
  const probe = JSON.parse(fs.readFileSync(TL + '/probe.json', 'utf8'));
  const postsFile = TL + '/posts.json';
  const all = fs.existsSync(postsFile) ? JSON.parse(fs.readFileSync(postsFile, 'utf8')) : {};
  const now = Date.now() / 1000;
  for (const [h, p] of Object.entries(probe)) {
    if (p.car < MIN_CAR || all[h]) continue;
    let items = [...p.first], cursor = p.cursor, more = p.has_more;
    for (let i = 1; i < PAGES && more && cursor; i++) { const j = await page(h, cursor); items.push(...(j.aweme_list || [])); cursor = j.max_cursor; more = j.has_more; }
    const cars = items.filter((it) => isCar(it) && now - it.create_time >= MIN_AGE_S && it.statistics?.play_count);
    const one = async (it) => {
      const s = it.statistics;
      const dir = `${TL}/img/${h}_${it.aweme_id}`; fs.mkdirSync(dir, { recursive: true });
      const got = await Promise.all(it.image_post_info.images.slice(0, 4).map(async (img, k) => {
        const url = img.display_image?.url_list?.find((x) => x.includes('.jpeg') || x.includes('.jpg')) || img.display_image?.url_list?.[0];
        const f = `${dir}/slide${k + 1}.img`;
        if (fs.existsSync(f)) return f;
        try { const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); if (!r.ok) return null; fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); return f; } catch { return null; }
      }));
      return { postId: it.aweme_id, author: h, followers: it.author?.follower_count ?? p.followers, created: it.create_time, desc: it.desc, pinned: !!it.is_top,
        plays: s.play_count, likes: s.digg_count, saves: s.collect_count, shares: s.share_count, comments: s.comment_count, imageCount: it.image_post_info.images.length, files: got.filter(Boolean) };
    };
    const posts = [];
    for (let i = 0; i < cars.length; i += 8) posts.push(...(await Promise.all(cars.slice(i, i + 8).map(one))));
    all[h] = posts; fs.writeFileSync(postsFile, JSON.stringify(all));
    console.log(h, 'posts', posts.length, 'credits', credits);
  }
  console.log('accounts', Object.keys(all).length, 'posts', Object.values(all).flat().length, 'credits', credits);
}
