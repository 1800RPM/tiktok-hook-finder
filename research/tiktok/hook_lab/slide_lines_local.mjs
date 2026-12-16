// Line bank, step 1 without ScrapeCreators (credits ran out 2026-12-16): every carousel whose full slides we already
// downloaded (refs/, refs_apps/, heather_2026-11/slides, mentalapp/slides, studio scout cache). One Gemini Flash call per
// post reads each slide's on-screen text and role; stats come from bank.jsonl / slideshows_ranked.json / ideas.json.
// Output: slide_lines.jsonl (cached by id). Run: bun --env-file=../../../server/.env slide_lines_local.mjs
import { readFileSync, readdirSync, appendFileSync, existsSync, statSync } from 'fs';
import path from 'path';
const R = path.resolve(import.meta.dir, '..'), OUT = path.join(import.meta.dir, 'slide_lines.jsonl'), GK = process.env.GEMINI_API_KEY;
const done = new Set(existsSync(OUT) ? readFileSync(OUT, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).id) : []);
const stats = new Map();
for (const l of readFileSync(path.join(import.meta.dir, 'bank.jsonl'), 'utf8').split('\n').filter(Boolean)) { const r = JSON.parse(l); stats.set(r.id.split(':').pop(), r); }
for (const f of ['slideshows_ranked.json', 'app_slideshows_ranked.json']) for (const r of JSON.parse(readFileSync(path.join(R, f), 'utf8'))) if (!stats.has(String(r.id))) stats.set(String(r.id), { account: r.author, plays: r.plays, shares: r.shares, saves: r.saves, followers: r.followers });
try { for (const i of JSON.parse(readFileSync(path.join(R, 'outlier_finder/studio/system/ideas.json'), 'utf8')).ideas || []) if (!stats.has(i.id)) stats.set(i.id, { account: i.handle, plays: i.plays, shares: i.shares, saves: i.saves, followers: i.followers }); } catch {}
const img = (f) => /\.(jpe?g|png|webp)$/i.test(f);
const posts = [];
for (const base of ['refs', 'refs_apps', 'outlier_finder/studio/system/scout']) {
  const dir = path.join(R, base); if (!existsSync(dir)) continue;
  for (const d of readdirSync(dir)) { const p = path.join(dir, d); if (!statSync(p).isDirectory()) continue;
    const files = readdirSync(p).filter(img).sort((a, b) => (+a.match(/(\d+)\D*$/)?.[1] || 0) - (+b.match(/(\d+)\D*$/)?.[1] || 0));
    const id = d.match(/(\d{15,})/)?.[1]; if (id && files.length) posts.push({ id, src: base, files: files.map((f) => path.join(p, f)) }); }
}
for (const base of ['heather_2026-11/slides', 'mentalapp/slides']) {
  const dir = path.join(R, base), groups = {};
  for (const f of readdirSync(dir).filter(img)) { const m = f.match(/(\d{15,})_(\d+)/); if (m) (groups[m[1]] ||= []).push([+m[2], path.join(dir, f)]); }
  for (const [id, fs] of Object.entries(groups)) posts.push({ id, src: base, files: fs.sort((a, b) => a[0] - b[0]).map((x) => x[1]) });
}
const PROMPT = `These are the slides of one TikTok photo carousel, in order. For each slide, read ONLY its on-screen text exactly as written (line breaks as " / ", fix nothing), and give its role: "hook" (slide 1 title), "list_item" (one item of a list or tips), "body" (story or explanation text), "payoff" (the last line that lands the post), "cta" (follow / save / send asks), "app" (mentions an app or product), "none" (no text). Return ONLY JSON: {"slides":[{"n":1,"text":"...","role":"..."}]}`;
const mime = (f) => f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
let usd = 0, ok = 0;
const todo = posts.filter((p) => !done.has(p.id));
console.log('posts', posts.length, 'todo', todo.length);
for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(async (p) => {
  try {
    const parts = p.files.slice(0, 12).map((f) => ({ inline_data: { mime_type: mime(f), data: readFileSync(f).toString('base64') } }));
    const gr = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent', { method: 'POST', headers: { 'x-goog-api-key': GK, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [...parts, { text: PROMPT }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }) });
    const j = await gr.json(); if (!gr.ok) throw new Error(j?.error?.message || gr.status);
    const u = j.usageMetadata || {}; usd += ((u.promptTokenCount || 0) * 0.5 + ((u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0)) * 3) / 1e6;
    const slides = JSON.parse((j.candidates?.[0]?.content?.parts || []).map((x) => x.text || '').join('').match(/\{[\s\S]*\}/)?.[0] || '{}').slides || [];
    const s = stats.get(p.id) || {};
    appendFileSync(OUT, JSON.stringify({ id: p.id, src: p.src, account: s.account || null, followers: s.followers || null, plays: s.plays || null, shares: s.shares || null, saves: s.saves || null, pctShares: s.pctShares ?? null, pctSaves: s.pctSaves ?? null, mechanism: s.mechanism || null, topicArea: s.topicArea || null, nSlides: p.files.length, slides }) + '\n'); ok++;
  } catch (e) { console.log('err', p.id, e.message); }
}));
appendFileSync(path.join(import.meta.dir, 'spend.jsonl'), JSON.stringify({ at: new Date().toISOString(), kind: 'slide-lines-local', credits: 0, usd: Math.round(usd * 1000) / 1000, posts: ok }) + '\n');
console.log(JSON.stringify({ ok, usd: Math.round(usd * 1000) / 1000 }));
