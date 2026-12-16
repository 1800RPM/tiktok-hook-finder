// Line bank, step 1 (2026-12-16): the inner slides of top BPD / mental-health carousels from bank.jsonl.
// Picks: topic bpd/mental_health/relationships/self_help, not ours, 100k+ plays, top 20% of its account for shares or
// saves, bpdFit 3+, max 5 per account, best 60. Each post: ScrapeCreators v2 video (1 credit), then one Gemini Flash
// call reads every slide's on-screen text and role. Output: slide_lines.jsonl (one row per post, cached by id).
// Run: bun --env-file=../../../server/.env slide_lines.mjs [max=60]
import { readFileSync, appendFileSync, existsSync } from 'fs';
const MAX = +process.argv[2] || 60, OUT = new URL('./slide_lines.jsonl', import.meta.url);
const SC = process.env.SCRAPE_CREATORS_API_KEY, GK = process.env.GEMINI_API_KEY;
const g = (r, k) => r[k] || 0;
const done = new Set(existsSync(OUT) ? readFileSync(OUT, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).id) : []);
const rows = readFileSync(new URL('./bank.jsonl', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const per = {};
const picks = rows.filter((r) => ['bpd', 'mental_health', 'relationships', 'self_help'].includes(r.topicArea) && r.source !== 'ours' && g(r, 'plays') >= 100000 && Math.max(g(r, 'pctShares'), g(r, 'pctSaves')) >= 0.8 && g(r, 'bpdFit') >= 3)
  .sort((a, b) => Math.max(g(b, 'pctShares'), g(b, 'pctSaves')) - Math.max(g(a, 'pctShares'), g(a, 'pctSaves')) || b.plays - a.plays)
  .filter((r) => (per[r.account] = (per[r.account] || 0) + 1) <= 5).slice(0, MAX);
let credits = 0, usd = 0, ok = 0;
const PROMPT = `These are the slides of one TikTok photo carousel, in order. For each slide, read ONLY its on-screen text exactly as written (keep line breaks as " / ", fix nothing), and give its role: "hook" (slide 1 title), "list_item" (one item of a list or tips), "body" (story or explanation text), "payoff" (the last line that lands the post), "cta" (follow / save / send asks), "app" (mentions an app or product), "none" (no text). Return ONLY JSON: {"slides":[{"n":1,"text":"...","role":"..."}]}`;
async function one(r) {
  const id = r.id.split(':').pop();
  const res = await fetch(`https://api.scrapecreators.com/v2/tiktok/video?url=${encodeURIComponent(`https://www.tiktok.com/@${r.account}/photo/${id}`)}`, { headers: { 'x-api-key': SC }, signal: AbortSignal.timeout(45000) });
  credits++;
  const a = (await res.json().catch(() => ({})))?.aweme_detail;
  const imgs = a?.image_post_info?.images || [];
  if (!imgs.length) return { skip: res.status };
  const parts = [];
  for (const img of imgs.slice(0, 10)) {
    for (const u of img.display_image?.url_list || []) {
      try { const b = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (!b.ok) continue; parts.push({ inline_data: { mime_type: 'image/jpeg', data: Buffer.from(await b.arrayBuffer()).toString('base64') } }); break; } catch {}
    }
  }
  const gr = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent', { method: 'POST', headers: { 'x-goog-api-key': GK, 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [...parts, { text: PROMPT }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }) });
  const j = await gr.json();
  const u = j.usageMetadata || {}; usd += ((u.promptTokenCount || 0) * 0.5 + ((u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0)) * 3) / 1e6;
  const txt = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  const slides = JSON.parse(txt.match(/\{[\s\S]*\}/)?.[0] || '{}').slides || [];
  return { id: r.id, account: r.account, followers: r.followers, plays: r.plays, shares: r.shares, saves: r.saves, pctShares: r.pctShares, pctSaves: r.pctSaves, mechanism: r.mechanism, topicArea: r.topicArea, hook: r.hook, desc: String(a.desc || '').slice(0, 300), nSlides: imgs.length, slides };
}
const todo = picks.filter((r) => !done.has(r.id));
console.log('picks', picks.length, 'todo', todo.length);
for (let i = 0; i < todo.length; i += 4) {
  await Promise.all(todo.slice(i, i + 4).map(async (r) => {
    try { const x = await one(r); if (x.skip !== undefined) console.log('skip', r.id, x.skip); else { appendFileSync(OUT, JSON.stringify(x) + '\n'); ok++; } } catch (e) { console.log('err', r.id, e.message); }
  }));
}
appendFileSync(new URL('./spend.jsonl', import.meta.url), JSON.stringify({ at: new Date().toISOString(), kind: 'slide-lines', credits, usd: Math.round(usd * 1000) / 1000, posts: ok }) + '\n');
console.log(JSON.stringify({ ok, credits, usd: Math.round(usd * 1000) / 1000 }));
