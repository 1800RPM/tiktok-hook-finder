// Slideshow library (2026-12-14): our own growing library of outlier photo carousels from creators in our niche, the free
// version of what Mentis / Genviral / ugcformats sell. The owner found ugcformats' app carousels are brand posts where the
// app is the hero; we want creator posts where the post is useful on its own and an app can be one item.
//
// Source: every account the Studio knows (scout pool, scout history, idea authors, extra handles). The pool keeps growing
// through the weekly scout search (ScrapeCreators); Monid's free search returns videos only, so free discovery is per account.
// Each tick (every 30 min on the server laptop) reads up to LIB_PER_TICK accounts' latest 10 posts via Monid's free list
// (0 credits; 50 calls/hour and 200/day shared with the tracker), oldest-checked first, at most settings.libPerDay a day.
// A carousel counts as an outlier when it has libMinPlays+ plays and libMinLift+ times the account's median views.
// New outliers: the cover (Monid thumbnailUrl, expires after ~2 weeks) is saved, then Claude tags it from the cover and
// the caption (~$0.005): topic, hook type, format, hook text, our-niche fit, where an app sits (none / item / hero).
// "Check & clone" on a card runs the normal scout link check (1 credit + fit check), which makes it an idea.
import path from 'path';
import { mkdir, writeFile, unlink } from 'fs/promises';
import { readJSON, writeJSON, claudeJSON, logSpend, checkBudget, sysDir, loadHist, loadAccounts, accountPosts, scoutLink, type Deps } from './studio_system';

const LIB_PER_TICK = 20;
const LIB_CAP = 4000;
const TAG_USD = 0.006;
const libFile = (d: Deps) => path.join(sysDir(d), 'library.json');
const libState = (d: Deps) => path.join(sysDir(d), 'library_state.json');
const median = (a: number[]) => { const s = a.filter((x) => Number.isFinite(x) && x > 0).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };

export const LIB_TOPICS = ['bpd_mental_health', 'anxiety_overthinking', 'healing_self_love', 'relationships_love', 'friendship', 'dating', 'family', 'self_improvement', 'psychology_facts', 'faith', 'lifestyle', 'other'] as const;
export const LIB_HOOKS = ['list', 'story', 'pov', 'confession', 'send_to', 'advice', 'question', 'meme', 'quote', 'other'] as const;

export type LibPost = {
    id: string; url: string; handle: string; desc: string; plays: number; shares: number; likes: number; created: number;
    usual: number; lift: number; cover: string | null; foundAt: string; checkedAt: string;
    tags: null | { topic: string; hookType: string; format: string; hook: string; niche: boolean; fit: number; appRole: 'none' | 'item' | 'hero'; why: string };
    ideaId?: string; ideaStatus?: string;
};
type Lib = { posts: LibPost[] };
type LibStateT = { checked: Record<string, string>; day: string; today: number; runs: { at: string; accounts: number; found: number; updated: number; usd: number; stop?: string }[] };

// Every handle the Studio knows, so the library grows with the scout's pool.
async function knownHandles(d: Deps) {
    const { settings } = await loadAccounts(d);
    const pool = await readJSON<string[]>(path.join(sysDir(d), 'scout_pool.json'), []);
    const hist = await loadHist(d);
    const ideas = (await readJSON<any>(path.join(sysDir(d), 'ideas.json'), { ideas: [] })).ideas || [];
    const lib = await readJSON<Lib>(libFile(d), { posts: [] });
    return [...new Set([...pool, ...Object.keys(hist), ...ideas.filter((i: any) => i.source !== 'ugcformats').map((i: any) => i.handle), ...(settings.extraScoutHandles || []), ...lib.posts.map((p) => p.handle)]
        .map((h) => String(h || '').replace(/^@/, '').trim()).filter(Boolean))];
}

