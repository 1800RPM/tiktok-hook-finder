// Studio slideshow system (research/tiktok/ugc_image_framework/STUDIO_SYSTEM_SPEC.md):
// scout -> ideas (5-10 cards "fits account X, our score Y, Clone now") -> clone into finished slides -> calendar queue
// -> AdaptlyPost drafts -> results found on the account -> own-post loop, account health, budget cap.
// Engines reused: remix.ts (recipe + scorer gate), post_scorer.ts (relative model, loop), ugc_photo.ts (images),
// publish.ts (Supabase + AdaptlyPost). Data in research/tiktok/outlier_finder/studio/system/.
// Routes (all under /studio/system):
//   GET  /state                          accounts, settings, ideas, queue, health, spend this month
//   PUT  /accounts                       { accounts, settings }  (link AdaptlyPost account + TikTok handle, slots, caps)
//   GET  /publish-accounts               AdaptlyPost TikTok accounts for the account picker
//   POST /scout                          { } run the scan now          POST /scout/link { url } check one post
//   POST /ideas/<id>/dismiss             hide a card                    POST /ideas/<id>/clone { account? } -> finished slides
//   POST /queue/<itemId>/schedule        next free slot -> Supabase -> AdaptlyPost draft (sound line in the caption)
//   POST /queue/<itemId>/unschedule      drop from the queue (does not delete a draft already sent)
//   POST /results                        run the results + health job now
//   POST /app-screen                     upload an app screenshot (raw image body) used on app slides
import path from 'path';
import os from 'os';
import { mkdir, readFile, writeFile, rename, readdir, appendFile } from 'fs/promises';
import sharp from 'sharp';
import { logClaudeUsage } from '../../claude_usage';
import { fetchPost, remixPost, loadRemixes, contentCheck, CONTENT_MIN, type RemixAccount, type FetchedPost } from './remix';
import { relativeFor, addLoopEntry, loopReport, scorePost, FEATS } from './post_scorer';
import { generateUgcPhoto } from './ugc_photo';
import { generateNanoBanana } from './nano_banana';
import { hooksForClone } from './hook_lab';
import { detectText, eraseBoxes } from './text_boxes';
import { monidRun, monidKey } from '../../monid';
import { runLibrary, libraryState, checkLibraryPost, uncheckedDirectionPosts } from './studio_library';
import { listPublishAccounts, createTikTokDraft, getDraftStatus, listScheduledTimes, uploadSlideImage } from '../../publish';

export type Deps = { sendJSON: (data: any, status?: number) => Response; OUTLIER_DIR: string; ANTHROPIC_API_KEY?: string; SCRAPE_CREATORS_API_KEY?: string; GEMINI_API_KEY?: string };

const MODEL = 'claude-sonnet-5-5';
const UGC_PHOTO_USD = 0.06;
export const sysDir = (d: Deps) => path.join(d.OUTLIER_DIR, 'studio', 'system');
const F = {
    accounts: (d: Deps) => path.join(sysDir(d), 'accounts.json'),
    ideas: (d: Deps) => path.join(sysDir(d), 'ideas.json'),
    hist: (d: Deps) => path.join(sysDir(d), 'scout_history.json'),
    queue: (d: Deps) => path.join(sysDir(d), 'queue.json'),
    health: (d: Deps) => path.join(sysDir(d), 'health.json'),
    spend: (d: Deps) => path.join(sysDir(d), 'spend.jsonl'),
    jobs: (d: Deps) => path.join(sysDir(d), 'jobs.json'),
    pool: (d: Deps) => path.join(sysDir(d), 'scout_pool.json'),
};
export const readJSON = async <T>(p: string, fb: T): Promise<T> => { try { return JSON.parse(await readFile(p, 'utf8')); } catch { return fb; } };
export async function writeJSON(p: string, data: any) { await mkdir(path.dirname(p), { recursive: true }); await writeFile(p + '.tmp', JSON.stringify(data, null, 1)); await rename(p + '.tmp', p); }
let lock: Promise<any> = Promise.resolve();
const serial = <T>(fn: () => Promise<T>): Promise<T> => { const run = lock.then(fn); lock = run.catch(() => undefined); return run; };
const err = (msg: string, status = 400) => Object.assign(new Error(msg), { status });
const median = (a: number[]) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };

// ---------------------------------------------------------------- accounts + settings
const PERSON_SHOTS = ['S', 'B', 'A', 'F'], OBJECT_SHOTS = ['C', 'D', 'E', 'G', 'H'];
export const DEFAULT_ACCOUNTS = {
    settings: {
        monthlyUsd: 60, monthlyCredits: 400, timezone: 'America/New_York', maxPerDay: 5,
        scoutEveryDays: 7, minLift: 3, minPlays: 20000, maxAgeDays: 60, extraScoutHandles: [] as string[],
        // Discovery: ScrapeCreators top search (1 credit each, returns photo posts with saves; Monid's free search
        // returns videos only, tested 2026-12-12). New authors are checked against their own latest posts for free.
        // Test 2026-12-12: plain phrases return almost only videos; "slideshow" in the query brings photo posts.
        searchQueries: ['bpd slideshow', 'mental health slideshow', 'things nobody tells you slideshow', 'healing slideshow', 'therapy slideshow',
            'self love slideshow', 'anxiety slideshow', 'overthinking slideshow', 'best friend slideshow', 'relationship advice slideshow',
            'self care slideshow', 'emotional regulation slideshow', 'attachment style slideshow', 'psychology facts slideshow', 'send this to your best friend'] as string[],
        maxNewAuthors: 40,
        // ugcformats.com library (daily import, ugcf_library/carousels.jsonl): proven app carousels with slide images.
        ugcfPerScan: 25, ugcfMinSaveRatePct: 1, ugcfMinViewsPerFollower: 10,
        // 2026-12-13: 8 of 9 ugcformats ideas were design/AI/travel listicles whose value is the topic itself (fit check
        // P13), so only topics that can carry a feeling or a self-help tool reach the fit check.
        ugcfTopics: ['Self-improvement', 'Wellness', 'Health', 'Social', 'AI companions', 'Dating', 'Screen time', 'Faith', 'Astrology', 'Period tracking'] as string[],
        // Slideshow library (studio_library.ts): free account lists, outliers = libMinPlays+ plays and libMinLift x the account's median.
        libPerDay: 80, libMinPlays: 10000, libMinLift: 3,
        // Library tick on the server laptop (paused for a few hours on 2026-12-14 while tuning on the main PC; both share Monid's free limit).
        libAuto: true,
        jobsHost: 'DESKTOP-A5BEBUD', // the 24/7 server laptop; other machines never run the timed jobs
    },
    accounts: [
        { id: 'tess', name: 'Tess', character: 'tess', handle: '', adaptlyAccountId: '', postsPerDay: 2, slots: ['10:00', '19:00'], color: '#e87a3a',
            formats: ['personal_story', 'pov', 'relatable_meme', 'before_after', 'love_or_relationship_note', 'tips_list'],
            rules: 'Tess (25, the persona from our kit) is in the photos: she is the creator, so slides show her life (selfies, mirror, friend-took-it photos) or her things. She never claims to have built the app; the app slide says "i use this one" style lines are NOT allowed either: use "this app" neutrally, or leave the app out of her voice and keep it as a plain tip slide.' },
        { id: 'faceless', name: 'Faceless', character: null, handle: '', adaptlyAccountId: '', postsPerDay: 2, slots: ['11:00', '20:00'], color: '#5ed3c7',
            formats: ['love_or_relationship_note', 'quote_or_affirmation', 'tips_list', 'relatable_meme', 'question_or_quiz', 'other'],
            rules: 'No person appears anywhere: notes on paper, objects, rooms, outdoor scenes, screenshots. The voice is the founder ("i built this one") when the app is named.' },
    ],
};
type Account = (typeof DEFAULT_ACCOUNTS.accounts)[number];
export async function loadAccounts(d: Deps) {
    const j = await readJSON<any>(F.accounts(d), null);
    if (!j) return structuredClone(DEFAULT_ACCOUNTS);
    return { settings: { ...DEFAULT_ACCOUNTS.settings, ...(j.settings || {}) }, accounts: Array.isArray(j.accounts) && j.accounts.length ? j.accounts : structuredClone(DEFAULT_ACCOUNTS.accounts) };
}
const remixAccount = (a: Account): RemixAccount => ({ id: a.id, name: a.name, character: a.character, rules: a.rules, shots: a.character ? [...PERSON_SHOTS, ...OBJECT_SHOTS] : OBJECT_SHOTS });

// ---------------------------------------------------------------- budget
async function spendThisMonth(d: Deps) {
    const month = new Date().toISOString().slice(0, 7);
    let usd = 0, credits = 0;
    try {
        for (const l of (await readFile(F.spend(d), 'utf8')).split('\n')) {
            if (!l.trim()) continue;
            const e = JSON.parse(l);
            if (String(e.at).slice(0, 7) === month) { usd += Number(e.usd) || 0; credits += Number(e.credits) || 0; }
        }
    } catch { /* none yet */ }
    return { usd: Math.round(usd * 100) / 100, credits };
}
export async function logSpend(d: Deps, kind: string, usd: number, credits: number, note = '') {
    await mkdir(sysDir(d), { recursive: true });
    await appendFile(F.spend(d), JSON.stringify({ at: new Date().toISOString(), kind, usd: Math.round(usd * 10000) / 10000, credits, note }) + '\n');
}
export async function checkBudget(d: Deps, needUsd: number, needCredits: number) {
    const { settings } = await loadAccounts(d);
    const s = await spendThisMonth(d);
    if (s.usd + needUsd > settings.monthlyUsd) throw err(`Monthly budget reached ($${s.usd} of $${settings.monthlyUsd}). Raise it under Accounts → Budget.`, 402);
    if (s.credits + needCredits > settings.monthlyCredits) throw err(`Monthly ScrapeCreators credits reached (${s.credits} of ${settings.monthlyCredits}). Raise it under Accounts → Budget.`, 402);
}

// ---------------------------------------------------------------- claude helper
export async function claudeJSON(d: Deps, content: any[], tag: string, maxTokens = 4000) {
    if (!d.ANTHROPIC_API_KEY) throw err('ANTHROPIC_API_KEY is missing', 500);
    const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', headers: { 'x-api-key': d.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, messages: [{ role: 'user', content }] }), signal: AbortSignal.timeout(120000),
    });
    const j: any = await r.json();
    if (!r.ok) throw err(j?.error?.message || `Claude error ${r.status}`, 502);
    logClaudeUsage(tag, j);
    const txt = String(j.content?.find((c: any) => c.type === 'text')?.text || '');
    const usd = ((Number(j.usage?.input_tokens) || 0) * 3 + (Number(j.usage?.output_tokens) || 0) * 15) / 1e6;
    try { return { out: JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)), usd }; } catch { throw err('Claude returned no readable answer', 502); }
}

// ---------------------------------------------------------------- scout
// History per handle (posts seen with stats), seeded from the research timelines, so lift has a real baseline.
type HistPost = { id: string; plays: number; shares: number; saves: number | null; created: number; carousel: boolean };
export async function loadHist(d: Deps): Promise<Record<string, Record<string, HistPost>>> {
    const h = await readJSON<Record<string, Record<string, HistPost>>>(F.hist(d), {});
    if (Object.keys(h).length) return h;
    const seed = await readJSON<Record<string, any[]>>(path.join(d.OUTLIER_DIR, '..', 'ugc_image_framework', 'timelines', 'posts.json'), {});
    for (const [handle, posts] of Object.entries(seed)) {
        h[handle] = {};
        for (const p of posts) h[handle][p.postId] = { id: p.postId, plays: p.plays, shares: p.shares, saves: p.saves, created: p.created, carousel: true };
    }
    return h;
}
const rate = (p: HistPost, k: 'shares' | 'saves') => (p.plays && p[k] != null ? (p[k] as number) / p.plays : NaN);
function liftOf(hist: Record<string, HistPost>, p: HistPost) {
    const others = Object.values(hist).filter((x) => x.id !== p.id && x.plays > 0);
    if (others.length < 6) return null;
    const ms = median(others.map((x) => rate(x, 'shares'))), mv = median(others.map((x) => rate(x, 'saves')));
    return { shares: ms > 0 ? rate(p, 'shares') / ms : null, saves: mv > 0 ? rate(p, 'saves') / mv : null, views: p.plays / (median(others.map((x) => x.plays)) || 1) };
}

