// Pre-post scorer for Studio slideshows (FRAMEWORK.md section P, research/tiktok/ugc_image_framework).
// Sonnet 5.5 rates the draft (slide texts + up to 4 slide images + caption) on the same 9 share triggers used for
// the 437 real carousels in share_feats.jsonl. The prediction is the median of the 25 most similar real posts
// (nearest neighbours on those 9 scores, format must match or costs distance), so it is grounded in real numbers.
// The main verdict is `relative`: above / usual / below this account's normal post (scorer_model.json).
// Routes:
//   POST /studio/score          { itemId, goal: shares|saves|views, slides: [{ n, text, app, file? }], caption? }
//   GET  /studio/score?itemId=  score history of an item (studio/scores/<itemId>.json)
//   POST /studio/score/compare  { itemId, goal, variants: [{ label, slides, caption? }] } 2-3 drafts, one Sonnet call, names a winner
//   POST /studio/score/posted   { itemId, url } links the latest score to the live TikTok post (own-post loop)
//   GET  /studio/score/loop     linked posts with predicted vs real (7-day stats, Monid free + 1 ScrapeCreators credit for saves)
import path from 'path';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { logClaudeUsage } from '../../claude_usage';
import { freeTikTokVideo } from '../../monid';

type Deps = { sendJSON: (data: any, status?: number) => Response; OUTLIER_DIR: string; ANTHROPIC_API_KEY?: string; SCRAPE_CREATORS_API_KEY?: string };

const MODEL = 'claude-sonnet-5-5';
export const FEATS = ['send_to_someone', 'relatable', 'useful', 'funny', 'wholesome', 'emotional_intensity', 'surprise', 'ad_feel', 'text_amount'] as const;
const FORMATS = ['tips_list', 'personal_story', 'relatable_meme', 'pov', 'quote_or_affirmation', 'product_showcase', 'before_after', 'love_or_relationship_note', 'question_or_quiz', 'other'];
const K = 25;

type Ref = { f: Record<string, number>; format: string; addressee: string; sr: number; svr: number; cr: number; plays: number };
let refsCache: Ref[] | null = null;
async function loadRefs(d: Deps): Promise<Ref[]> {
    if (refsCache) return refsCache;
    const file = path.join(d.OUTLIER_DIR, '..', 'ugc_image_framework', 'share_feats.jsonl');
    const lines = (await readFile(file, 'utf8')).trim().split('\n').filter(Boolean);
    refsCache = lines.map((l) => JSON.parse(l)).filter((p) => p.plays > 0 && p.feats).map((p) => ({
        f: p.feats, format: String(p.feats.format || 'other'), addressee: String(p.feats.addressee || 'none'),
        sr: p.shares / p.plays, svr: p.saves / p.plays, cr: p.comments / p.plays, plays: p.plays,
    }));
    return refsCache;
}

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const percentile = (all: number[], v: number) => Math.round((all.filter((x) => x < v).length / Math.max(all.length, 1)) * 100);
const band = (pc: number) => (pc >= 67 ? 'high' : pc >= 34 ? 'mid' : 'low');

// Relative model (scorer_linear.mjs, timelines of 33 niche accounts, flops included): ridge weights that predict where a post
// lands inside its own account (0 = the account's worst post, 1 = its best). Tested leave-one-account-out: picks the better of
// two posts of one account 60 % of the time for shares and saves, 56 % for views (SCORER_RESEARCH.md).
type Model = { names: string[]; weights: Record<string, Record<string, any>> };
let modelCache: Model | null = null;
async function loadModel(d: Deps): Promise<Model | null> {
    if (modelCache) return modelCache;
    try { modelCache = JSON.parse(await readFile(path.join(d.OUTLIER_DIR, '..', 'ugc_image_framework', 'scorer_model.json'), 'utf8')); } catch { return null; }
    return modelCache;
}
export function relative(model: Model, f: Record<string, any>, slides: number) {
    const x: Record<string, number> = { bias: 1, slides: Math.min(slides || 1, 15) };
    for (const k of FEATS) x[k] = Number(f[k]) || 0;
    x['format:' + f.format] = 1; x['addressee:' + f.addressee] = 1;
    const out: Record<string, { score: number; band: 'above' | 'usual' | 'below' }> = {};
    for (const m of ['shares', 'saves', 'views', 'comments']) {
        const w = model.weights[m]; if (!w) continue;
        const v = model.names.reduce((s, k) => s + (Number(w[k]) || 0) * (x[k] || 0), 0);
        const q = w._predQuantiles as number[]; // 10/33/50/67/90 % of the model's own predictions
        out[m] = { score: Math.round(Math.min(1, Math.max(0, v)) * 100), band: v >= q[3] ? 'above' : v < q[1] ? 'below' : 'usual' };
    }
    return out;
}

