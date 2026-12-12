import fs from 'fs';
const KEY = fs.readFileSync('G:/Projects/Tiktok_Hook_Finder/server/.env','utf8').match(/^SCRAPE_CREATORS_API_KEY=(.*)$/m)[1].trim();
const h = process.argv[2];
const r = await fetch(`https://api.scrapecreators.com/v3/tiktok/profile/videos?handle=${h}&sort_by=latest`, { headers: { 'x-api-key': KEY } });
const j = await r.json();
const items = j.aweme_list || j.items || j.videos || [];
console.log('keys', Object.keys(j), 'n', items.length, 'credits', j.credits_remaining, 'cursor', j.max_cursor ?? j.cursor, 'has_more', j.has_more);
const it = items[0]; if (it) { console.log(Object.keys(it).join(',')); console.log(JSON.stringify(it.statistics), !!it.image_post_info, it.create_time, (it.desc||'').slice(0,80)); }
console.log('carousels', items.filter(i=>i.image_post_info).length);