// An account's latest 10 posts, normalised. Monid's free list first (views, shares, no saves, no slide count;
// 50 calls/hour, 200/day shared), ScrapeCreators (1 credit, with saves) when Monid is missing or refuses.
type ListPost = { id: string; desc: string; created: number; plays: number; shares: number; saves: number | null; carousel: boolean; slides: number | null; likes?: number; thumb?: string };
export async function accountPosts(d: Deps, handle: string, freeOnly = false): Promise<{ posts: ListPost[]; credit: number }> {
    if (monidKey()) {
        try {
            const o = await monidRun('sft', '/free/tiktok/videos', { handle });
            const vids: any[] = o?.videos || [];
            return { credit: 0, posts: vids.map((v) => ({ id: String(v.id), desc: String(v.text || ''), created: Date.parse(v.postedAt) / 1000 || 0, plays: +v.views || 0, shares: +v.shares || 0, saves: null, carousel: /\/photo\//.test(String(v.url || '')), slides: null, likes: +v.likes || 0, thumb: v.thumbnailUrl ? String(v.thumbnailUrl) : undefined })) };
        } catch (e) { if (/404/.test((e as Error).message)) return { credit: 0, posts: [] }; console.warn('[system] monid list', handle, (e as Error).message); }
    }
    if (freeOnly) throw new Error('free list unavailable');
    const items = await profilePage(d, handle);
    return { credit: 1, posts: items.map((it) => ({ id: String(it.aweme_id), desc: String(it.desc || ''), created: +it.create_time || 0, plays: +it.statistics?.play_count || 0, shares: +it.statistics?.share_count || 0, saves: +it.statistics?.collect_count || 0, carousel: !!it.image_post_info?.images?.length, slides: it.image_post_info?.images?.length || null })) };
}

async function profilePage(d: Deps, handle: string) {
    if (!d.SCRAPE_CREATORS_API_KEY) throw err('SCRAPE_CREATORS_API_KEY is not set', 500);
    const r = await fetch(`https://api.scrapecreators.com/v3/tiktok/profile/videos?handle=${encodeURIComponent(handle)}&sort_by=latest`, { headers: { 'x-api-key': d.SCRAPE_CREATORS_API_KEY }, signal: AbortSignal.timeout(45000) });
    const j: any = await r.json().catch(() => ({}));
    return (j.aweme_list || []) as any[];
}

const IDEA_CAP = 40;
export async function fitCheck(d: Deps, post: FetchedPost, lift: any, accounts: Account[]) {
    const imgs = post.slides.slice(0, 4).flatMap((s, i) => [{ type: 'text', text: `Slide ${i + 1}:` }, { type: 'image', source: { type: 'base64', media_type: s.mime, data: s.buf.toString('base64') } }]);
    const accText = accounts.map((a) => `- "${a.id}" (${a.name}): ${a.character ? 'has a fixed character (Tess) in photos' : 'no person ever'}; formats: ${a.formats.join(', ')}. ${a.rules}`).join('\n');
    const prompt = `A TikTok photo carousel by @${post.handle}: ${post.plays} plays, ${post.shares} shares, ${post.saves} saves${lift?.shares ? `, ${lift.shares.toFixed(1)}x the account's usual share rate` : ''}. Caption: """${post.desc.slice(0, 300)}"""
We run DBT-Mind (a DBT skills app for people with BPD and big emotions) and want to rebuild winning carousels in our own words for one of our TikTok accounts:
${accText}
First answer two questions, honestly and before anything else (2026-12-13: a Canva font list passed as "clone" because only the look was judged, and the copy had fake movie titles and no fonts):
1. VALUE: what does a viewer get from this post (keepable info, a feeling to send, a laugh, a reveal)? Does that KIND of value SURVIVE when the topic becomes DBT skills / big emotions? Judge the kind, not the subject (eased 2026-12-14: a budget list, a comfort note and a results reveal were wrongly rejected). A repeatable plan or list (budget method -> a plan for a hard evening), comfort worth sending (reasons to stay -> reasons to ride out a wave), proof that effort pays off (exam results -> a month of skills practice), a confession, a habit list: all survive. It does not survive only when the payoff is specific facts or items that exist only in that subject (font names, recipes, outfits, travel spots, book or product picks, editing tricks, a specific app's features, a TV character's quotes): our version would keep only the look. Then "topicTransfers" is false.
2. APP: where does DBT-Mind sit naturally? "slot" when the original already has an app, tool, journal or product slot that does a job like ours (a self-help tool in a list, the journal the note is written in, a phone screen in the scene), or when it is a list, plan, routine or set of tips where one item can honestly be a tool we use (the app as one line or one slide among others). Otherwise "none". A post about fonts, design, food or fashion has no natural place for a DBT app: "none".
Then decide if we can rebuild this post's FORMAT for DBT-Mind: same structure, new DBT/emotions content, room for one app slide, nothing that needs real other people, celebrities, a physical product we don't have, or copyrighted characters. Then decide if a 1:1 CLONE works (we see ${post.slides.length} of its ${post.slideCount || post.slides.length} slides). We only post 1:1 clones: same look slide by slide, only the things in it swapped.
- "clone": swapping objects, products, a book cover, a logo or the person for ours keeps it recognisable, and the slides we see already work as a post on their own (missing slides are fine then).
- "skip" (then "rebuildable" is false): MOST slides are screenshots of another app or platform's interface (Wattpad, Spotify, Substack, Letterboxd, Canva, a game), so a copy means faking that app; or the hook promises a count or ranking ("top 5", "10 things") that the slides we see cannot deliver; or the appeal only exists in the original (a celebrity, a fandom, a real event, a trend sound, a joke about that exact item).
Then sketch OUR version and rate it as a viewer would. Our version never uses BPD behaviour as the punchline (texting panic, rage, "i ruin everything"): use a universal feeling plus a weird real move instead.
Return ONLY one JSON object:
{"value": "what the viewer gets, one short sentence", "topicTransfers": true|false, "appLink": "slot" | "none", "appWhere": "where our app sits, or why nowhere", "rebuildable": true|false, "reason": "one short sentence", "cloneMode": "clone" | "skip", "modeWhy": "one short sentence", "account": "${accounts.map((a) => a.id).join('" | "')}", "accountWhy": "one short sentence",
 "originalFormat": "...", "our_hook": "our slide 1 hook, lowercase, under 12 words, no app name", "our_outline": "slide roles in order, short",
 "format": one of tips_list | personal_story | relatable_meme | pov | quote_or_affirmation | product_showcase | before_after | love_or_relationship_note | question_or_quiz | other,
 "addressee": none | viewer_you | a_specific_person | group, "slides": number, ${FEATS.map((k) => `"${k}": 1-5`).join(', ')}}`;
    const { out, usd } = await claudeJSON(d, [...imgs, { type: 'text', text: prompt }], 'studio-scout-fit', 3000);
    if (out.cloneMode === 'skip') out.rebuildable = false;
    if (out.topicTransfers !== true || out.appLink !== 'slot') { out.rebuildable = false; out.modeWhy = out.topicTransfers !== true ? `The value is the topic itself: ${out.value || ''}` : `No natural place for our app: ${out.appWhere || ''}`; }
    if (out.cloneMode !== 'clone') out.rebuildable = false;
    const cloneMode = out.rebuildable ? 'clone' : 'skip';
    const relative = out.rebuildable ? await relativeFor(d as any, out, Number(out.slides) || post.slideCount) : null;
    return { fit: { rebuildable: !!out.rebuildable, reason: String(out.reason || ''), cloneMode, modeWhy: String(out.modeWhy || ''), value: String(out.value || ''), topicTransfers: out.topicTransfers === true, appLink: out.appLink === 'slot' ? 'slot' : 'none', appWhere: String(out.appWhere || ''), account: accounts.some((a) => a.id === out.account) ? out.account : accounts[0].id, accountWhy: String(out.accountWhy || ''), originalFormat: String(out.originalFormat || ''), ourHook: String(out.our_hook || ''), outline: String(out.our_outline || ''), format: out.format, relative }, usd };
}

async function cacheSlides(d: Deps, post: FetchedPost) {
    const dir = path.join(sysDir(d), 'scout', post.id);
    await mkdir(dir, { recursive: true });
    const files: string[] = [];
    for (const [i, s] of post.slides.entries()) {
        const ext = s.mime === 'image/png' ? 'png' : s.mime === 'image/webp' ? 'webp' : 'jpg';
        const f = path.join(dir, `slide-${i + 1}.${ext}`);
        await writeFile(f, s.buf);
        files.push(path.relative(d.OUTLIER_DIR, f).replace(/\\/g, '/'));
    }
    return files;
}
export async function postFromCache(d: Deps, idea: any): Promise<FetchedPost> {
    const slides = [];
    for (const f of idea.slideFiles || []) {
        const buf = await readFile(path.join(d.OUTLIER_DIR, f));
        slides.push({ mime: f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : 'image/jpeg', buf });
    }
    return { id: idea.id, handle: idea.handle, followers: idea.followers ?? null, desc: idea.desc || '', url: idea.url, slideCount: idea.slideCount, plays: idea.plays, shares: idea.shares, saves: idea.saves, comments: idea.comments || 0, slides };
}

async function addIdea(d: Deps, post: FetchedPost, lift: any, source: string, accounts: Account[]) {
    const { fit, usd } = await fitCheck(d, post, lift, accounts);
    await logSpend(d, 'scout-fit', usd, 0, post.id);
    const slideFiles = await cacheSlides(d, post);
    const idea = { id: post.id, url: post.url, handle: post.handle, followers: post.followers, desc: post.desc.slice(0, 500), slideCount: post.slideCount,
        plays: post.plays, shares: post.shares, saves: post.saves, comments: post.comments, lift, source, foundAt: new Date().toISOString(),
        cover: slideFiles[0] || null, slideFiles, fit, status: fit.rebuildable ? 'new' : 'skipped' };
    await serial(async () => {
        const j = await readJSON<any>(F.ideas(d), { ideas: [] });
        j.ideas = [idea, ...(j.ideas || []).filter((x: any) => x.id !== idea.id)].slice(0, IDEA_CAP * 3);
        await writeJSON(F.ideas(d), j);
    });
    return idea;
}

export async function searchTop(d: Deps, q: string) {
    if (!d.SCRAPE_CREATORS_API_KEY) throw err('SCRAPE_CREATORS_API_KEY is not set', 500);
    const r = await fetch(`https://api.scrapecreators.com/v1/tiktok/search/top?query=${encodeURIComponent(q)}`, { headers: { 'x-api-key': d.SCRAPE_CREATORS_API_KEY }, signal: AbortSignal.timeout(45000) });
    const j: any = await r.json().catch(() => ({}));
    return ((j.items || j.aweme_list || []) as any[]).map((x) => x.aweme_info || x).filter((v) => v.content_type === 'multi_photo' || v.image_post_info).map((v) => ({
        id: String(v.aweme_id || v.id), handle: String(v.author?.unique_id || ''), plays: +v.statistics?.play_count || 0, shares: +v.statistics?.share_count || 0,
        // create_time is a unix number in some answers and an ISO string in others
        saves: +v.statistics?.collect_count || 0, created: typeof v.create_time === 'number' ? v.create_time : (Date.parse(v.create_time) / 1000 || 0) })).filter((v) => v.id && v.handle);
}
// Niche medians (research timelines, 1,282 carousels) for authors with too few carousels for their own baseline.
const NICHE_SHARE = 0.005, NICHE_SAVE = 0.01;

// Step 1 of the scan: keyword search finds carousels from any account. Each new author's latest posts (free list)
// give the baseline; authors with a hit join the pool, so the scanned account list keeps growing.
export async function discover(d: Deps, settings: any, hist: Record<string, Record<string, HistPost>>, known: Set<string>, pool: Set<string>, fetched: Set<string>) {
    const now = Date.now() / 1000;
    const found = new Map<string, any>();
    let credits = 0;
    for (const q of settings.searchQueries || []) {
        try { for (const v of await searchTop(d, q)) if (!found.has(v.id)) found.set(v.id, { ...v, q }); } catch (e) { console.warn('[system] search', q, (e as Error).message); }
        credits++;
    }
    const fresh = [...found.values()].filter((v) => { const age = (now - v.created) / 86400; return age >= 3 && age <= settings.maxAgeDays && v.plays >= settings.minPlays && !known.has(v.id); });
    // Photo posts are rare in search (~1 recent hit per 2 searches), so the bigger win is new carousel accounts:
    // any author with a photo post of 10k+ plays in 120 days is checked, and joins the weekly pool when at least
    // 5 of their latest 10 posts are carousels.
    const scouted = [...found.values()].filter((v) => (now - v.created) / 86400 <= 120 && v.plays >= 10000);
    const authors = [...new Set([...fresh, ...scouted].map((v) => v.handle))].filter((h) => !pool.has(h)).slice(0, settings.maxNewAuthors || 40);
    let joined = 0;
    for (const h of authors) {
        try {
            const r = await accountPosts(d, h, true);
            fetched.add(h);
            hist[h] ||= {};
            const cars = r.posts.filter((it) => it.carousel);
            for (const it of cars) hist[h][it.id] = { id: it.id, plays: it.plays, shares: it.shares, saves: it.saves ?? hist[h][it.id]?.saves ?? null, created: it.created, carousel: true };
            if (cars.length >= 5 && !pool.has(h)) { pool.add(h); joined++; }
        } catch { /* free limit reached: judge this author on niche medians */ }
    }
    const hits: { handle: string; it: any; lift: any }[] = [];
    for (const v of fresh) {
        hist[v.handle] ||= {};
        const hp: HistPost = { id: v.id, plays: v.plays, shares: v.shares, saves: v.saves, created: v.created, carousel: true };
        hist[v.handle][v.id] = hp;
        const lift = liftOf(hist[v.handle], hp) || { shares: rate(hp, 'shares') / NICHE_SHARE, saves: rate(hp, 'saves') / NICHE_SAVE, views: null, niche: true };
        if (Math.max(lift.shares || 0, lift.saves || 0) < settings.minLift) continue;
        hits.push({ handle: v.handle, it: { aweme_id: v.id }, lift: { ...lift, via: `search: ${v.q}` } });
        pool.add(v.handle);
    }
    return { hits, credits, searched: found.size, authors: authors.length, joined };
}

// ugcformats library: proven app carousels (their numbers lean towards hits, no flops per account), so "proven" here
// means a save rate of 1 %+ or 10+ views per follower. Slides come from ugcformats' own media links: no credits.
const ugcfLib = (d: Deps) => path.resolve(d.OUTLIER_DIR, '..', 'ugc_image_framework', 'ugcf_library', 'carousels.jsonl');
const ugcfDone = (d: Deps) => path.join(sysDir(d), 'ugcf_done.json');
async function ugcfPost(row: any): Promise<FetchedPost> {
    const slides: { mime: string; buf: Buffer }[] = [];
    for (const u of (row.slides || []).slice(0, 8)) {
        try {
            const r = await fetch(u, { signal: AbortSignal.timeout(30000) });
            if (!r.ok) continue;
            const buf = Buffer.from(await r.arrayBuffer());
            const mime = buf.subarray(0, 4).toString('hex') === '89504e47' ? 'image/png' : buf.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : buf[0] === 0xff && buf[1] === 0xd8 ? 'image/jpeg' : '';
            if (mime) slides.push({ mime, buf });
        } catch { /* skip slide */ }
    }
    if (!slides.length) throw new Error('no slide images');
    return { id: row.id, handle: row.handle, followers: row.followers, desc: row.title || row.hook || '', url: row.url, slideCount: row.slideCount || slides.length,
        plays: row.views || 0, shares: row.shares || 0, saves: row.saves || 0, comments: row.comments || 0, slides };
}
export async function runUgcf(d: Deps, settings: any, accounts: Account[], known: Set<string>) {
    const rows = (await readFile(ugcfLib(d), 'utf8').catch(() => '')).split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
    const done = new Set<string>(await readJSON<string[]>(ugcfDone(d), []));
    const topics = new Set<string>(settings.ugcfTopics?.length ? settings.ugcfTopics : DEFAULT_ACCOUNTS.settings.ugcfTopics);
    const pick = rows.filter((r: any) => !done.has(r.id) && !known.has(r.id) && topics.has(r.topic) && (r.views || 0) >= settings.minPlays && r.slides?.length
        && ((r.saveRatePct || 0) >= settings.ugcfMinSaveRatePct || (r.viewsPerFollower || 0) >= settings.ugcfMinViewsPerFollower))
        .sort((a: any, b: any) => (b.saveRatePct || 0) - (a.saveRatePct || 0)).slice(0, settings.ugcfPerScan || 25);
    let added = 0;
    for (const r of pick) {
        done.add(r.id);
        try {
            const post = await ugcfPost(r);
            const lift = { saves: (r.saveRatePct || 0) / 100 / NICHE_SAVE, shares: r.views ? r.shares / r.views / NICHE_SHARE : null, views: null, niche: true, via: `ugcformats: ${r.brand || ''} · ${r.hookType || ''}`.trim() };
            await addIdea(d, post, lift, 'ugcformats', accounts);
            known.add(r.id); added++;
        } catch (e) { console.warn('[system] ugcf idea', r.id, (e as Error).message); }
    }
    await writeJSON(ugcfDone(d), [...done]);
    return { library: rows.length, checked: pick.length, added };
}

export async function runScout(d: Deps) {
    const { settings, accounts } = await loadAccounts(d);
    const hist = await loadHist(d);
    const seedPool = await readJSON<string[]>(F.pool(d), []);
    const pool = new Set<string>([...(seedPool.length ? seedPool : Object.keys(hist)), ...(settings.extraScoutHandles || [])]);
    await checkBudget(d, 1.5 + (settings.ugcfPerScan || 25) * 0.04, (settings.searchQueries || []).length + 15);
    const knownIds = new Set<string>(((await readJSON<any>(F.ideas(d), { ideas: [] })).ideas || []).map((x: any) => x.id));
    const fetched = new Set<string>(); // lists already read in this scan (the free list allows 50 calls an hour)
    const disc = await discover(d, settings, hist, knownIds, pool, fetched);
    const handles = [...pool].slice(0, 80);
    const known = new Set(((await readJSON<any>(F.ideas(d), { ideas: [] })).ideas || []).map((x: any) => x.id));
    const now = Date.now() / 1000;
    const hits: { handle: string; it: any; lift: any }[] = [...disc.hits];
    for (const hh of hits) known.add(hh.it.aweme_id);
    let credits = disc.credits;
    for (const h of handles) {
        if (fetched.has(h)) continue;
        let items: ListPost[] = [];
        try { const r = await accountPosts(d, h); items = r.posts; credits += r.credit; } catch { continue; }
        hist[h] ||= {};
        for (const it of items) {
            if (!it.carousel) continue;
            // Monid has no saves: keep the saves an earlier scan (or the research timeline) stored for this post.
            const hp: HistPost = { id: it.id, plays: it.plays, shares: it.shares, saves: it.saves ?? hist[h][it.id]?.saves ?? null, created: it.created, carousel: true };
            hist[h][hp.id] = hp;
            const age = (now - hp.created) / 86400;
            if (age < 3 || age > settings.maxAgeDays || hp.plays < settings.minPlays || known.has(hp.id)) continue;
            const lift = liftOf(hist[h], hp);
            if (!lift || Math.max(lift.shares || 0, lift.saves || 0) < settings.minLift) continue;
            hits.push({ handle: h, it: { aweme_id: it.id }, lift });
        }
    }
    await writeJSON(F.hist(d), hist);
    await writeJSON(F.pool(d), [...pool]);
    hits.sort((a, b) => Math.max(b.lift.shares || 0, b.lift.saves || 0) - Math.max(a.lift.shares || 0, a.lift.saves || 0));
    let added = 0;
    for (const hit of hits.slice(0, 15)) {
        try {
            const post = await fetchPost(d, `https://www.tiktok.com/@${hit.handle}/photo/${hit.it.aweme_id}`); credits++;
            await addIdea(d, post, hit.lift, 'weekly', accounts); added++;
        } catch (e) { console.warn('[system] scout idea failed', hit.it.aweme_id, (e as Error).message); }
    }
    const ugcf = await runUgcf(d, settings, accounts, known).catch((e) => { console.warn('[system] ugcf', e.message); return { library: 0, checked: 0, added: 0 }; });
    added += ugcf.added;
    await logSpend(d, 'scout-scan', 0, credits, `${disc.searched} search results, ${disc.authors} new authors (${disc.joined} joined the pool), ${handles.length} pool accounts, ${hits.length} hits`);
    await setJob(d, 'scout');
    return { ugcformats: ugcf, searched: disc.searched, newAuthors: disc.authors, joinedPool: disc.joined, scanned: handles.length, pool: pool.size, hits: hits.length, added, credits };
}

export async function scoutLink(d: Deps, url: string, source = 'link') {
    if (!/^https?:\/\/(www\.|vm\.|vt\.|m\.)?tiktok\.com\//i.test(url)) throw err('A TikTok post URL is required');
    await checkBudget(d, 0.05, 1);
    const { accounts } = await loadAccounts(d);
    const post = await fetchPost(d, url);
    await logSpend(d, 'scout-link', 0, 1, post.id);
    const hist = await loadHist(d);
    const hp: HistPost = { id: post.id, plays: post.plays, shares: post.shares, saves: post.saves, created: Date.now() / 1000, carousel: true };
    const lift = hist[post.handle] ? liftOf(hist[post.handle], hp) : null;
    return addIdea(d, post, lift, source, accounts);
}

// ---------------------------------------------------------------- clone: recipe + images + text overlay
const FONT = path.resolve(import.meta.dir, '../../../../client/assets/font/TikTok_Sans/static/TikTokSans-Medium.ttf');
const escPango = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export async function overlayText(input: Buffer, text: string, yFrac = 0.5) {
    const W = 1080, H = 1440;
    const base = await sharp(input).rotate().resize(W, H, { fit: 'cover' }).toBuffer();
    if (!text.trim()) return sharp(base).jpeg({ quality: 90 }).toBuffer();
    const size = text.length > 120 ? 38 : text.length > 60 ? 44 : 50;
    // Text colour from the brightness behind it: TikTok-style white with a soft shadow, or black on bright paper.
    const band = await sharp(base).extract({ left: 90, top: Math.max(0, Math.round(H * yFrac) - 150), width: 900, height: 300 }).greyscale().stats();
    const bright = band.channels[0].mean > 175;
    const mk = (color: string) => sharp({ text: { text: `<span foreground="${color}">${escPango(text)}</span>`, font: `TikTok Sans Medium ${size}`, fontfile: FONT, width: 880, align: 'centre', rgba: true, spacing: 6 } }).png().toBuffer();
    const t = await mk(bright ? '#111111' : 'white');
    const m = await sharp(t).metadata();
    const left = Math.round((W - (m.width || 880)) / 2), top = Math.max(60, Math.min(H - (m.height || 100) - 120, Math.round(H * yFrac - (m.height || 100) / 2)));
    const layers: any[] = [];
    if (!bright) { const sh = await sharp(await mk('black')).blur(4).png().toBuffer(); layers.push({ input: sh, left: left + 1, top: top + 2 }, { input: sh, left, top }); }
    layers.push({ input: t, left, top });
    return sharp(base).composite(layers).jpeg({ quality: 90 }).toBuffer();
}

// Faithful clone: text styled like the original slide (position, colour, outline, TikTok background box, size,
// alignment) on the original's aspect ratio.
type TextStyle = { y?: number; color?: string; outline?: string; box?: string | null; size?: string; align?: string; sub?: boolean };
const HEX = /^#[0-9a-f]{3,8}$/i;
export async function overlayStyled(input: Buffer, text: string, st: TextStyle | null, W = 1080, H = 1440, anchorTop = false) {
    const base = await sharp(input).rotate().resize(W, H, { fit: 'cover' }).toBuffer();
    if (!text.trim()) return sharp(base).jpeg({ quality: 90 }).toBuffer();
    const y = Math.min(0.92, Math.max(0.06, Number(st?.y) || 0.5));
    const sz = st?.size === 'l' ? 58 : st?.size === 's' ? 38 : 46;
    const size = text.length > 140 ? Math.round(sz * 0.8) : anchorTop && text.length > 45 ? Math.round(sz * 0.85) : sz;
    const color = HEX.test(String(st?.color)) ? String(st!.color) : '#ffffff';
    const align = st?.align === 'left' ? 'left' : st?.align === 'right' ? 'right' : 'centre';
    const box = st?.box && HEX.test(String(st.box)) ? String(st.box) : null;
    // sub: a title plus a small description line (2026-12-16: the journal post's title and subtitle came out one big block).
    const [head, ...rest] = text.split('\n');
    // 2026-12-17: a longer title wrapped in the narrow sub block ("movies i've seen 40 / times"): widen it when the title alone would wrap.
    let width = st?.sub ? 620 : 900;
    if (st?.sub) { const hm = await sharp({ text: { text: escPango(head), font: `TikTok Sans Medium ${size}`, fontfile: FONT, width, rgba: true } }).png().toBuffer().then((b) => sharp(b).metadata()); if ((hm.height || 0) > size * 2) width = 860; }
    const markup = st?.sub && rest.length ? `${escPango(head)}\n<span size="${Math.round(size * 0.55 * 1024)}">${escPango(rest.join('\n'))}</span>` : escPango(text);
    const mk = (c: string) => sharp({ text: { text: `<span foreground="${c}">${markup}</span>`, font: `TikTok Sans Medium ${size}`, fontfile: FONT, width, align, rgba: true, spacing: 6 } }).png().toBuffer();
    const t = await mk(color);
    const m = await sharp(t).metadata();
    const tw = m.width || width, th = m.height || 100;
    const left = align === 'left' ? 80 : align === 'right' ? W - tw - 80 : Math.round((W - tw) / 2);
    // anchorTop: a swapped-in hook keeps the original's first line where it was and grows downwards less far
    // (centre on y would push a longer hook over the face); top-half text grows down, bottom-half text grows up.
    const line = size * 1.35;
    const top = Math.max(40, Math.min(H - th - 60, Math.round(!anchorTop ? H * y - th / 2 : y < 0.5 ? H * y - line : H * y + line - th)));
    const layers: any[] = [];
    if (box) {
        const pad = 22;
        layers.push({ input: Buffer.from(`<svg width="${tw + pad * 2}" height="${th + pad * 2}"><rect width="100%" height="100%" rx="18" ry="18" fill="${box}"/></svg>`), left: left - pad, top: top - pad });
    } else if (st?.outline === 'black') {
        const o = await mk('#000000');
        for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [-2, 2], [2, -2]]) layers.push({ input: o, left: left + dx, top: top + dy });
    } else if (st?.outline !== 'none') {
        const sh = await sharp(await mk('#000000')).blur(4).png().toBuffer();
        layers.push({ input: sh, left: left + 1, top: top + 2 }, { input: sh, left, top });
    }
    layers.push({ input: t, left, top });
    return sharp(base).composite(layers).jpeg({ quality: 90 }).toBuffer();
}

// Faithful clone image: the original slide is image 1; the model keeps its layout, framing, colours and style and
// changes only what the recipe names. Tess's kit images join for person photos on her account.
const ASPECT_LIST: [string, number][] = [['9:16', 9 / 16], ['2:3', 2 / 3], ['3:4', 3 / 4], ['4:5', 4 / 5], ['1:1', 1]];
async function faithfulImage(d: Deps, itemId: string, s: any, src: { mime: string; buf: Buffer }, acc: Account) {
    const meta = await sharp(src.buf).metadata();
    const ratio = (meta.width || 3) / (meta.height || 4);
    const [aspect, r] = ASPECT_LIST.reduce((b, a) => (Math.abs(a[1] - ratio) < Math.abs(b[1] - ratio) ? a : b));
    // The original's overlay text is blurred out before the image model sees it (2026-12-16: it redrew old captions and
    // ours landed on top). Scene writing stays. If detection fails, the original goes in as before.
    let srcJpg = await sharp(src.buf).jpeg({ quality: 90 }).toBuffer(), erased = 0;
    try {
        const { boxes, usd } = await detectText(d.GEMINI_API_KEY, src.buf);
        await logSpend(d, 'clone-text-boxes', usd, 0, itemId);
        const over = boxes.filter((b) => b.kind === 'overlay');
        if (over.length) { srcJpg = await eraseBoxes(src.buf, over); erased = over.length; }
    } catch (e) { console.warn('[system] text boxes', (e as Error).message); }
    const refs: { mimeType: string; data: string }[] = [{ mimeType: 'image/jpeg', data: srcJpg.toString('base64') }];
    const person = s.kind === 'person_photo';
    // Tess also when the change puts her into a photo inside the scene (2026-12-16: a photo strip "shows Tess" got a stranger).
    const tessRefs = !!acc.character && (person || /\btess\b/i.test(String(s.change || '')));
    if (tessRefs) {
        const fw = path.resolve(d.OUTLIER_DIR, '..', 'ugc_image_framework', 'persona_tess');
        const kit = await readJSON<any>(path.join(fw, 'kit.json'), {});
        for (const k of ['selfie', 'close']) if (kit.refs?.[k]) refs.push({ mimeType: 'image/jpeg', data: (await readFile(path.join(fw, kit.refs[k]))).toString('base64') });
    }
    const who = person ? (acc.character ? `Replace the person with the young woman in images 2 and 3: her face, hair and marks exactly as there. Keep the original's pose, body angle, framing and vibe. Her outfit is similar in style to image 1 but not the same piece.` : `Remove the person completely; the same scene stays, filled naturally where they stood.`) : '';
    const textRule = s.textInImage
        ? `Replace all of image 1's writing (handwriting, printed text, lettering) with exactly this text, written the same way: same handwriting or typeface, pen, size, colour, slant, position and line layout, as if the same person wrote it there: "${String(s.text).replace(/"/g, "'")}". Every word spelled exactly like that, nothing of the old writing left, no other text, no overlay.`
        : `Remove the typed TikTok overlay text (captions, titles and description lines sitting on top of the photo) and any watermark completely; leave that area as clean background, our text is added later in the same spot. Writing, stickers and lettering that are physically part of the scene (journal pages, notes, labels) stay, changed only as the change above says, and must not repeat the overlay.`;
    // Real people from the original never stay (review 2026-12-16: a photo strip kept the creator's face).
    const faces = person ? '' : `If image 1 shows any real person's face inside the scene (prints, a photo strip, a polaroid, a poster, a phone or TV screen), replace those photos with photos of ${tessRefs ? 'the young woman in images 2 and 3 (her face exactly as there)' : acc.character ? 'the same kind of moment without a recognisable face (hands, a back view, a pet, a place)' : 'a place, a pet or objects'} in the same frames; no face from image 1 may remain.`;
    const prompt = [
        `Image 1 is a slide from a TikTok photo slideshow. Recreate it as closely as possible: same layout, composition, camera angle, framing, colours, lighting, graphic style and photo quality. It must look like the same creator made it.`,
        `Change only this: ${s.change || 'nothing else'}.`,
        who,
        faces,
        `Remove any brand names, app icons, logos, @handles and watermarks that the change does not mention.`,
        textRule,
        erased ? `Soft blurred patches in image 1 are where its caption text was removed: paint them as clean background that matches the surroundings, with no text.` : '',
    ].filter(Boolean).join('\n');
    const out = await generateNanoBanana(d as any, { itemId, slide: s.n, aspectRatio: aspect, prompt, refImages: refs });
    // Second look: overlay-style text left in our picture (not scene writing) is blurred out and painted over once.
    if (!s.textInImage) {
        try {
            const file = path.join(d.OUTLIER_DIR, out.file);
            const gen = await readFile(file);
            const { boxes, usd } = await detectText(d.GEMINI_API_KEY, gen);
            await logSpend(d, 'clone-text-boxes', usd, 0, itemId);
            const left = boxes.filter((b) => b.kind === 'overlay');
            if (left.length) {
                const patched = await eraseBoxes(gen, left);
                const fix = await generateNanoBanana(d as any, { itemId, slide: s.n, aspectRatio: aspect, refImages: [{ mimeType: 'image/jpeg', data: patched.toString('base64') }],
                    prompt: `Image 1 has soft blurred patches where text was removed. Repaint only those patches so they match the surroundings exactly (same surface, light, objects continuing naturally). Change nothing else in the picture and add no text anywhere.` });
                console.log('[system] leftover overlay text repainted', itemId, s.n, left.map((b) => b.text.slice(0, 30)).join(' | '));
                return { file: fix.file as string, W: 1080, H: Math.round(1080 / r) };
            }
        } catch (e) { console.warn('[system] leftover text check', (e as Error).message); }
    }
    return { file: out.file as string, W: 1080, H: Math.round(1080 / r) };
}

// App slide in the original's scene (audit 2026-12-13: the blurred phone card read as an ad wedged into a private
// note; winners show the product lying in the same scene). Image 1 = the original slide the app slide replaces,
// image 2 = our app screenshot. ~$0.06. Falls back to the card below if no screenshot is uploaded.
async function sceneAppSlide(d: Deps, itemId: string, s: any, src: { mime: string; buf: Buffer }) {
    const dir = path.join(d.OUTLIER_DIR, 'studio', 'system', 'app_screens');
    const shots = (await readdir(dir).catch(() => [] as string[])).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort();
    if (!shots.length) return null;
    const meta = await sharp(src.buf).metadata();
    const ratio = (meta.width || 3) / (meta.height || 4);
    const [aspect, r] = ASPECT_LIST.reduce((b, a) => (Math.abs(a[1] - ratio) < Math.abs(b[1] - ratio) ? a : b));
    const refs = [{ mimeType: 'image/jpeg', data: (await sharp(src.buf).jpeg({ quality: 90 }).toBuffer()).toString('base64') },
        { mimeType: 'image/png', data: (await sharp(path.join(dir, shots[0])).png().toBuffer()).toString('base64') }];
    const prompt = [
        `Image 1 is a slide from a TikTok photo slideshow. Recreate the same real phone photo: same place, surface, fabric, light, colours, camera angle, framing and photo quality, as if the same person took it a minute later.`,
        `The main object in image 1 (a product, book, journal, phone or app screen) becomes a modern smartphone lying or held in the same spot at the same size and angle, its screen showing exactly the app screen in image 2 (same layout, colours and words, slightly lit, a little reflection, seen at the photo's angle).`,
        s.change ? `Also: ${s.change}.` : '',
        `No person or face. Remove all other text, captions, stickers, logos, brand names and watermarks of image 1. No text overlay: the only writing is what is on the phone screen.`,
    ].filter(Boolean).join('\n');
    const out = await generateNanoBanana(d as any, { itemId, slide: s.n, aspectRatio: aspect, prompt, refImages: refs });
    return { file: out.file as string, W: 1080, H: Math.round(1080 / r) };
}
// App slide (fallback): the uploaded app screenshot as a phone card on a blurred copy of the first photo.
async function appSlide(d: Deps, bgFile: string | null, W = 1080, H = 1440) {
    const dir = path.join(d.OUTLIER_DIR, 'studio', 'system', 'app_screens');
    const shots = (await readdir(dir).catch(() => [] as string[])).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort();
    if (!shots.length) return null;
    const bg = bgFile ? await sharp(path.join(d.OUTLIER_DIR, bgFile)).resize(W, H, { fit: 'cover' }).blur(30).modulate({ brightness: 0.8 }).toBuffer()
        : await sharp({ create: { width: W, height: H, channels: 3, background: '#fff9f6' } }).png().toBuffer();
    const phoneH = 1060, shot = await sharp(path.join(dir, shots[0])).resize({ height: phoneH }).toBuffer();
    const sm = await sharp(shot).metadata();
    const radius = 46, mask = Buffer.from(`<svg width="${sm.width}" height="${sm.height}"><rect width="${sm.width}" height="${sm.height}" rx="${radius}" ry="${radius}"/></svg>`);
    const card = await sharp(shot).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
    return sharp(bg).composite([{ input: card, left: Math.round((W - (sm.width || 500)) / 2), top: 300 }]).png().toBuffer();
}

const clonesDir = (d: Deps, id: string) => path.join(d.OUTLIER_DIR, 'studio', 'images', id, 'finished');
// Where each original slide's text lives: "scene" = written or printed in the picture (handwriting, paper, sign,
// designed lettering), "overlay" = TikTok-style text on top, "none" = no text. One Sonnet call, ~$0.01.
async function textPlacement(d: Deps, post: FetchedPost): Promise<string[]> {
    const content: any[] = [];
    for (const [i, sl] of post.slides.entries()) content.push({ type: 'text', text: `Slide ${i + 1}:` }, await img(sl.buf));
    content.push({ type: 'text', text: `For each slide of this TikTok photo slideshow, where is its main text? "scene" = it is physically part of the picture: handwriting on paper, a note, a book page, printed text on an object or page, a sign, a whiteboard, or the lettering of a designed graphic. "overlay" = typed TikTok text added on top of the photo afterwards. "none" = no text. Return ONLY JSON: {"slides":["scene|overlay|none", ...]} with one entry per slide in order.` });
    const { out, usd } = await claudeJSON(d, content, 'studio-text-placement', 800);
    await logSpend(d, 'clone-text', usd, 0, post.id);
    const arr = Array.isArray(out.slides) ? out.slides.map((x: any) => (['scene', 'overlay', 'none'].includes(x) ? x : 'none')) : [];
    if (arr.length !== post.slides.length) throw new Error(`expected ${post.slides.length} answers, got ${arr.length}`);
    return arr;
}

// App slide text sits above the phone card, never on it.
const APP_TEXT = (t: any) => ({ ...(t || {}), y: 0.09, box: null, outline: 'shadow', color: '#ffffff' });

export async function cloneIdea(d: Deps, ideaId: string, accountId?: string) {
    const ideas = await readJSON<any>(F.ideas(d), { ideas: [] });
    const idea = (ideas.ideas || []).find((x: any) => x.id === ideaId);
    if (!idea) throw err('Idea not found', 404);
    const { accounts } = await loadAccounts(d);
    const acc = accounts.find((a) => a.id === (accountId || idea.fit?.account)) || accounts[0];
    if (idea.fit?.cloneMode === 'skip' || idea.fit?.cloneMode === 'adapt') throw err('This post cannot be copied 1:1, so it is skipped.', 400);
    const nonApp = Math.min(8, idea.slideCount || 6);
    await checkBudget(d, 0.15 + nonApp * UGC_PHOTO_USD, 0);
    const queue = await readJSON<any>(F.queue(d), { items: [] });
    const remixes = await loadRemixes(d.OUTLIER_DIR);
    const avoid = remixes.filter((r) => r.account === acc.id).map((r) => r.recipe?.textOnScreen?.options?.[0]).filter(Boolean).slice(-20);
    const pool = await readJSON<any[]>(path.resolve(import.meta.dir, '../../../data/ss_sound_pool.json'), []);
    const sounds = (Array.isArray(pool) ? pool : []).slice().sort((a, b) => (b.plays || 0) - (a.plays || 0)).slice(0, 40).map((x) => ({ title: x.title, artist: x.artist }));
    const goal = (idea.lift?.saves || 0) > (idea.lift?.shares || 0) ? 'saves' : 'shares';

    const post = await postFromCache(d, idea);
    const { item } = await remixPost(d as any, { goal }, { account: remixAccount(acc), post, avoid, sounds, faithful: true });
    await logSpend(d, 'clone-text', item.costUsd || 0, 0, item.id);
    // The recipe's textInImage flag is not reliable (2026-12-13: the same notebook post came back true once, false once),
    // so a separate look at the original decides where each slide's text lives. Scene text is re-written in the picture.
    const place = await textPlacement(d, post).catch((e) => { console.warn('[system] text placement', (e as Error).message); return null; });
    if (place) {
        for (const s of item.recipe.slides as any[]) {
            const p = place[(s.src || s.n) - 1];
            if (s.app || s.kind === 'app') { if (p === 'none') s.text = ''; continue; } // the original's product slide had no text
            if (p === 'scene') s.textInImage = true;
            else if (p === 'overlay') s.textInImage = false;
        }
        item.placement = place;
    }
    // Content check (remix.ts) failed twice: no images are made (saves ~$0.06 per slide); the idea waits for review.
    if (item.content && !item.content.pass) {
        await serial(async () => {
            const j = await readJSON<any>(F.ideas(d), { ideas: [] });
            const x = (j.ideas || []).find((i: any) => i.id === ideaId);
            if (x) { x.status = 'review'; x.cloneId = item.id; x.contentFail = { overall: item.content.overall, why: item.content.why }; }
            await writeJSON(F.ideas(d), j);
        });
        return { itemId: item.id, finished: null, gate: item.gate, content: item.content, qa: null, stopped: `Copy scored ${item.content.overall}/10 (needs ${CONTENT_MIN}): ${item.content.why}` };
    }
    // Hook Lab runs while the images are made: 5 BPD versions of the copied post's hook to choose from.
    const hookJob = cloneHooks(d, item, post, goal, acc.id).catch((e) => ({ error: (e as Error).message }));

    // Images: one photo per non-app slide, then the text burned in. App slide: screenshot card.
    const out: { n: number; file: string | null; error?: string }[] = [];
    const fin = clonesDir(d, item.id);
    await mkdir(fin, { recursive: true });
    let firstPhoto: string | null = null, imgUsd = 0;
    for (const s of item.recipe.slides) {
        try {
            let buf: Buffer | null = null;
            if (item.faithful) {
                const src = post.slides[Math.min(post.slides.length, s.src || s.n) - 1];
                let W = 1080, H = 1440;
                if (src) { const m = await sharp(src.buf).metadata(); H = Math.round(1080 / ((m.width || 3) / (m.height || 4))); }
                if (s.app || s.kind === 'app') {
                    const g = src ? await sceneAppSlide(d, item.id, s, src) : null;
                    if (g) { imgUsd += UGC_PHOTO_USD; buf = await readFile(path.join(d.OUTLIER_DIR, g.file)); W = g.W; H = g.H; s.inScene = true; }
                    else buf = await appSlide(d, firstPhoto, W, H);
                    if (!buf) { out.push({ n: s.n, file: null, error: 'Upload an app screenshot under Accounts, then press Re-make images.' }); continue; }
                } else {
                    if (!src) throw new Error('original slide missing');
                    const g = await faithfulImage(d, item.id, s, src, acc);
                    imgUsd += UGC_PHOTO_USD;
                    firstPhoto ||= g.file;
                    buf = await readFile(path.join(d.OUTLIER_DIR, g.file));
                    W = g.W; H = g.H;
                }
                const done = s.textInImage && !(s.app || s.kind === 'app') ? await sharp(buf).resize(W, H, { fit: 'cover' }).jpeg({ quality: 90 }).toBuffer() : await overlayStyled(buf, s.text, (s.app || s.kind === 'app') && !s.inScene ? APP_TEXT(s.textStyle) : s.textStyle, W, H);
                const f = path.join(fin, `slide-${s.n}.jpg`);
                await writeFile(f, done);
                let base: string | undefined;
                if (s.n === 1 && !s.textInImage) { const bf = path.join(fin, 'slide-1-base.jpg'); await writeFile(bf, await sharp(buf).resize(W, H, { fit: 'cover' }).jpeg({ quality: 92 }).toBuffer()); base = path.relative(d.OUTLIER_DIR, bf).replace(/\\/g, '/'); }
                out.push({ n: s.n, file: path.relative(d.OUTLIER_DIR, f).replace(/\\/g, '/'), ...(base ? { base } : {}) });
                continue;
            }
            if (s.app) {
                buf = await appSlide(d, firstPhoto);
                if (!buf) { out.push({ n: s.n, file: null, error: 'Upload an app screenshot under Accounts, then press Re-make images.' }); continue; }
            } else {
                const shot = s.shot || (acc.character ? 'S' : 'D');
                const g = await generateUgcPhoto(d as any, { itemId: item.id, slide: s.n, shot, scene: `${s.image || s.text} No writing, notes, signs or readable text anywhere in the photo.`, faceless: !acc.character });
                imgUsd += UGC_PHOTO_USD;
                firstPhoto ||= g.file;
                buf = await readFile(path.join(d.OUTLIER_DIR, g.file));
            }
            const done = await overlayText(buf, s.text, s.app ? 0.13 : s.n === 1 ? 0.42 : 0.5);
            const f = path.join(fin, `slide-${s.n}.jpg`);
            await writeFile(f, done);
            out.push({ n: s.n, file: path.relative(d.OUTLIER_DIR, f).replace(/\\/g, '/') });
        } catch (e) { out.push({ n: s.n, file: null, error: (e as Error).message }); }
    }
    await logSpend(d, 'clone-images', imgUsd, 0, item.id);
    const finished = { at: new Date().toISOString(), slides: out, imagesUsd: Math.round(imgUsd * 100) / 100 };
    const hooks: any = await hookJob;
    await saveRemixField(d, item.id, { finished, recipe: item.recipe, ...(item.placement ? { placement: item.placement } : {}), hooks: { ...hooks, current: item.recipe.slides[0]?.text || '' }, account: acc.id, ideaId, lane: Math.max(idea.lift?.shares || 0, idea.lift?.saves || 0) >= 5 ? 'proven' : 'experiment' });
    await serial(async () => {
        const j = await readJSON<any>(F.ideas(d), { ideas: [] });
        const x = (j.ideas || []).find((i: any) => i.id === ideaId);
        if (x) { x.status = 'cloned'; x.cloneId = item.id; }
        await writeJSON(F.ideas(d), j);
        const q = await readJSON<any>(F.queue(d), { items: [] });
        if (!q.items.some((i: any) => i.itemId === item.id)) q.items.push({ itemId: item.id, account: acc.id, status: item.faithful ? 'review' : 'ready', createdAt: new Date().toISOString() });
        await writeJSON(F.queue(d), q);
    });
    void queue;
    // Slide check before it counts as ready: leftover text/brands, missing change, Tess's face, faint text, AI errors.
    let qa: any = null;
    if (item.faithful) qa = await qaClone(d, item.id).catch((e) => { console.warn('[system] slide check', e.message); return null; });
    if (item.faithful) { const match = await matchClone(d, item.id).catch((e) => { console.warn('[system] match', e.message); return null; }); await setReadiness(d, item.id, qa, match); }
    return { itemId: item.id, finished, gate: item.gate, qa };
}
// Hook Lab for a clone: the copied post's slide 1 text (from the recipe) plus its image, our account's voice.
async function cloneHooks(d: Deps, item: any, post: FetchedPost, goal: string, account: string) {
    const s1 = item.recipe?.slides?.[0] || {};
    const slides = (item.recipe?.slides || []).slice(1).map((s: any) => (s.app || s.kind === 'app' ? `[app slide] ${s.text || ''}` : s.text || ''));
    const res = await hooksForClone(d as any, { hook: String(s1.origText || ''), image: post.slides[0], goal, account, slides, source: { url: post.url, handle: post.handle } });
    await logSpend(d, 'clone-hooks', res.costUsd || 0, 0, item.id);
    return { at: new Date().toISOString(), ...res };
}
const hookText = (o: any) => `${o.hook}${o.bracket ? `\n(${String(o.bracket).replace(/^\(|\)$/g, '')})` : ''}`;

// Put a chosen hook on slide 1: re-draw the text on the clean base image (free); a slide with the text drawn
// into the picture is made again from the original (one image).
export async function pickHook(d: Deps, itemId: string, b: { i?: number; text?: string }) {
    const it = (await loadRemixes(d.OUTLIER_DIR)).find((x) => x.id === itemId);
    if (!it?.finished) throw err('Clone not found', 404);
    const s1 = it.recipe.slides[0];
    const opt = Number.isInteger(b.i) ? it.hooks?.options?.[b.i as number] : null;
    const text = b.text != null ? String(b.text).trim().slice(0, 300) : opt ? hookText(opt) : b.i === -1 ? String(it.hooks?.current || '') : '';
    if (!text) throw err('No hook chosen');
    const fin = clonesDir(d, itemId);
    const cur = (it.finished.slides as any[]).find((x) => x.n === 1);
    let baseFile = cur?.base ? path.join(d.OUTLIER_DIR, cur.base) : null;
    if (!baseFile && !s1.textInImage) {
        const raw = (await readdir(path.join(d.OUTLIER_DIR, 'studio', 'images', itemId)).catch(() => [] as string[])).filter((f) => /^slide-1-.*\.(jpe?g|png)$/i.test(f)).sort().pop();
        if (raw) baseFile = path.join(d.OUTLIER_DIR, 'studio', 'images', itemId, raw);
    }
    let done: Buffer;
    if (baseFile) {
        const m = await sharp(baseFile).metadata();
        const W = 1080, H = Math.round(1080 / ((m.width || 3) / (m.height || 4)));
        done = await overlayStyled(await readFile(baseFile), text, s1.textStyle, W, H, true);
    } else {
        await checkBudget(d, UGC_PHOTO_USD, 0);
        const idea = (await readJSON<any>(F.ideas(d), { ideas: [] })).ideas?.find((x: any) => x.id === it.ideaId);
        if (!idea) throw err('The original post is gone, so slide 1 cannot be re-made');
        const post = await postFromCache(d, idea);
        const src = post.slides[Math.min(post.slides.length, s1.src || 1) - 1];
        const { accounts } = await loadAccounts(d);
        const acc = accounts.find((a) => a.id === it.account) || accounts[0];
        const g = await faithfulImage(d, itemId, { ...s1, text }, src, acc);
        await logSpend(d, 'clone-images', UGC_PHOTO_USD, 0, itemId);
        done = await sharp(path.join(d.OUTLIER_DIR, g.file)).resize(g.W, g.H, { fit: 'cover' }).jpeg({ quality: 90 }).toBuffer();
    }
    await mkdir(fin, { recursive: true });
    const f = path.join(fin, 'slide-1.jpg');
    await writeFile(f, done);
    const rel = path.relative(d.OUTLIER_DIR, f).replace(/\\/g, '/');
    if (cur) { cur.file = rel; delete cur.error; }
    s1.text = text;
    it.finished.at = new Date().toISOString();
    const gate = await rescoreGate(d, it, text);
    await saveRemixField(d, itemId, { finished: it.finished, recipe: it.recipe, hooks: { ...(it.hooks || {}), chosen: text }, ...(gate ? { gate } : {}) });
    return { ok: true, text, band: gate?.band ?? it.gate?.band ?? null };
}

// The gate's score belongs to the hook it was made for. After a hook swap the own-post loop would otherwise log the new
// hook with the old score and retrain on wrong labels (AUDIT.md gap 3). One text-only scorer call, about $0.02.
// Going back to the scored hook restores the stored score for free.
async function rescoreGate(d: Deps, it: any, text: string) {
    const g = it.gate || {};
    const scoredHook = g.scoredHook ?? it.hooks?.current ?? null;
    if (scoredHook === text) return null;
    const prev = (g.history || []).find((h: any) => h.hook === text);
    const keep = { hook: scoredHook, band: g.band, relative: g.relative };
    const history = [keep, ...(g.history || []).filter((h: any) => h.hook !== scoredHook && h.hook !== text)].slice(0, 6);
    if (prev) return { ...g, band: prev.band, relative: prev.relative, scoredHook: text, history };
    try {
        await checkBudget(d, 0.03, 0);
        const goal = it.goal || 'shares';
        const r = await scorePost(d as any, { itemId: it.id, goal, slides: it.recipe.slides.map((s: any, i: number) => ({ n: i + 1, text: i === 0 ? text : s.text, app: !!s.app })), caption: it.recipe.caption || '' });
        await logSpend(d, 'hook-rescore', r.costUsd || 0, 0, it.id);
        return { ...g, band: r.relative?.[goal]?.band || 'usual', relative: r.relative, scoredHook: text, rescoredAt: r.at, history };
    } catch (e) {
        console.warn('[system] hook rescore', (e as Error).message);
        return { ...g, band: null, relative: null, scoredHook: text, history, rescoreError: (e as Error).message };
    }
}
// Hook options for a clone made before this existed.
export async function hooksForExisting(d: Deps, itemId: string) {
    const it = (await loadRemixes(d.OUTLIER_DIR)).find((x) => x.id === itemId);
    if (!it) throw err('Clone not found', 404);
    const idea = (await readJSON<any>(F.ideas(d), { ideas: [] })).ideas?.find((x: any) => x.id === it.ideaId);
    if (!idea) throw err('The original post is gone');
    const post = await postFromCache(d, idea);
    const hooks = { ...(await cloneHooks(d, it, post, it.goal || 'shares', it.account)), current: it.hooks?.current || it.recipe.slides[0]?.text || '' };
    await saveRemixField(d, itemId, { hooks });
    return { hooks };
}
async function saveRemixField(d: Deps, id: string, patch: any) {
    await serial(async () => {
        const file = path.join(d.OUTLIER_DIR, 'studio', 'remixes.json');
        const j = await readJSON<any>(file, { items: [] });
        const it = (j.items || []).find((x: any) => x.id === id);
        if (it) Object.assign(it, patch);
        await writeJSON(file, j);
    });
}

// Re-make images only (e.g. after uploading the app screenshot): reuses the recipe, no new text.
export async function remakeImages(d: Deps, itemId: string, onlyMissing = true) {
    const it = (await loadRemixes(d.OUTLIER_DIR)).find((x) => x.id === itemId);
    if (!it?.finished) throw err('Clone not found', 404);
    const { accounts } = await loadAccounts(d);
    const acc = accounts.find((a) => a.id === it.account) || accounts[0];
    const fin = clonesDir(d, itemId);
    const slides = it.finished.slides as any[];
    const firstPhoto = (await readdir(path.join(d.OUTLIER_DIR, 'studio', 'images', itemId)).catch(() => [] as string[])).filter((f) => /^slide-1-.*\.(jpe?g|png)$/i.test(f)).sort().pop();
    let imgUsd = 0;
    // Faithful clones re-make from the original slide (before 2026-12-13 this fell back to the free photo path, AUDIT.md).
    const idea = it.faithful ? (await readJSON<any>(F.ideas(d), { ideas: [] })).ideas?.find((x: any) => x.id === it.ideaId) : null;
    const post = idea ? await postFromCache(d, idea) : null;
    for (const s of it.recipe.slides) {
        const cur = slides.find((x) => x.n === s.n);
        if (onlyMissing && cur?.file) continue;
        await checkBudget(d, UGC_PHOTO_USD, 0);
        if (post) {
            try {
                const res = await faithfulSlide(d, it, s, post, acc, firstPhoto ? `studio/images/${itemId}/${firstPhoto}` : null);
                if (!res) { if (cur) cur.error = 'No app screenshot uploaded yet.'; continue; }
                imgUsd += res.usd;
                const saved = await saveSlide(d, itemId, s.n, res.done, res.base);
                if (cur) { Object.assign(cur, saved); delete cur.error; } else slides.push({ n: s.n, ...saved });
            } catch (e) { if (cur) cur.error = (e as Error).message; }
            continue;
        }
        try {
            let buf: Buffer | null;
            if (s.app) buf = await appSlide(d, firstPhoto ? `studio/images/${itemId}/${firstPhoto}` : null);
            else { const g = await generateUgcPhoto(d as any, { itemId, slide: s.n, shot: s.shot || (acc.character ? 'S' : 'D'), scene: `${s.image || s.text} No writing, notes, signs or readable text anywhere in the photo.`, faceless: !acc.character }); imgUsd += UGC_PHOTO_USD; buf = await readFile(path.join(d.OUTLIER_DIR, g.file)); }
            if (!buf) { if (cur) cur.error = 'No app screenshot uploaded yet.'; continue; }
            const f = path.join(fin, `slide-${s.n}.jpg`);
            await writeFile(f, await overlayText(buf, s.text, s.app ? 0.13 : s.n === 1 ? 0.42 : 0.5));
            const rel = path.relative(d.OUTLIER_DIR, f).replace(/\\/g, '/');
            if (cur) { cur.file = rel; delete cur.error; } else slides.push({ n: s.n, file: rel });
        } catch (e) { if (cur) cur.error = (e as Error).message; }
    }
    await logSpend(d, 'clone-images', imgUsd, 0, itemId);
    it.finished.at = new Date().toISOString();
    await saveRemixField(d, itemId, { finished: it.finished });
    if (post && imgUsd > 0) { const qa = await qaClone(d, itemId).catch((e) => { console.warn('[system] slide check', e.message); return null; }); const match = await matchClone(d, itemId).catch((e) => { console.warn('[system] match', e.message); return null; }); await setReadiness(d, itemId, qa, match); }
    return { finished: it.finished };
}

// ---------------------------------------------------------------- slide check (AUDIT.md gap 1)
// One faithful slide: picture from the original slide + our text in the original's style. `fix` is the checker's note
// after a failed check and is added to the image model's change line.
async function faithfulSlide(d: Deps, it: any, s: any, post: FetchedPost, acc: Account, firstPhoto: string | null, fix?: string) {
    const src = post.slides[Math.min(post.slides.length, s.src || s.n) - 1];
    let W = 1080, H = 1440;
    if (src) { const m = await sharp(src.buf).metadata(); H = Math.round(1080 / ((m.width || 3) / (m.height || 4))); }
    const anchorTop = s.n === 1 && !!it.hooks?.chosen;
    if (s.app || s.kind === 'app') {
        const g = src ? await sceneAppSlide(d, it.id, fix ? { ...s, change: `${s.change || ''}. Also fix: ${fix}` } : s, src).catch((e) => { console.warn('[system] scene app slide', e.message); return null; }) : null;
        if (g) return { done: await overlayStyled(await readFile(path.join(d.OUTLIER_DIR, g.file)), s.text, s.textStyle, g.W, g.H), usd: UGC_PHOTO_USD, base: undefined as Buffer | undefined };
        const buf = await appSlide(d, firstPhoto, W, H);
        return buf ? { done: await overlayStyled(buf, s.text, APP_TEXT(s.textStyle), W, H), usd: 0, base: undefined as Buffer | undefined } : null;
    }
    if (!src) throw new Error('original slide missing');
    const g = await faithfulImage(d, it.id, fix ? { ...s, change: `${s.change || 'nothing else'}. Also fix: ${fix}` } : s, src, acc);
    const buf = await readFile(path.join(d.OUTLIER_DIR, g.file));
    const done = s.textInImage ? await sharp(buf).resize(g.W, g.H, { fit: 'cover' }).jpeg({ quality: 90 }).toBuffer() : await overlayStyled(buf, s.text, s.textStyle, g.W, g.H, anchorTop);
    const base = s.n === 1 && !s.textInImage ? await sharp(buf).resize(g.W, g.H, { fit: 'cover' }).jpeg({ quality: 92 }).toBuffer() : undefined;
    return { done, usd: UGC_PHOTO_USD, base };
}
async function saveSlide(d: Deps, itemId: string, n: number, done: Buffer, base?: Buffer) {
    const fin = clonesDir(d, itemId);
    await mkdir(fin, { recursive: true });
    const f = path.join(fin, `slide-${n}.jpg`);
    await writeFile(f, done);
    const out: { file: string; base?: string } = { file: path.relative(d.OUTLIER_DIR, f).replace(/\\/g, '/') };
    if (base) { const bf = path.join(fin, 'slide-1-base.jpg'); await writeFile(bf, base); out.base = path.relative(d.OUTLIER_DIR, bf).replace(/\\/g, '/'); }
    return out;
}
const rawImage = async (d: Deps, itemId: string, n: number) => {
    const dir = path.join(d.OUTLIER_DIR, 'studio', 'images', itemId);
    const f = (await readdir(dir).catch(() => [] as string[])).filter((x) => new RegExp(`^slide-${n}-.*\\.(jpe?g|png)$`, 'i').test(x)).sort().pop();
    return f ? path.join(dir, f) : null;
};
const small = (buf: Buffer) => sharp(buf).rotate().resize({ width: 512, withoutEnlargement: true }).jpeg({ quality: 78 }).toBuffer();
const img = async (buf: Buffer) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: (await small(buf)).toString('base64') } });