// The prediction: median outcome of the K most similar real carousels.
export function predict(refs: Ref[], f: Record<string, number>, format: string) {
    const dist = (r: Ref) => Math.sqrt(FEATS.reduce((s, k) => s + ((Number(r.f[k]) || 0) - (Number(f[k]) || 0)) ** 2, 0)) + (r.format === format ? 0 : 1.5);
    const near = [...refs].sort((a, b) => dist(a) - dist(b)).slice(0, K);
    const metric = (key: 'sr' | 'svr' | 'cr' | 'plays') => {
        const v = median(near.map((r) => r[key]));
        const pc = percentile(refs.map((r) => r[key]), v);
        return { value: v, percentile: pc, band: band(pc) };
    };
    return { shares: metric('sr'), saves: metric('svr'), comments: metric('cr'), views: metric('plays'), basis: `median of the ${K} most similar of ${refs.length} real carousels` };
}

// Rule checks from FRAMEWORK.md P1-P4.
export function flags(f: Record<string, any>, goal: string, slides: { text?: string; app?: boolean }[]) {
    const out: { level: 'bad' | 'warn'; text: string }[] = [];
    const n = (k: string) => Number(f[k]) || 0;
    if (n('ad_feel') >= 3) out.push({ level: 'bad', text: `It feels like an ad (${n('ad_feel')}/5). Ad feel cuts shares to about 0.21 %. Keep the app out of the hook and mention it once.` });
    if (slides[0]?.app) out.push({ level: 'bad', text: 'Slide 1 is the app. The app should never be the subject of the hook.' });
    if (!String(slides[0]?.text || '').trim()) out.push({ level: 'warn', text: 'Slide 1 has no hook text.' });
    if (goal === 'shares') {
        if (f.addressee !== 'a_specific_person') out.push({ level: 'warn', text: `The text speaks to ${String(f.addressee || 'nobody').replace(/_/g, ' ')}. Aimed at one person ("the friend who…", "your person") it shares about 3× more (1.50 % vs 0.47 %).` });
        if (n('send_to_someone') <= 2) out.push({ level: 'warn', text: `Low send-to-someone pull (${n('send_to_someone')}/5), the strongest share driver. Give the viewer a message for someone else.` });
        if (n('useful') >= 4) out.push({ level: 'warn', text: 'Very tips-heavy. Useful content earns saves, not shares.' });
        if (slides.length > 6) out.push({ level: 'warn', text: `${slides.length} slides. Share posts do best with 1–3.` });
    }
    if (goal === 'saves') {
        if (n('useful') <= 2) out.push({ level: 'warn', text: `Low practical value (${n('useful')}/5). Saves follow usefulness (1.35 % → 4.02 %).` });
        if (n('funny') >= 4) out.push({ level: 'warn', text: 'Very funny posts get a quarter of the saves (0.50 % vs 2.25 %).' });
    }
    if (goal === 'views') {
        if (n('emotional_intensity') <= 2 && n('surprise') <= 2 && n('funny') <= 2) out.push({ level: 'warn', text: 'Nothing emotional, surprising or funny. Those three drive views.' });
        if (n('useful') >= 4) out.push({ level: 'warn', text: 'Tips lists get the fewest views (useful vs views rho −0.27).' });
    }
    return out;
}

