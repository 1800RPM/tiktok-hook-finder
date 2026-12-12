// Nano Banana 3 (Gemini API, model gemini-nano-banana-3) for slideshow images, always at 1K.
// Every call is appended to studio/costs.jsonl so the Studio "Costs" view can show spend per day,
// per month and per slideshow. Prices are estimates from secondary sources (studio/NANO_BANANA_3.md);
// Google's billing page is the truth. Routes:
//   POST /studio/images/generate  { prompt, aspectRatio?, itemId, slide?, refImages?: [{mimeType,data(base64)}] }
//   GET  /studio/images?itemId=   list generated images for one slideshow
//   GET  /studio/costs            totals, per day, per item, recent calls, Claude tokens since start
//   POST /studio/images/batch     { itemId, aspectRatio?, slides: [{slide, prompt}] }  Batch API, half price, up to 24 h
//   GET  /studio/images/batches?itemId=   batch jobs (pending ones are polled, also every 5 min in the background)
//   POST /studio/images/batches/:id/cancel
import path from 'path';
import { mkdir, readdir, appendFile, readFile, writeFile } from 'fs/promises';
import { usageSummary } from '../../claude_usage';

export const NANO_BANANA_MODEL = 'gemini-nano-banana-3';
export const IMAGE_SIZE = '1K'; // fixed on purpose: the user only wants 1K images
// USD prices from the official pricing page. Per image at 1K, plus text tokens on top (prompt in, thinking out).
export const PRICING = { perImage1K: 0.0336, inputPerMTok: 1.5, thoughtsPerMTok: 7.5, note: 'Official Gemini API prices (aistudio.google.com/docs/pricing, checked 2026-12-10): 1K image $0.0336 (1,120 tokens at $30/M), input $1.50/M, thinking $7.50/M. No free tier for Nano Banana 3.' };
const ASPECTS = new Set(['9:16', '3:4', '4:5', '1:1', '2:3', '16:9']);

type Deps = { sendJSON: (data: any, status?: number) => Response; OUTLIER_DIR: string; GEMINI_API_KEY?: string };
type CostRow = { at: string; model: string; size: string; itemId: string; slide: number | null; ok: boolean; batch?: boolean; promptTokens: number; thoughtsTokens: number; imageTokens: number; costUsd: number; file?: string; error?: string };

const studioDir = (d: Deps) => path.join(d.OUTLIER_DIR, 'studio');
const costFile = (d: Deps) => path.join(studioDir(d), 'costs.jsonl');
const safeId = (s: any) => String(s || 'misc').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 60) || 'misc';
const round = (n: number) => Math.round(n * 10000) / 10000;

export function estimateCost(u: { promptTokens: number; thoughtsTokens: number }, images: number, batch = false) {
    const f = batch ? 0.5 : 1; // Batch API bills every token at half price
    return round(f * (images * PRICING.perImage1K + (u.promptTokens / 1e6) * PRICING.inputPerMTok + (u.thoughtsTokens / 1e6) * PRICING.thoughtsPerMTok));
}

async function logCost(d: Deps, row: CostRow) {
    await mkdir(studioDir(d), { recursive: true });
    await appendFile(costFile(d), JSON.stringify(row) + '\n', 'utf8');
}

async function readCosts(d: Deps): Promise<CostRow[]> {
    const text = await readFile(costFile(d), 'utf8').catch(() => '');
    return text.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) as CostRow[];
}

