// Line bank, step 2b (2026-12-16): one Gemini Flash text call per post (slide_lines.jsonl -> slide_lines_clean.jsonl).
// Keeps only posts about feelings, mental health, relationships, healing or self-help; joins sentences that run across
// slides into one line; drops OCR junk, handles, prices, brand names.
import { readFileSync, writeFileSync } from 'fs';
const GK = process.env.GEMINI_API_KEY;
const rows = readFileSync(new URL('./slide_lines.jsonl', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
let usd = 0; const out = [];
const P = (r) => `On-screen text of a TikTok photo carousel, slide by slide:\n${r.slides.map((s) => `${s.n}: ${s.text}`).join('\n')}\n
1. "relevant": true only if the post is about feelings, mental health, BPD, anxiety, relationships, love, friendship, family, healing or self-help (false for design, fonts, makeup, books, apps for creators, products, money).
2. "lines": the post's text as standalone lines a reader sees: if one sentence runs across several slides, join it into ONE line; keep each list item as one line; drop handles, watermarks, prices, OCR junk and "swipe/save/follow" asks. Keep the wording exactly; only fix the joins and obvious OCR slips. role: "hook" (the opener), "list_item", "body", "payoff" (the closing line), "app" (names an app or product).
Return ONLY JSON: {"relevant": true|false, "format": "short name of the format", "lines": [{"text": "...", "role": "..."}]}`;
for (let i = 0; i < rows.length; i += 6) await Promise.all(rows.slice(i, i + 6).map(async (r) => {
  try {
    const g = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent', { method: 'POST', headers: { 'x-goog-api-key': GK, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: P(r) }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }) });
    const j = await g.json(); const u = j.usageMetadata || {};
    usd += ((u.promptTokenCount || 0) * 0.5 + ((u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0)) * 3) / 1e6;
    const o = JSON.parse((j.candidates?.[0]?.content?.parts || []).map((x) => x.text || '').join('').match(/\{[\s\S]*\}/)?.[0] || '{}');
    out.push({ ...r, relevant: o.relevant === true, format: o.format || '', lines: Array.isArray(o.lines) ? o.lines : [] });
  } catch (e) { console.log('err', r.id, e.message); }
}));
writeFileSync(new URL('./slide_lines_clean.jsonl', import.meta.url), out.map((x) => JSON.stringify(x)).join('\n') + '\n');
console.log(JSON.stringify({ posts: out.length, relevant: out.filter((x) => x.relevant).length, usd: Math.round(usd * 1000) / 1000 }));