const PROMPT = (goal: string, slides: string, caption: string) => `You are checking a draft TikTok photo carousel for DBT-Mind (a DBT skills app for people with BPD) before it is posted.
Slide texts in order:
${slides}
Caption: """${caption.slice(0, 400)}"""
${'The images attached are the slide photos in order (some slides may have none).'}

Judge the post as a viewer would see it. Return ONLY one JSON object:
- "format": one of ${FORMATS.join(' | ')}
- "addressee": none | viewer_you | a_specific_person | group
${FEATS.map((k) => `- "${k}": 1-5`).join('\n')}
  (send_to_someone = how much a viewer feels "I need to send this to X"; ad_feel 5 = obvious brand promo; text_amount 1 = a few words, 5 = paragraphs)
- "share_reason": one short phrase, the main reason someone would share it ("" if none)
- "hook_rewrites": 3 new slide-1 hooks for the goal "${goal}". ${goal === 'shares' ? 'Each speaks to one specific person the viewer would forward it to ("for the friend who…", "send this to your person").' : goal === 'saves' ? 'Each promises something practical worth saving.' : 'Each is emotional, surprising or funny.'} Keep the same topic. Lowercase TikTok voice, under 12 words, no app name, no emojis, never a BPD behaviour as a punchline (no "texting panic", "rage", "i ruin everything"), no fake discovery claims.
- "fixes": up to 3 concrete changes to the slides for the goal, each one short sentence.`;

const scoresFile = (d: Deps, itemId: string) => path.join(d.OUTLIER_DIR, 'studio', 'scores', `${itemId.replace(/[^\w.-]/g, '_')}.json`);

async function readImage(d: Deps, rel: string) {
    const root = path.resolve(d.OUTLIER_DIR);
    const abs = path.resolve(root, rel);
    if (!abs.startsWith(root + path.sep) || !/\.(jpe?g|png|webp)$/i.test(abs)) return null;
    try {
        const buf = await readFile(abs);
        if (buf.length > 4_500_000) return null;
        const ext = abs.toLowerCase().split('.').pop();
        return { type: 'image', source: { type: 'base64', media_type: ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg', data: buf.toString('base64') } };
    } catch { return null; }
}

async function askClaude(d: Deps, content: any[], tag: string, attempt = 1): Promise<{ out: any; costUsd: number }> {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': d.ANTHROPIC_API_KEY!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: MODEL, max_tokens: 6000, messages: [{ role: 'user', content }] }),
    });
    const j: any = await r.json();
    if (!r.ok) throw Object.assign(new Error(j?.error?.message || `Claude error ${r.status}`), { status: 502 });
    logClaudeUsage(tag, j);
    const txt = String(j.content?.find((c: any) => c.type === 'text')?.text || '');
    let out: any;
    try { out = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)); } catch {
        console.warn(`[scorer] unreadable ${tag}, stop ${j.stop_reason}, attempt ${attempt}, text: ${txt.slice(0, 200).replace(/\s+/g, ' ')}`);
        if (attempt < 2) return askClaude(d, content, tag, attempt + 1);
        throw Object.assign(new Error('The scorer returned no readable result. Try again.'), { status: 502 });
    }
    const costUsd = ((Number(j.usage?.input_tokens) || 0) * 3 + (Number(j.usage?.output_tokens) || 0) * 15) / 1e6;
    return { out, costUsd: Math.round(costUsd * 10000) / 10000 };
}