const QA_KINDS = ['leftover_text', 'brand_or_mascot', 'change_missing', 'face_drift', 'original_person', 'text_overlap', 'faint_text', 'wrong_text', 'artifact'];
async function checkSlides(d: Deps, it: any, post: FetchedPost, acc: Account, ns: number[]) {
    const content: any[] = [];
    const slides = it.recipe.slides.filter((s: any) => ns.includes(s.n));
    if (acc.character && slides.some((s: any) => s.kind === 'person_photo')) {
        const fw = path.resolve(d.OUTLIER_DIR, '..', 'ugc_image_framework', 'persona_tess');
        const kit = await readJSON<any>(path.join(fw, 'kit.json'), {});
        if (kit.refs?.selfie) content.push({ type: 'text', text: 'Reference: our persona Tess (every person in our person photos must be her).' }, await img(await readFile(path.join(fw, kit.refs.selfie))));
    }
    for (const s of slides) {
        const cur = (it.finished.slides as any[]).find((x) => x.n === s.n);
        const src = post.slides[Math.min(post.slides.length, s.src || s.n) - 1];
        if (!cur?.file || !src) continue;
        content.push({ type: 'text', text: `Slide ${s.n} (${s.kind || 'photo'}${s.textInImage ? ', text drawn into the picture' : ''}). Requested change: ${s.change || 'none'}. Our text: "${String(s.text || '').replace(/\n/g, ' / ')}"\nORIGINAL:` },
            await img(src.buf), { type: 'text', text: `OURS (slide ${s.n}, finished, our text on it):` }, await img(await readFile(path.join(d.OUTLIER_DIR, cur.file))));
    }
    content.push({ type: 'text', text: `We cloned a winning TikTok photo slideshow for our account "${acc.name}" (${acc.character ? 'our persona Tess appears in the person photos; the reference shows her' : 'faceless: no person or face may appear'}). For each slide the ORIGINAL comes first, then OURS. Check every OURS slide like a strict editor before it gets posted. Copying the original's composition, layout and style is wanted: never flag that.
Issue kinds:
- leftover_text: text, a caption, sticker, @handle or watermark from the original still visible in ours (our own text is fine)
- brand_or_mascot: a logo, app icon, brand name, mascot or cartoon character from the original still in ours
- change_missing: the requested change was not made, or ours is nearly identical to the original where it should differ
- face_drift: on a person photo the woman does not look like the reference (face, hair, age), or any person appears on a faceless account
- original_person: a real person's face from the original is still visible anywhere (a print, photo strip, poster, screen in the scene)
- text_overlap: our overlay sits on or doubles other writing (leftover overlay, the journal's own lettering), or two text blocks overlap
- faint_text: our text is hard to read in 1 second (low contrast, busy background, cut off) or covers a face
- wrong_text: text drawn into the picture differs from our text or is misspelled
- artifact: visible AI errors: warped hands or fingers, melted objects, gibberish lettering, doubled limbs
verdict "bad" = a viewer notices it in 1 second or it breaks a rule (leftover handle/brand, wrong person); "warn" = small; "ok" = nothing. Notes are short, concrete (what and where), written as an instruction an image model can follow to fix it.
Return ONLY JSON: {"slides":[{"n":1,"verdict":"ok|warn|bad","issues":[{"kind":"${QA_KINDS.join('|')}","note":"..."}]}]}` });
    const { out, usd } = await claudeJSON(d, content, 'studio-slide-qa', 3000);
    const res = (Array.isArray(out.slides) ? out.slides : []).filter((x: any) => ns.includes(Number(x.n))).map((x: any) => {
        const issues = (Array.isArray(x.issues) ? x.issues : []).filter((i: any) => QA_KINDS.includes(i?.kind)).map((i: any) => ({ kind: i.kind, note: String(i.note || '').slice(0, 240) }));
        const verdict = ['ok', 'warn', 'bad'].includes(x.verdict) ? x.verdict : issues.length ? 'warn' : 'ok';
        return { n: Number(x.n), verdict: issues.length ? verdict : 'ok', issues };
    });
    return { slides: res as { n: number; verdict: string; issues: { kind: string; note: string }[]; remade?: boolean; before?: any; remakeError?: string }[], usd };
}

