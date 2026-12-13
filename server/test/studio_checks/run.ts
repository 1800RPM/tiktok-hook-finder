// Regression runner for the Studio fit check (studio_system.ts fitCheck) and content check (remix.ts contentCheck).
//   bun --env-file=G:/Projects/Tiktok_Hook_Finder/server/.env test/studio_checks/run.ts [fit|content|calib ...] [--no-retry] [--out FILE] [--json FILE]
// Default suites: fit + content (Part A). "calib" scores the Part B calibration set (22 winners + 6 weak clones).
// A missed case is retried once; a case that only matches on the retry is reported FLAKY (counts as a pass).
// Cases marked "known" are known failures: they are reported but do not fail the run. Exit code 1 if any other case misses.
import path from 'path';
import { readFile, writeFile } from 'fs/promises';
import { fitCheck, DEFAULT_ACCOUNTS } from '../../src/projects/dbt/studio_system';
// CONTENT_IMPL=<module path relative to src/projects/dbt> swaps in another contentCheck (e.g. an older prompt) for A/B runs.
const { contentCheck } = await import(`../../src/projects/dbt/${process.env.CONTENT_IMPL || 'remix'}`);

const FIX = path.join(import.meta.dir, 'fixtures');
const args = process.argv.slice(2);
const flag = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const noRetry = args.includes('--no-retry');
const suites = args.filter((a) => ['fit', 'content', 'calib'].includes(a));
if (!suites.length) suites.push('fit', 'content');
const only = flag('--only');
if (!process.env.ANTHROPIC_API_KEY) { console.error('ANTHROPIC_API_KEY missing: run with --env-file=G:/Projects/Tiktok_Hook_Finder/server/.env'); process.exit(2); }

// OUTLIER_DIR points at the fixtures, so no research data is read (the scorer model is absent: relativeFor returns null, $0).
const d: any = { sendJSON: () => new Response(), OUTLIER_DIR: FIX, ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY };
const posts: Record<string, any> = JSON.parse(await readFile(path.join(FIX, 'posts.json'), 'utf8'));
const postCache = new Map<string, any>();
async function loadPost(key: string) {
    if (postCache.has(key)) return postCache.get(key);
    const p = posts[key];
    const slides = [];
    for (const f of p.slides) slides.push({ mime: 'image/jpeg', buf: await readFile(path.join(FIX, 'posts', key, f)) });
    const post = { ...p, slides };
    postCache.set(key, post);
    return post;
}

let usd = 0;
type Row = { suite: string; id: string; label: string; expected: string; got: string[]; ok: boolean; flaky: boolean; known: boolean; detail: string[]; group?: string; post?: string; overall?: number[] };
const rows: Row[] = [];

async function runCase(suite: string, c: any) {
    const tries: { got: string; detail: string; overall?: number }[] = [];
    for (let attempt = 0; attempt < (noRetry ? 1 : 2); attempt++) {
        try {
            const post = await loadPost(c.post);
            if (suite === 'fit') {
                const { fit, usd: u } = await fitCheck(d, post, post.lift, DEFAULT_ACCOUNTS.accounts as any);
                usd += u;
                tries.push({ got: fit.cloneMode, detail: `${fit.cloneMode} · topicTransfers ${fit.topicTransfers} · app ${fit.appLink} · ${fit.modeWhy || fit.reason}`.slice(0, 220) });
            } else {
                const r = await contentCheck(d, post, c.recipe);
                usd += r.usd;
                const s = r.scores;
                tries.push({ got: r.pass ? 'pass' : 'fail', overall: r.overall, detail: `overall ${r.overall} · mech ${s.mechanism} spec ${s.specific} truth ${s.truth} pay ${s.payoff} voice ${s.voice} app ${s.appFit}${r.vague.length ? ` · vague ${r.vague.join(',')}` : ''}${(r as any).keep ? ` · keep ${(r as any).keep}` : ''} · ${r.why}`.slice(0, 400) });
            }
        } catch (e) { tries.push({ got: 'error', detail: (e as Error).message }); }
        if (tries[tries.length - 1].got === c.expected) break;
    }
    const last = tries[tries.length - 1];
    const ok = last.got === c.expected;
    const row: Row = { suite, id: c.id, label: c.label, expected: c.expected, got: tries.map((t) => t.got), ok, flaky: ok && tries.length > 1, known: !!c.known, detail: tries.map((t) => t.detail), group: c.group, post: c.post, overall: tries.map((t) => t.overall!).filter((x) => x != null) };
    rows.push(row);
    const tag = ok ? (row.flaky ? 'FLAKY' : 'PASS ') : row.known ? 'KNOWN' : 'FAIL ';
    console.log(`${tag} ${suite.padEnd(7)} ${c.id.padEnd(48)} want ${c.expected.padEnd(5)} got ${row.got.join(' → ')}\n       ${row.detail[row.detail.length - 1]}`);
}