async function saveCover(d: Deps, id: string, url: string) {
    try {
        const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
        if (!r.ok) return null;
        let buf = Buffer.from(await r.arrayBuffer());
        const f0 = path.join(sysDir(d), 'library', 'covers', id);
        await mkdir(path.dirname(f0), { recursive: true });
        // Some covers come as HEIC (signed link, no other format): Claude, sharp and Chrome can't read it, ffmpeg can.
        if (buf.subarray(4, 12).toString() === 'ftypheic' || buf.subarray(4, 12).toString() === 'ftypmif1') {
            await writeFile(f0 + '.heic', buf);
            const pr = Bun.spawn(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', f0 + '.heic', '-frames:v', '1', f0 + '.jpg'], { stdout: 'ignore', stderr: 'ignore' });
            if ((await pr.exited) !== 0) return null;
            buf = Buffer.from(await Bun.file(f0 + '.jpg').arrayBuffer());
            await unlink(f0 + '.heic').catch(() => {});
            return { rel: path.relative(d.OUTLIER_DIR, f0 + '.jpg').replace(/\\/g, '/'), buf, mime: 'image/jpeg' };
        }
        const ext = buf.subarray(8, 12).toString() === 'WEBP' ? 'webp' : buf.subarray(0, 4).toString('hex') === '89504e47' ? 'png' : buf[0] === 0xff && buf[1] === 0xd8 ? 'jpg' : '';
        if (!ext) return null;
        const f = `${f0}.${ext}`;
        await writeFile(f, buf);
        return { rel: path.relative(d.OUTLIER_DIR, f).replace(/\\/g, '/'), buf, mime: `image/${ext === 'jpg' ? 'jpeg' : ext}` };
    } catch { return null; }
}

async function tagPost(d: Deps, p: LibPost, img: { buf: Buffer; mime: string } | null) {
    const content: any[] = img ? [{ type: 'image', source: { type: 'base64', media_type: img.mime, data: img.buf.toString('base64') } }] : [];
    content.push({ type: 'text', text: `${img ? 'This is the cover (slide 1)' : 'We have no cover'} of a TikTok photo carousel by @${p.handle} with ${p.plays} plays (${p.lift.toFixed(1)}x the account's usual). Caption: """${p.desc.slice(0, 300)}"""
We run DBT-Mind, a DBT skills app for people with BPD and big emotions, and copy winning carousels 1:1 in our own words. Tag the post.
Return ONLY JSON: {"topic": ${LIB_TOPICS.map((t) => `"${t}"`).join('|')}, "hookType": ${LIB_HOOKS.map((t) => `"${t}"`).join('|')},
 "format": "tips_list"|"personal_story"|"relatable_meme"|"pov"|"quote_or_affirmation"|"product_showcase"|"before_after"|"love_or_relationship_note"|"question_or_quiz"|"other",
 "hook": "the text on the cover, verbatim, '' if none", "niche": true if the post carries a feeling, a relationship moment or a self-help tool (it could be about big emotions), false if its value is the topic itself (fashion, food, travel, fonts, a product),
 "fit": 1-5 how easily we could copy it 1:1 for DBT-Mind with the app as one natural item (5 = obvious slot, 1 = impossible),
 "appRole": "none" (no app or product in the post) | "item" (an app or product is one item or one line among others) | "hero" (the post is about one app or product),
 "why": "max 12 words: what makes it work"}` });
    const { out, usd } = await claudeJSON(d, content, 'studio-library-tag', 1500);
    p.tags = {
        topic: (LIB_TOPICS as readonly string[]).includes(out.topic) ? out.topic : 'other', hookType: (LIB_HOOKS as readonly string[]).includes(out.hookType) ? out.hookType : 'other',
        format: String(out.format || 'other'), hook: String(out.hook || '').slice(0, 200), niche: out.niche === true, fit: Math.max(1, Math.min(5, Math.round(Number(out.fit) || 1))),
        appRole: ['item', 'hero'].includes(out.appRole) ? out.appRole : 'none', why: String(out.why || '').slice(0, 120),
    };
    return usd;
}

let runningTick = false;
/** One chunk: up to `max` accounts, oldest-checked first. Returns what it did; stops early when the free list refuses. */
export async function runLibrary(d: Deps, max = LIB_PER_TICK) {
    if (runningTick) return { skipped: 'already running' };
    runningTick = true;
    try {
        const { settings } = await loadAccounts(d);
        const perDay = Number(settings.libPerDay) || 80, minPlays = Number(settings.libMinPlays) || 10000, minLift = Number(settings.libMinLift) || 3;
        const st = await readJSON<LibStateT>(libState(d), { checked: {}, day: '', today: 0, runs: [] });
        const day = new Date().toISOString().slice(0, 10);
        if (st.day !== day) { st.day = day; st.today = 0; }
        const room = Math.min(max, perDay - st.today);
        if (room <= 0) return { skipped: `daily limit of ${perDay} accounts reached` };
        await checkBudget(d, room * 2 * TAG_USD, 0);
        const handles = (await knownHandles(d)).sort((a, b) => (st.checked[a] || '').localeCompare(st.checked[b] || '')).slice(0, room);
        const lib = await readJSON<Lib>(libFile(d), { posts: [] });
        const byId = new Map(lib.posts.map((p) => [p.id, p]));
        const now = Date.now() / 1000;
        let accounts = 0, found = 0, updated = 0, usd = 0, stop: string | undefined;
        const fresh: LibPost[] = [];
        for (const h of handles) {
            let posts;
            try { posts = (await accountPosts(d, h, true)).posts; } catch (e) { stop = (e as Error).message; break; }
            accounts++; st.today++; st.checked[h] = new Date().toISOString();
            const usual = median(posts.map((x) => x.plays));
            for (const x of posts) {
                if (!x.carousel) continue;
                const old = byId.get(x.id);
                if (old) { Object.assign(old, { plays: x.plays, shares: x.shares, checkedAt: st.checked[h] }); updated++; continue; }
                // Posts younger than 2 days are still growing and would pull the account's usual down.
                const others = posts.filter((y) => y.id !== x.id && now - y.created >= 2 * 86400).map((y) => y.plays);
                const base = median(others) || usual;
                const age = (now - x.created) / 86400;
                if (!(base > 0) || others.length < 4 || x.plays < minPlays || x.plays / base < minLift || age < 2 || age > 180) continue;
                const p: LibPost = { id: x.id, url: `https://www.tiktok.com/@${h}/photo/${x.id}`, handle: h, desc: x.desc.slice(0, 500), plays: x.plays, shares: x.shares, likes: (x as any).likes || 0,
                    created: x.created, usual: Math.round(base), lift: Math.round((x.plays / base) * 10) / 10, cover: null, foundAt: st.checked[h], checkedAt: st.checked[h], tags: null };
                const thumb = (x as any).thumb as string | undefined;
                const img = thumb ? await saveCover(d, x.id, thumb) : null;
                p.cover = img?.rel || null;
                try { usd += await tagPost(d, p, img); } catch (e) { console.warn('[library] tag', x.id, (e as Error).message); }
                fresh.push(p); byId.set(p.id, p); found++;
            }
        }
        lib.posts = [...fresh, ...lib.posts].slice(0, LIB_CAP);
        await writeJSON(libFile(d), lib);
        st.runs = [{ at: new Date().toISOString(), accounts, found, updated, usd: Math.round(usd * 1000) / 1000, ...(stop ? { stop } : {}) }, ...(st.runs || [])].slice(0, 60);
        await writeJSON(libState(d), st);
        if (usd) await logSpend(d, 'library-tag', usd, 0, `${found} new library posts from ${accounts} accounts`);
        return { accounts, found, updated, usd, stop, today: st.today, perDay };
    } finally { runningTick = false; }
}

/** Library data for the Studio tab: tagged posts, best first, plus counts and the last runs. */
export async function libraryState(d: Deps) {
    const [lib, st, handles] = await Promise.all([readJSON<Lib>(libFile(d), { posts: [] }), readJSON<LibStateT>(libState(d), { checked: {}, day: '', today: 0, runs: [] }), knownHandles(d)]);
    const ideas = new Map(((await readJSON<any>(path.join(sysDir(d), 'ideas.json'), { ideas: [] })).ideas || []).map((i: any) => [i.id, i]));
    const posts = lib.posts.map((p) => { const i: any = ideas.get(p.id); return i ? { ...p, ideaStatus: i.status, ideaWhy: i.fit?.modeWhy || '' } : p; })
        .sort((a, b) => (b.tags?.fit || 0) - (a.tags?.fit || 0) || b.lift - a.lift);
    const today = st.day === new Date().toISOString().slice(0, 10) ? st.today : 0;
    return { posts, accounts: handles.length, checkedAccounts: Object.keys(st.checked).length, today, runs: (st.runs || []).slice(0, 5) };
}

export async function checkLibraryPost(d: Deps, id: string) {
    const lib = await readJSON<Lib>(libFile(d), { posts: [] });
    const p = lib.posts.find((x) => x.id === id);
    if (!p) throw Object.assign(new Error('Post not in the library'), { status: 404 });
    return scoutLink(d, p.url, 'library');
}
