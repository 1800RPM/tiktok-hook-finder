// Monid tool gateway (api.monid.ai), used for its free TikTok endpoints (provider "sft":
// 50 calls/hour, 200/day per workspace, shared with the other free social tools).
// Key: MONID_API_KEY from the environment or server/.env.
import path from 'path';
import { readFileSync } from 'fs';

const BASE = process.env.MONID_API_BASE_URL || 'https://api.monid.ai';
let cachedKey: string | undefined;

export function monidKey(): string | undefined {
    if (cachedKey) return cachedKey;
    cachedKey = process.env.MONID_API_KEY?.trim();
    if (!cachedKey) {
        try {
            const env = readFileSync(path.join(import.meta.dir, '..', '.env'), 'utf8');
            cachedKey = env.match(/^MONID_API_KEY=(.*)$/m)?.[1]?.trim() || undefined;
        } catch { /* no .env */ }
    }
    return cachedKey;
}

async function call(method: string, p: string, body?: any) {
    const key = monidKey();
    if (!key) throw new Error('MONID_API_KEY is not set');
    const res = await fetch(`${BASE}${p}`, {
        method,
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(60000),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok && !data?.runId) throw new Error(`Monid ${res.status}: ${data?.error?.message || data?.message || 'request failed'}`);
    return data;
}

/** Run one endpoint and wait for its output (polls while the run is still going, up to ~60 s). */
export async function monidRun(provider: string, endpoint: string, body: any): Promise<any> {
    let run = await call('POST', '/v1/run', { provider, endpoint, input: { body } });
    for (let i = 0; i < 20 && run?.runId && !['COMPLETED', 'FAILED', 'BLOCKED', 'STOPPED', 'CANCELLED'].includes(run.status); i++) {
        await new Promise((r) => setTimeout(r, 3000));
        run = await call('GET', `/v1/runs/${encodeURIComponent(run.runId)}`);
    }
    if (run?.status !== 'COMPLETED') throw new Error(`Monid run ${run?.status || 'unknown'}: ${run?.error?.message || ''}`.trim());
    const http = run?.providerResponse?.httpStatus;
    if (http && http >= 400) throw new Error(`Monid ${provider}${endpoint}: provider answered ${http}`);
    return run.output;
}

/** Free TikTok video stats: views, likes, comments, shares (no saves). */
export async function freeTikTokVideo(url: string) {
    const o = await monidRun('sft', '/free/tiktok/video', { video: url });
    if (!o || o.views == null) throw new Error('Monid returned no stats for this URL');
    return { plays: Number(o.views) || 0, likes: Number(o.likes) || 0, comments: Number(o.comments) || 0, shares: Number(o.shares) || 0, postedAt: o.postedAt as string | undefined };
}