export async function scorePost(d: Deps, body: any) {
    if (!d.ANTHROPIC_API_KEY) throw Object.assign(new Error('ANTHROPIC_API_KEY is missing'), { status: 500 });
    const goal = ['shares', 'saves', 'views'].includes(body?.goal) ? body.goal : 'shares';
    const slides: { n?: number; text?: string; app?: boolean; file?: string }[] = Array.isArray(body?.slides) ? body.slides.slice(0, 12) : [];
    if (!slides.length) throw Object.assign(new Error('slides are required'), { status: 400 });
    const slideText = slides.map((s, i) => `${s.n ?? i + 1}. ${s.app ? '[app screenshot] ' : ''}${String(s.text || '').slice(0, 300)}`).join('\n');
    const content: any[] = [];
    for (const [i, s] of slides.entries()) {
        if (!s.file || content.length >= 8) continue;
        const img = await readImage(d, s.file);
        if (img) content.push({ type: 'text', text: `Slide ${s.n ?? i + 1} photo:` }, img);
    }
    content.push({ type: 'text', text: PROMPT(goal, slideText, String(body?.caption || '')) });
    const { out: f, costUsd } = await askClaude(d, content, 'studio-score');
    for (const k of FEATS) f[k] = Math.min(5, Math.max(1, Math.round(Number(f[k]) || 1)));
    const refs = await loadRefs(d);
    const prediction = predict(refs, f, String(f.format || 'other'));
    const model = await loadModel(d);
    const rel = model ? relative(model, f, slides.length) : null;
    const result = {
        at: new Date().toISOString(), itemId: String(body?.itemId || ''), goal,
        hook: String(slides[0]?.text || ''), slideCount: slides.length, images: content.filter((c) => c.type === 'image').length,
        features: Object.fromEntries(FEATS.map((k) => [k, f[k]])), format: f.format, addressee: f.addressee, shareReason: f.share_reason || '',
        prediction, relative: rel, flags: flags(f, goal, slides),
        hookRewrites: (Array.isArray(f.hook_rewrites) ? f.hook_rewrites : []).map(String).slice(0, 3),
        fixes: (Array.isArray(f.fixes) ? f.fixes : []).map(String).slice(0, 3),
        costUsd,
    };
    if (result.itemId) {
        const file = scoresFile(d, result.itemId);
        await mkdir(path.dirname(file), { recursive: true });
        let hist: any[] = [];
        try { hist = JSON.parse(await readFile(file, 'utf8')); } catch { /* first score */ }
        hist.push(result);
        await writeFile(file, JSON.stringify(hist.slice(-50), null, 1));
    }
    return result;
}


// For other Studio modules (scout pre-score): relative bands for a feature set, null when the model file is missing.
export async function relativeFor(d: Deps, f: Record<string, any>, slides: number) {
    const model = await loadModel(d);
    if (!model) return null;
    for (const k of FEATS) f[k] = Math.min(5, Math.max(1, Math.round(Number(f[k]) || 1)));
    return relative(model, f, slides);
}

// ---------- Compare mode: 2-3 drafts in one call ----------
// Ranking drafts is what the scorer is good at (60 % of pairs right). Two opinions: the relative model on the rated
// features, and Sonnet's own direct pick. When both agree the pick is "strong".
const COMPARE_PROMPT = (goal: string, variants: string, caption: string) => `You are comparing ${'draft'} versions of one TikTok photo carousel for DBT-Mind (a DBT skills app for people with BPD) before it is posted. The goal is ${goal}.
${variants}
Caption: """${caption.slice(0, 400)}"""
The images attached (if any) are the slide photos, shared by all versions.

Rate each version as a viewer would see it, then pick the one most likely to get the most ${goal}. Return ONLY one JSON object:
{"variants": [{"label": "...", "format": one of ${FORMATS.join(' | ')}, "addressee": none | viewer_you | a_specific_person | group, ${FEATS.map((k) => `"${k}": 1-5`).join(', ')}, "note": "one short phrase: its main strength or weakness"}],
 "pick": "label of the best version for ${goal}", "reason": "one short sentence"}
(send_to_someone = how much a viewer feels "I need to send this to X"; ad_feel 5 = obvious brand promo; text_amount 1 = a few words, 5 = paragraphs)`;