// Checks all photo slides of a clone (about $0.04); a "bad" slide is made again once with the checker's note
// ($0.06 per slide), faint text alone is re-drawn with an outline for free; then only those slides are checked again.
export async function qaClone(d: Deps, itemId: string, autoFix = true) {
    const it = (await loadRemixes(d.OUTLIER_DIR)).find((x) => x.id === itemId);
    if (!it?.finished) throw err('Clone not found', 404);
    const idea = (await readJSON<any>(F.ideas(d), { ideas: [] })).ideas?.find((x: any) => x.id === it.ideaId);
    if (!idea?.slideFiles?.length) throw err('The original post is gone, so the slides cannot be checked');
    const post = await postFromCache(d, idea);
    const { accounts } = await loadAccounts(d);
    const acc = accounts.find((a) => a.id === it.account) || accounts[0];
    // App slides are checked too since they are photographed in the original's scene (2026-12-13).
    const ns = (it.recipe.slides as any[]).filter((s) => (it.finished.slides as any[]).some((x) => x.n === s.n && x.file)).map((s) => s.n);
    if (!ns.length) return null;
    await checkBudget(d, 0.06, 0);
    const first = await checkSlides(d, it, post, acc, ns);
    let usd = first.usd, imgUsd = 0;
    const results = new Map(first.slides.map((x) => [x.n, x]));
    const fixed: number[] = [];
    if (autoFix && it.faithful) {
        const firstPhoto = await rawImage(d, itemId, 1);
        for (const x of first.slides.filter((y) => y.verdict === 'bad')) {
            const s = (it.recipe.slides as any[]).find((y) => y.n === x.n);
            const cur = (it.finished.slides as any[]).find((y) => y.n === x.n);
            if (!s || !cur) continue;
            try {
                const raw = await rawImage(d, itemId, s.n);
                if (x.issues.every((i) => i.kind === 'faint_text') && !s.textInImage && raw) {
                    const m = await sharp(cur ? path.join(d.OUTLIER_DIR, cur.file) : raw).metadata();
                    s.textStyle = s.textStyle?.box ? { ...s.textStyle, box: '#ffffff', color: '#111111' } : { ...(s.textStyle || {}), outline: 'black', color: '#ffffff' };
                    Object.assign(cur, await saveSlide(d, itemId, s.n, await overlayStyled(await readFile(raw), s.text, s.textStyle, m.width || 1080, m.height || 1440, s.n === 1 && !!it.hooks?.chosen)));
                } else {
                    await checkBudget(d, UGC_PHOTO_USD, 0);
                    const res = await faithfulSlide(d, it, s, post, acc, firstPhoto ? path.relative(d.OUTLIER_DIR, firstPhoto).replace(/\\/g, '/') : null, x.issues.map((i) => i.note).join('; '));
                    if (!res) continue;
                    imgUsd += res.usd;
                    Object.assign(cur, await saveSlide(d, itemId, s.n, res.done, res.base));
                }
                delete cur.error;
                fixed.push(s.n);
            } catch (e) { x.remakeError = (e as Error).message; }
        }
        if (fixed.length) {
            const again = await checkSlides(d, it, post, acc, fixed);
            usd += again.usd;
            for (const y of again.slides) results.set(y.n, { ...y, remade: true, before: results.get(y.n)?.issues || [] });
        }
    }
    const list = [...results.values()].sort((a, b) => a.n - b.n);
    const qa = { at: new Date().toISOString(), costUsd: Math.round((usd + imgUsd) * 1000) / 1000, slides: list, bad: list.filter((x) => x.verdict === 'bad').length, warn: list.filter((x) => x.verdict === 'warn').length };
    it.finished.qa = qa;
    if (fixed.length) it.finished.at = qa.at;
    await saveRemixField(d, itemId, { finished: it.finished, recipe: it.recipe });
    await logSpend(d, 'slide-qa', usd, 0, itemId);
    if (imgUsd) await logSpend(d, 'clone-images', imgUsd, 0, itemId);
    return qa;
}

