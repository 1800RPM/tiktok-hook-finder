// Batch-generate slide text for N slideshow posts.
//
//   bun --env-file=.env run scripts/ss-batch.ts [count] [--archetype=<id>] [--out=<dir>]
//
// Writes a readable .md (paste straight into TikTok) plus a .json alongside it.
// Archetype, domain and theme all rotate so a batch never reads as the same post 20 times.
import { generateSsSlideshow, SS_ARCHETYPES, SS_DOMAINS } from '../src/projects/dbt/ss_slideshow';

const ARCHETYPE_IDS = Object.keys(SS_ARCHETYPES);
const DOMAIN_IDS = Object.keys(SS_DOMAINS);

// Each domain gets its own theme pool — two "emotions mid-spiral" carousels land on
// completely different material if one is about 3am and the other about the post-good-day crash.
const THEMES: Record<string, string[]> = {
    relationships: ['during a fight', 'long distance', 'living together', 'the silent treatment', 'reassurance'],
    identity: ['changing your mind', 'performing for people', 'the blank who-am-i', 'outgrowing old versions'],
    emotions: ['the spiral at work', '3am', 'after an argument', 'the crash after a good day', 'sunday nights'],
    self_talk: ['the inner critic', 'shame sentences', 'what you tell yourself after a mistake'],
    daily_life: ['sleep', 'money', 'mornings', 'motivation', 'eating'],
    friendships: ['group chats', 'cancelling plans', 'the favorite person', 'being left on read'],
    recovery: ['the boring part', 'losing people', 'grief for who you were', 'therapy itself', 'invisible wins']
};

function renderMarkdown(rows: any[], okCount: number, total: number): string {
    return [
        `# Slideshow batch — ${okCount}/${total} posts`,
        '',
        ...rows.map((r) => {
            if (r.error) return `## Post ${r.n} — FAILED\n\n\`${r.error}\`\n`;
            const slides = r.slides.map((sl: any) => {
                const [headline, ...rest] = String(sl.text).split('\n\n');
                const body = rest.join('\n\n');
                const tag = sl.role === 'cta' ? ' ← APP STEP' : '';
                return `**Slide ${sl.n}**${tag}\n\n> ${headline}${body ? `\n>\n> ${body}` : ''}\n\n*photo:* ${sl.image_query}`;
            });
            return [
                `## Post ${r.n} — ${r.variety?.archetype?.label || '?'} × ${r.variety?.domain?.label || '?'}`,
                `*theme:* ${r.theme}`,
                '',
                slides.join('\n\n'),
                '',
                `**Title:** ${r.title || '—'}`,
                '',
                `**Hashtags:** ${(r.hashtags || []).join(' ') || '—'}`,
                '',
                `**Caption:** ${r.caption}`,
                '',
                `**Pinned comment:** ${r.pinned_comment}`,
                ''
            ].join('\n');
        })
    ].join('\n');
}

// Same batch, transposed: all 20 slide 1s together, then all 20 slide 2s, etc. Useful when
// working a whole batch one slide position at a time instead of one post at a time.
function renderBySlide(rows: any[]): string {
    const good = rows.filter((r) => !r.error);
    const out: string[] = [`# Slideshow batch — grouped by slide (${good.length} posts)`, ''];

    for (let n = 1; n <= 6; n++) {
        const isApp = good.every((r) => r.slides.find((s: any) => s.n === n)?.role === 'cta');
        out.push(`# Slide ${n} texts${isApp ? '  ← APP STEP' : ''}`, '');
        good.forEach((r) => {
            const sl = r.slides.find((s: any) => s.n === n);
            if (!sl) return;
            const [headline, ...rest] = String(sl.text).split('\n\n');
            const body = rest.join('\n\n');
            out.push(`**Post ${r.n}** · ${r.variety?.archetype?.label || '?'} × ${r.variety?.domain?.label || '?'} · ${r.theme}`);
            out.push('');
            out.push(`> ${headline}${body ? `\n>\n> ${body}` : ''}`);
            out.push('');
            out.push(`*photo:* ${sl.image_query}`);
            out.push('');
        });
    }

    out.push('# Titles + hashtags', '');
    good.forEach((r) => out.push(
        `**Post ${r.n}** — ${r.title || '—'}`,
        '',
        (r.hashtags || []).join(' ') || '—',
        ''
    ));
    out.push('# Captions', '');
    good.forEach((r) => out.push(`**Post ${r.n}** — ${r.caption}`, ''));
    out.push('# Pinned comments', '');
    good.forEach((r) => out.push(`**Post ${r.n}** — ${r.pinned_comment}`, ''));
    return out.join('\n');
}

