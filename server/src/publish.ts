// Batch publishing: approved slides go to Supabase Storage as public URLs, then post-bridge
// hands each post to TikTok as a real draft (tiktok.draft) with the photo-post title in its own
// field (tiktok.title). The post is finished in the TikTok app, where the sound gets added.

const POST_BRIDGE_API = 'https://api.post-bridge.com/v1';
const BUCKET = 'post-images';

async function postBridge(path: string, init: RequestInit = {}) {
    const key = process.env.POST_BRIDGE_API_KEY;
    if (!key) throw new Error('POST_BRIDGE_API_KEY is missing in server/.env.');
    const response = await fetch(`${POST_BRIDGE_API}${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
        signal: AbortSignal.timeout(30000),
    });
    const data: any = await response.json().catch(() => null);
    if (!response.ok) {
        const message = data?.message || data?.error || (Array.isArray(data?.errors) ? data.errors.join(', ') : '') || 'request failed';
        throw new Error(`post-bridge ${response.status}: ${typeof message === 'string' ? message : JSON.stringify(message)}`);
    }
    return data;
}

export async function listPublishAccounts() {
    const accounts: Array<{ id: string; name: string; service: string; needsReconnect: boolean }> = [];
    for (let offset = 0; offset < 500; offset += 50) {
        const page = await postBridge(`/social-accounts?limit=50&offset=${offset}`);
        for (const a of page?.data || []) accounts.push({ id: String(a.id), name: a.username, service: a.platform, needsReconnect: Boolean(a.needs_reconnect) });
        if (!page?.meta?.next) break;
    }
    return accounts;
}

// Instagram has no draft inbox through the API: a carousel publishes on the account at once (or
// at scheduled_at). Instagram allows 2 to 10 images per carousel and no music on photo posts, so
// the caller passes a caption without the sound line.
// audioId: a track from Instagram's catalogue (searchInstagramAudio) under a reel. Our videos
// are silent, so the video's own sound goes to 0 and the track to full volume. Meta allows it on
// reels only and only for accounts connected through Facebook login.
export async function createInstagramPost(input: { accountId: string; caption: string; imageUrls: string[]; scheduledAt?: string; video?: boolean; audioId?: string }) {
    if (!/^\d+$/.test(input.accountId)) throw new Error('Unknown account. Pick the account again in the Batch tab.');
    if (!input.imageUrls.length || input.imageUrls.length > 10) throw new Error('An Instagram carousel takes 1 to 10 images.');
    if (input.audioId && (!/^\d+$/.test(input.audioId) || !input.video)) throw new Error('Instagram music only works on video posts (reels).');
    const data = await postBridge('/posts', {
        method: 'POST',
        body: JSON.stringify({
            caption: input.caption.slice(0, 2200),
            social_accounts: [Number(input.accountId)],
            media_urls: input.imageUrls,
            ...(input.scheduledAt ? { scheduled_at: input.scheduledAt } : {}),
            ...(input.audioId ? { platform_configurations: { instagram: { audio_id: input.audioId, audio_volume: 100, video_volume: 0 } } } : {}),
        }),
    });
    return { id: String(data?.id ?? data?.data?.id ?? ''), status: String(data?.status ?? data?.data?.status ?? 'created') };
}

// Tracks Meta lets apps put under a reel on this account. No query = what is trending.
export async function searchInstagramAudio(accountId: string, query = '', type = 'music') {
    if (!/^\d+$/.test(accountId)) throw new Error('Unknown account.');
    const params = new URLSearchParams({ type: type === 'original_sound' ? 'original_sound' : 'music' });
    if (query.trim()) params.set('query', query.trim().slice(0, 80));
    const data = await postBridge(`/social-accounts/${accountId}/instagram-audio?${params}`);
    return (data?.data || []).map((t: any) => ({
        id: String(t.audio_id), title: String(t.title || 'Untitled'), artist: String(t.display_artist || t.ig_username || ''),
        duration: t.duration_in_ms ? Math.round(t.duration_in_ms / 1000) : 0, type: String(t.audio_type || ''),
        preview: typeof t.download_url === 'string' ? t.download_url : '', cover: typeof t.cover_artwork_thumbnail_uri === 'string' ? t.cover_artwork_thumbnail_uri : '',
    }));
}

// The curated quirky deadpan list (server/data/ig_sound_pool.json). Meta's preview links expire
// after about 1.5 days and audio ids can differ per account, so every entry is looked up again
// by its title (cached per account for 6 h); entries Meta no longer offers are left out.
const curatedCache = new Map<string, { at: number; tracks: any[] }>();
export async function curatedInstagramAudio(accountId: string) {
    if (!/^\d+$/.test(accountId)) throw new Error('Unknown account.');
    const cached = curatedCache.get(accountId);
    if (cached && Date.now() - cached.at < 6 * 60 * 60 * 1000) return cached.tracks;
    const file = new URL('../data/ig_sound_pool.json', import.meta.url);
    const pool: Array<{ id: string; title: string; artist: string }> = (await Bun.file(file).json()).sounds || [];
    const found: any[] = new Array(pool.length).fill(null);
    let next = 0, firstError: Error | null = null;
    const worker = async () => {
        while (next < pool.length) {
            const i = next++, want = pool[i]!;
            // Meta's search misses titles with "(Instrumental)" or "(feat. …)", so it gets the name before them.
            const base = want.title.replace(/\s*\(.*$/, '');
            const results = await searchInstagramAudio(accountId, base).catch((error) => { firstError ??= error; return []; });
            // Same id, else same title and artist, else the same song by that artist in another
            // version (vocal or instrumental), which is what Meta sometimes offers instead.
            found[i] = results.find((t: any) => want.id && t.id === want.id)
                || results.find((t: any) => t.title === want.title && t.artist === want.artist)
                || results.find((t: any) => t.artist === want.artist && t.title.startsWith(base)) || null;
        }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    const tracks = found.filter(Boolean);
    // Every lookup failing is an account problem (e.g. an expired Facebook session), not "no tracks".
    if (!tracks.length && firstError) throw firstError;
    if (tracks.length) curatedCache.set(accountId, { at: Date.now(), tracks });
    return tracks;
}

// video: one MP4 instead of photos (Group Chat and Quiz posts). TikTok's title and auto music
// fields belong to photo posts, so a video draft leaves them out.
export async function createTikTokDraft(input: { accountId: string; caption: string; title?: string; imageUrls: string[]; autoAddMusic?: boolean; scheduledAt?: string; video?: boolean }) {
    if (!/^\d+$/.test(input.accountId)) throw new Error('Unknown account. Pick the account again in the Batch tab.');
    if (input.video && input.imageUrls.length !== 1) throw new Error('A TikTok video post takes exactly one video.');
    if (!input.imageUrls.length || input.imageUrls.length > 35) throw new Error('A TikTok photo post needs 1 to 35 images.');
    if (input.video) { input = { ...input, title: undefined, autoAddMusic: undefined }; }
    const data = await postBridge('/posts', {
        method: 'POST',
        body: JSON.stringify({
            caption: input.caption,
            social_accounts: [Number(input.accountId)],
            media_urls: input.imageUrls,
            // Without scheduled_at it goes to TikTok right away. With it, post-bridge hands it over
            // at that time, so a batch reaches the account spread out instead of in one burst
            // (TikTok caps API uploads per account per day and restricts bursts). draft keeps
            // it out of the feed either way.
            ...(input.scheduledAt ? { scheduled_at: input.scheduledAt } : {}),
            // TikTok's API cannot attach a chosen sound. When one was picked it rides in the caption,
            // and auto_add_music: false stops TikTok from putting a random track in its place.
            platform_configurations: { tiktok: {
                draft: true,
                ...(input.title ? { title: input.title.slice(0, 90) } : {}),
                ...(typeof input.autoAddMusic === 'boolean' ? { auto_add_music: input.autoAddMusic } : {}),
            } },
        }),
    });
    return { id: String(data?.id ?? data?.data?.id ?? ''), status: String(data?.status ?? data?.data?.status ?? 'created') };
}

// Delivery times already booked in post-bridge for one account, so a new send plans around
// them even when this browser's own record is missing (another device, cleared storage).
export async function listScheduledTimes(accountId: string) {
    if (!/^\d+$/.test(accountId)) throw new Error('Unknown account.');
    const times: string[] = [];
    for (let offset = 0; offset < 2000; offset += 50) {
        const page = await postBridge(`/posts?status=scheduled&limit=50&offset=${offset}`);
        for (const p of page?.data || []) {
            if (p.status === 'scheduled' && p.scheduled_at && (p.social_accounts || []).map(String).includes(accountId)) times.push(String(p.scheduled_at));
        }
        if (!page?.meta?.next) break;
    }
    return times;
}

// post-bridge accepts a post right away and hands it to TikTok in the background, so a
// "created" answer says nothing about delivery. TikTok can still refuse it (e.g. 429 when too
// many uploads arrive at once); this reads what actually happened.
export async function getDraftStatus(id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid draft id.');
    const post = await postBridge(`/posts/${id}`);
    const results = await postBridge(`/post-results?post_id=${id}`);
    const result = (results?.data || [])[0];
    const status = String(post?.status || 'processing');
    return { status, delivered: status === 'posted' && result?.success !== false, error: result?.error ? String(result.error) : '' };
}

function supabaseConfig() {
    const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are missing in server/.env.');
    return { url, key };
}

let bucketReady: Promise<void> | null = null;
function ensureBucket() {
    // Created on first use and public, because post-bridge fetches the images without credentials.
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
        postBridge: Boolean(process.env.POST_BRIDGE_API_KEY),
        storage: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
    };
}