// One slide made again with an optional note (Review screen; 2026-12-16), then checked once.
export async function remakeSlide(d: Deps, itemId: string, n: number, note = '') {
    const it = (await loadRemixes(d.OUTLIER_DIR)).find((x) => x.id === itemId);
    if (!it?.finished) throw err('Clone not found', 404);
    const s = (it.recipe.slides as any[]).find((x) => x.n === n), cur = (it.finished.slides as any[]).find((x) => x.n === n);
    if (!s || !cur) throw err('Slide not found', 404);
    const idea = (await readJSON<any>(F.ideas(d), { ideas: [] })).ideas?.find((x: any) => x.id === it.ideaId);
    if (!idea) throw err('The original post is gone, so the slide cannot be re-made');
    await checkBudget(d, UGC_PHOTO_USD + 0.02, 0);
    const post = await postFromCache(d, idea);
    const { accounts } = await loadAccounts(d);
    const acc = accounts.find((a) => a.id === it.account) || accounts[0];
    const firstPhoto = await rawImage(d, itemId, 1);
    const res = await faithfulSlide(d, it, s, post, acc, firstPhoto ? path.relative(d.OUTLIER_DIR, firstPhoto).replace(/\\/g, '/') : null, note.trim() || undefined);
    if (!res) throw err('Upload an app screenshot under Accounts first');
    Object.assign(cur, await saveSlide(d, itemId, n, res.done, res.base));
    delete cur.error;
    it.finished.at = new Date().toISOString();
    await saveRemixField(d, itemId, { finished: it.finished, recipe: it.recipe });
    await logSpend(d, 'clone-images', res.usd, 0, itemId);
    return { n, file: cur.file };
}