export async function generateNanoBanana(d: Deps, body: any) {
    if (!d.GEMINI_API_KEY) throw Object.assign(new Error('GEMINI_API_KEY missing in server/.env'), { status: 500 });
    const prompt = String(body?.prompt || '').trim();
    if (!prompt) throw Object.assign(new Error('prompt is required'), { status: 400 });
    const aspectRatio = ASPECTS.has(body?.aspectRatio) ? body.aspectRatio : '9:16';
    const itemId = safeId(body?.itemId);
    const slide = Number.isFinite(Number(body?.slide)) ? Number(body.slide) : null;
    const refs = Array.isArray(body?.refImages) ? body.refImages.slice(0, 4) : [];

    // References first, in the order the prompt numbers them ("Image 1 is ..."), then the text (studio/NANO_BANANA_PROMPTING.md).
    const parts: any[] = [...refs.filter((r: any) => r?.data).map((r: any) => ({ inlineData: { mimeType: r.mimeType || 'image/png', data: r.data } })), { text: prompt }];
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${NANO_BANANA_MODEL}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': d.GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio, imageSize: IMAGE_SIZE } } }),
    });
    const data: any = await res.json().catch(() => ({}));
    const um = data?.usageMetadata || {};
    const usage = { promptTokens: Number(um.promptTokenCount) || 0, thoughtsTokens: Number(um.thoughtsTokenCount) || 0, imageTokens: Number(um.candidatesTokenCount) || 0 };
    const img = (data?.candidates?.[0]?.content?.parts || []).find((p: any) => p?.inlineData?.data)?.inlineData;
    const base: CostRow = { at: new Date().toISOString(), model: NANO_BANANA_MODEL, size: IMAGE_SIZE, itemId, slide, ok: false, ...usage, costUsd: 0 };

    if (!res.ok || !img) {
        const error = data?.error?.message || data?.candidates?.[0]?.finishReason || `HTTP ${res.status}`;
        // A blocked/failed request still bills its input tokens.
        await logCost(d, { ...base, costUsd: estimateCost(usage, 0), error: String(error).slice(0, 300) });
        throw Object.assign(new Error(`Nano Banana 3: ${error}`), { status: 502 });
    }
    const ext = /jpe?g/.test(img.mimeType) ? 'jpg' : 'png';
    const dir = path.join(studioDir(d), 'images', itemId);
    await mkdir(dir, { recursive: true });
    const name = `${slide != null ? `slide-${slide}-` : ''}${Date.now()}.${ext}`;
    await writeFile(path.join(dir, name), Buffer.from(img.data, 'base64'));
    const file = `studio/images/${itemId}/${name}`; // relative to OUTLIER_DIR, served by /studio/media
    const costUsd = estimateCost(usage, 1);
    await logCost(d, { ...base, ok: true, costUsd, file });
    return { file, costUsd, model: NANO_BANANA_MODEL, size: IMAGE_SIZE, aspectRatio };
}

// ---- Batch API (half price, results within 24 h, expires after 48 h) ----
type BatchSlide = { slide: number; key: string; prompt: string };
type BatchJob = {
    id: string; name: string; itemId: string; aspectRatio: string; createdAt: string; updatedAt: string; lastPolledAt?: string;
    state: string; done: boolean; slides: BatchSlide[];
    results: { slide: number; file?: string; error?: string; costUsd?: number }[]; costUsd: number; estimateUsd: number; error?: string;
};
const batchFile = (d: Deps) => path.join(studioDir(d), 'image_batches.json');
const FINAL = new Set(['JOB_STATE_SUCCEEDED', 'JOB_STATE_FAILED', 'JOB_STATE_CANCELLED', 'JOB_STATE_EXPIRED', 'BATCH_STATE_SUCCEEDED', 'BATCH_STATE_FAILED', 'BATCH_STATE_CANCELLED', 'BATCH_STATE_EXPIRED']);
let batchLock: Promise<any> = Promise.resolve();
let pollerStarted = false;

async function readBatches(d: Deps): Promise<BatchJob[]> {
    try { return JSON.parse(await readFile(batchFile(d), 'utf8')).batches || []; } catch { return []; }
}
async function writeBatches(d: Deps, batches: BatchJob[]) {
    await mkdir(studioDir(d), { recursive: true });
    const tmp = batchFile(d) + '.tmp';
    await writeFile(tmp, JSON.stringify({ batches }, null, 2) + '\n', 'utf8');
    const { rename } = await import('fs/promises');
    await rename(tmp, batchFile(d));
}
// Serialise read-modify-write of image_batches.json.
function withBatches<T>(d: Deps, fn: (jobs: BatchJob[]) => Promise<T>): Promise<T> {
    const run = batchLock.then(async () => { const jobs = await readBatches(d); const out = await fn(jobs); await writeBatches(d, jobs); return out; });
    batchLock = run.catch(() => undefined);
    return run;
}

