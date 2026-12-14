// Batch publishing: approved slides go to Supabase Storage as public URLs, then AdaptlyPost
// hands each post to TikTok as a real draft (sendAsDraft) with the photo-post title in its own
// field (title). The post is finished in the TikTok app, where the sound gets added.
// AdaptlyPost replaced post-bridge on 2026-11-20.

const ADAPTLY_API = 'https://post.adaptlypost.com/post/api/v1';
const BUCKET = 'post-images';
// AdaptlyPost account and post ids are opaque strings, not numbers.
const ADAPTLY_ID = /^[A-Za-z0-9_-]{6,64}$/;

async function adaptly(path: string, init: RequestInit = {}) {
    const key = process.env.ADAPTLYPOST_API_KEY;
    if (!key) throw new Error('ADAPTLYPOST_API_KEY is missing in server/.env.');
    const response = await fetch(`${ADAPTLY_API}${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
        signal: AbortSignal.timeout(30000),
    });
    const data: any = await response.json().catch(() => null);
    if (!response.ok) {
        // message is one text, or a list when several things are wrong with the post
        const message = Array.isArray(data?.message) ? data.message.join(' ') : data?.message || data?.error || 'request failed';
        throw new Error(`AdaptlyPost ${response.status}: ${typeof message === 'string' ? message : JSON.stringify(message)}`);
    }
    return data;
}

export async function listPublishAccounts() {
    const data = await adaptly('/social-accounts');
    return (data?.accounts || []).map((a: any) => ({
        id: String(a.id),
        name: String(a.username || a.displayName || a.id).replace(/^@/, ''),
        service: String(a.platform || '').toLowerCase(),
        needsReconnect: a.status === 'unauthorized',
        // Instagram only: reels can carry a track when the account is connected through Facebook
        supportsMusic: a.supportsInstagramAudio === true,
    })) as Array<{ id: string; name: string; service: string; needsReconnect: boolean; supportsMusic: boolean }>;
}

// AdaptlyPost posts from its own storage, so the Supabase files are copied over first: ask for
// upload links (20 per request), then PUT each file. The Supabase copies stay, so a post can be
// sent again later.
const MEDIA_TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4' };
async function rehostMedia(urls: string[]) {
    const files = urls.map((url, i) => {
        const ext = (new URL(url).pathname.split('.').pop() || '').toLowerCase();
        const mimeType = MEDIA_TYPES[ext];
        if (!mimeType) throw new Error(`Unsupported media type: .${ext}`);
        return { url, fileName: `media-${i + 1}.${ext}`, mimeType };
    });
    const publicUrls: string[] = new Array(files.length);
    for (let start = 0; start < files.length; start += 20) {
        const chunk = files.slice(start, start + 20);
        const data = await adaptly('/upload-urls', { method: 'POST', body: JSON.stringify({ files: chunk.map(({ fileName, mimeType }) => ({ fileName, mimeType })) }) });
        const targets: any[] = data?.urls || [];
        if (targets.length !== chunk.length) throw new Error('AdaptlyPost returned too few upload links.');
        let next = 0;
        const worker = async () => {
            while (next < chunk.length) {
                const i = next++, file = chunk[i]!;
                const source = await fetch(file.url, { signal: AbortSignal.timeout(120000) });
                if (!source.ok) throw new Error(`Could not read ${file.fileName} from image hosting (${source.status}).`);
                const put = await fetch(targets[i].uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.mimeType }, body: await source.arrayBuffer(), signal: AbortSignal.timeout(300000) });
                if (!put.ok) throw new Error(`AdaptlyPost upload ${put.status}: ${(await put.text()).slice(0, 200)}`);
                publicUrls[start + i] = String(targets[i].publicUrl);
            }
        };
        await Promise.all([worker(), worker(), worker(), worker()]);
    }
    return publicUrls;
}

const createdPost = (data: any) => ({ id: String(data?.postId ?? data?.id ?? ''), status: data?.isScheduled ? 'scheduled' : 'created' });

// Instagram has no draft inbox through the API: a carousel publishes on the account at once (or
// at scheduledAt). Instagram allows 2 to 10 images per carousel and no music on photo posts, so
// the caller passes a caption without the sound line.
// audioId: a track from Instagram's catalogue (searchInstagramAudio) under a reel. Our videos
// are silent, so the video's own sound goes to 0 and the track to full volume. Meta allows it on
// reels only and only for accounts connected through Facebook login.
export async function createInstagramPost(input: { accountId: string; caption: string; imageUrls: string[]; scheduledAt?: string; video?: boolean; audioId?: string }) {
    if (!ADAPTLY_ID.test(input.accountId)) throw new Error('Unknown account. Pick the account again in the Batch tab.');
    if (!input.imageUrls.length || input.imageUrls.length > 10) throw new Error('An Instagram carousel takes 1 to 10 images.');
    if (input.audioId && (!/^\d+$/.test(input.audioId) || !input.video)) throw new Error('Instagram music only works on video posts (reels).');
    const data = await adaptly('/social-posts', {
        method: 'POST',
        body: JSON.stringify({
            accountIds: [input.accountId],
            contentType: input.video ? 'VIDEO' : input.imageUrls.length === 1 ? 'IMAGE' : 'CAROUSEL',
            text: input.caption.slice(0, 2200),
            mediaUrls: await rehostMedia(input.imageUrls),
            timezone: 'UTC',
            ...(input.scheduledAt ? { scheduledAt: input.scheduledAt } : {}),
            instagramConfigs: [{
                connectionId: input.accountId,
                postType: input.video ? 'REEL' : 'FEED',
                ...(input.audioId ? { audio: { audioId: input.audioId, audioVolume: 100, videoVolume: 0 } } : {}),
            }],
        }),
    });
    return createdPost(data);
}

// Tracks Meta lets apps put under a reel on this account. No query = what is trending.
export async function searchInstagramAudio(accountId: string, query = '', type = 'music') {
    if (!ADAPTLY_ID.test(accountId)) throw new Error('Unknown account.');
    const params = new URLSearchParams({ audioType: type === 'original_sound' ? 'original_sound' : 'music' });
    if (query.trim()) params.set('searchQuery', query.trim().slice(0, 80));
    const data = await adaptly(`/social-accounts/${accountId}/instagram-audio?${params}`);
    const list: any[] = Array.isArray(data) ? data : data?.audios || data?.audio || data?.results || data?.items || data?.data || [];
    return list.map((t: any) => ({
        id: String(t.audioId), title: String(t.title || 'Untitled'), artist: String(t.displayArtist || t.igUsername || ''),
        duration: t.durationMs ? Math.round(t.durationMs / 1000) : 0, type: String(t.audioType || ''),
        preview: typeof t.previewUrl === 'string' ? t.previewUrl : '', cover: String(t.coverArtworkUrl || t.profilePictureUrl || ''),
    }));
}

// The curated list (server/data/ig_sound_pool.json): since 2026-11-06 the bpd cat-meme sounds as
// Instagram original sounds ("type": "original_sound"), because Meta's licensed music catalogue
// has none of them. Meta's preview links expire
// after about 1.5 days and audio ids can differ per account, so every entry is looked up again
// by its title (cached per account for 6 h); entries Meta no longer offers are left out.
const curatedCache = new Map<string, { at: number; version: number; tracks: any[] }>();
export async function curatedInstagramAudio(accountId: string) {
    if (!ADAPTLY_ID.test(accountId)) throw new Error('Unknown account.');
    const file = new URL('../data/ig_sound_pool.json', import.meta.url);
    // an edited pool file counts as new, so the picker shows the change without a restart
    const version = (await Bun.file(file).stat()).mtimeMs;
    const cached = curatedCache.get(accountId);
    if (cached && cached.version === version && Date.now() - cached.at < 6 * 60 * 60 * 1000) return cached.tracks;
    const pool: Array<{ id: string; title: string; artist: string; type?: string; meme?: string }> = (await Bun.file(file).json()).sounds || [];
    const found: any[] = new Array(pool.length).fill(null);
    let next = 0, firstError: Error | null = null;
    const worker = async () => {
        while (next < pool.length) {
            const i = next++, want = pool[i]!;
            // Meta's search misses titles with "(Instrumental)" or "(feat. …)", so it gets the name before them.
            const base = want.title.replace(/\s*\(.*$/, '');
            const results = await searchInstagramAudio(accountId, base, want.type || 'music').catch((error) => { firstError ??= error; return []; });
            // Same id, else same title and artist, else the same song by that artist in another
            // version (vocal or instrumental), which is what Meta sometimes offers instead.
            found[i] = results.find((t: any) => want.id && t.id === want.id)
                || results.find((t: any) => t.title === want.title && t.artist === want.artist)
                || results.find((t: any) => t.artist === want.artist && t.title.startsWith(base)) || null;
            // the cat-meme sound it stands for, shown in the picker
            if (found[i] && want.meme) found[i] = { ...found[i], meme: want.meme };
        }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    const tracks = found.filter(Boolean);
    // Every lookup failing is an account problem (e.g. an expired Facebook session), not "no tracks".
    if (!tracks.length && firstError) throw firstError;
    if (tracks.length) curatedCache.set(accountId, { at: Date.now(), version, tracks });
    return tracks;
}

// video: one MP4 instead of photos (Group Chat and Quiz posts). TikTok's title and auto music
// fields belong to photo posts, so a video draft leaves them out.
type TikTokDraftInput = { accountId: string; caption: string; title?: string; imageUrls: string[]; autoAddMusic?: boolean; scheduledAt?: string; video?: boolean };

// POST /social-posts/validate takes the same body as /social-posts and creates nothing:
// the dry run for Studio video publishing. The media is re-hosted first either way, so the
// AdaptlyPost copy is already in place when the real send follows.
export async function validateTikTokDraft(input: TikTokDraftInput) {
    const data = await sendTikTokDraft(input, true);
    return { valid: true, message: typeof data?.message === 'string' ? data.message : '' };
}

export async function createTikTokDraft(input: TikTokDraftInput) {
    return createdPost(await sendTikTokDraft(input, false));
}

async function sendTikTokDraft(input: TikTokDraftInput, validateOnly: boolean) {
    if (!ADAPTLY_ID.test(input.accountId)) throw new Error('Unknown account. Pick the account again in the Batch tab.');
    if (input.video && input.imageUrls.length !== 1) throw new Error('A TikTok video post takes exactly one video.');
    if (!input.imageUrls.length || input.imageUrls.length > 35) throw new Error('A TikTok photo post needs 1 to 35 images.');
    if (input.video) { input = { ...input, title: undefined, autoAddMusic: undefined }; }
    return adaptly(validateOnly ? '/social-posts/validate' : '/social-posts', {
        method: 'POST',
        body: JSON.stringify({
            accountIds: [input.accountId],
            contentType: input.video ? 'VIDEO' : input.imageUrls.length === 1 ? 'IMAGE' : 'CAROUSEL',
            text: input.caption,
            mediaUrls: await rehostMedia(input.imageUrls),
            timezone: 'UTC',
            // Without scheduledAt it goes to TikTok right away. With it, AdaptlyPost hands it over
            // at that time, so a batch reaches the account spread out instead of in one burst
            // (TikTok caps API uploads per account per day and restricts bursts). sendAsDraft
            // keeps it out of the feed either way.
            ...(input.scheduledAt ? { scheduledAt: input.scheduledAt } : {}),
            // TikTok's API cannot attach a chosen sound. When one was picked it rides in the caption,
            // and autoAddMusic: false stops TikTok from putting a random track in its place.
            tiktokConfigs: [{
                connectionId: input.accountId,
                sendAsDraft: true,
                // Required by the API. A draft gets its real setting in the TikTok app; "only me"
                // is the safe value should a post ever go out directly instead of as a draft.
                privacyLevel: 'SELF_ONLY',
                ...(input.title ? { title: input.title.slice(0, 90) } : {}),
                ...(typeof input.autoAddMusic === 'boolean' ? { autoAddMusic: input.autoAddMusic } : {}),
            }],
        }),
    });
}

// Delivery times already booked in AdaptlyPost for one account, so a new send plans around
// them even when this browser's own record is missing (another device, cleared storage).
export async function listScheduledTimes(accountId: string) {
    if (!ADAPTLY_ID.test(accountId)) throw new Error('Unknown account.');
    const times: string[] = [];
    // The list may name the account only by its handle, so that is the fallback match.
    let handle: string | null = null;
    for (let offset = 0; offset < 2000; offset += 100) {
        const page = await adaptly(`/social-posts?statuses=SCHEDULED&limit=100&offset=${offset}`);
        for (const p of page?.posts || []) {
            if (p.status !== 'SCHEDULED' || !p.scheduledAt) continue;
            const entries: any[] = p.platforms || [];
            let mine = entries.some((e) => e.connectionId === accountId);
            if (!mine && entries.some((e) => !e.connectionId)) {
                handle ??= (await listPublishAccounts()).find((a) => a.id === accountId)?.name || '';
                mine = Boolean(handle) && entries.some((e) => !e.connectionId && String(e.accountName || '').replace(/^@/, '') === handle);
            }
            if (mine) times.push(String(p.scheduledAt));
        }
        if (!page?.hasMore) break;
    }
    return times;
}

// AdaptlyPost accepts a post right away and hands it to TikTok in the background, so a
// "created" answer says nothing about delivery. TikTok can still refuse it (e.g. 429 when too
// many uploads arrive at once); this reads what actually happened. The answer keeps the status
// words the Batch tab already knows: scheduled, processing, posted, failed.
export async function getDraftStatus(id: string) {
    if (!ADAPTLY_ID.test(id)) throw new Error('Invalid draft id.');
    const post = await adaptly(`/social-posts/${id}`);
    const raw = String(post?.status || 'PENDING');
    const status = raw === 'SCHEDULED' ? 'scheduled' : raw === 'PENDING' || raw === 'PUBLISHING' ? 'processing' : raw === 'COMPLETED' ? 'posted' : raw === 'DRAFT' ? 'draft' : 'failed';
    const error = (post?.platforms || []).map((e: any) => e.errorMessage).filter(Boolean).join(' ');
    return { status, delivered: status === 'posted', error };
}

function supabaseConfig() {
    const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are missing in server/.env.');
    return { url, key };
}

let bucketReady: Promise<void> | null = null;
function ensureBucket() {
    // Created on first use and public, so the slides can be fetched without credentials.
    bucketReady ??= (async () => {
        const { url, key } = supabaseConfig();
        const response = await fetch(`${url}/storage/v1/bucket`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${key}`, apikey: key, 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
        });
        if (!response.ok) {
            const text = await response.text();
            if (!/already exists|Duplicate/i.test(text)) throw new Error(`Supabase bucket: ${response.status} ${text.slice(0, 200)}`);
        }
    })().catch((error) => { bucketReady = null; throw error; });
    return bucketReady;
}