const argv = process.argv.slice(2);
const count = Number(argv.find((a) => /^\d+$/.test(a)) || 20);
const onlyArchetype = argv.find((a) => a.startsWith('--archetype='))?.split('=')[1];
const outDir = argv.find((a) => a.startsWith('--out='))?.split('=')[1] || 'output/ss_batch';
const CONCURRENCY = 6;

// Rebuild the .md from a saved .json — lets the layout be fixed without re-paying for generation.
const renderFrom = argv.find((a) => a.startsWith('--render='))?.split('=')[1];
if (renderFrom) {
    const rows = JSON.parse(await Bun.file(renderFrom).text());
    const out = renderFrom.replace(/\.json$/, '.md');
    const bySlideOut = renderFrom.replace(/\.json$/, '-by-slide.md');
    await Bun.write(out, renderMarkdown(rows, rows.filter((r: any) => !r.error).length, rows.length));
    await Bun.write(bySlideOut, renderBySlide(rows));
    console.log(`rendered ${out}`);
    console.log(`rendered ${bySlideOut}`);
    process.exit(0);
}

const ANTHROPIC_API_KEY = (process.env.ANTHROPIC_API_KEY || '').trim();
if (!ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY missing — run with: bun --env-file=.env run scripts/ss-batch.ts');

const archetypes = onlyArchetype ? [onlyArchetype] : ARCHETYPE_IDS;
const plan = Array.from({ length: count }, (_, i) => {
    const archetype = archetypes[i % archetypes.length];
    // Domain rotates every post too, shifted by the lap number so each lap of an
    // archetype pairs it with different domains.
    const domain = DOMAIN_IDS[(i + Math.floor(i / archetypes.length)) % DOMAIN_IDS.length];
    const pool = THEMES[domain] || [''];
    // Offset the theme by the lap number so lap 2 of a combo gets a different theme.
    const theme = pool[Math.floor(i / archetypes.length) % pool.length];
    return { n: i + 1, archetype, domain, theme };
});

const started = Date.now();
const results: any[] = [];
let done = 0;

async function runOne(job: typeof plan[number]) {
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const r = await generateSsSlideshow({ ...job, ANTHROPIC_API_KEY });
            done++;
            console.log(`  [${String(done).padStart(2)}/${count}] ✓ #${job.n} ${job.archetype} × ${job.domain} — ${job.theme}`);
            return { ...r, n: job.n, theme: job.theme };
        } catch (err: any) {
            if (attempt === 2) {
                done++;
                console.log(`  [${String(done).padStart(2)}/${count}] ✗ #${job.n} ${job.archetype}: ${err.message}`);
                return { ...job, error: err.message };
            }
        }
    }
}

// Simple worker pool: keep CONCURRENCY calls in flight without flooding the API.
const queue = [...plan];
await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
        while (queue.length) {
            const job = queue.shift();
            if (job) results.push(await runOne(job));
        }
    })
);

results.sort((a, b) => a.n - b.n);
const ok = results.filter((r) => !r.error);

const md = renderMarkdown(results, ok.length, count);

const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '').replace(/(\d{8})(\d{4})/, '$1-$2');
await Bun.write(`${outDir}/batch-${stamp}.md`, md);
await Bun.write(`${outDir}/batch-${stamp}-by-slide.md`, renderBySlide(results));
await Bun.write(`${outDir}/batch-${stamp}.json`, JSON.stringify(results, null, 2));

console.log(`\n${ok.length}/${count} posts in ${Math.round((Date.now() - started) / 1000)}s`);
console.log(`  ${outDir}/batch-${stamp}.md           (by post)`);
console.log(`  ${outDir}/batch-${stamp}-by-slide.md  (by slide)`);
console.log(`  ${outDir}/batch-${stamp}.json`);