export async function compareDrafts(d: Deps, body: any) {
    if (!d.ANTHROPIC_API_KEY) throw Object.assign(new Error('ANTHROPIC_API_KEY is missing'), { status: 500 });
    const goal = ['shares', 'saves', 'views'].includes(body?.goal) ? body.goal : 'shares';
    const variants: { label?: string; slides?: any[]; caption?: string }[] = Array.isArray(body?.variants) ? body.variants.slice(0, 3) : [];
    if (variants.length < 2 || variants.some((v) => !Array.isArray(v.slides) || !v.slides.length)) throw Object.assign(new Error('2 or 3 variants with slides are required'), { status: 400 });
    const labels = variants.map((v, i) => String(v.label || String.fromCharCode(65 + i)).slice(0, 40));
    const text = variants.map((v, i) => `Version "${labels[i]}":\n${v.slides!.slice(0, 12).map((s: any, k: number) => `${s.n ?? k + 1}. ${s.app ? '[app screenshot] ' : ''}${String(s.text || '').slice(0, 300)}`).join('\n')}`).join('\n\n');
    const content: any[] = [];
    for (const [i, s] of variants[0].slides!.entries()) {
        if (!s.file || content.length >= 8) continue;
        const img = await readImage(d, s.file);
        if (img) content.push({ type: 'text', text: `Slide ${s.n ?? i + 1} photo:` }, img);
    }
    content.push({ type: 'text', text: COMPARE_PROMPT(goal, text, String(body?.caption || variants[0].caption || '')) });
    const { out, costUsd } = await askClaude(d, content, 'studio-score-compare');
    const model = await loadModel(d);
    const rated = labels.map((label, i) => {
        const f = (Array.isArray(out.variants) ? out.variants : []).find((x: any) => String(x?.label) === label) || out.variants?.[i] || {};
        for (const k of FEATS) f[k] = Math.min(5, Math.max(1, Math.round(Number(f[k]) || 1)));
        const slides = variants[i].slides!;
        return { label, hook: String(slides[0]?.text || ''), format: f.format, addressee: f.addressee, note: String(f.note || ''),
            features: Object.fromEntries(FEATS.map((k) => [k, f[k]])), relative: model ? relative(model, f, slides.length) : null, flags: flags(f, goal, slides) };
    });
    const modelPick = rated.reduce((b, v) => ((v.relative?.[goal]?.score ?? 0) > (b.relative?.[goal]?.score ?? 0) ? v : b), rated[0]).label;
    const judgePick = labels.includes(String(out.pick)) ? String(out.pick) : null;
    const result = { at: new Date().toISOString(), itemId: String(body?.itemId || ''), goal, variants: rated, modelPick, judgePick, reason: String(out.reason || ''),
        agree: judgePick === modelPick, costUsd };
    if (result.itemId) {
        const file = path.join(d.OUTLIER_DIR, 'studio', 'scores', `${result.itemId.replace(/[^\w.-]/g, '_')}.compare.json`);
        await mkdir(path.dirname(file), { recursive: true });
        let hist: any[] = [];
        try { hist = JSON.parse(await readFile(file, 'utf8')); } catch { /* first */ }
        hist.push(result);
        await writeFile(file, JSON.stringify(hist.slice(-30), null, 1));
    }
    return result;
}

// ---------- Own-post loop: predicted vs real ----------
// Linking stores the latest score of the item next to the TikTok URL. After 7 days the real stats are fetched once
// (Monid free for plays/likes/comments/shares, 1 ScrapeCreators credit for saves). Once 10+ posts have 7-day stats,
// the loop says how often the scorer was right on OUR account; that data later retrains scorer_model.json.
type LoopStats = { at: string; plays: number; likes: number; comments: number; shares: number; saves: number | null; source: string };
type LoopEntry = { itemId: string; url: string; linkedAt: string; postedAt: string; score: any; latest?: LoopStats; d7?: LoopStats };
const loopFile = (d: Deps) => path.join(d.OUTLIER_DIR, 'studio', 'score_loop.json');
async function readLoop(d: Deps): Promise<LoopEntry[]> { try { return JSON.parse(await readFile(loopFile(d), 'utf8')); } catch { return []; } }
async function writeLoop(d: Deps, list: LoopEntry[]) { await mkdir(path.dirname(loopFile(d)), { recursive: true }); await writeFile(loopFile(d), JSON.stringify(list, null, 1)); }