async function gemini(d: Deps, pathPart: string, init: RequestInit = {}) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/${pathPart}`, {
        ...init, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': d.GEMINI_API_KEY || '', ...(init.headers || {}) },
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(`Gemini batch: ${data?.error?.message || `HTTP ${res.status}`}`), { status: 502 });
    return data;
}

export async function createImageBatch(d: Deps, body: any) {
    if (!d.GEMINI_API_KEY) throw Object.assign(new Error('GEMINI_API_KEY missing in server/.env'), { status: 500 });
    const itemId = safeId(body?.itemId);
    const aspectRatio = ASPECTS.has(body?.aspectRatio) ? body.aspectRatio : '9:16';
    const slides: BatchSlide[] = (Array.isArray(body?.slides) ? body.slides : [])
        .map((s: any) => ({ slide: Number(s?.slide), prompt: String(s?.prompt || '').trim() }))
        .filter((s: any) => Number.isFinite(s.slide) && s.prompt)
        .slice(0, 20)
        .map((s: any) => ({ ...s, key: `${itemId}__slide-${s.slide}` }));
    if (!slides.length) throw Object.assign(new Error('slides with prompts are required'), { status: 400 });
    const requests = slides.map((s) => ({
        request: { contents: [{ role: 'user', parts: [{ text: s.prompt }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio, imageSize: IMAGE_SIZE } } },
        metadata: { key: s.key },
    }));
    const created = await gemini(d, `models/${NANO_BANANA_MODEL}:batchGenerateContent`, {
        method: 'POST', body: JSON.stringify({ batch: { display_name: `studio-${itemId}-${Date.now()}`, input_config: { requests: { requests } } } }),
    });
    const name = String(created?.name || '');
    if (!name) throw Object.assign(new Error('Gemini batch: no job name returned'), { status: 502 });
    const now = new Date().toISOString();
    const job: BatchJob = {
        id: name.split('/').pop()!.replace(/[^A-Za-z0-9_-]/g, ''), name, itemId, aspectRatio, createdAt: now, updatedAt: now,
        state: String(created?.metadata?.state || created?.state || 'JOB_STATE_PENDING'), done: false, slides, results: [], costUsd: 0,
        estimateUsd: round(slides.length * PRICING.perImage1K * 0.5),
    };
    await withBatches(d, async (jobs) => { jobs.push(job); });
    return { batch: job };
}

// Fetch one job's status; on success save every image, log its cost at batch price, mark done.
async function pollOne(d: Deps, job: BatchJob) {
    const data = await gemini(d, job.name);
    const state = String(data?.metadata?.state || data?.state || job.state);
    job.state = state; job.updatedAt = new Date().toISOString(); job.lastPolledAt = job.updatedAt;
    if (!FINAL.has(state) && !data?.done) return;
    job.done = true;
    if (!/SUCCEEDED/.test(state)) { job.error = data?.error?.message || state; return; }
    const r = data?.response || data?.dest || {};
    const list: any[] = r?.inlinedResponses?.inlinedResponses || r?.inlinedResponses || r?.inlined_responses || [];
    const dir = path.join(studioDir(d), 'images', job.itemId);
    await mkdir(dir, { recursive: true });
    for (let i = 0; i < list.length; i++) {
        const entry = list[i];
        const key = entry?.metadata?.key;
        const s = job.slides.find((x) => x.key === key) || job.slides[i];
        if (!s) continue;
        const um = entry?.response?.usageMetadata || {};
        const usage = { promptTokens: Number(um.promptTokenCount) || 0, thoughtsTokens: Number(um.thoughtsTokenCount) || 0, imageTokens: Number(um.candidatesTokenCount) || 0 };
        const img = (entry?.response?.candidates?.[0]?.content?.parts || []).find((p: any) => p?.inlineData?.data)?.inlineData;
        const base: CostRow = { at: new Date().toISOString(), model: NANO_BANANA_MODEL, size: IMAGE_SIZE, itemId: job.itemId, slide: s.slide, ok: false, batch: true, ...usage, costUsd: 0 };
        if (!img) {
            const error = String(entry?.error?.message || entry?.response?.candidates?.[0]?.finishReason || 'no image').slice(0, 300);
            const costUsd = estimateCost(usage, 0, true);
            await logCost(d, { ...base, costUsd, error });
            job.results.push({ slide: s.slide, error, costUsd });
            continue;
        }
        const ext = /jpe?g/.test(img.mimeType) ? 'jpg' : 'png';
        const name = `slide-${s.slide}-${Date.now()}.${ext}`;
        await writeFile(path.join(dir, name), Buffer.from(img.data, 'base64'));
        const file = `studio/images/${job.itemId}/${name}`;
        const costUsd = estimateCost(usage, 1, true);
        await logCost(d, { ...base, ok: true, costUsd, file });
        job.results.push({ slide: s.slide, file, costUsd });
    }
    job.costUsd = round(job.results.reduce((a, x) => a + (x.costUsd || 0), 0));
}

// Poll all unfinished jobs, but each at most once per minAgeMs.
export async function pollBatches(d: Deps, minAgeMs = 60_000) {
    if (!d.GEMINI_API_KEY) return;
    await withBatches(d, async (jobs) => {
        for (const job of jobs) {
            if (job.done) continue;
            if (job.lastPolledAt && Date.now() - Date.parse(job.lastPolledAt) < minAgeMs) continue;
            try { await pollOne(d, job); } catch (e: any) { job.error = String(e?.message || e).slice(0, 300); job.lastPolledAt = new Date().toISOString(); }
        }
    });
}

function startBatchPoller(d: Deps) {
    if (pollerStarted) return;
    pollerStarted = true;
    setInterval(() => { pollBatches(d, 4 * 60_000).catch(() => undefined); }, 5 * 60_000);
}

export async function cancelImageBatch(d: Deps, id: string) {
    return withBatches(d, async (jobs) => {
        const job = jobs.find((j) => j.id === id);
        if (!job) throw Object.assign(new Error('batch not found'), { status: 404 });
        if (!job.done) {
            await gemini(d, `${job.name}:cancel`, { method: 'POST', body: '{}' });
            job.state = 'JOB_STATE_CANCELLED'; job.done = true; job.updatedAt = new Date().toISOString();
        }
        return { batch: job };
    });
}

export async function costOverview(d: Deps) {
    const rows = await readCosts(d);
    const today = new Date().toISOString().slice(0, 10);
    const month = today.slice(0, 7);
    const sum = (list: CostRow[]) => ({ usd: round(list.reduce((a, r) => a + (r.costUsd || 0), 0)), images: list.filter((r) => r.ok).length, failed: list.filter((r) => !r.ok).length });
    const byDayMap = new Map<string, CostRow[]>();
    const byItemMap = new Map<string, CostRow[]>();
    for (const r of rows) {
        const day = r.at.slice(0, 10);
        byDayMap.set(day, [...(byDayMap.get(day) || []), r]);
        byItemMap.set(r.itemId, [...(byItemMap.get(r.itemId) || []), r]);
    }
    const byDay = [...byDayMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-31).map(([day, list]) => ({ day, ...sum(list) }));
    const byItem = [...byItemMap.entries()].map(([itemId, list]) => ({ itemId, ...sum(list) })).sort((a, b) => b.usd - a.usd);
    const monthRows = rows.filter((r) => r.at.startsWith(month));
    const daysSoFar = Number(today.slice(8, 10));
    const daysInMonth = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
    const monthUsd = sum(monthRows).usd;
    return {
        model: NANO_BANANA_MODEL, size: IMAGE_SIZE, pricing: PRICING,
        today: sum(rows.filter((r) => r.at.startsWith(today))),
        month: { ...sum(monthRows), projectedUsd: round(daysSoFar ? (monthUsd / daysSoFar) * daysInMonth : 0) },
        all: sum(rows),
        plan: { postsPerDay: 3, imagesPerPost: 6, monthlyUsd: round(3 * 6 * 30 * PRICING.perImage1K), monthlyBatchUsd: round(3 * 6 * 30 * PRICING.perImage1K * 0.5) },
        pendingBatches: (await readBatches(d)).filter((j) => !j.done).map((j) => ({ id: j.id, itemId: j.itemId, images: j.slides.length, estimateUsd: j.estimateUsd, state: j.state, createdAt: j.createdAt })),
        byDay, byItem,
        recent: rows.slice(-20).reverse(),
        claude: usageSummary(),
    };
}

export async function handleImageRoute(req: Request, cleanPath: string, method: string, url: URL, d: Deps): Promise<Response | null> {
    try {
        if (cleanPath === '/studio/images/generate' && method === 'POST') {
            return d.sendJSON(await generateNanoBanana(d, await req.json().catch(() => ({}))));
        }
        if (cleanPath === '/studio/images' && method === 'GET') {
            const itemId = safeId(url.searchParams.get('itemId'));
            const files = await readdir(path.join(studioDir(d), 'images', itemId)).catch(() => [] as string[]);
            return d.sendJSON({ itemId, images: files.filter((f) => /\.(png|jpe?g)$/i.test(f)).sort().map((f) => ({ file: `studio/images/${itemId}/${f}`, slide: Number(f.match(/^slide-(\d+)-/)?.[1] ?? NaN) || null })) });
        }
        if (cleanPath === '/studio/costs' && method === 'GET') return d.sendJSON(await costOverview(d));
        if (cleanPath.startsWith('/studio/images')) startBatchPoller(d);
        if (cleanPath === '/studio/images/batch' && method === 'POST') return d.sendJSON(await createImageBatch(d, await req.json().catch(() => ({}))));
        if (cleanPath === '/studio/images/batches' && method === 'GET') {
            await pollBatches(d, 60_000);
            const itemId = url.searchParams.get('itemId');
            const jobs = await readBatches(d);
            return d.sendJSON({ batches: (itemId ? jobs.filter((j) => j.itemId === safeId(itemId)) : jobs).slice(-30).reverse() });
        }
        const cancel = cleanPath.match(/^\/studio\/images\/batches\/([A-Za-z0-9_-]+)\/cancel$/);
        if (cancel && method === 'POST') return d.sendJSON(await cancelImageBatch(d, cancel[1]));
        return null;
    } catch (e: any) {
        return d.sendJSON({ error: e?.message || String(e) }, e?.status || 500);
    }
}
