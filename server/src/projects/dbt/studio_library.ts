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
import { mkdir, writeFile, unlink, readFile } from 'fs/promises';
import { readJSON, writeJSON, claudeJSON, logSpend, checkBudget, sysDir, loadHist, loadAccounts, accountPosts, scoutLink, searchTop, type Deps } from './studio_system';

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
    tags: null | { topic: string; hookType: string; format: string; hook: string; niche: boolean; fit: number; appRole: 'none' | 'item' | 'hero'; why: string;
        v?: number; creator?: boolean; driver?: 'share' | 'save' | 'both' | 'neither'; raw?: boolean; needsOthers?: boolean; look?: string; quality?: number; english?: boolean; topicTransfers?: boolean; appSlot?: boolean; onlyOriginal?: boolean; direction?: boolean };
    ideaId?: string; ideaStatus?: string;
};
type Lib = { posts: LibPost[] };
type LibStateT = { checked: Record<string, string>; day: string; today: number; runs: { at: string; accounts: number; found: number; updated: number; usd: number; stop?: string }[] };

// The library's direction (owner, 2026-12-14): 1. feelings, relationships, healing, self-improvement; 2. ordinary creators, not
// brands (an app is one item at most); 3. people send it to someone or save it; 4. raw, handmade look we can rebuild;
// 5. clearly above the creator's usual and recent. Seed accounts: creators that proved these formats in our research
// (LIBRARY_WANTLIST.md), so the library starts in the right niche before the scout grows the pool.
const SEED = ['softfocus.help', 'somethingaboutlife21', 'yourleft_toenail1', 'lovedinuniverses', 'sushilvrr11', 'annamariaach_', 'heather.xoxo', 'healinghereera',
    'sarahealz', 'gymwithlevin', 'eyemindspirit', 'sweetbutpsy08', 'looooking3', 'relationship.unlocked', 'unraveling.minds', 'lifewteens_', 'kellybrooksbank', 'krustylal', 'corpseprize', 'lifewithbpd479'];
// needsOthers (2026-12-14 review): couple photos can't be cloned, Tess has no partner and Faceless shows no one.
// look (2026-12-14, owner): "pretty woman or couple photo + hook + tips" is the Vent Now network look; it shows up in every
// search, we copied it in the web app and it flopped. Saturated looks never count as our direction.
// 2026-12-14 (owner): fit 4+ only; fit-3 posts from the 300 fill were mostly big but off-topic filler.
export const LIB_LOOKS = ['photo_tips', 'meme', 'doodle', 'handwriting', 'screenshot', 'text_page', 'collage', 'photo_story', 'other'] as const;
const SATURATED = new Set(['photo_tips']);
// 2026-12-14 (owner): any niche works if the format carries over to BPD/DBT; batch 1 from mental-health searches looked low
// quality, so 'niche' now means 'the format transfers' and a viewer quality score of 4+ is required.
// A library file that exists but does not parse (half-copied, 2026-12-14) must stop the run: the old readJSON fallback
// returned an empty list and the 30-min tick then wrote it back, wiping 2,679 posts on the laptop.
const readLib = async (d: Deps): Promise<Lib> => { const raw = await readFile(libFile(d), 'utf8').catch(() => null); return raw === null ? { posts: [] } : JSON.parse(raw); };
const directionOf = (t: NonNullable<LibPost['tags']>) => t.niche && t.english !== false && (t.quality ?? 5) >= 4 && t.creator === true && t.raw === true && t.needsOthers !== true && t.topicTransfers === true && t.appSlot === true && t.onlyOriginal !== true && t.appRole !== 'hero' && t.fit >= 4 && t.driver !== 'neither' && !!t.look && !SATURATED.has(t.look);
export const isSeed = (h: string) => SEED.includes(h);