function postedAtFromUrl(url: string): string | null {
    const m = url.match(/\/(?:video|photo)\/(\d{15,})/); // TikTok ids carry the unix time in their top 32 bits
    if (!m) return null;
    try { const secs = Number(BigInt(m[1]) >> 32n); if (secs > 1.4e9 && secs < 4e9) return new Date(secs * 1000).toISOString(); } catch { /* ignore */ }
    return null;
}

async function fetchStats(d: Deps, url: string, withSaves: boolean): Promise<LoopStats> {
    if (withSaves && d.SCRAPE_CREATORS_API_KEY) {
        try {
            const r = await fetch(`https://api.scrapecreators.com/v2/tiktok/video?url=${encodeURIComponent(url)}`, { headers: { 'x-api-key': d.SCRAPE_CREATORS_API_KEY }, signal: AbortSignal.timeout(45000) });
            const st: any = r.ok ? (await r.json() as any)?.aweme_detail?.statistics : null;
            if (st) return { at: new Date().toISOString(), source: 'scrapecreators', plays: +st.play_count || 0, likes: +st.digg_count || 0, comments: +st.comment_count || 0, shares: +st.share_count || 0, saves: +st.collect_count || 0 };
        } catch { /* fall back to Monid */ }
    }
    const m = await freeTikTokVideo(url);
    return { at: new Date().toISOString(), source: 'monid', plays: m.plays, likes: m.likes, comments: m.comments, shares: m.shares, saves: null };
}