export async function uploadSlideImage(path: string, bytes: ArrayBuffer, contentType = 'image/png') {
    if (!/^[a-z0-9][a-z0-9/_-]{0,180}\.(png|jpg)$/i.test(path) || path.includes('..')) throw new Error('Invalid image path.');
    if (bytes.byteLength === 0 || bytes.byteLength > 15 * 1024 * 1024) throw new Error('Image must be between 1 byte and 15 MB.');
    await ensureBucket();
    const { url, key } = supabaseConfig();
    const response = await fetch(`${url}/storage/v1/object/${BUCKET}/${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, apikey: key, 'Content-Type': contentType, 'x-upsert': 'true' },
        body: bytes,
    });
    if (!response.ok) throw new Error(`Supabase upload ${response.status}: ${(await response.text()).slice(0, 200)}`);
    return `${url}/storage/v1/object/public/${BUCKET}/${path}`;
}

// A rendered Group Chat or Quiz MP4 goes from disk to Storage directly, so the browser never
// downloads and re-uploads it.
export async function uploadVideoFile(path: string, file: string) {
    if (!/^[a-z0-9][a-z0-9/_-]{0,180}\.mp4$/i.test(path) || path.includes('..')) throw new Error('Invalid video path.');
    const bytes = await Bun.file(file).arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > 50 * 1024 * 1024) throw new Error('Video must be between 1 byte and 50 MB.');
    await ensureBucket();
    const { url, key } = supabaseConfig();
    const response = await fetch(`${url}/storage/v1/object/${BUCKET}/${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, apikey: key, 'Content-Type': 'video/mp4', 'x-upsert': 'true' },
        body: bytes,
    });
    if (!response.ok) throw new Error(`Supabase upload ${response.status}: ${(await response.text()).slice(0, 200)}`);
    return `${url}/storage/v1/object/public/${BUCKET}/${path}`;
}

export function publishingStatus() {
    return {
        adaptlyPost: Boolean(process.env.ADAPTLYPOST_API_KEY),
        storage: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
    };
}