const started = Date.now();
for (const suite of suites) {
    const cases: any[] = JSON.parse(await readFile(path.join(FIX, `${suite}.json`), 'utf8')).filter((c: any) => !only || c.id.includes(only));
    // 3 at a time: keeps the run near 2-4 min without hitting rate limits.
    for (let i = 0; i < cases.length; i += 3) await Promise.all(cases.slice(i, i + 3).map((c) => runCase(suite, c)));
}
// Re-sort rows into file order per suite for the report.
const missed = rows.filter((r) => !r.ok && !r.known);
const knownMiss = rows.filter((r) => !r.ok && r.known), knownFixed = rows.filter((r) => r.ok && r.known), flaky = rows.filter((r) => r.flaky);
const lines: string[] = [];
lines.push(`Run ${new Date().toISOString()} · suites ${suites.join(', ')} · ${((Date.now() - started) / 1000).toFixed(0)} s · cost $${usd.toFixed(3)}`);
lines.push(`Total: ${rows.filter((r) => r.ok).length}/${rows.length} as expected · ${missed.length} missed · ${flaky.length} flaky · ${knownMiss.length} known failures still failing · ${knownFixed.length} known failures now fixed`);
if (suites.includes('calib')) {
    const cal = rows.filter((r) => r.suite === 'calib');
    const pos = cal.filter((r) => r.group === 'positive'), neg = cal.filter((r) => r.group === 'negative');
    const first = (r: Row) => r.overall?.[0] ?? NaN;
    const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
    const pOv = pos.map(first).filter(Number.isFinite), nOv = neg.map(first).filter(Number.isFinite);
    // Send winners: share rate >= 1.5 % (or no stats: the notebook original, audit 9/10). The rest won on saves or views.
    const send = pos.filter((r) => { const sp = posts[r.post!]?.sharePct; return sp == null || sp >= 1.5; });
    const sOv = send.map(first).filter(Number.isFinite);
    lines.push(`Send winners (share >= 1.5 %): pass ${send.filter((r) => r.got[0] === 'pass').length}/${send.length}, mean overall ${mean(sOv).toFixed(2)}, min ${Math.min(...sOv)} · save/view winners: pass ${pos.filter((r) => !send.includes(r) && r.got[0] === 'pass').length}/${pos.length - send.length}`);
    lines.push(`Calibration (first try): positives pass ${pos.filter((r) => r.got[0] === 'pass').length}/${pos.length}, mean overall ${mean(pOv).toFixed(2)}, min ${Math.min(...pOv)} · negatives fail ${neg.filter((r) => r.got[0] === 'fail').length}/${neg.length}, mean overall ${mean(nOv).toFixed(2)}, max ${Math.max(...nOv)} · gap (pos min - neg max) ${(Math.min(...pOv) - Math.max(...nOv)).toFixed(1)}`);
}
console.log('\n' + lines.join('\n'));
const md = flag('--out');
if (md) {
    const body = [`# Studio checks: last run`, '', ...lines.map((l) => `- ${l}`), '', '| | suite | case | want | got | detail |', '|---|---|---|---|---|---|',
        ...rows.map((r) => `| ${r.ok ? (r.flaky ? 'FLAKY' : 'PASS') : r.known ? 'KNOWN' : 'FAIL'} | ${r.suite} | ${r.id}<br>${r.label.replace(/\|/g, '/')} | ${r.expected} | ${r.got.join(' → ')} | ${r.detail.map((x) => x.replace(/\|/g, '/')).join('<br>retry: ')} |`)];
    await writeFile(md, body.join('\n') + '\n');
}
const js = flag('--json');
if (js) await writeFile(js, JSON.stringify({ usd, rows }, null, 1));
process.exit(missed.length ? 1 : 0);