export async function linkPosted(d: Deps, body: any) {
    const itemId = String(body?.itemId || ''), url = String(body?.url || '').trim();
    if (!itemId) throw Object.assign(new Error('itemId is required'), { status: 400 });
    if (!/^https?:\/\/(www\.|vm\.|vt\.|m\.)?tiktok\.com\//i.test(url)) throw Object.assign(new Error('A TikTok post URL is required'), { status: 400 });
    let hist: any[] = [];
    try { hist = JSON.parse(await readFile(scoresFile(d, itemId), 'utf8')); } catch { /* none */ }
    const last = hist[hist.length - 1];
    if (!last) throw Object.assign(new Error('Score the post before linking it'), { status: 400 });
    const list = await readLoop(d);
    if (list.some((e) => e.url === url)) throw Object.assign(new Error('This URL is already linked'), { status: 409 });
    const entry: LoopEntry = { itemId, url, linkedAt: new Date().toISOString(), postedAt: postedAtFromUrl(url) || new Date().toISOString(),
        score: { at: last.at, goal: last.goal, hook: last.hook, slideCount: last.slideCount, format: last.format, addressee: last.addressee, features: last.features, relative: last.relative, prediction: last.prediction } };
    try { entry.latest = await fetchStats(d, url, false); } catch { /* stats come later */ }
    list.push(entry);
    await writeLoop(d, list);
    return { entry };
}

// Studio system: a post found on the account by the results job joins the loop without a manual link.
export async function addLoopEntry(d: Deps, e: { itemId: string; url: string; postedAt?: string; score: any }) {
    const list = await readLoop(d);
    if (list.some((x) => x.url === e.url)) return false;
    list.push({ itemId: e.itemId, url: e.url, linkedAt: new Date().toISOString(), postedAt: e.postedAt || postedAtFromUrl(e.url) || new Date().toISOString(), score: e.score });
    await writeLoop(d, list);
    return true;
}

const rankOf = (arr: number[], v: number) => (arr.filter((x) => x < v).length + 0.5 * (arr.filter((x) => x === v).length - 1)) / Math.max(arr.length - 1, 1);
function spearmanRho(x: number[], y: number[]) {
    const r = (a: number[]) => a.map((v) => rankOf(a, v));
    const rx = r(x), ry = r(y), n = x.length, mx = rx.reduce((a, b) => a + b, 0) / n, my = ry.reduce((a, b) => a + b, 0) / n;
    let sxy = 0, sx = 0, sy = 0;
    for (let i = 0; i < n; i++) { sxy += (rx[i] - mx) * (ry[i] - my); sx += (rx[i] - mx) ** 2; sy += (ry[i] - my) ** 2; }
    return sx && sy ? sxy / Math.sqrt(sx * sy) : 0;
}

export async function loopReport(d: Deps, refresh: boolean) {
    const list = await readLoop(d);
    const DAY = 86400000;
    let changed = false;
    for (const e of list) {
        const age = Date.now() - Date.parse(e.postedAt);
        try {
            if (!e.d7 && age >= 7 * DAY) { e.d7 = await fetchStats(d, e.url, true); e.latest = e.d7; changed = true; }
            else if (refresh && !e.d7) { e.latest = await fetchStats(d, e.url, false); changed = true; }
        } catch { /* keep old stats */ }
    }
    if (changed) await writeLoop(d, list);
    // Predicted vs real on our own account: each post's real rank among our matured posts vs the predicted score.
    const done = list.filter((e) => e.d7 && e.d7.plays > 0);
    const metric = { shares: (s: LoopStats) => s.shares / s.plays, saves: (s: LoopStats) => (s.saves ?? NaN) / s.plays, views: (s: LoopStats) => s.plays } as const;
    const check: Record<string, any> = {};
    for (const [m, fn] of Object.entries(metric)) {
        const rows = done.map((e) => ({ real: fn(e.d7!), pred: Number(e.score?.relative?.[m]?.score), band: e.score?.relative?.[m]?.band })).filter((r) => Number.isFinite(r.real) && Number.isFinite(r.pred));
        if (rows.length < 5) { check[m] = { n: rows.length }; continue; }
        const reals = rows.map((r) => r.real);
        const bandOk = rows.filter((r) => { const pc = rankOf(reals, r.real); const real = pc >= 2 / 3 ? 'above' : pc < 1 / 3 ? 'below' : 'usual'; return real === r.band; }).length;
        check[m] = { n: rows.length, rho: Math.round(spearmanRho(rows.map((r) => r.pred), reals) * 100) / 100, bandRight: Math.round((bandOk / rows.length) * 100) };
    }
    const rows = list.map((e) => {
        const s = e.d7 || e.latest;
        return { itemId: e.itemId, url: e.url, postedAt: e.postedAt, goal: e.score?.goal, hook: e.score?.hook, predicted: e.score?.relative || null, matured: !!e.d7,
            stats: s ? { ...s, shareRate: s.plays ? s.shares / s.plays : 0, saveRate: s.plays && s.saves != null ? s.saves / s.plays : null } : null };
    }).sort((a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt));
    return { rows, matured: done.length, ready: done.length >= 10, check };
}

export async function handleScoreRoute(req: Request, cleanPath: string, method: string, url: URL, d: Deps): Promise<Response | null> {
    if (!cleanPath.startsWith('/studio/score')) return null;
    try {
        if (cleanPath === '/studio/score/compare' && method === 'POST') return d.sendJSON(await compareDrafts(d, await req.json().catch(() => ({}))));
        if (cleanPath === '/studio/score/posted' && method === 'POST') return d.sendJSON(await linkPosted(d, await req.json().catch(() => ({}))));
        if (cleanPath === '/studio/score/loop' && method === 'GET') return d.sendJSON(await loopReport(d, url.searchParams.get('refresh') === '1'));
        if (cleanPath !== '/studio/score') return null;
        if (method === 'GET') {
            const id = url.searchParams.get('itemId') || '';
            let hist: any[] = [];
            try { hist = JSON.parse(await readFile(scoresFile(d, id), 'utf8')); } catch { /* none yet */ }
            return d.sendJSON({ scores: hist });
        }
        if (method === 'POST') return d.sendJSON(await scorePost(d, await req.json().catch(() => ({}))));
        return d.sendJSON({ error: 'Method not allowed' }, 405);
    } catch (e: any) {
        return d.sendJSON({ error: e.message || 'Scoring failed' }, e.status || 500);
    }
}
