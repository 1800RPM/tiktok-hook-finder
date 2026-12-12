// Tiny Messages API helper with spend logging (spend.jsonl). The key is read from server/.env
// and never printed or written.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
export const MODEL = 'claude-sonnet-5-5';
const PRICE_IN = 3 / 1e6, PRICE_OUT = 15 / 1e6, PRICE_CACHE_READ = 0.3 / 1e6, PRICE_CACHE_WRITE = 3.75 / 1e6;
export const BUDGET = 6;
const SPEND = path.join(HERE, 'spend.jsonl');

function apiKey() {
    const env = fs.readFileSync(path.join(ROOT, 'server/.env'), 'utf8');
    for (const line of env.split(/\r?\n/)) {
        const m = line.match(/^\s*(?:export\s+)?ANTHROPIC_API_KEY\s*=\s*(.*)\s*$/);
        if (m) return m[1].replace(/^["']|["']$/g, '').trim();
    }
    throw new Error('ANTHROPIC_API_KEY not found in server/.env');
}

export function spentSoFar() {
    if (!fs.existsSync(SPEND)) return 0;
    return fs.readFileSync(SPEND, 'utf8').split('\n').filter(Boolean).reduce((s, l) => s + JSON.parse(l).usd, 0);
}

export async function ask({ system, user, maxTokens = 8000, step, noThink = false }) {
    if (spentSoFar() > BUDGET - 0.15) throw new Error(`budget reached ($${spentSoFar().toFixed(2)})`);
    const body = { model: MODEL, max_tokens: maxTokens, messages: [{ role: 'user', content: user }] };
    // this model turns thinking off with "between_tools"
    if (noThink) body.thinking = { type: 'between_tools' };
    if (system) body.system = [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }];
    for (let attempt = 0; attempt < 4; attempt++) {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-api-key': apiKey(), 'anthropic-version': '2023-06-01' },
            body: JSON.stringify(body),
        });
        if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 4000 * (attempt + 1))); continue; }
        const j = await res.json();
        if (!res.ok) throw new Error(`API ${res.status}: ${JSON.stringify(j.error || j).slice(0, 300)}`);
        const u = j.usage || {};
        const usd = (u.input_tokens || 0) * PRICE_IN + (u.output_tokens || 0) * PRICE_OUT
            + (u.cache_read_input_tokens || 0) * PRICE_CACHE_READ + (u.cache_creation_input_tokens || 0) * PRICE_CACHE_WRITE;
        fs.appendFileSync(SPEND, JSON.stringify({ at: new Date().toISOString(), step, model: MODEL, in: u.input_tokens, out: u.output_tokens,
            cacheRead: u.cache_read_input_tokens || 0, cacheWrite: u.cache_creation_input_tokens || 0, thinking: u.output_tokens_details?.thinking_tokens ?? null, usd: Math.round(usd * 1e5) / 1e5, stop: j.stop_reason }) + '\n');
        const text = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
        return { text, stop: j.stop_reason, usd };
    }
    throw new Error('API retries exhausted');
}

// First JSON value (object or array) in a text reply.
export function parseJson(text) {
    const t = text.replace(/```(?:json)?/g, '');
    const start = t.search(/[[{]/);
    if (start < 0) throw new Error('no JSON in reply');
    const open = t[start], close = open === '[' ? ']' : '}';
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < t.length; i++) {
        const c = t[i];
        if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
        if (c === '"') inStr = true;
        else if (c === '[' || c === '{') depth++;
        else if (c === ']' || c === '}') { depth--; if (depth === 0) return JSON.parse(t.slice(start, i + 1)); }
    }
    throw new Error('unterminated JSON in reply');
}

export const readJsonl = (p) => fs.readFileSync(p, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
export { HERE };