// Every handle the Studio knows, so the library grows with the scout's pool.
async function knownHandles(d: Deps) {
    const { settings } = await loadAccounts(d);
    const pool = await readJSON<string[]>(path.join(sysDir(d), 'scout_pool.json'), []);
    const hist = await loadHist(d);
    const ideas = (await readJSON<any>(path.join(sysDir(d), 'ideas.json'), { ideas: [] })).ideas || [];
    const lib = await readLib(d);
    const st = await readJSON<any>(libState(d), {});
    return [...new Set([...SEED, ...(st.found || []), ...pool, ...Object.keys(hist), ...ideas.filter((i: any) => i.source !== 'ugcformats').map((i: any) => i.handle), ...(settings.extraScoutHandles || []), ...lib.posts.map((p) => p.handle)]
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
 "hook": "the text on the cover, verbatim, '' if none", "niche": true if the FORMAT carries over to big emotions / DBT skills from ANY niche (study, fitness, money, beauty, apps...): the structure and the payoff survive when the topic becomes BPD/DBT, e.g. "5 apps that fixed my sleep" -> "5 tools that calm a spiral", a habit list, a confession, a send-to-someone note. false if the payoff IS the topic itself (font names, recipes, outfits, travel spots, a product's features) so a DBT version keeps only the look,
 "english": true if the on-screen text and caption are English, false for any other language,
 "quality": 1-5 as a demanding viewer: does slide 1 stop the scroll, is it clear, clever or beautiful in its own way, would people save or send it (5 = strong, 3 = average filler, 1 = weak),
 "topicTransfers": the clone check's VALUE question: what does a viewer get (keepable info, a feeling to send, a laugh, a reveal) and does that KIND of value SURVIVE when the topic becomes DBT skills / big emotions? Judge the kind, not the subject: a repeatable plan or list, comfort worth sending, proof that effort pays off, a confession, a habit list all survive. false only if the payoff is specific facts or items that exist only in that subject (font names, recipes, outfits, travel spots, book or product picks, quotes of a TV character, gross or funny photos of one real place),
 "appSlot": the clone check's APP question: true if the post already has an app, tool, journal or product slot that does a job like ours (a self-help tool in a list, the journal the note is written in, a phone screen in the scene), or is a list, plan, routine or set of tips where one item can honestly be a tool; false for poems, single selfies, pure jokes, photo dumps with no tool,
 "onlyOriginal": true if the appeal only exists in the original (a celebrity, TV or film character, fandom, real event, trend sound, a joke about that exact item),
 "fit": 1-5 how easily we could copy it 1:1 for DBT-Mind with the app as one natural item (5 = obvious slot, 1 = impossible),
 "appRole": "none" (no app or product in the post) | "item" (an app or product is one item or one line among others) | "hero" (the post is about one app or product),
 "creator": true if an ordinary person made it (their life, their voice), false if a brand or business account made it to sell,
 "driver": "share" (people send it to a friend or partner) | "save" (people keep it to use later) | "both" | "neither" (pure entertainment or an ad),
 "raw": true if it looks handmade by a person (phone photo, TikTok text, meme image, doodle, simple notes), false if it looks designed (branded template, polished graphic, studio shot),
 "needsOthers": true if copying it needs a real second person we don't have (a partner, friends, family, kids in the photos), false if one woman alone, hands, objects, places or text pages are enough,
 "look": "photo_tips" (an aesthetic photo of a pretty woman, a couple or a moody scene with an overlay hook, then tip or text slides: the common advice-slideshow look) | "meme" (meme images, emoji faces, reaction pictures) | "doodle" (hand drawings, crude sketches) | "handwriting" (handwritten notes, journal pages) | "screenshot" (notes app, chats, tweets, comments) | "text_page" (plain text on a flat page, no photo) | "collage" (cut-outs, stickers, scrapbook, mixed images) | "photo_story" (ordinary phone photos that tell a story, no tips) | "other",
 "why": "max 12 words: what makes it work"}` });
    const { out, usd } = await claudeJSON(d, content, 'studio-library-tag', 1500);
    p.tags = {
        topic: (LIB_TOPICS as readonly string[]).includes(out.topic) ? out.topic : 'other', hookType: (LIB_HOOKS as readonly string[]).includes(out.hookType) ? out.hookType : 'other',
        format: String(out.format || 'other'), hook: String(out.hook || '').slice(0, 200), niche: out.niche === true, fit: Math.max(1, Math.min(5, Math.round(Number(out.fit) || 1))),
        appRole: ['item', 'hero'].includes(out.appRole) ? out.appRole : 'none', why: String(out.why || '').slice(0, 120),
        v: 2, creator: out.creator === true, driver: ['share', 'save', 'both'].includes(out.driver) ? out.driver : 'neither', raw: out.raw === true, needsOthers: out.needsOthers === true, look: (LIB_LOOKS as readonly string[]).includes(out.look) ? out.look : 'other', quality: Math.max(1, Math.min(5, Math.round(Number(out.quality) || 1))), english: out.english !== false, topicTransfers: out.topicTransfers === true, appSlot: out.appSlot === true, onlyOriginal: out.onlyOriginal === true,
    };
    p.tags.direction = directionOf(p.tags);
    return usd;
}

let runningTick = false;
/** One chunk: up to `max` accounts, oldest-checked first. Returns what it did; stops early when the free list refuses. */
export async function runLibrary(d: Deps, max = LIB_PER_TICK, ignoreDayCap = false) {
    if (runningTick) return { skipped: 'already running' };
    runningTick = true;
    try {
        const { settings } = await loadAccounts(d);
        const perDay = Number(settings.libPerDay) || 80, minPlays = Number(settings.libMinPlays) || 10000, minLift = Number(settings.libMinLift) || 3;
        const st = await readJSON<LibStateT>(libState(d), { checked: {}, day: '', today: 0, runs: [] });
        const day = new Date().toISOString().slice(0, 10);
        if (st.day !== day) { st.day = day; st.today = 0; }
        const room = ignoreDayCap ? max : Math.min(max, perDay - st.today);
        if (room <= 0) return { skipped: `daily limit of ${perDay} accounts reached` };
        await checkBudget(d, room * 2 * TAG_USD, 0);
        const handles = (await knownHandles(d)).sort((a, b) => (st.checked[a] || '').localeCompare(st.checked[b] || '')).slice(0, room);
        const lib = await readLib(d);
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
        // Posts tagged before the direction fields (v2) are tagged again from their saved cover, up to 15 per run.
        for (const p of lib.posts.filter((x) => x.tags?.v !== 2).slice(0, 15)) {
            const f = p.cover ? path.join(d.OUTLIER_DIR, p.cover) : '';
            const buf = f ? await readFile(f).catch(() => null) : null;
            try { usd += await tagPost(d, p, buf ? { buf, mime: f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : 'image/jpeg' } : null); } catch (e) { console.warn('[library] retag', p.id, (e as Error).message); }
        }
        lib.posts = [...fresh, ...lib.posts].slice(0, LIB_CAP);
        lib.posts.forEach((x) => { if (x.tags?.v === 2 && x.tags.look === undefined) x.tags.v = 1; }); // re-tag next run for the newest fields
        await writeJSON(libFile(d), lib);
        st.runs = [{ at: new Date().toISOString(), accounts, found, updated, usd: Math.round(usd * 1000) / 1000, ...(stop ? { stop } : {}) }, ...(st.runs || [])].slice(0, 60);
        await writeJSON(libState(d), st);
        if (usd) await logSpend(d, 'library-tag', usd, 0, `${found} new library posts from ${accounts} accounts`);
        return { accounts, found, updated, usd, stop, today: st.today, perDay };
    } finally { runningTick = false; }
}

/** Library data for the Studio tab: tagged posts, best first, plus counts and the last runs. */
export async function libraryState(d: Deps) {
    const [lib, st, handles] = await Promise.all([readLib(d), readJSON<LibStateT>(libState(d), { checked: {}, day: '', today: 0, runs: [] }), knownHandles(d)]);
    const ideas = new Map(((await readJSON<any>(path.join(sysDir(d), 'ideas.json'), { ideas: [] })).ideas || []).map((i: any) => [i.id, i]));
    const posts = lib.posts.map((p) => { const i: any = ideas.get(p.id); return i ? { ...p, ideaStatus: i.status, ideaWhy: i.fit?.modeWhy || '' } : p; })
        .sort((a, b) => Number(!!b.tags?.direction) - Number(!!a.tags?.direction) || (b.tags?.fit || 0) - (a.tags?.fit || 0) || b.lift - a.lift);
    const today = st.day === new Date().toISOString().slice(0, 10) ? st.today : 0;
    return { posts, accounts: handles.length, checkedAccounts: Object.keys(st.checked).length, today, runs: (st.runs || []).slice(0, 5) };
}

/** Direction posts nobody has checked yet, in random order (for "Clone random"). */
export async function uncheckedDirectionPosts(d: Deps) {
    const [lib, ideas] = await Promise.all([readLib(d), readJSON<any>(path.join(sysDir(d), 'ideas.json'), { ideas: [] })]);
    const seen = new Set((ideas.ideas || []).map((i: any) => i.id));
    const list = lib.posts.filter((p) => p.tags?.direction && !seen.has(p.id));
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
}

export async function checkLibraryPost(d: Deps, id: string) {
    const lib = await readLib(d);
    const p = lib.posts.find((x) => x.id === id);
    if (!p) throw Object.assign(new Error('Post not in the library'), { status: 404 });
    return scoutLink(d, p.url, 'library');
}

// New creators for the library: ScrapeCreators top search (1 credit per query; Monid's free search has no photo posts).
// Authors of photo posts with 10k+ plays from the last 2 years (search/top returns few and mostly old photo posts; the
// account's latest posts decide whether it still makes outliers) are kept in library_state.found and read like any account.
export async function findLibraryAuthors(d: Deps, queries: string[]) {
    await checkBudget(d, 0, queries.length);
    const st = await readJSON<any>(libState(d), { checked: {}, day: '', today: 0, runs: [] });
    const known = new Set(await knownHandles(d));
    const now = Date.now() / 1000, added: string[] = [];
    for (const q of queries) {
        try { for (const v of await searchTop(d, q)) if (v.plays >= 10000 && (now - v.created) / 86400 <= 730 && !known.has(v.handle)) { known.add(v.handle); added.push(v.handle); } }
        catch (e) { console.warn('[library] search', q, (e as Error).message); }
    }
    st.found = [...new Set([...(st.found || []), ...added])];
    await writeJSON(libState(d), st);
    await logSpend(d, 'library-search', 0, queries.length, `${added.length} new library authors`);
    return { queries: queries.length, added };
}

/** Tag again every post that lacks the current fields (no Monid calls, ~$0.005 each). */
// only: which posts to tag again (default: old tag versions); 5 at a time.
export async function retagLibrary(d: Deps, max = 60, only: (p: LibPost) => boolean = (x) => x.tags?.v !== 2 || x.tags.look === undefined) {
    const lib = await readLib(d);
    let usd = 0, n = 0;
    const todo = lib.posts.filter(only).slice(0, max);
    for (let i = 0; i < todo.length; i += 5) await Promise.all(todo.slice(i, i + 5).map(async (p) => {
        const f = p.cover ? path.join(d.OUTLIER_DIR, p.cover) : '';
        const buf = f ? await readFile(f).catch(() => null) : null;
        try { usd += await tagPost(d, p, buf ? { buf, mime: f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : 'image/jpeg' } : null); n++; } catch (e) { console.warn('[library] retag', p.id, (e as Error).message); }
    }));
    await writeJSON(libFile(d), lib);
    if (usd) await logSpend(d, 'library-tag', usd, 0, `${n} library posts tagged again`);
    return { n, usd };
}

// Search batch (2026-12-14): ScrapeCreators search/top pages straight into the library, for growing it fast in QA batches.
// Each page (1 credit) returns ~30 posts, of which only 2-3 are carousels now (October 2026: ~17). The result carries the
// author's follower count, so "outlier" here = 30k+ plays and 3x+ plays per follower (no account read needed).
export async function searchBatch(d: Deps, queries: string[], opts: { pages?: number; maxCredits?: number; stopAfter?: number; perQuery?: number; minPlays?: number } = {}) {
    if (!d.SCRAPE_CREATORS_API_KEY) throw Object.assign(new Error('SCRAPE_CREATORS_API_KEY is not set'), { status: 500 });
    const pages = opts.pages || 2, maxCredits = opts.maxCredits || 40, stopAfter = opts.stopAfter || 10;
    await checkBudget(d, maxCredits * 0.02, maxCredits);
    const lib = await readLib(d);
    const have = new Set(lib.posts.map((p) => p.id));
    const now = Date.now() / 1000, at = new Date().toISOString();
    let credits = 0, usd = 0, carousels = 0, outliers = 0, passed = 0;
    const fresh: LibPost[] = [];
    const perQuery = opts.perQuery || 2, minPlays = opts.minPlays || 100000;
    outer: for (const q of queries) {
        let cursor = '', qPassed = 0;
        for (let pg = 0; pg < pages && qPassed < perQuery; pg++) {
            if (credits >= maxCredits || passed >= stopAfter) break outer;
            const r = await fetch(`https://api.scrapecreators.com/v1/tiktok/search/top?query=${encodeURIComponent(q)}${cursor ? `&cursor=${cursor}` : ''}`, { headers: { 'x-api-key': d.SCRAPE_CREATORS_API_KEY }, signal: AbortSignal.timeout(45000) });
            credits++;
            const j: any = await r.json().catch(() => ({}));
            cursor = String(j.cursor || '');
            for (const v of ((j.items || j.aweme_list || []) as any[]).map((x) => x.aweme_info || x)) {
                if (!(v.content_type === 'multi_photo' || v.image_post_info)) continue;
                carousels++;
                const id = String(v.aweme_id || v.id || ''), handle = String(v.author?.unique_id || '');
                if (!id || !handle || have.has(id)) continue;
                have.add(id);
                const plays = +v.statistics?.play_count || 0, followers = +v.author?.follower_count || 0;
                const created = typeof v.create_time === 'number' ? v.create_time : (Date.parse(v.create_time) / 1000 || 0);
                const lift = plays / Math.max(followers, 1000);
                if (qPassed >= perQuery || passed >= stopAfter) break;
                if (plays < minPlays || lift < 3 || (created && (now - created) / 86400 > 365)) continue;
                outliers++;
                const coverUrl = v.image_post_info?.images?.[0]?.display_image?.url_list?.[0] || v.video?.cover?.url_list?.[0] || v.video?.origin_cover?.url_list?.[0];
                const p: LibPost = { id, url: `https://www.tiktok.com/@${handle}/photo/${id}`, handle, desc: String(v.desc || '').slice(0, 500), plays, shares: +v.statistics?.share_count || 0,
                    likes: +v.statistics?.digg_count || 0, created, usual: followers, lift: Math.round(lift * 10) / 10, cover: null, foundAt: at, checkedAt: at, tags: null, via: `search: ${q}` } as any;
                const img = coverUrl ? await saveCover(d, id, coverUrl) : null;
                p.cover = img?.rel || null;
                try { usd += await tagPost(d, p, img); } catch (e) { console.warn('[library] tag', id, (e as Error).message); }
                fresh.push(p);
                if (p.tags?.direction) { passed++; qPassed++; }
            }
            if (!cursor) break;
        }
    }
    lib.posts = [...fresh, ...lib.posts].slice(0, LIB_CAP);
    await writeJSON(libFile(d), lib);
    await logSpend(d, 'library-search-batch', usd, credits, `${carousels} carousels, ${outliers} outliers, ${passed} passed`);
    return { credits, usd: Math.round(usd * 1000) / 1000, carousels, outliers, passed, ids: fresh.filter((p) => p.tags?.direction).map((p) => p.id) };
}
