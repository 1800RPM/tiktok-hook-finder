// Daily ugcformats.com import (Studio system scout source). The ugc-formats connector shows 100 different posts a day,
// so a scheduled Claude task pulls the next 100 app carousels (sort: saves) and runs:
//   node append.mjs <results.json> [<results2.json> ...]
// Each file is one search_posts answer ({ total, offset, returned, posts }). The script keeps a compact row per post
// in carousels.jsonl (no duplicates), moves the cursor in state.json, then commits and pushes ONLY this folder to
// master. All of it happens in a detached worktree next to the repo (<repo>_ugcf_push) that starts from origin/master,
// so the main checkout is never edited: on the server laptop that checkout is master itself and pulls every 5 minutes
// (pull-deploy.ps1 stops on local edits). The pull then brings the new library in; studio_system.ts reads it weekly.
// --no-push: write into this folder instead, no git.
import { readFileSync, writeFileSync, existsSync, appendFileSync, mkdirSync } from 'fs';
import { execFileSync } from 'child_process';
import path from 'path';

const SELF = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
const REPO = path.resolve(SELF, '../../../..');
const REL = path.relative(REPO, SELF);
const WT = `${REPO}_ugcf_push`;
const args = process.argv.slice(2);
const noPush = args.includes('--no-push');
const files = args.filter((a) => !a.startsWith('--')).map((f) => path.resolve(f));
if (!files.length) { console.error('usage: node append.mjs <results.json> ... [--no-push]'); process.exit(1); }

const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();
let DIR = SELF;
if (!noPush) {
    git(REPO, 'fetch', '-q', 'origin', 'master');
    if (!existsSync(WT)) git(REPO, 'worktree', 'add', '-q', '--detach', WT, 'origin/master');
    git(WT, 'fetch', '-q', 'origin', 'master');
    git(WT, 'checkout', '-q', '-f', '--detach', 'origin/master');
    DIR = path.join(WT, REL);
    mkdirSync(DIR, { recursive: true });
}
const LIB = path.join(DIR, 'carousels.jsonl');
const STATE = path.join(DIR, 'state.json');

const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : { query: { type: 'carousel', brand_type: 'app', sort: 'saves' }, offset: 0, total: null, imported: 0, days: [] };
const have = new Set(existsSync(LIB) ? readFileSync(LIB, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).id) : []);
let added = 0, maxEnd = state.offset;
for (const f of files) {
    const j = JSON.parse(readFileSync(f, 'utf8'));
    if (Number.isFinite(j.total)) state.total = j.total;
    if (Number.isFinite(j.offset)) maxEnd = Math.max(maxEnd, j.offset + (j.returned ?? (j.posts || []).length));
    for (const p of j.posts || []) {
        const id = String(p.tiktokUrl || p.postUrl || '').match(/\/(\d{8,})/)?.[1] || p.slug;
        if (!id || have.has(id) || p.type !== 'carousel') continue;
        have.add(id); added++;
        appendFileSync(LIB, JSON.stringify({
            id, slug: p.slug, url: p.tiktokUrl || p.postUrl, handle: String(p.creator || '').replace(/^@/, ''), followers: p.creatorFollowers ?? null,
            brand: p.brand, topic: p.topic, industry: p.industry, hookType: p.hookType, style: p.style, hook: p.hook, title: String(p.title || '').slice(0, 300),
            views: p.views, likes: p.likes, comments: p.comments, saves: p.saves, shares: p.shares, saveRatePct: p.saveRatePct, viewsPerFollower: p.viewsPerFollower,
            slideCount: p.slideCount, postedAt: p.postedAt, slides: p.media?.slides || [], page: p.url, importedAt: new Date().toISOString().slice(0, 10),
        }) + '\n');
    }
}
state.offset = maxEnd; state.imported = have.size;
state.days = [...(state.days || []), { at: new Date().toISOString().slice(0, 10), added, offset: state.offset }].slice(-60);
writeFileSync(STATE, JSON.stringify(state, null, 1) + '\n');
console.log(`added ${added}, library ${have.size}, next offset ${state.offset} of ${state.total}`);
if (noPush || !added) process.exit(0);

// Commit and push this folder only, from the worktree.
const rel = REL;
git(WT, 'add', '--', rel);
if (!git(WT, 'status', '--porcelain', '--', rel)) { console.log('nothing to push'); process.exit(0); }
git(WT, 'commit', '-q', '-m', `ugcformats library: +${added} carousels (${have.size} total)\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, '--', rel);
git(WT, 'push', '-q', 'origin', 'HEAD:master');
console.log('pushed', git(WT, 'log', '--oneline', '-1'));