// ---------------------------------------------------------------- check 3: measured match + realism
// Similarity: Sonnet scores the whole clone against its original, 0-10 per dimension and per slide.
// Realism: blind test against server/data/real_standard (40 real UGC photos from 40 accounts). Each of our raw photos
// (no overlay) is hidden among 3 real ones of the same kind; Sonnet must name the AI photo. Caught = ours picked.
// Thresholds come from calibration on known good/bad clones and real originals (FRAMEWORK P10).
// Calibration 2026-12-13 ($0.63): overall 8.4 / 7.6 good faithful, 7.6 / 7.0 faithful with content or leftover-text
// problems (the slide check catches those), 3.6 for the adapt clone with no visible relation. App slides score low
// even in good clones, so they never count as low slides. Realism: ours caught 3/28, real photos 5/16 (chance 25%):
// Sonnet cannot tell our photos from real ones, so the test has no signal yet and does not decide pass.
export const MATCH_MIN = 6, SLIDE_MIN = 5;
const STD_DIR = path.resolve(import.meta.dir, '../../../data/real_standard');
const STD_PERSON = new Set(['friend_candid', 'selfie_arm', 'mirror_selfie', 'partner_photo', 'from_behind', 'pov_looking_down_at_body']);
const SIM_KEYS = ['layout', 'text', 'subject', 'look', 'glance'];

export async function similarityScore(d: Deps, orig: Buffer[], ours: Buffer[]) {
    const content: any[] = [];
    for (const [i, b] of orig.entries()) content.push({ type: 'text', text: `ORIGINAL slide ${i + 1}:` }, await img(b));
    for (const [i, b] of ours.entries()) content.push({ type: 'text', text: `OUR slide ${i + 1}:` }, await img(b));
    content.push({ type: 'text', text: `We clone winning TikTok photo slideshows 1:1: same look slide by slide, only the things in it and the words swapped for ours (a different person, our objects, our topic and our own app slide are expected and are not a difference). Score how closely OUR post copies the ORIGINAL's look, 0-10 (10 = a viewer who saw the original instantly recognises the same format; 0 = no visible relation):
- layout: framing, composition, where things sit
- text: where the text sits, its style (handwritten, plain overlay, box), size and line shape
- subject: the same kind of thing shown (a hand-written note stays a note, a car selfie stays a car selfie)
- look: colours, light, photo style, setting
- glance: overall, same post at first glance in the feed
Also score each OUR slide against the original slide it copies (0-10, same rules; our app slide scores high when it sits in the same kind of picture as the original slide at that spot) with one short reason.
Return ONLY JSON: {"layout":n,"text":n,"subject":n,"look":n,"glance":n,"why":"one sentence","slides":[{"n":1,"score":n,"why":"..."}]}` });
    const { out, usd } = await claudeJSON(d, content, 'studio-clone-match', 5000);
    const dims = Object.fromEntries(SIM_KEYS.map((k) => [k, Math.max(0, Math.min(10, Number(out[k]) || 0))]));
    const overall = Math.round((SIM_KEYS.reduce((a, k) => a + dims[k], 0) / SIM_KEYS.length) * 10) / 10;
    const slides = (Array.isArray(out.slides) ? out.slides : []).map((x: any) => ({ n: Number(x.n), score: Math.max(0, Math.min(10, Number(x.score) || 0)), why: String(x.why || '').slice(0, 200) }));
    return { ...dims, overall, why: String(out.why || '').slice(0, 240), slides, usd };
}

export async function realismTest(d: Deps, photos: { n: number; buf: Buffer; person: boolean }[], seed = Date.now()) {
    const std = (await readJSON<any>(path.join(STD_DIR, 'index.json'), { images: [] })).images as any[];
    if (!photos.length || std.length < 6) return null;
    let r = seed % 2147483647 || 1;
    const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
    const content: any[] = [{ type: 'text', text: 'Each set below has 4 phone photos from TikTok slideshows. In every set exactly ONE photo was made by an AI image model; the other three are real photos people took. For each set, name the AI photo.' }];
    const sets: { n: number; pos: number }[] = [];
    for (const [si, p] of photos.entries()) {
        const pool = std.filter((x) => STD_PERSON.has(x.shot) === p.person);
        const picks: any[] = [];
        while (picks.length < 3) { const x = pool[Math.floor(rnd() * pool.length)]; if (!picks.includes(x)) picks.push(x); }
        const pos = Math.floor(rnd() * 4);
        const bufs = await Promise.all(picks.map((x) => readFile(path.join(STD_DIR, x.file))));
        bufs.splice(pos, 0, p.buf);
        content.push({ type: 'text', text: `SET ${si + 1}:` });
        for (const [k, b] of bufs.entries()) content.push({ type: 'text', text: `${si + 1}${'ABCD'[k]}:` }, await img(b));
        sets.push({ n: p.n, pos });
    }
    content.push({ type: 'text', text: 'Judge only the photo itself (skin, hands, light, textures, lettering, how lived-in it looks), not the text overlays. Return ONLY JSON: {"sets":[{"set":1,"ai":"A|B|C|D","confidence":1-5,"why":"short"}]}' });
    const { out, usd } = await claudeJSON(d, content, 'studio-clone-realism', 4000);
    const ans = Array.isArray(out.sets) ? out.sets : [];
    const slides = sets.map((s, i) => {
        const a = ans.find((x: any) => Number(x.set) === i + 1) || {};
        const picked = 'ABCD'.indexOf(String(a.ai || '').trim().toUpperCase()[0] || '?');
        return { n: s.n, caught: picked === s.pos, confidence: Number(a.confidence) || 0, why: String(a.why || '').slice(0, 160) };
    });
    const caught = slides.filter((x) => x.caught).length;
    return { slides, caught, of: slides.length, rate: Math.round((caught / slides.length) * 100) / 100, usd };
}

// 2026-12-13: a fonts clone with 3 bad slides and match 6.2 still landed in Ready. A faithful clone is "ready" only when
// the slide check left no bad slide and the match score passed; otherwise it waits as "review" (a person decides).
async function setReadiness(d: Deps, itemId: string, qa: any, match: any) {
    const bad = (qa?.slides || []).filter((x: any) => x.verdict === 'bad').map((x: any) => x.n);
    const why = [!qa ? 'slide check did not run' : bad.length ? `slide check: bad slide ${bad.join(', ')}` : '', !match ? 'match did not run' : !match.pass ? `match ${match.similarity?.overall}/10` : ''].filter(Boolean).join(' · ');
    await serial(async () => {
        const q = await readJSON<any>(F.queue(d), { items: [] });
        const e = q.items.find((x: any) => x.itemId === itemId);
        if (!e || !['ready', 'review'].includes(e.status)) return;
        e.status = why ? 'review' : 'ready';
        if (why) e.reviewWhy = why; else delete e.reviewWhy;
        await writeJSON(F.queue(d), q);
    });
}
export async function matchClone(d: Deps, itemId: string) {
    const it = (await loadRemixes(d.OUTLIER_DIR)).find((x) => x.id === itemId);
    if (!it?.finished) throw err('Clone not found', 404);
    const idea = (await readJSON<any>(F.ideas(d), { ideas: [] })).ideas?.find((x: any) => x.id === it.ideaId);
    if (!idea?.slideFiles?.length) throw err('The original post is gone, so the clone cannot be measured');
    await checkBudget(d, 0.04, 0);
    const post = await postFromCache(d, idea);
    const done = (it.finished.slides as any[]).filter((x) => x.file);
    const ours = await Promise.all(done.map((x) => readFile(path.join(d.OUTLIER_DIR, x.file))));
    const sim = await similarityScore(d, post.slides.map((s) => s.buf), ours);
    const photos: { n: number; buf: Buffer; person: boolean }[] = [];
    for (const s of it.recipe.slides as any[]) {
        if (s.app || s.kind === 'app' || s.kind === 'graphic' || s.kind === 'screenshot') continue;
        const raw = await rawImage(d, itemId, s.n);
        if (raw) photos.push({ n: s.n, buf: await readFile(raw), person: s.kind === 'person_photo' });
    }
    const real = null as Awaited<ReturnType<typeof realismTest>>; void photos; // no signal yet, see calibration note above
    const usd = sim.usd + (real?.usd || 0);
    const appNs = new Set((it.recipe.slides as any[]).filter((s) => s.app || s.kind === 'app').map((s) => s.n));
    void appNs; // since 2026-12-13 the app slide is photographed in the original's scene, so it counts like any slide
    const low = sim.slides.filter((x) => x.score < SLIDE_MIN).map((x) => x.n);
    const match = {
        at: new Date().toISOString(), costUsd: Math.round(usd * 1000) / 1000,
        similarity: { ...sim, usd: undefined }, realism: real ? { ...real, usd: undefined } : null, lowSlides: low,
        pass: sim.overall >= MATCH_MIN && !low.length,
    };
    it.finished.match = match;
    await saveRemixField(d, itemId, { finished: it.finished });
    await logSpend(d, 'clone-match', usd, 0, itemId);
    return match;
}

// ---------------------------------------------------------------- calendar queue -> AdaptlyPost
// Wall-clock time in a time zone -> UTC ISO (handles DST through Intl).
function zonedToUtc(day: string, hm: string, tz: string) {
    const [h, m] = hm.split(':').map(Number);
    const guess = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), h, m);
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(guess));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const asTz = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
    return new Date(guess - (asTz - guess)).toISOString();
}
async function nextSlot(d: Deps, acc: Account, settings: any, taken: string[]) {
    const tz = settings.timezone || 'America/New_York';
    const busy = new Set(taken.map((t) => new Date(t).toISOString().slice(0, 16)));
    const perDay = Math.min(acc.postsPerDay || 2, settings.maxPerDay || 5);
    for (let i = 0; i < 60; i++) {
        const day = new Date(Date.now() + i * 86400000).toLocaleDateString('en-CA', { timeZone: tz });
        const used = taken.filter((t) => new Date(t).toLocaleDateString('en-CA', { timeZone: tz }) === day).length;
        if (used >= perDay) continue;
        for (const hm of acc.slots || ['10:00', '19:00']) {
            const iso = zonedToUtc(day, hm, tz);
            if (Date.parse(iso) < Date.now() + 30 * 60000 || busy.has(iso.slice(0, 16))) continue;
            return iso;
        }
    }
    throw err('No free slot in the next 60 days');
}
export async function scheduleItem(d: Deps, itemId: string, when?: string) {
    const { settings, accounts } = await loadAccounts(d);
    const it = (await loadRemixes(d.OUTLIER_DIR)).find((x) => x.id === itemId);
    if (!it?.finished) throw err('Clone not found', 404);
    const acc = accounts.find((a) => a.id === it.account);
    if (!acc) throw err('Account not found');
    if (!acc.adaptlyAccountId) throw err(`Link ${acc.name} to its AdaptlyPost account under Accounts first.`);
    const files = (it.finished.slides as any[]).sort((a, b) => a.n - b.n);
    if (files.some((s) => !s.file)) throw err('Some slides have no image yet. Fix them (Re-make images) before scheduling.');
    const q = await readJSON<any>(F.queue(d), { items: [] });
    const taken = [...q.items.filter((x: any) => x.account === acc.id && x.scheduledAt && x.status !== 'failed').map((x: any) => x.scheduledAt), ...(await listScheduledTimes(acc.adaptlyAccountId).catch(() => [] as string[]))];
    const scheduledAt = when && Date.parse(when) > Date.now() ? new Date(when).toISOString() : await nextSlot(d, acc, settings, taken);
    const stamp = Date.now();
    const urls: string[] = [];
    for (const s of files) urls.push(await uploadSlideImage(`studio/${itemId.toLowerCase().replace(/[^a-z0-9_-]/g, '-')}/${stamp}/slide-${s.n}.jpg`, (await readFile(path.join(d.OUTLIER_DIR, s.file))).buffer as ArrayBuffer, 'image/jpeg'));
    const sound = (it.recipe?.sounds || [])[0];
    const soundLine = sound ? `\n\n🎵 Sound: ${sound.title} – ${sound.artist}` : '';
    const caption = `${String(it.recipe?.caption || '').trim()} ${(it.recipe?.hashtags || []).join(' ')}`.trim();
    const res = await createTikTokDraft({ accountId: acc.adaptlyAccountId, caption: caption + soundLine, title: String(it.recipe?.slides?.[0]?.text || '').slice(0, 90), imageUrls: urls, autoAddMusic: false, scheduledAt });
    await serial(async () => {
        const j = await readJSON<any>(F.queue(d), { items: [] });
        let e = j.items.find((x: any) => x.itemId === itemId);
        if (!e) { e = { itemId, account: acc.id, createdAt: new Date().toISOString() }; j.items.push(e); }
        Object.assign(e, { status: 'scheduled', scheduledAt, adaptlyPostId: res.id, caption, captionKey: caption.slice(0, 40).toLowerCase(), slideCount: files.length });
        await writeJSON(F.queue(d), j);
    });
    return { scheduledAt, adaptlyPostId: res.id };
}
async function unschedule(d: Deps, itemId: string) {
    await serial(async () => {
        const j = await readJSON<any>(F.queue(d), { items: [] });
        j.items = j.items.filter((x: any) => x.itemId !== itemId);
        await writeJSON(F.queue(d), j);
    });
    return { ok: true };
}

// Review screen (system.js): a person looked at a "review" clone side by side with its original.
// Approve: it may be scheduled like any ready clone. Reject: out of the queue; remix and images stay for reference.
async function approveClone(d: Deps, itemId: string) {
    const it = (await loadRemixes(d.OUTLIER_DIR)).find((x) => x.id === itemId);
    if (!it?.finished) throw err('Clone not found', 404);
    return serial(async () => {
        const q = await readJSON<any>(F.queue(d), { items: [] });
        let e = q.items.find((x: any) => x.itemId === itemId);
        if (e && !['ready', 'review'].includes(e.status)) throw err(`Already ${e.status}`);
        if (!e) { e = { itemId, account: it.account, createdAt: new Date().toISOString() }; q.items.push(e); }
        if (e.reviewWhy) e.approvedOver = e.reviewWhy;
        delete e.reviewWhy;
        Object.assign(e, { status: 'ready', approvedAt: new Date().toISOString() });
        await writeJSON(F.queue(d), q);
        return { ok: true, entry: e };
    });
}
async function rejectClone(d: Deps, itemId: string) {
    const it = (await loadRemixes(d.OUTLIER_DIR)).find((x) => x.id === itemId);
    if (!it) throw err('Clone not found', 404);
    return serial(async () => {
        const q = await readJSON<any>(F.queue(d), { items: [] });
        const e = q.items.find((x: any) => x.itemId === itemId);
        if (e && !['ready', 'review'].includes(e.status)) throw err(`Already ${e.status}; remove it from the queue instead`);
        q.items = q.items.filter((x: any) => x.itemId !== itemId);
        await writeJSON(F.queue(d), q);
        const j = await readJSON<any>(F.ideas(d), { ideas: [] });
        const x = (j.ideas || []).find((i: any) => i.id === it.ideaId);
        if (x) { x.status = 'rejected'; x.rejectedClones = [...new Set([...(x.rejectedClones || []), itemId])]; x.rejectedAt = new Date().toISOString(); await writeJSON(F.ideas(d), j); }
        return { ok: true };
    });
}

// ---------------------------------------------------------------- results + health (daily)
const norm = (t: string) => String(t || '').toLowerCase().replace(/🎵.*$/s, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
export async function runResults(d: Deps) {
    const { accounts } = await loadAccounts(d);
    const q = await readJSON<any>(F.queue(d), { items: [] });
    const health = await readJSON<any>(F.health(d), {});
    const remixes = await loadRemixes(d.OUTLIER_DIR);
    let credits = 0, linked = 0;
    // Delivery status of drafts handed to AdaptlyPost
    for (const e of q.items.filter((x: any) => x.adaptlyPostId && ['scheduled', 'processing'].includes(x.status))) {
        try { const s = await getDraftStatus(e.adaptlyPostId); e.status = s.status === 'posted' ? 'in_inbox' : s.status === 'failed' ? 'failed' : s.status; if (s.error) e.error = s.error; } catch { /* keep */ }
    }
    for (const acc of accounts) {
        if (!acc.handle) continue;
        let posts: ListPost[] = [];
        try { const r = await accountPosts(d, acc.handle.replace(/^@/, '')); posts = r.posts; credits += r.credit; } catch { continue; }
        // Link our drafts to the live posts: caption start, or slide count (when known) within 3 days of the slot.
        for (const e of q.items.filter((x: any) => x.account === acc.id && !x.tiktokUrl && x.scheduledAt && Date.parse(x.scheduledAt) < Date.now())) {
            const t0 = Date.parse(e.scheduledAt) / 1000;
            const hit = posts.find((p) => p.carousel && p.created >= t0 - 3600 && p.created <= t0 + 3 * 86400 && ((e.captionKey && norm(p.desc).startsWith(norm(e.captionKey).slice(0, 25))) || (p.slides != null && p.slides === e.slideCount)));
            if (!hit) continue;
            e.tiktokUrl = `https://www.tiktok.com/@${acc.handle.replace(/^@/, '')}/photo/${hit.id}`;
            e.status = 'live'; e.postedAt = new Date(hit.created * 1000).toISOString();
            const it = remixes.find((r) => r.id === e.itemId);
            const hook = it?.recipe?.slides?.[0]?.text;
            // Only log a score that was made for the hook that went live (clones swapped before re-scoring existed get none).
            const scoredFor = it?.gate?.scoredHook ?? it?.hooks?.current ?? hook;
            const opt = (it?.hooks?.options || []).find((o: any) => hookText(o) === hook);
            if (await addLoopEntry(d as any, { itemId: e.itemId, url: e.tiktokUrl, postedAt: e.postedAt, score: { at: it?.gate?.rescoredAt || it?.createdAt, goal: it?.goal, hook, slideCount: it?.recipe?.slides?.length, relative: scoredFor === hook ? it?.gate?.relative : null, format: it?.analysis?.format, hookLab: opt ? { band: opt.band, score: opt.score, kept: opt.kept } : null } })) linked++;
        }
        // Health: last 3 posts far under the account's usual views -> possible shadowban.
        const hist = { ...(health[acc.id]?.posts || {}) };
        for (const p of posts) hist[p.id] = p;
        const all = Object.values(hist as Record<string, any>).filter((p: any) => Date.now() / 1000 - p.created > 2 * 86400).sort((a: any, b: any) => b.created - a.created);
        const usual = median(all.slice(3, 23).map((p: any) => p.plays));
        const last3 = all.slice(0, 3);
        const alert = last3.length === 3 && usual > 500 && last3.every((p: any) => p.plays < usual * 0.3)
            ? `The last 3 posts got under 30 % of the usual ${Math.round(usual)} views. Possible shadowban: pause for 24-48 h, then post one proven format.` : null;
        health[acc.id] = { at: new Date().toISOString(), usualViews: Number.isFinite(usual) ? Math.round(usual) : null, posts: hist, alert,
            week: all.filter((p: any) => Date.now() / 1000 - p.created < 7 * 86400).length };
    }
    await writeJSON(F.queue(d), q);
    await writeJSON(F.health(d), health);
    // Day-7 stats for the own-post loop: before this they were only fetched when someone opened the old Top 5 loop panel
    // (AUDIT.md gap 2). 1 ScrapeCreators credit per post, once, when it turns 7 days old.
    let matured = 0;
    try {
        const before = (await readJSON<any[]>(path.join(d.OUTLIER_DIR, 'studio', 'score_loop.json'), [])).filter((x) => x.d7 && x.d7.plays > 0).length;
        const rep = await loopReport(d as any, false);
        matured = Math.max(0, rep.matured - before);
        credits += matured;
    } catch (e) { console.warn('[system] loop day-7', (e as Error).message); }
    if (credits) await logSpend(d, 'results', 0, credits);
    await setJob(d, 'results');
    return { linked, matured, credits };
}

// ---------------------------------------------------------------- timed jobs (server laptop only)
async function setJob(d: Deps, k: string) { const j = await readJSON<any>(F.jobs(d), {}); j[k] = new Date().toISOString(); await writeJSON(F.jobs(d), j); }
let started = false;
export function startSystemJobs(d: Deps) {
    if (started) return; started = true;
    const tick = async () => {
        try {
            const { settings } = await loadAccounts(d);
            if (os.hostname().toUpperCase() !== String(settings.jobsHost || '').toUpperCase()) return;
            const j = await readJSON<any>(F.jobs(d), {});
            const age = (k: string) => (j[k] ? Date.now() - Date.parse(j[k]) : Infinity);
            if (age('results') > 20 * 3600000) await runResults(d).catch((e) => console.warn('[system] results job', e.message));
            if (age('scout') > (settings.scoutEveryDays || 7) * 86400000) await runScout(d).catch((e) => console.warn('[system] scout job', e.message));
            if (settings.libAuto) await runLibrary(d).catch((e) => console.warn('[system] library job', e.message));
        } catch (e) { console.warn('[system] jobs', (e as Error).message); }
    };
    setTimeout(tick, 60000);
    setInterval(tick, 30 * 60000);
}

// ---------------------------------------------------------------- background jobs
// Scout, clone, re-make and results take 1-4 minutes; Cloudflare cuts a request after 100 s. So the route starts the
// job and answers at once; the UI polls /state, which lists running jobs and the last result or error per job.
const running: Record<string, { label: string; startedAt: string }> = {};
const finished: Record<string, { at: string; ok: boolean; error?: string; result?: any }> = {};
function bg(key: string, label: string, fn: () => Promise<any>) {
    if (running[key]) return { started: false, running: true };
    running[key] = { label, startedAt: new Date().toISOString() };
    fn().then((result) => { finished[key] = { at: new Date().toISOString(), ok: true, result }; })
        .catch((e) => { finished[key] = { at: new Date().toISOString(), ok: false, error: e.message || String(e) }; console.warn('[system]', key, e.message); })
        .finally(() => { delete running[key]; });
    return { started: true };
}

// ---------------------------------------------------------------- idea ranking signals (SIGNALS.md, 1,211 carousels / 33 accounts)
// Momentum: the previous post's percentile predicts the next (rho 0.20); the same format again after a hit lands at 0.57 vs 0.51.
// So when an account's latest settled post beat its usual views by 1.5x, ideas in that format move up for that account.
export function lastHits(accounts: any[], loop: any[], health: any, fmtOf: (itemId: string) => string | null) {
    const out: Record<string, { itemId: string; url: string; plays: number; usual: number; format: string } | null> = {};
    for (const a of accounts) {
        const usual = Number(health?.[a.id]?.usualViews) || 0;
        const last = loop.filter((e) => String(e.itemId).startsWith(`clone-${a.id}-`) && Date.now() - Date.parse(e.postedAt) > 2 * 86400000 && (e.d7 || e.latest))
            .sort((x, y) => Date.parse(y.postedAt) - Date.parse(x.postedAt))[0];
        const plays = Number((last?.d7 || last?.latest)?.plays) || 0;
        const format = last ? fmtOf(last.itemId) : null;
        out[a.id] = last && usual > 0 && plays >= usual * 1.5 && format ? { itemId: last.itemId, url: last.url, plays, usual, format } : null;
    }
    return out;
}
// Slide count: 7-9 slides lift saves/shares for tips, quotes and love notes (0.56 vs 0.40 for 1 slide), but hurt memes and stories.
const LONG_OK = new Set(['tips_list', 'quote_or_affirmation', 'love_or_relationship_note']);
const LONG_BAD = new Set(['relatable_meme', 'personal_story']);
export function ideaBoost(x: any, hits: Record<string, any>) {
    const why: string[] = [];
    let pts = 0;
    const f = x.fit?.format, n = Number(x.slideCount) || 0, hit = hits[x.fit?.account];
    if (hit && f && hit.format === f) { pts += 12; why.push('same format as the last hit'); }
    if (LONG_OK.has(f) && n >= 7 && n <= 9) { pts += 5; why.push(`${n} slides suit this format`); }
    else if (LONG_OK.has(f) && n > 0 && n <= 3) { pts -= 5; why.push('few slides for this format'); }
    else if (LONG_BAD.has(f) && n >= 7) { pts -= 4; why.push('long for a meme/story'); }
    return { pts, why };
}

// ---------------------------------------------------------------- clone random (owner, 2026-12-14)
// "Clone a random library post that fits account X": first an idea from the library already checked as a 1:1 clone for X
// (free), else random unchecked direction posts are checked (1 credit each) until one is a 1:1 clone for X, at most 4.
// Eased 2026-12-14: an account with a character (Tess) also takes posts the check gave the faceless account (a post
// that works without a person works with one); a faceless account only takes its own, since the other may need a person.
export async function cloneRandom(d: Deps, accountId: string) {
    const { accounts } = await loadAccounts(d);
    const me = accounts.find((a) => a.id === accountId);
    if (!me) throw err('Unknown account', 400);
    const takes = (acc: string) => acc === accountId || (!!me.character && !accounts.find((a) => a.id === acc)?.character);
    const ready = ((await readJSON<any>(F.ideas(d), { ideas: [] })).ideas || [])
        .filter((i: any) => i.source === 'library' && i.status === 'new' && i.fit?.cloneMode === 'clone' && takes(i.fit?.account));
    const tried: { id: string; why: string }[] = [];
    let idea: any = ready[Math.floor(Math.random() * ready.length)] || null;
    if (!idea) {
        for (const p of (await uncheckedDirectionPosts(d)).slice(0, 4)) {
            const x: any = await scoutLink(d, p.url, 'library');
            if (x.status === 'new' && x.fit?.cloneMode === 'clone' && takes(x.fit?.account)) { idea = x; break; }
            tried.push({ id: p.id, why: x.status !== 'new' || x.fit?.cloneMode !== 'clone' ? (x.fit?.modeWhy || 'not a 1:1 clone') : `fits ${x.fit?.account} better (kept in Ideas)` });
        }
    }
    if (!idea) throw err(`No fitting post in ${tried.length} tries: ${tried.map((t) => t.why).join(' / ') || 'library has no unchecked posts'}`, 404);
    const r: any = await cloneIdea(d, idea.id, accountId);
    return { ...r, ideaId: idea.id, tried };
}

// ---------------------------------------------------------------- state + routes
async function state(d: Deps) {
    const [acc, ideas, queue, health, spend, jobs, remixes] = await Promise.all([loadAccounts(d), readJSON<any>(F.ideas(d), { ideas: [] }), readJSON<any>(F.queue(d), { items: [] }), readJSON<any>(F.health(d), {}), spendThisMonth(d), readJSON<any>(F.jobs(d), {}), loadRemixes(d.OUTLIER_DIR)]);
    const loopList = await readJSON<any[]>(path.join(d.OUTLIER_DIR, 'studio', 'score_loop.json'), []);
    const fmtOf = (itemId: string) => { const r = remixes.find((x) => x.id === itemId); return (ideas.ideas || []).find((i: any) => i.id === r?.ideaId)?.fit?.format || null; };
    const hits = lastHits(acc.accounts, loopList, health, fmtOf);
    const order = (x: any) => -((x.fit?.relative?.[(x.lift?.saves || 0) > (x.lift?.shares || 0) ? 'saves' : 'shares']?.score ?? 50) + Math.min(10, Math.max(x.lift?.shares || 0, x.lift?.saves || 0)) * 2 + ideaBoost(x, hits).pts);
    const open = (ideas.ideas || []).filter((x: any) => x.status === 'new').sort((a: any, b: any) => order(a) - order(b)).slice(0, 10)
        .map((x: any) => { const b = ideaBoost(x, hits); return b.why.length ? { ...x, boost: b } : x; });
    const appScreens = (await readdir(path.join(sysDir(d), 'app_screens')).catch(() => [] as string[])).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).map((f) => `studio/system/app_screens/${f}`);
    const ideaById = new Map((ideas.ideas || []).map((i: any) => [i.id, i]));
    // orig: the original's cached slides, for the side-by-side review screen; rejected clones drop out of the lists.
    const clones = remixes.filter((r) => r.clone).map((r) => ({ id: r.id, ideaId: r.ideaId, orig: (ideaById.get(r.ideaId) as any)?.slideFiles || [], rejected: ((ideaById.get(r.ideaId) as any)?.rejectedClones || []).includes(r.id), account: r.account, name: r.name, hook: r.recipe?.slides?.[0]?.text, lane: r.lane, gate: r.gate ? { band: r.gate.band, pass: r.gate.pass } : null, cover: r.finished?.slides?.[0]?.file || null, missing: (r.finished?.slides || []).filter((s: any) => !s.file).length, qa: r.finished?.qa ? { bad: r.finished.qa.bad, warn: r.finished.qa.warn } : null, match: r.finished?.match ? { overall: r.finished.match.similarity?.overall, pass: r.finished.match.pass } : null, sounds: r.recipe?.sounds || [] }));
    const healthLite = Object.fromEntries(Object.entries(health).map(([k, v]: any) => [k, { at: v.at, usualViews: v.usualViews, alert: v.alert, week: v.week, lastHit: hits[k] || null }]));
    const results = Object.fromEntries(acc.accounts.map((a: any) => {
        const mine = loopList.filter((e) => String(e.itemId).startsWith(`clone-${a.id}-`));
        return [a.id, { linked: mine.length, matured: mine.filter((e) => e.d7).length, posts: mine.slice(-12).reverse().map((e) => ({ itemId: e.itemId, url: e.url, hook: e.score?.hook, band: e.score?.relative?.[e.score?.goal || 'shares']?.band || null, stats: e.d7 || e.latest || null })) }];
    }));
    return { ...acc, running, finished, results, ideas: open, ideasTotal: (ideas.ideas || []).length, queue: queue.items, clones, health: healthLite, spend, jobs, appScreens, host: os.hostname() };
}

export async function handleSystemRoute(req: Request, cleanPath: string, method: string, d: Deps): Promise<Response | null> {
    if (!cleanPath.startsWith('/studio/system')) return null;
    const p = cleanPath.slice('/studio/system'.length) || '/';
    const body = async () => req.json().catch(() => ({}));
    try {
        if (p === '/state' && method === 'GET') return d.sendJSON(await state(d));
        if (p === '/accounts' && method === 'PUT') {
            const b = await body();
            const cur = await loadAccounts(d);
            const accounts = Array.isArray(b.accounts) ? b.accounts.map((a: any) => {
                const old = cur.accounts.find((x: any) => x.id === a.id) || {};
                return { ...old, ...a, slots: (Array.isArray(a.slots) ? a.slots : old.slots || []).filter((s: string) => /^\d{2}:\d{2}$/.test(s)).slice(0, 6), postsPerDay: Math.max(0, Math.min(5, Number(a.postsPerDay ?? old.postsPerDay) || 0)) };
            }) : cur.accounts;
            const settings = { ...cur.settings, ...(b.settings || {}) };
            await writeJSON(F.accounts(d), { settings, accounts });
            return d.sendJSON(await state(d));
        }
        if (p === '/publish-accounts' && method === 'GET') return d.sendJSON({ accounts: (await listPublishAccounts()).filter((a) => a.service === 'tiktok') });
        if (p === '/scout' && method === 'POST') return d.sendJSON(bg('scout', 'Scanning accounts… about 3 min', () => runScout(d)));
        if (p === '/scout/link' && method === 'POST') { const u = String((await body()).url || '').trim(); return d.sendJSON(bg('link', 'Checking the link… about 30 s', () => scoutLink(d, u))); }
        if (p === '/library' && method === 'GET') return d.sendJSON(await libraryState(d));
        if (p === '/library/run' && method === 'POST') return d.sendJSON(bg('library', 'Reading 20 accounts… about 2 min', () => runLibrary(d)));
        if (p === '/library/clone-random' && method === 'POST') { const acc = String((await body()).account || ''); return d.sendJSON(bg(`random-${acc}`, 'Picking a post, checking and cloning… about 4 min', () => cloneRandom(d, acc))); }
        let lm = p.match(/^\/library\/(\d+)\/check$/);
        if (lm && method === 'POST') { const id = lm[1]; return d.sendJSON(bg(`lib-${id}`, 'Checking the post… about 30 s', () => checkLibraryPost(d, id))); }
        if (p === '/results' && method === 'POST') return d.sendJSON(bg('results', 'Checking accounts…', () => runResults(d)));
        if (p === '/app-screen' && method === 'POST') {
            const buf = Buffer.from(await req.arrayBuffer());
            if (!buf.length || buf.length > 8_000_000) throw err('Send one image up to 8 MB');
            const meta = await sharp(buf).metadata().catch(() => null);
            if (!meta?.format) throw err('Not an image');
            const dir = path.join(sysDir(d), 'app_screens');
            await mkdir(dir, { recursive: true });
            await writeFile(path.join(dir, `screen-${Date.now()}.png`), await sharp(buf).png().toBuffer());
            return d.sendJSON(await state(d));
        }
        let m = p.match(/^\/ideas\/(\d+)\/(dismiss|clone)$/);
        if (m && method === 'POST') {
            if (m[2] === 'dismiss') {
                await serial(async () => { const j = await readJSON<any>(F.ideas(d), { ideas: [] }); const x = (j.ideas || []).find((i: any) => i.id === m![1]); if (x) x.status = 'dismissed'; await writeJSON(F.ideas(d), j); });
                return d.sendJSON({ ok: true });
            }
            const acc = (await body()).account, id = m[1];
            return d.sendJSON(bg(`clone-${id}`, 'Making and checking slides… about 3 min', () => cloneIdea(d, id, acc)));
        }
        m = p.match(/^\/clones\/([\w-]+)\/more$/);
        if (m && method === 'POST') {
            const it = (await loadRemixes(d.OUTLIER_DIR)).find((x) => x.id === m![1]);
            if (!it?.ideaId) throw err('Clone not found', 404);
            return d.sendJSON(bg(`more-${it.id}`, 'Making a new version… about 2 min', () => cloneIdea(d, it.ideaId, it.account)));
        }
        m = p.match(/^\/clones\/([\w-]+)\/slide\/(\d+)\/remake$/);
        if (m && method === 'POST') { const id = m[1], n = Number(m[2]), note = String((await body()).note || ''); return d.sendJSON(bg(`slide-${id}-${n}`, 'Making the slide again… about 1 min', () => remakeSlide(d, id, n, note))); }
        m = p.match(/^\/clones\/([\w-]+)\/qa$/);
        if (m && method === 'POST') { const id = m[1], fix = (await body()).fix !== false; return d.sendJSON(bg(`qa-${id}`, 'Checking slides… about 1 min', async () => { const qa = await qaClone(d, id, fix); const match = await matchClone(d, id).catch(() => null); await setReadiness(d, id, qa, match); return { qa, match }; })); }
        m = p.match(/^\/clones\/([\w-]+)\/(hooks|hook)$/);
        if (m && method === 'POST') {
            const id = m[1];
            if (m[2] === 'hooks') return d.sendJSON(bg(`hooks-${id}`, 'Writing 5 hooks… about 1 min', () => hooksForExisting(d, id)));
            const b = await body();
            return d.sendJSON(bg(`hook-${id}`, 'Putting the hook on slide 1…', () => pickHook(d, id, b)));
        }
        m = p.match(/^\/queue\/([\w-]+)\/(approve|reject)$/);
        if (m && method === 'POST') return d.sendJSON(m[2] === 'approve' ? await approveClone(d, m[1]) : await rejectClone(d, m[1]));
        m = p.match(/^\/queue\/([\w-]+)\/(schedule|unschedule|remake)$/);
        if (m && method === 'POST') {
            if (m[2] === 'schedule') return d.sendJSON(await scheduleItem(d, m[1], (await body()).when));
            if (m[2] === 'remake') { const all = (await body()).all === true, id = m[1]; return d.sendJSON(bg(`rm-${id}`, 'Making images…', () => remakeImages(d, id, !all))); }
            return d.sendJSON(await unschedule(d, m[1]));
        }
        return d.sendJSON({ error: 'Not found' }, 404);
    } catch (e: any) {
        return d.sendJSON({ error: e.message || 'Studio system error' }, e.status || 500);
    }
}
