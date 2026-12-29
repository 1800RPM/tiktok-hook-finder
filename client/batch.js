// Batch tab: generate N posts for one TikTok account, review them one by one, and send the
// approved ones through AdaptlyPost straight into TikTok's drafts. Both formats render in the
// browser (fonts, canvas and the photo library already live here), so the server only uploads
// PNGs and calls AdaptlyPost.
//
// Slideshow posts reuse the Slideshows tab: its generator endpoint, its photo folders (the
// hook folder chosen there, pink/green step themes) and renderSsSlideToCanvas. Meme posts
// reuse the Meme Slides tab: its endpoint and settings, plus a headless MemeCanvasEditor for
// the AI image arrangement, so the meme draft open in that tab is never touched.
(() => {
    'use strict';
    const STORE_KEY = 'batch_posts_v1';
    // Every batch post is written by one model, whatever the Slideshows and Meme Slides tabs
    // use for single posts. Sonnet 5.5 costs about 40% of Opus 5 per post.
    const BATCH_MODEL = 'claude-sonnet-5-5';
    const FORMATS = [
        // The three "Couple story" formats (story:did, story:year, story:app) were taken out of the list on
        // 2026-12-15; their code stays because story:hack runs on the same renderer.
        // "How to DBTmaxxing ptN" (mentalapp maxxing look): cover with one hero cut-out, then a 3x3 grid of deep
        // DBT reframes with stickers and celebrities, one cell carries "(use dbt-mind for this)". client/dbt-maxxing.js.
        { id: 'maxxing', label: 'Slideshow · How to DBTmaxxing (3x3 grid)', kind: 'maxxing' },
        { id: 'ss:proven', label: 'Slideshow · Proven topics (Vent Now look)', kind: 'ss', format: 'proven', vent: true },
        { id: 'ss:healing', label: 'Slideshow · Healing POV (Upwell look)', kind: 'ss', format: 'healing', healing: true },
        // "Unhinged BPD Tips Pt N" in the @softfocus.help look, client/unhinged-tips.js.
        // cta: the App CTA choice decides per post whether one tip carries DBT-Mind ("none" = no app).
        { id: 'unhinged', label: 'Slideshow · Unhinged BPD tips (cat memes)', kind: 'unhinged', cta: true },
        // "Unhinged BPD Math Pt N": six meme equations after the cover (7 slides) (moment + trick = result), client/unhinged-math.js.
        // Runs on the unhinged post kind with its own part counter, hook images and photo folder.
        { id: 'unhinged:math', label: 'Slideshow · Unhinged BPD math (meme equations)', kind: 'unhinged', variant: 'math', cta: true },
        // "BPD tips but make it unhinged pt. N" (2026-12-04): the same tips on white 9:16 slides, font-sandwich cover
        // with a cut-out cursed face, one reacting meme photo per tip. client/unhinged-clean.js.
        { id: 'unhinged:clean', label: 'Slideshow · BPD tips but make it unhinged (white)', kind: 'unhinged', variant: 'clean', cta: true },
        // The format of the old account @lifewithbpd479 (580k, 297k plays), on the couple story renderer.
        { id: 'story:hack', label: 'Slideshow · Weird hacks from my therapist (classic)', kind: 'story', story: 'hack' },
        // A test against the line above (2026-12-16): the look of the old posts themselves. A photo made for each
        // hack that shows it being done, 22 words per hack at most, 2:3 slides, larger text, no dark layer.
        // The five photos are generated and cost money, which is why the price is in the name.
        // The classic format with the mirror selfie hook (2026-12-16): the user found the selfies more UGC-like than
        // the crying hook photos. Slides 2 to 7 stay classic (folder photos, nothing to pay for photos).
        { id: 'story:hack_classic_mirror', label: 'Slideshow · Weird hacks from my therapist (classic, mirror selfie hook, changing hooks)', kind: 'story', story: 'hack', hook: 'mirror' },
        { id: 'story:hack_old', label: 'Slideshow · Weird hacks from my therapist (old look test, 5 new photos, about $0.27)', kind: 'story', story: 'hack', look: 'old' },
        // The old look with another hook slide (2026-12-16): a mirror selfie with the hook as keywords in two
        // fonts (story-slides.js, drawMirrorHook) and a hook wording that changes from post to post
        // (weird_hacks.ts, HOOK_SHAPES). Its own entry, so the line above stays the test with the fixed hook.
        { id: 'story:hack_mirror', label: 'Slideshow · Weird hacks from my therapist (mirror selfie hook, changing hooks, 5 new photos, about $0.27)', kind: 'story', story: 'hack', look: 'old', hook: 'mirror' },
        // Proof post (2026-12-18, research/tiktok/format_proof4_2026-12): one card of "my own data" in the
        // app's style, 3 to 4 tips with when + why, a checklist to screenshot. No app slide. The card rotates:
        // mood chart (5 angles), skill ranking, tension day, diary card, what moves my mood (mood_proof.ts).
        // The id stays story:mood so saved choices and posts keep working.
        { id: 'story:mood', label: 'Slideshow · Proof post (my data card: mood chart, skill ranking, tension day, diary card, mood links)', kind: 'story', story: 'mood' },
        // "Cozy list" (2026-12-19, research/tiktok/kimestudy_2026-12/BATCH_PLAN.md): the @kimestudy look, 7 slides drawn whole by
        // gpt-image 2.6 (about $1.80 a post): cover with an anime girl, 5 list items on a candy phone, DBT-Mind at slide 3, outro.
        // Ten families (apps, skills, acronyms, sentences, resources, worksheets, mindfulness, feelings, books, moments) take turns.
        // server/src/projects/dbt/cozy_list.ts, client/story-slides.js look 'cozylist'.
        { id: 'story:cozylist', label: 'Slideshow · Cozy list (kimestudy look, 7 drawn slides, about $1.80)', kind: 'story', story: 'cozylist' },
        // "congrats, a bpd girl loves you" (2026-12-28): the user's own format, five silly prizes on funny animal photos,
        // the app is prize 2 (slide 3). 20 topics take turns, photos from the shared pool "Meme Animals".
        { id: 'story:congrats', label: 'Slideshow · Congrats, a bpd girl loves you (20 topics, animal photos)', kind: 'story', story: 'congrats' },
        // "how to explain bpd to your dad (he only speaks car)" (2026-12-28): the brand account's format. 20 topics one after
        // the other, the server keeps the place (server/src/projects/dbt/explain_bpd.ts, client/explain-slides.js).
        { id: 'story:explain', label: 'Slideshow · How to explain bpd to your… (brand account, 20 topics in order)', kind: 'story', story: 'explain' },
        { id: 'ss:hacks', label: 'Slideshow · Weird hacks', kind: 'ss', format: 'hacks' },
        { id: 'ss:family_hacks', label: 'Slideshow · Weird hacks from mum, dad or aunt', kind: 'ss', format: 'family_hacks' },
        { id: 'ss:current', label: 'Slideshow · Current', kind: 'ss', format: 'current' },
        { id: 'ss:simple', label: 'Slideshow · Simple listicle', kind: 'ss', format: 'simple' },
        { id: 'ss:meme', label: 'Slideshow · Everyday', kind: 'ss', format: 'meme' },
        { id: 'ss:endo_hacks', label: 'Endo Slideshow · Endo-Hacks (DE)', kind: 'ss', format: 'endo_hacks', profile: 'endo', cta: true },
        // "Endo Deep" (2026-12-15): Endumi's German DBTmaxxing port. Odd parts "Endo-Tipps jenseits von Wärmflasche und
        // Tee", even parts "Endo Deep Dive", slide 2 a 3x3 grid of checked deep hacks, Endumi in cell 5. client/endo-deep.js.
        { id: 'endodeep', label: 'Endo Slideshow · Endo Deep (3x3 Raster, DE)', kind: 'endodeep', niche: 'endo' },
        // "Endumi Foto-Dump" (2026-12-18, research/tiktok/endumi_framework_2026-12): 3 or 4 slides, a photo of her with a pink
        // serif hook, the Endumi card on slide 2, casual photo-dump photos after it. Rating, partner and gyn posts take turns.
        // server/src/projects/endo/endo_dump.ts, client/story-slides.js look 'endodump'.
        { id: 'story:endodump', label: 'Endo Slideshow · Foto-Dump (3 bis 4 Slides, Endumi-Karte auf Slide 2, DE)', kind: 'story', story: 'endodump', niche: 'endo' },
        { id: 'meme', label: 'Meme Slides · bpd cat', kind: 'meme', tab: 'dbtMemeSlides' },
        { id: 'pack', label: 'Starter pack · bpd girls (women)', kind: 'pack', cta: true },
        { id: 'pack:endo', label: 'Endo Starter Pack · Endo-Girls (DE)', kind: 'pack', cta: true, niche: 'endo' },
        // Videos from the Quiz tab: written here, rendered by the server (HyperFrames, one at a
        // time), reviewed as the finished MP4. English only.
        { id: 'video:quiz', label: 'Video · Quiz (bpd edition)', kind: 'video', video: 'quiz' },
        // German voice + meme cats in the @kittyexplainings format (output/explainers/endo-kitty).
        // "App slide" counts as the native Endumi beat: a video has no app slide.
        { id: 'video:kitty', label: 'Endo Video · Endo erklärt mit Katzen (DE, Stimme)', kind: 'video', video: 'kitty', niche: 'endo' }, // no CTA choice: the script always has its one Endumi App line
    ];
    // The format menu is grouped by app, then by kind; the group headings carry what the label prefixes said.
    const appOf = (f) => (f.niche === 'endo' || f.profile === 'endo' ? 'endo' : 'dbt');
    const FORMAT_APPS = [['dbt', 'DBT-Mind (EN)'], ['endo', 'Endumi (DE)']];
    const FORMAT_KINDS = [['slides', 'Slideshows'], ['memes', 'Memes and starter packs'], ['videos', 'Videos']];
    const kindOf = (f) => (f.kind === 'video' ? 'videos' : f.kind === 'meme' || f.kind === 'pack' ? 'memes' : 'slides');
    const shortLabel = (f) => f.label.replace(/^(Endo )?(Slideshow|Video|Meme Slides|Starter Pack|Starter pack) · /, '').replace(/ \(DE\)$/, '').replace(/, DE\)$/, ')');
    const STATUS_LABEL = { queued: 'Queued', generating: 'Writing', ready: 'To review', failed: 'Failed', approved: 'Approved', rejected: 'Rejected', sending: 'Sending', sent: 'Sent as draft', downloaded: 'Downloaded' };
    // A pseudo account: its posts never go to AdaptlyPost. Approved ones download as a .zip
    // (slides plus title and caption) to upload to TokPortal by hand.
    const TOKPORTAL = 'tokportal';
    const isDownloadOnly = (p) => p.channelId === TOKPORTAL;

    const $ = (id) => document.getElementById(`batch-${id}`);
    let posts = load();
    let channels = [];
    let currentId = null;
    let currentSlide = 0;
    let running = false;
    const previews = new Map();      // post id -> array of image URLs, rebuilt on demand
    const imageCache = new Map();    // "set|name" -> data URL
    const listCache = new Map();     // set -> filenames
    let editorLock = Promise.resolve();

    function load() {
        try {
            const list = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
            // A reload mid-generation leaves posts that will never finish.
            // A post caught mid-send may already have reached AdaptlyPost, so it comes back with a
            // warning to check the inbox first rather than silently re-queued for a second copy.
            return Array.isArray(list) ? list.map((p) => (['queued', 'generating', 'sending'].includes(p.status) ? { ...p, status: p.status === 'sending' ? 'approved' : 'failed', error: p.status === 'sending' ? 'Interrupted while sending. Check the TikTok inbox before sending it again.' : 'Interrupted by a page reload.' } : p)) : [];
        } catch { return []; }
    }
    function save() {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(posts)); }
        catch { notify('Browser storage is full. Clear sent or rejected posts.', 'error'); }
    }
    const notify = (text, type = 'info') => (typeof showNotification === 'function' ? showNotification(text, type) : console.log(text));
    const post = (id) => posts.find((p) => p.id === id);
    const reviewable = () => posts.filter((p) => ['ready', 'approved', 'rejected', 'sent', 'downloaded', 'failed'].includes(p.status));
    const channelName = (id) => (id === TOKPORTAL ? 'TokPortal' : channels.find((c) => c.id === id)?.name || 'Unknown account');
    // AdaptlyPost accounts the Batch tab can send to: TikTok (drafts) and Instagram (posts live).
    const PLATFORM_LABEL = { tiktok: 'TikTok', instagram: 'Instagram' };
    const sendable = () => channels.filter((c) => PLATFORM_LABEL[c.service])
        .sort((a, b) => a.service.localeCompare(b.service) || a.name.localeCompare(b.name));
    const accountLabel = (c) => `${c.name} · ${PLATFORM_LABEL[c.service]}${c.service === 'instagram' ? ' (posts live)' : ''}`;
    const isInstagram = (id) => channels.find((c) => c.id === id)?.service === 'instagram';
    const shuffle = (list) => [...list].sort(() => Math.random() - 0.5);
    // Formats that take the App CTA choice: memes, and slideshows that opt in with cta: true.
    const hasCtaChoice = (f) => f?.kind === 'meme' || Boolean(f?.cta);
    // The Endumi phone laid over the sky photo of an Endo slideshow's closing "Bonus" slide in
    // "App slide at the end" mode. The slide keeps its own photo and text like every other slide;
    // the text sits higher so it clears the phone.
    const ENDO_SS_APP_OVERLAY = 'assets/endo-slides/ss_app_overlay.png';
    const APP_SLIDE_TEXT_HOME = { x: 50, y: 22 };
    let overlayImage = null;
    function loadOverlay(src) {
        overlayImage ??= new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => { overlayImage = null; reject(new Error('The app slide phone image did not load.')); };
            img.src = src;
        });
        return overlayImage;
    }

    async function api(route, options = {}) {
        const response = await fetch(`${API_BASE}${route}`, { ...options, headers: { ...(options.headers || {}), ...getApiAuthHeaders() } });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
        return data;
    }
    async function imageData(set, name) {
        const key = `${set}|${name}`;
        if (!imageCache.has(key)) imageCache.set(key, await ssFetchImageAsDataUrl(set, name));
        return imageCache.get(key);
    }
    async function folderImages(set) {
        if (!listCache.has(set)) listCache.set(set, (await api(`/image-library/images?set=${encodeURIComponent(set)}`)).images || []);
        return listCache.get(set);
    }

    // Meme posts belong to one meme tab (DBT-Mind or BFRB Ally): it supplies the generator,
    // the settings and the canvas look (gauges and closing app slide). Older posts have none and
    // are DBT-Mind's.
    const memeTabKey = (p) => p?.memeTab || 'dbtMemeSlides';
    function memeCanvasCfg(key) {
        const canvas = window[key]?.canvas || {};
        return Object.fromEntries(['low', 'high', 'gaugeLabel', 'cta'].filter((k) => canvas[k]).map((k) => [k, canvas[k]]));
    }
    // One headless editor per meme tab, and every load/arrange/render on them runs one at a time.
    const memeEditors = new Map();
    function withEditor(p, task) {
        const run = editorLock.then(async () => {
            const key = memeTabKey(p);
            if (!memeEditors.has(key)) memeEditors.set(key, new MemeCanvasEditor(() => {}, { ...memeCanvasCfg(key), prefix: `batch-meme-art-${key}`, artwork: `batch-meme-artwork-${key}`, panel: '#batch-no-panel', headless: true }));
            return task(memeEditors.get(key));
        });
        editorLock = run.catch(() => {});
        return run;
    }
    // Every scene change made outside the live canvas goes through here. The revision tells the
    // live canvas to reload; changes made on the canvas itself never bump it, so a drag in
    // progress is never pulled out from under the pointer.
    function setScenes(p, scenes) {
        p.scenes = JSON.parse(JSON.stringify(scenes || []));
        p.scenesRev = (p.scenesRev || 0) + 1;
    }

    // The live canvas: the same MemeCanvasEditor as the Meme Slides tab, on a real canvas, so
    // images and text drag, rotate and resize the same way. Its other controls are detached
    // stand-ins (headless), and the toolbar below the canvas clicks those.
    let liveEditor = null, liveCanvas = null, liveKey = '', livePost = null, liveTimer = null, liveTab = '';
    // A post from the other meme tab needs that tab's gauges and app slide, so the live editor is
    // rebuilt when the tab changes.
    function ensureLiveEditor(p) {
        const tab = memeTabKey(p);
        if (liveEditor && liveTab === tab) return liveEditor;
        if (liveCanvas) liveCanvas.remove();
        liveEditor = null; liveKey = ''; liveTab = tab;
        liveCanvas = el('canvas', { id: 'batch-meme-live-canvas', className: 'batch-meme-canvas', width: 1080, height: 1350, tabIndex: 0 });
        liveCanvas.setAttribute('aria-label', 'Meme slide. Drag images or text to move them, the dot rotates, the square resizes, arrow keys nudge, Delete removes an image.');
        // Construction looks the canvas up by id, so it has to be in the document for that moment.
        liveCanvas.hidden = true; document.body.append(liveCanvas);
        liveEditor = new MemeCanvasEditor(() => {
            if (!livePost) return;
            livePost.scenes = JSON.parse(JSON.stringify(liveEditor.serialize().scenes));
            save();
            clearTimeout(liveTimer);
            const p = livePost, index = liveEditor.index;
            liveTimer = setTimeout(() => ensurePreviews(p, index), 300);
            if (p.id === currentId) renderLivePlaced();
        }, { ...memeCanvasCfg(tab), prefix: 'batch-meme-live', artwork: 'batch-meme-live-artwork', panel: '#batch-no-panel', headless: true });
        liveCanvas.hidden = false;
        return liveEditor;
    }
    function showLiveStage(p, stage) {
        const editor = ensureLiveEditor(p);
        const key = `${p.id}|${currentSlide}|${p.scenesRev || 0}`;
        if (key !== liveKey || livePost !== p) {
            liveKey = key; livePost = p;
            editor.scenes = JSON.parse(JSON.stringify(p.scenes || []));
            editor.index = currentSlide; editor.selected = null;
            editor.setSlides(p.slides);
        } else editor.refresh();
        if (liveCanvas.parentElement !== stage || stage.children.length !== 1) stage.replaceChildren(liveCanvas);
    }
    // Text edits change the slide objects the live canvas already holds; it only needs a redraw.
    function refreshLive() { if (liveEditor && livePost?.id === currentId) liveEditor.refresh(); }
    function liveAction(name) {
        if (!liveEditor || livePost?.id !== currentId) return;
        liveEditor.$(name).click();
        liveEditor.canvas.focus();
    }
    // The "Images on this slide" list follows canvas edits (a Delete key press removes one).
    function renderLivePlaced() {
        const list = document.querySelector('.batch-meme-tools .batch-placed-host');
        const p = post(currentId);
        if (list && p) list.replaceChildren(placedList(p, currentSlide, ['sent', 'sending'].includes(p.status)));
    }

    function loadIntoEditor(editor, p) {
        editor.scenes = JSON.parse(JSON.stringify(p.scenes || []));
        editor.index = 0;
        editor.setSlides(p.slides);
    }

    // ---- Generation ---------------------------------------------------------------------------
    // Both generation workers ask at the same moment, so they share one load. Without it the
    // second worker saw "already loading", found no folders yet and failed every post it took.
    let ssLibraryLoad = null;
    function ensureSsLibrary() {
        ssLibraryLoad ??= (async () => {
            if (!state.ssStepPhotoSets?.length) { state.ssLibraryLoaded = true; await loadSsLibrarySets(); }
            if (!state.ssHookImages?.length) await loadSsHookImages();
            if (!state.ssStepPhotoSets?.length) throw new Error('No pink/green photo folders found. Open the Slideshows tab once to check the photo library.');
            if (!state.ssHookImages?.length) throw new Error('The hook photo folder is empty. Pick one in Slideshows → Photo library.');
        })().finally(() => { ssLibraryLoad = null; });
        return ssLibraryLoad;
    }

    // ---- Vent Now photos ------------------------------------------------------------------------
    // Proven-topic posts look like the Vent Now originals: a couple under the hook for love and
    // dating topics, a woman on her own for the self topics (SS_HOOK_FOLDERS, filled by hand from
    // Pinterest), then a different background photo on every tip slide, text in the TikTok
    // Native look. Backgrounds come from the post's pink or green theme like the other
    // formats.
    const VENT = { couples: SS_HOOK_FOLDERS.couple, solo: SS_HOOK_FOLDERS.solo };
    const VENT_LOW = 20;
    // Per account: when each photo was last used, so an account sees every photo once before
    // any comes back. Another account may use the same photo.
    const USE_KEY = 'batch_image_use';
    function useLog() { try { return JSON.parse(localStorage.getItem(USE_KEY) || '{}'); } catch { return {}; } }
    // The least recently used photos of a folder for this account, without recording them.
    function freshest(channelId, set, names, count) {
        const used = useLog()[channelId] || {};
        return shuffle(names).sort((a, b) => (used[`${set}|${a}`] || 0) - (used[`${set}|${b}`] || 0)).slice(0, count);
    }
    function markUsed(channelId, set, picked) {
        const log = useLog();
        log[channelId] = { ...(log[channelId] || {}), ...Object.fromEntries(picked.map((n) => [`${set}|${n}`, Date.now()])) };
        try { localStorage.setItem(USE_KEY, JSON.stringify(log)); } catch { /* storage blocked */ }
    }
    function pickFresh(channelId, set, names, count) {
        const picked = freshest(channelId, set, names, count);
        markUsed(channelId, set, picked);
        return picked;
    }
    // Hook photos per account, one entry per post, the newest last: a photo on any of the
    // account's last 40 posts is never drawn again, by generation or the New photo button, and
    // the picker greys it out. A post that is removed before it went out gives its photo back.
    const HOOK_HISTORY_KEY = 'batch_hook_history';
    const HOOK_BLOCK_POSTS = 40;
    function hookHistory() { try { return JSON.parse(localStorage.getItem(HOOK_HISTORY_KEY) || '{}'); } catch { return {}; } }
    function writeHookHistory(channelId, entries) {
        const all = hookHistory();
        all[channelId] = entries.slice(-HOOK_BLOCK_POSTS);
        try { localStorage.setItem(HOOK_HISTORY_KEY, JSON.stringify(all)); } catch { /* storage blocked */ }
    }
    // A new photo on a post replaces its entry and moves it to the newest end.
    function recordHook(p, set, name) {
        writeHookHistory(p.channelId, [...(hookHistory()[p.channelId] || []).filter((e) => e.post !== p.id), { post: p.id, key: `${set}|${name}` }]);
    }
    function releaseHook(p) {
        const entries = hookHistory()[p.channelId];
        if (entries?.some((e) => e.post === p.id)) writeHookHistory(p.channelId, entries.filter((e) => e.post !== p.id));
    }
    // The photos this post must not take: those on the account's other recent posts.
    const blockedHooks = (p) => new Set((hookHistory()[p.channelId] || []).filter((e) => e.post !== p.id).map((e) => e.key));
    // The hook folder's photos this post may take; all of them if the folder has run out.
    function allowedHooks(p, set, names) {
        const blocked = blockedHooks(p);
        const allowed = names.filter((n) => !blocked.has(`${set}|${n}`));
        return allowed.length ? allowed : names;
    }
    const unusedCount = (channelId, set, names) => { const used = useLog()[channelId] || {}; return names.filter((n) => !used[`${set}|${n}`]).length; };
    // How bright the photo is where the text sits (0 dark to 255 light).
    const textAreaLuminance = async (set, name, top, bottom) => ssBandLuminance(await imageData(set, name), top, bottom);
    // One text colour per post, black or white, like the Vent Now creators set it once in the
    // editor. Per-slide colours put white on a dark hook and black on the light skies of the same
    // post. The pick is the colour that reads best on the post's hardest slide.
    // Black, white, or white with TikTok's outline when neither reads on every slide
    // (ssPickTextStyle). Measured where each text actually sits once it is placed.
    async function postTextLook(p) {
        const band = (s) => ((p.nativeHome || p.healing) && s.position ? ssTextBandAt(s) : textBand(s.ss?.role, s.imageRef.set));
        // Only slides that carry text: a healing post has text on its hook alone.
        const stats = (await Promise.all(p.slides.filter((s) => s.imageRef && !s.overlay && String(s.text || '').trim()).map(async (s) => ssBandStats(await imageData(s.imageRef.set, s.imageRef.name), ...band(s)).catch(() => null)))).filter(Boolean);
        return ssPickTextStyle(stats);
    }
    // Every DBT post's text goes to the calmest spot of its photo inside TikTok's safe zone
    // (ssSmartTextPosition), except text that was dragged by hand. The app slide with the phone
    // keeps its fixed spot.
    async function placeText(p) {
        if (!p.nativeHome) return;
        await document.fonts?.load?.(`600 47px "${SS_NATIVE_FONT}"`).catch(() => {});
        await Promise.all(p.slides.map(async (slide) => {
            if (!slide.imageRef || slide.manualPosition || slide.overlay) return;
            try { slide.position = await ssSmartTextPosition(slide, await imageData(slide.imageRef.set, slide.imageRef.name), slide.imageRef.set); } catch { /* keep the old spot */ }
        }));
    }
    // Runs whenever a photo changes: the text is placed again, then posts that pick their own
    // colour (autoColor) get it measured again; picking a colour by hand ends that.
    async function refreshPostColor(p) {
        await placeText(p);
        if (!p.autoColor) return;
        p.textStyle = { ...styleOf(p), ...(await postTextLook(p)) };
    }
    // Where the text sits, top and bottom as fractions of the height (the same bands the
    // library script checks for calm sky).
    const textBand = ssTextBand;
    const ventFolderName = (set) => set.split('/').pop();
    // A new photo on a slide that picks its own colour gets that colour measured again.
    async function generateVent(p, formatDef, batchTexts) {
        const data = await api('/generate-ss-slideshow', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ theme: '', language: 'en', format: formatDef.format, model: BATCH_MODEL, topic: 'random', previousTexts: [...loadSsSimpleHistory('dbt'), ...batchTexts] }),
        });
        const slides = Array.isArray(data.slides) ? data.slides : [];
        if (!slides.length) throw new Error('The generator returned no slides.');
        saveSsSimpleHistory(slides, 'dbt');
        batchTexts.push(...slides.map((s) => String(s.text || '')));
        const hookSet = data.photo === 'solo' ? VENT.solo : VENT.couples;
        const hooks = await folderImages(hookSet).catch(() => []);
        if (!hooks.length) throw new Error(`The folder "${hookSet}" is empty. Add photos from Pinterest.`);
        await ensureSsLibrary();
        const skySet = pickSsStepSet().id;
        const horizons = await folderImages(skySet);
        if (!horizons.length) throw new Error('No background photos found for the tip slides.');
        // Every tip slide gets its own photo. The originals repeat a photo on two or three slides
        // in a row; the user did not want that (2026-10-27).
        const tips = slides.length - 1;
        const skies = pickFresh(p.channelId, skySet, horizons, tips);
        // The post has one text colour, so the hook photo should be as light or as dark as the
        // tip photos: of the four least used hooks, the one closest to the skies' brightness.
        const tipBand = textBand('skill', skySet);
        const skyLevels = (await Promise.all(skies.map((n) => textAreaLuminance(skySet, n, ...tipBand).catch(() => null)))).filter((l) => l !== null);
        const skyLevel = skyLevels.length ? skyLevels.reduce((a, l) => a + l, 0) / skyLevels.length : 160;
        const candidates = freshest(p.channelId, hookSet, allowedHooks(p, hookSet, hooks), 4);
        const hookLevels = await Promise.all(candidates.map((n) => textAreaLuminance(hookSet, n, ...textBand('hook', hookSet)).catch(() => skyLevel)));
        const hook = candidates[hookLevels.reduce((best, l, i) => (Math.abs(l - skyLevel) < Math.abs(hookLevels[best] - skyLevel) ? i : best), 0)];
        markUsed(p.channelId, hookSet, [hook]);
        recordHook(p, hookSet, hook);
        // A folder smaller than the post repeats only once it has run out.
        const tipPhotos = Array.from({ length: tips }, (_, i) => skies[i % skies.length]);
        const built = await Promise.all(slides.map(async (s, i) => {
            const hookSlide = s.role === 'hook';
            const imageRef = hookSlide ? { set: hookSet, name: hook } : { set: skySet, name: tipPhotos[i - 1] };
            const position = ssTextHome(s, i, { native: true, hookSet });
            const slide = { text: String(s.text || ''), ss: { n: s.n || i + 1, role: s.role, skill: s.skill || '' } };
            return { ...slide, position, ssTextScale: ssFitTextScale(slide), imageRef };
        }));
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            caption: data.caption || '', pinned: data.pinned_comment || '', stepSet: skySet, hookSet,
            textStyle: { fontFamily: SS_NATIVE_FONT, textColor: '#141414', outlineEnabled: false },
            slides: built, autoColor: true, nativeHome: true,
        });
        await refreshPostColor(p);
    }
    // Shown under the setup row while a Vent Now format is picked: how many photos this account
    // has not used yet, and a nudge to refill a folder that is running out.
    async function renderVentStock() {
        const line = $('stock');
        if (!line) return;
        const formats = selectedFormats();
        const channelId = $('account').value;
        const parts = [];
        let warn = false;
        // Starter packs use six women per post, so the folder runs out six times faster.
        if (formats.some((f) => f.kind === 'pack')) {
            const set = starterPack.WOMEN_SET;
            listCache.delete(set);
            const names = await folderImages(set).catch(() => []);
            const fresh = unusedCount(channelId, set, names);
            if (fresh < 12) warn = true;
            parts.push(names.length
                ? `Women photos unused on this account: ${fresh}/${names.length}${fresh < 12 ? `. Running low: add photos to "${set}".` : ''}`
                : `No photos yet. Add photos of women to "${set}" in the image library folder.`);
        }
        if (formats.some((f) => f.vent)) {
            const counts = await Promise.all([VENT.couples, VENT.solo].map(async (set) => {
                listCache.delete(set);
                const names = await folderImages(set).catch(() => []);
                return { set, total: names.length, fresh: unusedCount(channelId, set, names) };
            }));
            const low = counts.filter((c) => c.fresh < VENT_LOW);
            if (low.length) warn = true;
            parts.push(`Hook photos unused on this account: ${counts.map((c) => `${ventFolderName(c.set)} ${c.fresh}/${c.total}`).join(' · ')}`
                + (low.length ? `. Running low: add photos to ${low.map((c) => `"${ventFolderName(c.set)}"`).join(', ')}.` : ''));
        }
        line.hidden = !parts.length;
        line.textContent = parts.join(' ');
        line.classList.toggle('batch-warning', warn);
    }

    // ---- Healing POV --------------------------------------------------------------------------
    // The @gymwithlevin look (2026-11-04): 7 photos at 3:4, text only on the hook, the app as a
    // finished phone photo with the App Store sticker on slide 4, and the 5 other photos each from
    // a different category folder (both sky folders count as one), least used first per account.
    const HEALING = {
        hook: 'Healing Posts/Assets/Hook images',
        app: 'Healing Posts/Assets/CTA images/final',
        slides: 'Healing Posts/Assets/Slide Images/',
    };
    const HEALING_TEXT_HOME = { x: 50, y: 47 };
    const healingGroup = (set) => (/\/sky-[^/]+$/.test(set) ? 'sky' : set);
    let healingSets = null;
    async function healingCategories() {
        healingSets ??= api('/image-library').then((data) => (data.sets || []).map((s) => s.id)
            .filter((id) => id.startsWith(HEALING.slides) && !id.slice(HEALING.slides.length).includes('/') && !/\/_/.test(id)))
            .catch((error) => { healingSets = null; throw error; });
        const groups = new Map();
        for (const set of await healingSets) groups.set(healingGroup(set), [...(groups.get(healingGroup(set)) || []), set]);
        return [...groups.values()];
    }
    // The account's posted hooks, newest last, so the model never repeats one.
    const HEALING_HOOKS_KEY = 'healing_hooks';
    const healingHooks = (channelId) => { try { return JSON.parse(localStorage.getItem(HEALING_HOOKS_KEY) || '{}')[channelId] || []; } catch { return []; } };
    function rememberHealingHook(channelId, hook) {
        try {
            const all = JSON.parse(localStorage.getItem(HEALING_HOOKS_KEY) || '{}');
            all[channelId] = [...(all[channelId] || []), hook].slice(-120);
            localStorage.setItem(HEALING_HOOKS_KEY, JSON.stringify(all));
        } catch { /* storage blocked */ }
    }
    async function generateHealing(p, batchTexts) {
        // Two workers write at once, so hooks of this batch count as used straight away.
        batchTexts.healingHooks ||= [];
        const data = await api('/generate-ss-slideshow', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ format: 'healing', model: BATCH_MODEL, previousHooks: [...healingHooks(p.channelId), ...batchTexts.healingHooks] }),
        });
        const slides = Array.isArray(data.slides) ? data.slides : [];
        if (slides.length !== 7) throw new Error('The generator did not return 7 slides.');
        const hookText = String(slides[0].text || '');
        batchTexts.healingHooks.push(hookText);
        rememberHealingHook(p.channelId, hookText);

        const [hooks, apps, groups] = await Promise.all([folderImages(HEALING.hook).catch(() => []), folderImages(HEALING.app).catch(() => []), healingCategories()]);
        if (!hooks.length) throw new Error(`The folder "${HEALING.hook}" is empty.`);
        if (!apps.length) throw new Error(`The folder "${HEALING.app}" is empty. Put the finished app photos there.`);
        const filled = (await Promise.all(groups.map(async (sets) => {
            const named = await Promise.all(sets.map(async (set) => (await folderImages(set).catch(() => [])).map((name) => ({ set, name }))));
            return named.flat();
        }))).filter((photos) => photos.length);
        const photoSlides = slides.filter((s) => s.role === 'photo').length;
        if (filled.length < photoSlides) throw new Error(`Only ${filled.length} photo categories have images; the format needs ${photoSlides}.`);
        // One photo per category, the categories in random order, the least used photo of each.
        const used = useLog()[p.channelId] || {};
        const photos = shuffle(filled).slice(0, photoSlides).map((category) => {
            const pick = shuffle(category).sort((a, b) => (used[`${a.set}|${a.name}`] || 0) - (used[`${b.set}|${b.name}`] || 0))[0];
            markUsed(p.channelId, pick.set, [pick.name]);
            return pick;
        });
        const [hookName] = pickFresh(p.channelId, HEALING.hook, allowedHooks(p, HEALING.hook, hooks), 1);
        recordHook(p, HEALING.hook, hookName);
        const [appName] = pickFresh(p.channelId, HEALING.app, apps, 1);

        let next = 0;
        Object.assign(p, {
            title: data.title || '', description: data.description || data.caption || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            caption: data.caption || '', pinned: data.pinned_comment || '', hookSet: HEALING.hook, stepSet: '', healing: true,
            textStyle: { fontFamily: SS_NATIVE_FONT, textColor: '#ffffff', outlineEnabled: false },
            autoColor: true, nativeHome: false,
            slides: slides.map((s, i) => ({
                text: s.role === 'hook' ? hookText : '', position: { ...HEALING_TEXT_HOME }, ssTextScale: 1, aspect: '3:4',
                ss: { n: i + 1, role: s.role, skill: '' },
                imageRef: s.role === 'hook' ? { set: HEALING.hook, name: hookName }
                    : s.role === 'app' ? { set: HEALING.app, name: appName }
                    : photos[next++],
            })),
        });
        await refreshPostColor(p);
    }

    async function generateSs(p, formatDef, language, batchTexts) {
        if (formatDef.healing) return generateHealing(p, batchTexts);
        if (formatDef.vent) return generateVent(p, formatDef, batchTexts);
        await ensureSsLibrary();
        const model = BATCH_MODEL;
        // Endo posts belong to the Endo Slideshows tab: German, its own slide history, its own
        // hook folder and the gyn tips typed there.
        const profile = formatDef.profile || 'dbt';
        const endo = profile === 'endo';
        const data = await api('/generate-ss-slideshow', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                theme: '', language: endo ? 'de' : language, format: formatDef.format, model,
                previousTexts: [...loadSsSimpleHistory(profile), ...batchTexts],
                ...(endo ? { gynTips: ssGynTips() } : {}),
                ...(formatDef.cta ? { cta: p.cta || 'native' } : {}),
            }),
        });
        const slides = Array.isArray(data.slides) ? data.slides : [];
        if (!slides.length) throw new Error('The generator returned no slides.');
        saveSsSimpleHistory(slides, profile);
        batchTexts.push(...slides.map((s) => String(s.text || '')));
        // One pink or green theme per post, like the Slideshows tab, and the hook folder chosen there.
        const stepSet = pickSsStepSet().id;
        const steps = shuffle(await folderImages(stepSet));
        if (!steps.length) throw new Error('The step photo folder is empty.');
        // The profile's default hook folder ("Hook images" for DBT, the saved one for Endo), not
        // whatever the Slideshows tab shows right now: that one may be switched for a single post.
        let hookSet = state.ssHookSet, hooks = state.ssHookImages;
        const saved = ssDefaultHookSet(profile);
        if (saved && saved !== hookSet) { hookSet = saved; hooks = await folderImages(saved).catch(() => []); }
        // A topic may ask for its own hook folder: a couple for relationship topics, the narrator
        // with her mum, dad or aunt for family hacks. An empty folder keeps the default one.
        const topicSet = SS_HOOK_FOLDERS[data.photo];
        if (topicSet) {
            const topicHooks = await folderImages(topicSet).catch(() => []);
            if (topicHooks.length) { hookSet = topicSet; hooks = topicHooks; }
            else p.warning = `The folder "${topicSet}" is empty, so the hook photo comes from "${hookSet}". Add photos there.`;
        }
        if (!hooks.length) throw new Error('The hook photo folder is empty. Pick one in the Slideshows tab.');
        const [hookName] = pickFresh(p.channelId, hookSet, allowedHooks(p, hookSet, hooks), 1);
        recordHook(p, hookSet, hookName);
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            caption: data.caption || '', pinned: data.pinned_comment || '', stepSet, hookSet,
            // Endo posts use the TikTok Native look like @isabelle_endo's: no outline, the tab's
            // colour or soft yellow. Every DBT format uses the Proven (Vent Now) look: black or
            // white measured on the post's photos, the text where the Vent Now posts have it.
            textStyle: endo
                ? { ...currentTabStyle(), fontFamily: SS_NATIVE_FONT, outlineEnabled: false, ...(state.textStyleCustomized ? {} : { textColor: '#fdfea9' }) }
                : { fontFamily: SS_NATIVE_FONT, textColor: '#141414', outlineEnabled: false },
            autoColor: !endo, nativeHome: !endo,
            slides: slides.map((s, i) => ({
                text: String(s.text || ''), position: { ...ssTextHome(s, i, { native: !endo, hookSet }) }, ssTextScale: 1,
                ss: { n: s.n || i + 1, role: s.role, skill: s.skill || '' },
                // The hook photo comes from the account's use log, so two posts of one batch do
                // not open on the same photo (a random draw did, with the same couple twice).
                imageRef: s.role === 'hook'
                    ? { set: hookSet, name: hookName }
                    : { set: stepSet, name: steps[i % steps.length] },
            })),
        });
        // "App slide at the end": the last slide is the "Bonus" app slide with the phone over its photo.
        if (formatDef.cta && p.cta === 'slide') {
            const last = p.slides[p.slides.length - 1];
            if (last?.ss.role === 'cta') Object.assign(last, { overlay: ENDO_SS_APP_OVERLAY, position: { ...APP_SLIDE_TEXT_HOME } });
        }
        await refreshPostColor(p);
    }

    async function generateMeme(p, language, batchTopics) {
        const tab = window[memeTabKey(p)];
        if (!tab) throw new Error('The meme tab for this format did not load.');
        // Each post carries its own CTA mode (drawn when the batch started), never the Meme Slides tab's.
        const settings = { ...tab.settings(), language, model: BATCH_MODEL, cta: p.cta || 'slide' };
        const data = await api(tab.endpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...settings, previousTopics: [...tab.previousTopics(), ...batchTopics].slice(-50) }),
        });
        const expected = settings.cta === 'native' || settings.cta === 'none' ? 6 : 7;
        if (!Array.isArray(data.slides) || data.slides.length !== expected) throw new Error(`The meme generator did not return ${expected} slides.`);
        batchTopics.push(data.slides[0].headline);
        tab.rememberTopic(data.slides[0].headline);
        Object.assign(p, { title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [], slides: data.slides });
        await withEditor(p, async (editor) => {
            editor.setSlides(p.slides, true);
            const ok = await editor.autoArrange();
            setScenes(p, editor.serialize().scenes);
            if (!ok) p.warning = `Images were not placed: ${editor.$('status').textContent} Use "AI: all slides" in the review.`;
        });
    }

    // Starter packs: the server writes the types and picks their objects; the women come from
    // the "Starter Pack/Women" folder, least used on this account first, one per type and all of
    // them together on the cover. Type names are remembered so later posts pick other habits.
    // The Endo starter pack (German, Endumi) keeps its own type and topic history.
    const packKey = (key, niche) => (niche === 'endo' ? `${key}_endo` : key);
    const PACK_HISTORY_KEY = 'starter_pack_types';
    const packHistory = (niche) => { try { return JSON.parse(localStorage.getItem(packKey(PACK_HISTORY_KEY, niche)) || '[]'); } catch { return []; } };
    function rememberPackTypes(names, niche) {
        try { localStorage.setItem(packKey(PACK_HISTORY_KEY, niche), JSON.stringify([...packHistory(niche), ...names].slice(-100))); } catch { /* storage blocked */ }
    }
    // The last 15 topics (half the list) are skipped, so a batch never repeats one and a
    // restarted server does not bring back last week's topics. Endo has 15 topics, so it skips 7.
    const PACK_TOPICS_KEY = 'starter_pack_topics';
    const packTopics = (niche) => { try { return JSON.parse(localStorage.getItem(packKey(PACK_TOPICS_KEY, niche)) || '[]'); } catch { return []; } };
    function rememberPackTopic(id, niche) {
        if (!id) return;
        try { localStorage.setItem(packKey(PACK_TOPICS_KEY, niche), JSON.stringify([...packTopics(niche).filter((t) => t !== id), id].slice(niche === 'endo' ? -7 : -15))); } catch { /* storage blocked */ }
    }
    // The Endumi phone on the closing app slide, and the word its note underlines.
    const ENDO_PACK_APP = { screen: 'assets/starter-pack/app_screen_endo.png', mark: 'endumi' };
    // Flipped when the request goes out, so the two parallel workers still alternate.
    function nextAppName(batchTopics) {
        const name = batchTopics.appName || (Math.random() < 0.5 ? 'home' : 'routine');
        batchTopics.appName = name === 'home' ? 'routine' : 'home';
        return name;
    }
    async function generatePack(p, batchTopics) {
        const set = starterPack.WOMEN_SET;
        const names = await folderImages(set).catch(() => []);
        if (!names.length) throw new Error(`The folder "${set}" is empty. Add photos of women there (one woman per photo).`);
        const niche = FORMATS.find((f) => f.id === p.formatId)?.niche;
        const endo = niche === 'endo';
        const data = await api('/generate-starter-pack', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: BATCH_MODEL, cta: p.cta || 'native', previousTypes: [...packHistory(niche), ...batchTopics].slice(-120),
                recentTopics: packTopics(niche),
                ...(endo ? { niche: 'endo' } : {
                    // App slides alternate between the two name tests, from a random start per batch.
                    ...(p.cta === 'slide' ? { appName: nextAppName(batchTopics) } : {}),
                    // A skill already in three posts of this batch goes to the back of the line.
                    busySkills: Object.entries(batchTopics.packSkills || {}).filter(([, n]) => n >= 3).map(([k]) => k),
                }),
            }),
        });
        if (!Array.isArray(data.types) || !data.types.length) throw new Error('The generator returned no types.');
        const typeNames = data.types.map((t) => t.name);
        batchTopics.push(...typeNames); rememberPackTypes(typeNames, niche); rememberPackTopic(data.theme, niche);
        if (data.appName) {
            p.formatLabel = `${p.formatLabel} · ${data.appName === 'home' ? 'app in name' : 'routine name'}`;
        }
        batchTopics.packSkills ||= {};
        for (const skill of data.skills || []) batchTopics.packSkills[skill] = (batchTopics.packSkills[skill] || 0) + 1;
        // A folder smaller than the post repeats women rather than failing.
        const picked = pickFresh(p.channelId, set, names, Math.min(names.length, data.types.length));
        const women = data.types.map((_, i) => ({ set, name: picked[i % picked.length] }));
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            theme: data.theme || '', slides: starterPack.buildSlides(data, women, endo ? ENDO_PACK_APP : null),
            // A post kept on the last attempt with a content flaw says what to check.
            ...(data.warning ? { warning: data.warning } : {}),
        });
    }

    // "Endo erklären" text cards: the server writes the questions and answers, the angle (who the
    // post is for) rotates and the last 5 angles of this browser are skipped. The answers of
    // earlier posts are sent along so none repeats word for word.
    const CARDS_TOPICS_KEY = 'explain_cards_topics_endo', CARDS_TEXTS_KEY = 'explain_cards_texts_endo';
    const KITTY_TOPICS_KEY = 'kitty_topics_endo';
    const readList = (key) => { try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
    const writeList = (key, list, max) => { try { localStorage.setItem(key, JSON.stringify(list.slice(-max))); } catch { /* storage blocked */ } };
    async function generateCards(p, batchTopics) {
        batchTopics.cards ||= [];
        const data = await api('/generate-endo-explain', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: BATCH_MODEL, cta: p.cta || 'native',
                recentTopics: [...readList(CARDS_TOPICS_KEY).slice(-5), ...batchTopics.cards],
                previousTexts: readList(CARDS_TEXTS_KEY).slice(-150),
            }),
        });
        if (!Array.isArray(data.slides) || data.slides.length < 3) throw new Error('The generator returned no cards.');
        batchTopics.cards.push(data.theme);
        writeList(CARDS_TOPICS_KEY, [...readList(CARDS_TOPICS_KEY).filter((t) => t !== data.theme), data.theme], 10);
        writeList(CARDS_TEXTS_KEY, [...readList(CARDS_TEXTS_KEY), ...data.slides.filter((s) => s.role === 'answer').map((s) => s.body)], 150);
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            theme: data.theme || '', slides: explainCards.buildSlides(data),
        });
    }
    // "Endo Deep" (server/src/projects/endo/endo_deep.ts, client/endo-deep.js). Parts count from 1 per account;
    // 1 to 6 come from the checked hack bank, later ones from Claude with the earlier labels sent along.
    const ENDO_DEEP_PART_KEY = 'endodeep_part', ENDO_DEEP_LABELS_KEY = 'endodeep_labels', ENDO_DEEP_LAYOUT_KEY = 'endodeep_layout';
    const ENDO_DEEP_TIER_KEY = 'endodeep_tier_items', ENDO_DEEP_TIER_THEMES_KEY = 'endodeep_tier_themes', ENDO_DEEP_TIER_TITLE_KEY = 'endodeep_tier_titles';
    const endoDeepNext = (channelId) => Math.max(Number(seriesValue(readMap(ENDO_DEEP_PART_KEY), channelId)) || 0,
        ...posts.filter((x) => x.kind === 'endodeep' && x.channelId && seriesKey(x.channelId) === seriesKey(channelId)).map((x) => Number(x.part) || 0)) + 1;
    async function endoDeepAccents(p, hero) {
        const heroes = (await maxxingNames(endoDeep.SET.hero)).map((n) => `${n}.png`).filter((n) => n !== hero);
        return shuffle(heroes).slice(0, 2).map((name) => ({ set: endoDeep.SET.hero, name }));
    }
    async function generateEndoDeep(p, batchTopics) {
        p.part ||= endoDeepNext(p.channelId);
        const parts = readMap(ENDO_DEEP_PART_KEY), key = seriesKey(p.channelId);
        parts[key] = Math.max(Number(parts[key]) || 0, p.part); writeMap(ENDO_DEEP_PART_KEY, parts);
        batchTopics.endoDeep ||= { labels: [] };
        // Slide 2 layout: grid, ring, tier list, hero, list in turn per account, like DBTmaxxing. Picked before the first
        // await, so parallel workers never get the same slot. Parts 1 to 6 are
        // the checked bank grids, so the tier list (always written fresh) only joins the rotation from part 7 on.
        if (!p.endoDeepLayout) {
            const layouts = readMap(ENDO_DEEP_LAYOUT_KEY);
            let at = (Number(layouts[key]) || 0) % endoDeep.ROTATION.length;
            if (endoDeep.ROTATION[at] === 'tier' && p.part <= 6) at = (at + 1) % endoDeep.ROTATION.length;
            layouts[key] = at + 1; writeMap(ENDO_DEEP_LAYOUT_KEY, layouts);
            p.endoDeepLayout = endoDeep.ROTATION[at];
        }
        const [stickers, heroes] = await Promise.all([endoDeep.SET.sticker, endoDeep.SET.hero].map(maxxingNames));
        if (stickers.length < 12) throw new Error(`"${endoDeep.SET.sticker}" needs at least 12 PNG stickers.`);
        if (heroes.length < 3) throw new Error(`"${endoDeep.SET.hero}" needs at least 3 PNG heroes.`);
        const layout = p.endoDeepLayout;
        if (layout === 'tier') return generateEndoDeepTier(p, batchTopics, stickers, heroes);
        const data = await api('/generate-endo-deep', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: BATCH_MODEL, part: p.part, stickers, previousLabels: [...readList(ENDO_DEEP_LABELS_KEY), ...batchTopics.endoDeep.labels].slice(-160) }),
        });
        if (!Array.isArray(data.cells) || data.cells.length !== 8) throw new Error('The generator returned no grid.');
        const labels = data.cells.map((c) => c.label);
        batchTopics.endoDeep.labels.push(...labels);
        if (data.source === 'claude') writeList(ENDO_DEEP_LABELS_KEY, [...readList(ENDO_DEEP_LABELS_KEY), ...labels], 200);
        const hero = pickFresh(p.channelId, endoDeep.SET.hero, heroes.map((n) => `${n}.png`), 1)[0];
        const accents = await endoDeepAccents(p, hero);
        const hero2 = layout === 'hero' ? endoDeepSecondHero(p, heroes.map((n) => `${n}.png`), [hero, ...accents.map((a) => a.name)]) : null;
        Object.assign(p, {
            title: endoDeep.coverTitle(p.part), description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            theme: data.series || '', stickers,
            slides: endoDeep.buildSlides(data, { part: p.part, hero: { set: endoDeep.SET.hero, name: hero }, accents, layout, hero2 }),
        });
    }
    async function generateEndoDeepTier(p, batchTopics, stickers, heroes) {
        const batch = batchTopics.endoDeep;
        batch.tierItems ||= []; batch.tierThemes ||= []; batch.tierTitles ||= [];
        const data = await api('/generate-endo-deep', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                mode: 'tier', model: BATCH_MODEL, part: p.part, stickers,
                recentThemes: [...readList(ENDO_DEEP_TIER_THEMES_KEY).slice(-4), ...batch.tierThemes],
                previousLabels: [...readList(ENDO_DEEP_TIER_KEY), ...batch.tierItems].slice(-60),
                recentTitles: [...readList(ENDO_DEEP_TIER_TITLE_KEY), ...batch.tierTitles].slice(-6),
            }),
        });
        if (!data.tiers || !data.splus) throw new Error('The generator returned no tier list.');
        const all = [...Object.values(data.tiers).flat(), ...data.splus.items];
        const labels = all.map((it) => it.label);
        batch.tierItems.push(...labels); batch.tierThemes.push(data.theme); batch.tierTitles.push(data.title);
        writeList(ENDO_DEEP_TIER_KEY, [...readList(ENDO_DEEP_TIER_KEY), ...labels], 120);
        writeList(ENDO_DEEP_TIER_THEMES_KEY, [...readList(ENDO_DEEP_TIER_THEMES_KEY), data.theme], 10);
        writeList(ENDO_DEEP_TIER_TITLE_KEY, [...readList(ENDO_DEEP_TIER_TITLE_KEY), data.title], 12);
        const hero = pickFresh(p.channelId, endoDeep.SET.hero, heroes.map((n) => `${n}.png`), 1)[0];
        const accents = await endoDeepAccents(p, hero);
        Object.assign(p, {
            title: endoDeep.coverTitle(p.part), description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            theme: data.theme || '', stickers,
            slides: endoDeep.buildSlides(data, { part: p.part, hero: { set: endoDeep.SET.hero, name: hero }, accents }),
        });
    }
    // A hero for slide 2's "hero" layout that is neither the cover hero nor one of its corner pictures.
    function endoDeepSecondHero(p, names, taken) {
        const free = names.filter((n) => !taken.includes(n));
        return free.length ? { set: endoDeep.SET.hero, name: pickFresh(p.channelId, endoDeep.SET.hero, free, 1)[0] } : null;
    }
    const endoDeepCoverPictures = (p) => [p.slides[0]?.hero?.name, ...(p.slides[0]?.accents || []).map((a) => a.name)].filter(Boolean);
    function endoDeepImageTools(p, slide, locked) {
        const box = el('div', { className: 'batch-pack-tools' });
        const act = (label, fn) => {
            const b = el('button', { type: 'button', className: 'btn btn-secondary', textContent: label });
            b.disabled = locked;
            b.addEventListener('click', async () => {
                try { await fn(); save(); scheduleRerender(p, currentSlide); renderAll(); } catch (error) { notify(error.message, 'error'); }
            });
            return b;
        };
        if (slide.role === 'cover') {
            box.append(act('New hero', async () => {
                const heroes = (await maxxingNames(endoDeep.SET.hero)).map((n) => `${n}.png`).filter((n) => n !== slide.hero?.name);
                if (!heroes.length) throw new Error('No other hero in the folder.');
                slide.hero = { set: endoDeep.SET.hero, name: pickFresh(p.channelId, endoDeep.SET.hero, heroes, 1)[0] };
            }), act('New corner objects', async () => { slide.accents = await endoDeepAccents(p, slide.hero?.name); }));
            return box;
        }
        const tierItems = slide.role === 'tier' ? Object.entries(slide.tiers || {}).flatMap(([t, list]) => list.map((it, i) => ({ it, name: `${t}${i + 1}` })))
            : slide.role === 'splus' ? (slide.items || []).map((it, i) => ({ it, name: `S+${i + 1}` })) : null;
        if (tierItems) {
            const postImages = () => new Set([...Object.values(p.slides[1]?.tiers || {}).flat(), ...(p.slides[2]?.items || [])].map((x) => x.image?.name));
            tierItems.forEach(({ it, name }) => box.append(act(`${name} ${it.label}: ${(it.image?.name || 'none').replace(/\.png$/, '')} → next`, async () => {
                const used = postImages();
                const names = (await maxxingNames(endoDeep.SET.sticker)).map((n) => `${n}.png`).filter((n) => !used.has(n));
                if (!names.length) throw new Error('No unused sticker left.');
                it.image = { set: endoDeep.SET.sticker, name: names[Math.floor(Math.random() * names.length)] };
            })));
            return box;
        }
        if (slide.layout === 'hero') box.append(act('New top hero', async () => {
            const names = (await maxxingNames(endoDeep.SET.hero)).map((n) => `${n}.png`);
            const next = endoDeepSecondHero(p, names, [...endoDeepCoverPictures(p), slide.hero?.name]);
            if (!next) throw new Error('No other hero in the folder.');
            slide.hero = next;
        }));
        (slide.cells || []).forEach((c, i) => {
            if (c.app) return;
            box.append(act(`Cell ${i + 1}: ${(c.image?.name || 'none').replace(/\.png$/, '')} → next`, async () => {
                const used = new Set(slide.cells.map((x) => x.image?.name));
                const names = (await maxxingNames(endoDeep.SET.sticker)).map((n) => `${n}.png`).filter((n) => !used.has(n));
                if (!names.length) throw new Error('No unused sticker left.');
                c.image = { set: endoDeep.SET.sticker, name: names[Math.floor(Math.random() * names.length)] };
            }));
        });
        return box;
    }
    // "How to DBTmaxxing ptN" (server/src/projects/dbt/dbt_maxxing.ts, client/dbt-maxxing.js). Pt1 to pt6 were
    // made by hand on 2026-12-14/15, so an account's first batch post is pt7 unless "Start at part" says
    // otherwise. The labels of earlier parts go along so no idea comes twice; the theme rotates.
    const MAXXING_PART_KEY = 'maxxing_part', MAXXING_LABELS_KEY = 'maxxing_labels', MAXXING_THEMES_KEY = 'maxxing_themes';
    const MAXXING_HAND_MADE = 6;
    const MAXXING_LAYOUT_KEY = 'maxxing_layout';
    const MAXXING_TIER_TITLE_KEY = 'maxxing_tier_titles';
    const MAXXING_TIER_KEY = 'maxxing_tier_items', MAXXING_COVER_KEY = 'maxxing_cover';
    const MAXXING_COVER_LABEL = { classic: 'Classic: hero in the middle (pt1-6)', pair: 'Two pictures side by side', bleed: 'Hero + stickers off the edges', collage: 'Collage, title top left' };
    const maxxingPostImages = (p) => new Set([...(p.slides?.[1]?.cells || []), ...Object.values(p.slides?.[1]?.tiers || {}).flat(), ...(p.slides?.[2]?.items || [])]
        .map((c) => c.image?.name).filter(Boolean));
    // Second hero for the pair and collage covers: the least used one that is not already in the post.
    async function maxxingSecondHero(p, cover) {
        const taken = new Set([cover.hero?.name, cover.hero2?.name, p.slides?.[1]?.hero?.name]);
        const heroes = (await maxxingNames(dbtMaxxing.SET.hero)).map((n) => `${n}.png`).filter((n) => !taken.has(n));
        if (!heroes.length) throw new Error('No other hero in the folder.');
        return { set: dbtMaxxing.SET.hero, name: pickFresh(p.channelId, dbtMaxxing.SET.hero, heroes, 1)[0] };
    }
    // Bleed and collage covers put photoreal heroes next to the accents, where the cartoon Fluent emoji clash;
    // there the accents are small realistic objects from the hero folder (generated 2026-12-15), never busts.
    const MAXXING_REAL_ACCENTS = ['pearl_moon', 'chrome_sparkle', 'opal_sphere', 'jelly_heart', 'chrome_butterfly', 'bubble_planet',
        'glass_heart_key', 'glass_cloud', 'chrome_dove', 'chrome_tulip', 'glass_koi', 'clay_cloud_rainbow', 'red_rose', 'white_bloom',
        'lotus_bud', 'moon', 'geode', 'nautilus', 'moon_jelly', 'glow_jelly', 'fishbowl_heart', 'crystal_hourglass', 'glass_lotus'];
    const maxxingRealCover = (layout) => layout === 'bleed' || layout === 'collage';
    const maxxingAccentsOk = (cover, count) => (cover.accents || []).length >= count
        && (!maxxingRealCover(cover.coverLayout) || cover.accents.every((a) => a.set === dbtMaxxing.SET.hero));
    async function maxxingCoverStickers(p, cover, count) {
        if (maxxingRealCover(cover.coverLayout)) {
            const taken = new Set([cover.hero?.name, cover.hero2?.name, p.slides?.[1]?.hero?.name]);
            const have = new Set(await maxxingNames(dbtMaxxing.SET.hero));
            const names = MAXXING_REAL_ACCENTS.filter((n) => have.has(n)).map((n) => `${n}.png`).filter((n) => !taken.has(n));
            if (names.length >= count) {
                cover.accents = shuffle(names).slice(0, count).map((name) => ({ set: dbtMaxxing.SET.hero, name }));
                return;
            }
        }
        const used = maxxingPostImages(p);
        const names = (await maxxingNames(dbtMaxxing.SET.sticker)).map((n) => `${n}.png`).filter((n) => !used.has(n));
        cover.accents = shuffle(names).slice(0, count).map((name) => ({ set: dbtMaxxing.SET.sticker, name }));
    }
    // Cover layout in turn per account (classic, pair, bleed, collage), like slide 2, then the pictures it needs.
    function maxxingReserveCover(p) {
        if (!p.coverLayout) {
            const covers = readMap(MAXXING_COVER_KEY), key = seriesKey(p.channelId), at = (Number(covers[key]) || 0) % dbtMaxxing.COVERS.length;
            covers[key] = at + 1; writeMap(MAXXING_COVER_KEY, covers);
            p.coverLayout = dbtMaxxing.COVERS[at];
        }
    }
    async function maxxingApplyCover(p) {
        maxxingReserveCover(p);
        const cover = p.slides[0];
        cover.coverLayout = p.coverLayout;
        if ((cover.coverLayout === 'pair' || cover.coverLayout === 'collage') && !cover.hero2) cover.hero2 = await maxxingSecondHero(p, cover);
        if (cover.coverLayout === 'bleed' && !maxxingAccentsOk(cover, 4)) await maxxingCoverStickers(p, cover, 4);
        if (cover.coverLayout === 'collage' && !maxxingAccentsOk(cover, 1)) await maxxingCoverStickers(p, cover, 1);
        if (cover.coverLayout === 'classic' && (cover.accents || []).some((a) => a.set === dbtMaxxing.SET.hero)) await maxxingCoverStickers(p, cover, 2);
    }
    const MAXXING_LAYOUT_LABEL = { tier: 'Tier list + S+ explained (3 slides)', grid: 'Grid with lines (pt1-6 look)', ring: 'Ring, title in the middle', hero: 'Hero on top, 4x2 items', list: 'Numbered list, two columns' };
    const MAXXING_HAND_MADE_HEROES = ['neon_mri.png', 'glow_figure.png', 'chrome_head.png', 'heart_anatomy.png', 'statue.png', 'neuron.png'];
    const maxxingNext = (channelId) => Math.max(MAXXING_HAND_MADE, Number(seriesValue(readMap(MAXXING_PART_KEY), channelId)) || 0,
        ...posts.filter((x) => x.kind === 'maxxing' && x.channelId && seriesKey(x.channelId) === seriesKey(channelId)).map((x) => Number(x.part) || 0)) + 1;
    const maxxingNames = async (set) => (await folderImages(set).catch(() => [])).filter((n) => /^[a-z0-9_]+\.png$/i.test(n)).map((n) => n.replace(/\.png$/i, '').toLowerCase());
    async function generateMaxxing(p, batchTopics) {
        // The part is taken before the first await, so the two workers never get the same one.
        p.part ||= maxxingNext(p.channelId);
        const parts = readMap(MAXXING_PART_KEY), key = seriesKey(p.channelId);
        parts[key] = Math.max(Number(parts[key]) || 0, p.part); writeMap(MAXXING_PART_KEY, parts);
        maxxingReserveCover(p);
        // Slide 2 layout: grid, ring, tier list, hero, list in turn per account, so no two posts in a row look
        // alike. The tier list is its own copy (server mode "tier") and adds slide 3, the S+ row explained.
        if (!p.maxxingLayout) {
            const layouts = readMap(MAXXING_LAYOUT_KEY), at = (Number(layouts[key]) || 0) % dbtMaxxing.ROTATION.length;
            layouts[key] = at + 1; writeMap(MAXXING_LAYOUT_KEY, layouts);
            p.maxxingLayout = dbtMaxxing.ROTATION[at];
        }
        const layout = p.maxxingLayout;
        batchTopics.maxxing ||= { labels: [], themes: [] };
        const batch = batchTopics.maxxing;
        const [stickers, celebrities, heroes] = await Promise.all([dbtMaxxing.SET.sticker, dbtMaxxing.SET.celebrity, dbtMaxxing.SET.hero].map(maxxingNames));
        if (stickers.length < 12) throw new Error(`"${dbtMaxxing.SET.sticker}" needs at least 12 PNG stickers.`);
        if (!heroes.length) throw new Error(`"${dbtMaxxing.SET.hero}" has no PNG hero.`);
        if (layout === 'tier') return generateMaxxingTier(p, batch, stickers, heroes);
        const data = await api('/generate-dbt-maxxing', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: BATCH_MODEL, stickers, celebrities,
                recentThemes: [...readList(MAXXING_THEMES_KEY).slice(-4), ...batch.themes],
                previousLabels: [...readList(MAXXING_LABELS_KEY), ...batch.labels].slice(-160),
            }),
        });
        if (!Array.isArray(data.cells) || data.cells.length !== 8) throw new Error('The generator returned no grid.');
        const labels = data.cells.map((c) => c.label);
        batch.labels.push(...labels); batch.themes.push(data.theme);
        writeList(MAXXING_LABELS_KEY, [...readList(MAXXING_LABELS_KEY), ...labels], 200);
        writeList(MAXXING_THEMES_KEY, [...readList(MAXXING_THEMES_KEY), data.theme], 10);
        // Hero: the least recently used of the folder for this account; the six heroes of the hand-made pt1 to pt6
        // count as used long ago, so new ones come first. Corner stickers: two the grid does not use.
        const log = useLog(), mine = (log[p.channelId] ||= {});
        let seeded = false;
        for (const n of MAXXING_HAND_MADE_HEROES) if (!mine[`${dbtMaxxing.SET.hero}|${n}`]) { mine[`${dbtMaxxing.SET.hero}|${n}`] = 1; seeded = true; }
        if (seeded) try { localStorage.setItem(USE_KEY, JSON.stringify(log)); } catch { /* storage blocked */ }
        const hero = pickFresh(p.channelId, dbtMaxxing.SET.hero, heroes.map((n) => `${n}.png`), 1)[0];
        // The "hero" layout puts a second hero on slide 2, never the cover's.
        const hero2 = layout === 'hero' ? pickFresh(p.channelId, dbtMaxxing.SET.hero, heroes.map((n) => `${n}.png`).filter((n) => n !== hero), 1)[0] : null;
        const inGrid = new Set(data.cells.map((c) => c.image));
        const accents = shuffle(stickers.filter((n) => !inGrid.has(n))).slice(0, 2).map((n) => ({ set: dbtMaxxing.SET.sticker, name: `${n}.png` }));
        Object.assign(p, {
            title: `how to DBTmaxxing pt${p.part}`, description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            theme: data.theme || '', stickers, celebrities,
            slides: dbtMaxxing.buildSlides(data, { part: p.part, hero: { set: dbtMaxxing.SET.hero, name: hero }, accents, celebrities, layout, hero2: hero2 ? { set: dbtMaxxing.SET.hero, name: hero2 } : null }),
        });
        await maxxingApplyCover(p);
    }
    function maxxingCoverHero(p, heroes) {
        const log = useLog(), mine = (log[p.channelId] ||= {});
        let seeded = false;
        for (const n of MAXXING_HAND_MADE_HEROES) if (!mine[`${dbtMaxxing.SET.hero}|${n}`]) { mine[`${dbtMaxxing.SET.hero}|${n}`] = 1; seeded = true; }
        if (seeded) try { localStorage.setItem(USE_KEY, JSON.stringify(log)); } catch { /* storage blocked */ }
        return pickFresh(p.channelId, dbtMaxxing.SET.hero, heroes.map((n) => `${n}.png`), 1)[0];
    }
    async function generateMaxxingTier(p, batch, stickers, heroes) {
        batch.tierItems ||= [];
        const data = await api('/generate-dbt-maxxing', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                mode: 'tier', model: BATCH_MODEL, stickers,
                recentThemes: [...readList(MAXXING_THEMES_KEY).slice(-6), ...batch.themes],
                previousLabels: [...readList(MAXXING_TIER_KEY), ...batch.tierItems].slice(-60),
                recentTitles: [...readList(MAXXING_TIER_TITLE_KEY), ...(batch.tierTitles ||= [])].slice(-6),
            }),
        });
        if (!data.tiers || !data.splus) throw new Error('The generator returned no tier list.');
        const all = [...Object.values(data.tiers).flat(), ...data.splus.items];
        const labels = all.map((it) => it.label);
        batch.tierItems.push(...labels); batch.themes.push(data.theme);
        writeList(MAXXING_TIER_KEY, [...readList(MAXXING_TIER_KEY), ...labels], 120);
        if (data.title) { batch.tierTitles.push(data.title); writeList(MAXXING_TIER_TITLE_KEY, [...readList(MAXXING_TIER_TITLE_KEY), data.title], 12); }
        writeList(MAXXING_THEMES_KEY, [...readList(MAXXING_THEMES_KEY), data.theme], 10);
        const hero = maxxingCoverHero(p, heroes);
        const inPost = new Set(all.map((it) => it.image));
        const accents = shuffle(stickers.filter((n) => !inPost.has(n))).slice(0, 2).map((n) => ({ set: dbtMaxxing.SET.sticker, name: `${n}.png` }));
        Object.assign(p, {
            title: `how to DBTmaxxing pt${p.part}`, description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            theme: data.theme || '', stickers, celebrities: [],
            slides: dbtMaxxing.buildSlides(data, { part: p.part, hero: { set: dbtMaxxing.SET.hero, name: hero }, accents }),
        });
        await maxxingApplyCover(p);
    }
    // Pictures panel: a new hero or new corner stickers on the cover; on the grid, every cell's picture
    // goes to the next sticker or celebrity in the folder with one click.
    function maxxingImageTools(p, slide, locked) {
        const box = el('div', { className: 'batch-pack-tools' });
        const act = (label, fn) => {
            const b = el('button', { type: 'button', className: 'btn btn-secondary', textContent: label });
            b.disabled = locked;
            b.addEventListener('click', async () => {
                try { await fn(); save(); scheduleRerender(p, currentSlide); renderAll(); } catch (error) { notify(error.message, 'error'); }
            });
            return b;
        };
        if (slide.role === 'cover') {
            box.append(act('New hero', async () => {
                const heroes = (await maxxingNames(dbtMaxxing.SET.hero)).map((n) => `${n}.png`).filter((n) => n !== slide.hero?.name);
                if (!heroes.length) throw new Error('No other hero in the folder.');
                slide.hero = { set: dbtMaxxing.SET.hero, name: pickFresh(p.channelId, dbtMaxxing.SET.hero, heroes, 1)[0] };
            }));
            if (slide.coverLayout === 'pair' || slide.coverLayout === 'collage') box.append(act('New second picture', async () => { slide.hero2 = await maxxingSecondHero(p, slide); }));
            if (slide.coverLayout !== 'pair') box.append(act(slide.coverLayout === 'bleed' ? 'New edge objects' : slide.coverLayout === 'collage' ? 'New accent object' : 'New corner stickers',
                () => maxxingCoverStickers(p, slide, slide.coverLayout === 'bleed' ? 4 : slide.coverLayout === 'collage' ? 1 : 2)));
            return box;
        }
        const tierItems = slide.role === 'tier' ? Object.entries(slide.tiers || {}).flatMap(([t, list]) => list.map((it, i) => ({ it, name: `${t}${i + 1}` })))
            : slide.role === 'splus' ? (slide.items || []).map((it, i) => ({ it, name: `S+${i + 1}` })) : null;
        if (tierItems) {
            const postImages = () => new Set([...Object.values(p.slides[1]?.tiers || {}).flat(), ...(p.slides[2]?.items || [])].map((x) => x.image?.name));
            tierItems.forEach(({ it, name }) => box.append(act(`${name} ${it.label}: ${(it.image?.name || 'none').replace(/\.png$/, '')} → next`, async () => {
                const used = postImages();
                const names = (await maxxingNames(dbtMaxxing.SET.sticker)).map((n) => `${n}.png`).filter((n) => !used.has(n));
                if (!names.length) throw new Error('No unused sticker left.');
                it.image = { set: dbtMaxxing.SET.sticker, name: names[Math.floor(Math.random() * names.length)] };
            })));
            return box;
        }
        if (slide.layout === 'hero') box.append(act('New top hero', async () => {
            const heroes = (await maxxingNames(dbtMaxxing.SET.hero)).map((n) => `${n}.png`).filter((n) => n !== slide.hero?.name && n !== p.slides[0]?.hero?.name);
            if (!heroes.length) throw new Error('No other hero in the folder.');
            slide.hero = { set: dbtMaxxing.SET.hero, name: pickFresh(p.channelId, dbtMaxxing.SET.hero, heroes, 1)[0] };
        }));
        (slide.cells || []).forEach((c, i) => {
            if (c.app) return;
            box.append(act(`Cell ${i + 1}: ${(c.image?.name || 'none').replace(/\.png$/, '')} → next`, async () => {
                const celeb = c.image?.set === dbtMaxxing.SET.celebrity;
                const set = celeb ? dbtMaxxing.SET.celebrity : dbtMaxxing.SET.sticker;
                const used = new Set(slide.cells.map((x) => x.image?.name));
                const names = (await maxxingNames(set)).map((n) => `${n}.png`).filter((n) => !used.has(n));
                if (!names.length) throw new Error('No unused picture left in that folder.');
                c.image = { set, name: names[Math.floor(Math.random() * names.length)] };
            }));
        });
        return box;
    }
    // "Unhinged BPD Tips Pt N": the parts count up per account and the tips of earlier parts go
    // along so the model never repeats one. Two workers run at once, so parts and tips of this
    // batch count straight away.
    const UNHINGED_PART_KEY = 'unhinged_part', UNHINGED_TIPS_KEY = 'unhinged_tips';
    // Unhinged BPD Math is a series of its own: own part counter, own hook images, own text memory.
    const isMath = (x) => x?.variant === 'math';
    // "BPD tips but make it unhinged" (variant 'clean', client/unhinged-clean.js) is a third series with its
    // own part counter; it takes its covers from the Math hook folder. Series: '' tips, 'math', 'clean'.
    const isClean = (x) => x?.variant === 'clean';
    const SERIES = ['', 'math', 'clean'];
    const seriesOf = (x) => x?.variant || '';
    const serName = (s) => (s === true ? 'math' : s || '');
    const partKey = (s) => ({ math: 'unhinged_math_part', clean: 'unhinged_clean_part' })[serName(s)] || UNHINGED_PART_KEY;
    const readMap = (key) => { try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { return {}; } };
    const writeMap = (key, map) => { try { localStorage.setItem(key, JSON.stringify(map)); } catch { /* storage blocked */ } };
    // The series belongs to the account, not to the publisher's id for it: the move from
    // post-bridge to AdaptlyPost gave every account a new id and the parts started again at Pt1.
    // So the counter is keyed by platform and account name; an entry under the id still counts.
    const seriesKey = (channelId) => {
        const c = channels.find((x) => x.id === channelId);
        return c?.name ? `${c.service}:${String(c.name).toLowerCase()}` : channelId;
    };
    const seriesValue = (map, channelId) => map[seriesKey(channelId)] ?? map[channelId];
    // The highest "PtN" on the cover of any unhinged post of this account still in the list, so a
    // part number typed in by hand counts too.
    const listedPart = (channelId, series = '') => Math.max(0, ...posts
        .filter((x) => x.kind === 'unhinged' && seriesOf(x) === serName(series) && x.channelId && seriesKey(x.channelId) === seriesKey(channelId))
        .map((x) => Number(String(x.slides?.[0]?.headline || '').match(/pt\.?\s*(\d+)/i)?.[1]) || 0));
    // One photo per tip slide plus the outro: the hand-filled meme folder when it has enough,
    // otherwise a library cat over a blurred room photo.
    async function unhingedPhotos(channelId, count) {
        const memes = await folderImages(unhingedTips.MEME_SET).catch(() => []);
        if (memes.length >= count) return pickFresh(channelId, unhingedTips.MEME_SET, memes, count).map((name) => ({ set: unhingedTips.MEME_SET, name }));
        const [cats, bgs] = await Promise.all([unhingedTips.catPool(), folderImages(unhingedTips.BG_SET).catch(() => [])]);
        if (!cats.length) throw new Error('No cats in the meme library.');
        return shuffle(cats).slice(0, count).map((cat, i) => ({
            cat: cat.src, catId: cat.id,
            ...(bgs.length ? { bg: { set: unhingedTips.BG_SET, name: bgs[Math.floor(Math.random() * bgs.length)] } } : {}),
            dx: Math.round((Math.random() - 0.5) * 80), zoom: 1 + Math.random() * 0.15, i,
        }));
    }
    // Hook images go round in order: every image once, then from the start again. The counter
    // moves on the moment one is taken, so two workers never get the same image.
    const UNHINGED_HOOK_KEY = 'unhinged_hook_next';
    async function nextUnhingedHook(channelId, math = false) {
        const set = math ? unhingedMath.HOOK_SET : unhingedTips.HOOK_SET, key = math ? 'unhinged_math_hook_next' : UNHINGED_HOOK_KEY;
        const names = (await folderImages(set).catch(() => [])).slice().sort();
        if (!names.length) return null;
        const next = readMap(key);
        const index = (Number(next[channelId]) || 0) % names.length;
        next[channelId] = index + 1; writeMap(key, next);
        return { set, name: names[index] };
    }
    // Stores the highest part still in the list, so it survives "Clear sent and rejected" too.
    function syncUnhingedParts() {
        for (const series of SERIES) {
            const parts = readMap(partKey(series));
            let changed = false;
            for (const id of new Set(posts.filter((x) => x.kind === 'unhinged' && seriesOf(x) === series && x.channelId).map((x) => x.channelId))) {
                const listed = listedPart(id, series), key = seriesKey(id);
                if (listed > (Number(seriesValue(parts, id)) || 0)) { parts[key] = listed; changed = true; }
            }
            if (changed) writeMap(partKey(series), parts);
        }
    }
    // "Start at part" shows only when unhinged tips are in the batch. Empty means: carry on from
    // the account's counter, whose next part the placeholder names.
    function syncPartField() {
        const show = selectedFormats().some((f) => f.kind === 'unhinged' || f.kind === 'maxxing' || f.kind === 'endodeep');
        $('part-field').hidden = !show;
        const channelId = $('account').value;
        if (!show || !channelId) { $('part-start').placeholder = 'auto'; return; }
        const picked = selectedFormats().filter((f) => f.kind === 'unhinged');
        if (!picked.length) { $('part-start').placeholder = `auto: ${selectedFormats().some((f) => f.kind === 'maxxing') ? maxxingNext(channelId) : endoDeepNext(channelId)}`; return; }
        const series = picked.some((f) => !f.variant) ? '' : picked[0]?.variant || '';
        const next = Math.max(Number(seriesValue(readMap(partKey(series)), channelId)) || 0, listedPart(channelId, series)) + 1;
        $('part-start').placeholder = `auto: ${next}`;
    }
    async function generateUnhinged(p, batchTopics) {
        if (isMath(p)) return generateUnhingedMath(p, batchTopics);
        if (isClean(p)) return generateUnhingedClean(p, batchTopics);
        batchTopics.unhinged ||= {};
        const batch = (batchTopics.unhinged[p.channelId] ||= { parts: 0, tips: [] });
        // The stored part is read once per batch: it is written after every post, so reading it
        // again and adding this batch's count on top would skip numbers.
        batch.base ??= Math.max(Number(seriesValue(readMap(UNHINGED_PART_KEY), p.channelId)) || 0, listedPart(p.channelId));
        // A part typed into "Start at part" is set on the post before it is generated.
        const part = p.part || batch.base + (++batch.parts);
        const previousTips = [...new Set([...(seriesValue(readMap(UNHINGED_TIPS_KEY), p.channelId) || []), ...batch.tips])].slice(-150);
        const data = await api('/generate-ss-slideshow', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            // Any CTA mode but "none" means the app tip; this format has no app slide.
            // account: the server keeps this account's moments, moves and tricks so nothing repeats.
            body: JSON.stringify({ format: 'unhinged', model: BATCH_MODEL, part, previousTips, account: seriesKey(p.channelId), app: (p.cta || 'native') !== 'none' }),
        });
        if (!Array.isArray(data.tips) || data.tips.length !== 5) throw new Error('The generator did not return 5 tips.');
        batch.tips.push(...data.tips.map((t) => t.text));
        const key = seriesKey(p.channelId);
        const parts = readMap(UNHINGED_PART_KEY); parts[key] = Math.max(Number(seriesValue(parts, p.channelId)) || 0, data.part); writeMap(UNHINGED_PART_KEY, parts);
        const tips = readMap(UNHINGED_TIPS_KEY); tips[key] = [...(seriesValue(tips, p.channelId) || []), ...data.tips.map((t) => t.text)].slice(-150); writeMap(UNHINGED_TIPS_KEY, tips);
        const [photos, cover] = await Promise.all([unhingedPhotos(p.channelId, data.tips.length + 1), nextUnhingedHook(p.channelId)]);
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            part: data.part, slides: unhingedTips.buildSlides(data, photos, cover),
        });
    }
    // Unhinged BPD Math: three photos per equation from the hand-filled meme folder, matched to the
    // spot by file name (unhingedMath.poolsFor), never twice in one post, the least used first.
    async function mathPhotos(channelId, count) {
        const names = await folderImages(unhingedMath.MEME_SET).catch(() => []);
        if (names.length < 3) throw new Error(`Put meme photos into "${unhingedMath.MEME_SET}" first.`);
        const pools = unhingedMath.poolsFor(names), used = new Set();
        const take = (k) => {
            const free = pools[k].filter((n) => !used.has(n));
            const [name] = pickFresh(channelId, unhingedMath.MEME_SET, free.length ? free : pools[k], 1);
            used.add(name);
            return { set: unhingedMath.MEME_SET, name };
        };
        return Array.from({ length: count }, () => ({ a: take('a'), b: take('b'), c: take('c') }));
    }
    async function newMathPhoto(p, slide, k) {
        const names = await folderImages(unhingedMath.MEME_SET);
        const inUse = new Set(p.slides.flatMap((x) => Object.values(x.photos || {}).map((ph) => ph?.name)).filter(Boolean));
        const pool = unhingedMath.poolsFor(names)[k], free = pool.filter((n) => !inUse.has(n));
        const [name] = pickFresh(p.channelId, unhingedMath.MEME_SET, free.length ? free : pool, 1);
        slide.photos = { ...(slide.photos || {}), [k]: { set: unhingedMath.MEME_SET, name } };
    }
    async function generateUnhingedMath(p, batchTopics) {
        batchTopics.unhingedMath ||= {};
        const batch = (batchTopics.unhingedMath[p.channelId] ||= { parts: 0, texts: [] });
        batch.base ??= Math.max(Number(seriesValue(readMap(partKey(true)), p.channelId)) || 0, listedPart(p.channelId, true));
        const part = p.part || batch.base + (++batch.parts);
        const TEXTS_KEY = 'unhinged_math_texts';
        const previousTips = [...new Set([...(seriesValue(readMap(TEXTS_KEY), p.channelId) || []), ...batch.texts])].slice(-150);
        const data = await api('/generate-ss-slideshow', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            // The server shares this account's moments and tricks with the tips, so neither repeats the other.
            body: JSON.stringify({ format: 'unhinged_math', model: BATCH_MODEL, part, previousTips, account: seriesKey(p.channelId), app: (p.cta || 'native') !== 'none' }),
        });
        if (!Array.isArray(data.equations) || data.equations.length !== 6) throw new Error('The generator did not return 6 equations.');
        const texts = data.equations.map((e) => `${e.problem} + ${e.trick} = ${e.result}`);
        batch.texts.push(...texts);
        const key = seriesKey(p.channelId);
        const parts = readMap(partKey(true)); parts[key] = Math.max(Number(seriesValue(parts, p.channelId)) || 0, data.part); writeMap(partKey(true), parts);
        const store = readMap(TEXTS_KEY); store[key] = [...(seriesValue(store, p.channelId) || []), ...texts].slice(-150); writeMap(TEXTS_KEY, store);
        const [photos, cover] = await Promise.all([mathPhotos(p.channelId, data.equations.length), nextUnhingedHook(p.channelId, true)]);
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            part: data.part, slides: unhingedMath.buildSlides(data, photos, cover),
        });
    }
    // "BPD tips but make it unhinged": the Unhinged tips generator, drawn on white slides (client/unhinged-clean.js)
    // with one reacting meme photo per tip from the Math meme folder, never twice in one post.
    async function cleanPhotos(channelId, count, inUse = new Set()) {
        const names = await folderImages(unhingedMath.MEME_SET).catch(() => []);
        if (!names.length) throw new Error(`Put meme photos into "${unhingedMath.MEME_SET}" first.`);
        const free = names.filter((n) => !inUse.has(n));
        return pickFresh(channelId, unhingedMath.MEME_SET, free.length >= count ? free : names, count).map((name) => ({ set: unhingedMath.MEME_SET, name }));
    }
    async function generateUnhingedClean(p, batchTopics) {
        batchTopics.unhingedClean ||= {};
        const batch = (batchTopics.unhingedClean[p.channelId] ||= { parts: 0, tips: [] });
        batch.base ??= Math.max(Number(seriesValue(readMap(partKey('clean')), p.channelId)) || 0, listedPart(p.channelId, 'clean'));
        const part = p.part || batch.base + (++batch.parts);
        const TIPS_KEY = 'unhinged_clean_tips';
        const previousTips = [...new Set([...(seriesValue(readMap(TIPS_KEY), p.channelId) || []), ...(seriesValue(readMap(UNHINGED_TIPS_KEY), p.channelId) || []), ...batch.tips])].slice(-150);
        const data = await api('/generate-ss-slideshow', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            // Same generator as Unhinged tips: the server keeps the account's tricks, so the two series never repeat each other.
            body: JSON.stringify({ format: 'unhinged', model: BATCH_MODEL, part, previousTips, account: seriesKey(p.channelId), app: (p.cta || 'native') !== 'none' }),
        });
        if (!Array.isArray(data.tips) || data.tips.length !== 5) throw new Error('The generator did not return 5 tips.');
        batch.tips.push(...data.tips.map((t) => t.text));
        const key = seriesKey(p.channelId);
        const parts = readMap(partKey('clean')); parts[key] = Math.max(Number(seriesValue(parts, p.channelId)) || 0, data.part); writeMap(partKey('clean'), parts);
        const store = readMap(TIPS_KEY); store[key] = [...(seriesValue(store, p.channelId) || []), ...data.tips.map((t) => t.text)].slice(-150); writeMap(TIPS_KEY, store);
        const [photos, cover] = await Promise.all([cleanPhotos(p.channelId, data.tips.length), nextUnhingedHook(p.channelId, true)]);
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            part: data.part, slides: unhingedClean.buildSlides(data, photos, cover),
        });
    }
    async function newUnhingedPhoto(p, slide) {
        if (isClean(p)) {
            const inUse = new Set(p.slides.map((s) => s.photo?.name).filter(Boolean));
            [slide.photo] = await cleanPhotos(p.channelId, 1, inUse);
            return;
        }
        const inUse = new Set(p.slides.map((s) => s.photo?.name || s.photo?.catId).filter(Boolean));
        for (let i = 0; i < 6; i++) {
            const [photo] = await unhingedPhotos(p.channelId, 1);
            if (!inUse.has(photo.name || photo.catId) || i === 5) { slide.photo = photo; return; }
        }
    }
    const unhingedPng = (slide, type = 'image/png') => unhingedTips.render(slide).then((canvas) => new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), type)));
    // "Couple story" (server/src/projects/dbt/couple_story.ts). Two formats:
    // "did": a list of things he does, on a theme that moves on with every post. The user's own
    //        notes (real things he does, one per line in the Batch form) are the list items, up to
    //        four per post and each once per account; the model fills in what is missing.
    // "app": a series, one feature of the app per post, parts counting up per account.
    // Hooks and lines of earlier posts go along so nothing repeats.
    const STORY_NOTES_KEY = 'story_moments', STORY_USED_KEY = 'story_moments_used', STORY_THEME_KEY = 'story_theme_next', STORY_FEATURE_KEY = 'story_feature_next', STORY_PART_KEY = 'story_part', STORY_HOOKS_KEY = 'story_hooks', STORY_LINES_KEY = 'story_lines';
    const storyNotes = () => { try { return (localStorage.getItem(STORY_NOTES_KEY) || '').split('\n').map((l) => l.trim()).filter((l) => l.length >= 8); } catch { return []; } };
    const storyNotesLeft = (channelId) => { const used = new Set(readMap(STORY_USED_KEY)[channelId] || []); return storyNotes().filter((n) => !used.has(n)); };
    // The least recently used photo of the kind a slide asks for, not yet on this post. The hook
    // has its own use log, so the first photo of a post goes through every couple photo in turn.
    // Couple photos come from storySlides.SET, the photos of the phone with the app from APP_SET.
    function pickStoryPhoto(channelId, lib, kind, taken) {
        const used = useLog()[channelId] || {};
        const set = kind === 'app' ? storySlides.APP_SET : storySlides.SET;
        const logSet = kind === 'hook' ? `${set}#hook` : set;
        const tiers = kind === 'app' ? [lib.apps] : storySlides.candidates(lib.photos, kind === 'hook' ? 'couple' : kind);
        // A post with more slides than photos repeats one rather than leaving a slide empty.
        for (const pool of [...tiers.map((t) => t.filter((n) => !taken.has(n))), ...tiers]) {
            if (!pool.length) continue;
            const [name] = shuffle(pool).sort((a, b) => (used[`${logSet}|${a}`] || 0) - (used[`${logSet}|${b}`] || 0));
            taken.add(name);
            markUsed(channelId, set, [name]);
            if (kind === 'hook') markUsed(channelId, logSet, [name]);
            return { set, name, ...(kind === 'app' ? {} : storySlides.freshCrop()) };
        }
        return null;
    }
    // Both folders, read fresh at the start of a batch so photos added since then are in the draw.
    async function storyLibrary(fresh = false) {
        if (fresh) [storySlides.SET, storySlides.APP_SET].forEach((set) => listCache.delete(set));
        const [photos, apps] = await Promise.all([folderImages(storySlides.SET).catch(() => []), folderImages(storySlides.APP_SET).catch(() => [])]);
        return { photos, apps: apps.filter((n) => storySlides.tagOf(n) === 'app') };
    }
    // The next value of a per-account counter; the first one starts at a random spot.
    function nextStoryIndex(key, channelId, start = () => Math.floor(Math.random() * 12)) {
        const map = readMap(key);
        const value = Number.isInteger(map[channelId]) ? map[channelId] : start();
        map[channelId] = value + 1; writeMap(key, map);
        return value;
    }
    async function generateStory(p, batchTopics) {
        const mode = FORMATS.find((f) => f.id === p.formatId)?.story || p.storyMode || 'did';
        if (mode === 'hack') return generateHack(p, batchTopics);
        if (mode === 'mood') return generateMood(p, batchTopics);
        if (mode === 'endodump') return generateDump(p, batchTopics);
        if (mode === 'cozylist') return generateCozy(p, batchTopics);
        if (mode === 'congrats') return generateCongrats(p, batchTopics);
        if (mode === 'explain') return generateExplain(p);
        const lib = await storyLibrary(!batchTopics.story);
        if (!lib.photos.length) throw new Error(`No photos in "${storySlides.SET}".`);
        if (!lib.apps.length) throw new Error(`No app photo in "${storySlides.APP_SET}" (a file named app_...).`);
        batchTopics.story ||= {};
        const batch = (batchTopics.story[p.channelId] ||= { notes: [], hooks: [], lines: [] });
        const notes = mode !== 'app' ? storyNotesLeft(p.channelId).filter((n) => !batch.notes.includes(n)).slice(0, 4) : [];
        batch.notes.push(...notes);
        // Counters move on the moment they are read, so two workers never get the same theme or part.
        const themeIndex = mode !== 'app' ? nextStoryIndex(STORY_THEME_KEY, p.channelId) : 0;
        const featureIndex = mode === 'app' ? nextStoryIndex(STORY_FEATURE_KEY, p.channelId, () => 0) : 0;
        const part = mode === 'app' ? nextStoryIndex(STORY_PART_KEY, p.channelId, () => 1) : 1;
        const previousHooks = [...new Set([...(readMap(STORY_HOOKS_KEY)[p.channelId] || []), ...batch.hooks])].slice(-60);
        const previousLines = [...new Set([...(readMap(STORY_LINES_KEY)[p.channelId] || []), ...batch.lines])].slice(-120);
        let data;
        try {
            data = await api('/generate-ss-slideshow', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ format: 'story', mode, model: BATCH_MODEL, language: p.language, notes, themeIndex, featureIndex, part, previousHooks, previousLines }),
            });
        } catch (error) { batch.notes = batch.notes.filter((n) => !notes.includes(n)); throw error; }
        if (!data.hook || !Array.isArray(data.slides) || data.slides.length < 4 || !data.app) throw new Error('The generator returned no story.');
        // The app line of a "did" post is the same fact every time, so it is not a line to avoid.
        const lines = data.slides.map((x) => x.text).slice(0, mode === 'did' ? -1 : undefined);
        batch.hooks.push(data.hook); batch.lines.push(...lines);
        const hooks = readMap(STORY_HOOKS_KEY); hooks[p.channelId] = [...(hooks[p.channelId] || []), data.hook].slice(-60); writeMap(STORY_HOOKS_KEY, hooks);
        const all = readMap(STORY_LINES_KEY); all[p.channelId] = [...(all[p.channelId] || []), ...lines].slice(-120); writeMap(STORY_LINES_KEY, all);
        if (notes.length) { const used = readMap(STORY_USED_KEY); used[p.channelId] = [...(used[p.channelId] || []), ...notes].slice(-300); writeMap(STORY_USED_KEY, used); syncStoryNotes(); }
        const taken = new Set();
        const photos = ['hook', ...data.slides.map((x) => x.photo), 'app'].map((kind) => pickStoryPhoto(p.channelId, lib, kind, taken));
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            storyMode: mode, part: mode === 'app' ? data.part : undefined,
            storySource: mode === 'app' ? { feature: data.feature || '' } : { theme: data.theme || '', notes },
            slides: storySlides.buildSlides(data, photos),
        });
    }
    // "Weird hacks from my therapist" (server/src/projects/dbt/weird_hacks.ts): hook, five hacks, the
    // app as hack 6, on the couple story renderer. Hook photos from HACK_HOOK_SET, every other photo
    // from HACK_SET and its subfolders; a hack may ask for a subfolder by name ("sunset").
    // A dark layer over the photos of slides 2 to 7 keeps the white text readable; how dark is set
    // in the review (Photos) and kept as the default for new posts.
    const HACK_TOPIC_KEY = 'hack_topic_next', HACK_LINES_KEY = 'hack_lines', HACK_DIM_KEY = 'hack_dim';
    // The old look keeps its own dark layer value and starts without one: its photos are made for
    // the slide, in evening light, and the old posts had no layer.
    const hackDimKey = (look) => (look === 'old' ? 'hack_dim_old' : HACK_DIM_KEY);
    const hackDim = (look) => { const fallback = look === 'old' ? 0 : 0.35; try { const v = localStorage.getItem(hackDimKey(look)); return v === null || !Number.isFinite(Number(v)) ? fallback : Math.max(0, Math.min(0.9, Number(v))); } catch { return fallback; } };
    // Measured on ten photos (2026-12-16): $0.044 to $0.062 each, the image plus the model's thinking.
    const HACK_PHOTO_PRICE = 0.05;
    // One generated photo per scene ({ scene, shot, slide }); a failed one comes back as { error }.
    async function makeHackPhotos(p, scenes) {
        const data = await api('/generate-hack-photos', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ itemId: `hack-${p.id}`, scenes }),
        });
        listCache.delete(storySlides.HACK_GEN_SET);
        // Made for this slide, so it is shown whole: no zoom and no shifted crop.
        return (data.photos || []).map((x) => (x?.name ? { set: x.set, name: x.name, zoom: 1, fx: 0.5, fy: 0.5 } : null));
    }
    async function hackLibrary(fresh = false) {
        const root = storySlides.HACK_SET, hook = storySlides.HACK_HOOK_SET, cta = storySlides.HACK_CTA_SET;
        const subs = ((await api('/image-library')).sets || []).map((s) => String(s.id).replace(/\\/g, '/')).filter((id) => id.startsWith(`${root}/`));
        if (fresh) [root, hook, cta, ...subs].forEach((set) => listCache.delete(set));
        const lists = await Promise.all([hook, cta, root, ...subs].map((set) => folderImages(set).catch(() => [])));
        const folders = [{ set: root, kind: 'any', names: lists[2] }, ...subs.map((set, i) => ({ set, kind: set.slice(root.length + 1), names: lists[i + 3] }))];
        // The app hack (last slide) takes its photo from the CTA folder; an empty one falls back to the slide photos.
        return { hooks: lists[0], ctas: lists[1], folders: folders.filter((f) => f.names.length) };
    }
    // The least recently used photo of a folder for this account that is not on the post yet.
    function pickHackPhoto(channelId, set, names, taken) {
        const used = useLog()[channelId] || {};
        const free = names.filter((n) => !taken.has(`${set}|${n}`));
        const [name] = shuffle(free.length ? free : names).sort((a, b) => (used[`${set}|${a}`] || 0) - (used[`${set}|${b}`] || 0));
        if (!name) return null;
        taken.add(`${set}|${name}`); markUsed(channelId, set, [name]);
        return { set, name, ...storySlides.freshCrop() };
    }
    async function generateHack(p, batchTopics) {
        const format = FORMATS.find((f) => f.id === p.formatId);
        const look = format?.look || '', mirror = format?.hook === 'mirror';
        const fresh = !batchTopics.hack;
        const lib = await hackLibrary(fresh);
        // The mirror hook takes its photo from its own folder of mirror selfies.
        const hookSet = mirror ? storySlides.HACK_MIRROR_SET : storySlides.HACK_HOOK_SET;
        if (mirror && fresh) listCache.delete(hookSet);
        const hookNames = mirror ? await folderImages(hookSet).catch(() => []) : lib.hooks;
        if (!hookNames.length) throw new Error(`No hook photos in "${hookSet}".`);
        if (!lib.folders.length) throw new Error(`No slide photos in "${storySlides.HACK_SET}".`);
        const batch = (batchTopics.hack ||= { lines: [] });
        // The counter moves on the moment it is read, so two workers never get the same topic.
        const topicIndex = nextStoryIndex(HACK_TOPIC_KEY, p.channelId, () => Math.floor(Math.random() * 20));
        const previousLines = [...new Set([...(readMap(HACK_LINES_KEY)[p.channelId] || []), ...batch.lines])].slice(-90);
        const data = await api('/generate-ss-slideshow', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ format: 'weird_hacks', look, hook: mirror ? 'mirror' : undefined, model: BATCH_MODEL, topicIndex, photos: lib.folders.map((f) => f.kind).filter((k) => k !== 'any'), previousLines }),
        });
        if (!data.hook || !Array.isArray(data.slides) || data.slides.length !== 5 || !data.app) throw new Error('The generator returned no hacks.');
        // (A server that still runs older code answers with the one-sentence hook.)
        if (mirror && data.hookStyle !== 'mirror') throw new Error('The server does not know the mirror hook yet. Restart the API server and try again.');
        // The bonus line goes into the history too, so its wording does not come back either.
        const titles = [...data.slides.map((x) => x.title || x.text), String(data.app || '').split('\n')[0]].filter(Boolean);
        batch.lines.push(...titles);
        const all = readMap(HACK_LINES_KEY); all[p.channelId] = [...(all[p.channelId] || []), ...titles].slice(-90); writeMap(HACK_LINES_KEY, all);
        const taken = new Set();
        // The subfolder a hack asks for while it has an unused photo, otherwise the main folder.
        const slidePhoto = (kind) => {
            const folder = lib.folders.find((f) => f.kind === kind && f.names.some((n) => !taken.has(`${f.set}|${n}`))) || lib.folders.find((f) => f.kind === 'any') || lib.folders[0];
            return pickHackPhoto(p.channelId, folder.set, folder.names, taken);
        };
        // Old look: a photo made for each hack. A hack whose photo fails keeps a folder photo, and the post says so.
        let made = [];
        if (look === 'old') {
            try { made = await makeHackPhotos(p, data.slides.map((x, i) => ({ scene: x.scene || '', shot: x.shot || 'object', slide: i + 2 }))); }
            catch (error) { p.warning = `The hack photos could not be made (${error.message}), so the slides have folder photos.`; }
            const missing = data.slides.length - made.filter(Boolean).length;
            if (made.length && missing) p.warning = `${missing} of ${data.slides.length} hack photos could not be made; those slides have folder photos. "Make a new photo" in the review tries again.`;
        }
        const hookPhoto = pickHackPhoto(p.channelId, hookSet, hookNames, taken);
        if (mirror && hookPhoto) Object.assign(hookPhoto, storySlides.MIRROR_CROP);
        const photos = [hookPhoto, ...data.slides.map((x, i) => made[i] || slidePhoto(x.photo)),
            lib.ctas.length ? pickHackPhoto(p.channelId, storySlides.HACK_CTA_SET, lib.ctas, taken) : slidePhoto('any')];
        if (!lib.ctas.length) p.warning = `The folder "${storySlides.HACK_CTA_SET}" is empty, so the app hack has a normal slide photo. Add photos there.`;
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            // hookShape: which hook wording this post got, so the wordings can be compared by plays later.
            storyMode: 'hack', hackLook: look, hackHook: mirror ? 'mirror' : '', storySource: { topic: data.topic || '', ...(data.hookShape ? { hookShape: data.hookShape } : {}) }, dim: hackDim(look),
            slides: storySlides.buildHackSlides(data, photos, hackDim(look), look),
        });
    }
    // Mood chart proof (server/src/projects/dbt/mood_proof.ts, client/story-slides.js look 'mood'):
    // hook photo from the mirror selfies, tip photos from the weird hacks folders (least used first),
    // the chart and the checklist are drawn on cream and have no photo. The moves already posted on
    // this account go back to the server, so they do not repeat.
    const MOOD_MOVES_KEY = 'mood_moves', MOOD_DIM_KEY = 'mood_dim';
    const moodDim = () => { try { const v = localStorage.getItem(MOOD_DIM_KEY); return v === null || !Number.isFinite(Number(v)) ? 0.45 : Math.max(0, Math.min(0.9, Number(v))); } catch { return 0.45; } };
    async function generateMood(p, batchTopics) {
        const fresh = !batchTopics.mood;
        const lib = await hackLibrary(fresh);
        const hookSet = storySlides.HACK_MIRROR_SET;
        if (fresh) listCache.delete(hookSet);
        const hookNames = await folderImages(hookSet).catch(() => []);
        if (!hookNames.length) throw new Error(`No mirror selfies in "${hookSet}".`);
        if (!lib.folders.length) throw new Error(`No slide photos in "${storySlides.HACK_SET}".`);
        const batch = (batchTopics.mood ||= { moves: [] });
        const previousMoves = [...new Set([...(readMap(MOOD_MOVES_KEY)[p.channelId] || []), ...batch.moves])].slice(-60);
        const data = await api('/generate-ss-slideshow', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ format: 'mood_proof', model: BATCH_MODEL, previousMoves }),
        });
        if (!data.hook || !data.chart || !Array.isArray(data.slides) || data.slides.length < 2 || data.slides.length > 4 || !data.plan) throw new Error('The generator returned no mood post. Restart the API server if it runs older code.');
        const moves = data.slides.map((x) => x.head).filter(Boolean);
        batch.moves.push(...moves);
        const all = readMap(MOOD_MOVES_KEY); all[p.channelId] = [...(all[p.channelId] || []), ...moves].slice(-60); writeMap(MOOD_MOVES_KEY, all);
        const taken = new Set();
        const any = lib.folders.find((f) => f.kind === 'any') || lib.folders[0];
        // Mirror hooks take a mirror selfie; the 'photo' and 'tt' hooks of the drawn-card kinds a folder photo.
        const mirrorHook = (data.hookLook || 'mirror') === 'mirror';
        const hookPhoto = data.layout === 'chart-hook' ? null : mirrorHook ? pickHackPhoto(p.channelId, hookSet, hookNames, taken) : pickHackPhoto(p.channelId, any.set, any.names, taken);
        if (hookPhoto && mirrorHook) Object.assign(hookPhoto, storySlides.MIRROR_CROP);
        const photos = [hookPhoto, ...data.slides.map(() => pickHackPhoto(p.channelId, any.set, any.names, taken))];
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            storyMode: 'mood', storySource: { angle: data.angle || '', kind: data.kind || 'mood', hook: data.hookId || '' }, dim: moodDim(),
            slides: storySlides.buildMoodSlides(data, photos, moodDim()),
        });
    }
    // "congrats, a bpd girl loves you" (server/src/projects/dbt/congrats.ts, client/congrats-slides.js): 20 topics take turns
    // on every account. The server gets the names of photos this account has not used and writes the prizes about the ones it
    // picks, so every post has its own six photos. The prizes already posted go back too, so none repeats.
    const CONGRATS_TOPIC_KEY = 'congrats_topic_next', CONGRATS_PRIZES_KEY = 'congrats_prizes';
    async function generateCongrats(p, batchTopics) {
        const set = congratsSlides.SET;
        if (!batchTopics.congrats) listCache.delete(set);
        const batch = (batchTopics.congrats ||= { photos: new Set(), prizes: [] });
        const all = await folderImages(set).catch(() => []);
        if (all.length < 30) throw new Error(`Too few photos in "${set}".`);
        // Least used on this account first, then least used on any account. Another post of this batch may be choosing
        // at the same time, so the photos offered here are held back until the answer is in.
        const log = useLog(), own = log[p.channelId] || {};
        const anywhere = (n) => Object.values(log).filter((x) => x?.[`${set}|${n}`]).length;
        const free = all.filter((n) => !batch.photos.has(n));
        const ranked = shuffle(free.length >= 60 ? free : all).map((n) => ({ n, used: own[`${set}|${n}`] || 0, other: anywhere(n) }))
            .sort((a, b) => a.used - b.used || a.other - b.other).map((x) => x.n);
        // The app slide needs a photo with room for its card, and there are few of those: always some in the offer.
        const roomy = ranked.filter(congratsSlides.roomy).slice(0, 18);
        const offer = shuffle([...roomy, ...ranked.filter((n) => !roomy.includes(n)).slice(0, 100)]);
        offer.forEach((n) => batch.photos.add(n));
        let data;
        try {
            const topicIndex = nextStoryIndex(CONGRATS_TOPIC_KEY, p.channelId, () => Math.floor(Math.random() * 10));
            const previousPrizes = [...new Set([...(readMap(CONGRATS_PRIZES_KEY)[p.channelId] || []), ...batch.prizes])].slice(-100);
            data = await api('/generate-ss-slideshow', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ format: 'congrats', model: BATCH_MODEL, topicIndex, photos: offer, previousPrizes }),
            });
            if (!data.cover || !Array.isArray(data.prizes) || data.prizes.length !== 5) throw new Error('The generator returned no congrats post. Restart the API server if it runs older code.');
        } catch (error) { offer.forEach((n) => batch.photos.delete(n)); throw error; }
        const chosen = [data.cover.photo, ...data.prizes.map((x) => x.photo)];
        offer.forEach((n) => { if (!chosen.includes(n)) batch.photos.delete(n); });
        markUsed(p.channelId, set, chosen);
        batch.prizes.push(...data.prizeNames);
        const map = readMap(CONGRATS_PRIZES_KEY); map[p.channelId] = [...(map[p.channelId] || []), ...data.prizeNames].slice(-100); writeMap(CONGRATS_PRIZES_KEY, map);
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            storyMode: 'congrats', storySource: { topic: data.topic || '' }, slides: congratsSlides.build(data),
        });
    }
    // "how to explain bpd to your dad": the server takes the next topic of its fixed order, with its text and its six photos.
    async function generateExplain(p) {
        const data = await api('/generate-ss-slideshow', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ format: 'explain_bpd', model: BATCH_MODEL }),
        });
        if (!data.text?.feel || data.photos?.length !== 6) throw new Error('The generator returned no post of this format. Restart the API server if it runs older code.');
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            storyMode: 'explain', storySource: { topic: data.topic, number: data.number, of: data.of, round: data.round }, slides: explainSlides.build(data),
        });
    }
    // Endumi Foto-Dump (server/src/projects/endo/endo_dump.ts, story-slides.js look 'endodump'): the hook photo from
    // the hook folder (a couple photo for the partner post), the photos after it from the hand-picked photo dump,
    // least used first. The points already posted on this account go back to the server, so they do not repeat.
    // Cozy list: what each account posted (families, themes, titles, items, girls, captions), so the next post differs.
    const COZY_KEY = 'cozy_list_history';
    const COZY_PRICE = 0.26;
    // Draws slides on the server, four at a time (one request each, so no request runs into the server's 255 s limit).
    async function drawCozySlides(p, indexes) {
        const out = {};
        let next = 0;
        await Promise.all(Array.from({ length: Math.min(4, indexes.length) }, async () => {
            while (next < indexes.length) {
                const i = indexes[next++], slide = p.slides[i];
                try {
                    const data = await api('/generate-cozy-slides', {
                        method: 'POST', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ itemId: `cozy-${p.id}`, theme: slide.spec.theme, slides: [{ index: i, spec: slide.spec }] }),
                    });
                    const x = data.photos?.[0];
                    out[i] = x?.name ? { photo: { set: x.set, name: x.name, zoom: 1, fx: 0.5, fy: 0.5 }, problems: x.problems || [] } : { error: x?.error || 'no picture' };
                } catch (error) { out[i] = { error: error.message }; }
            }
        }));
        listCache.delete(storySlides.COZY_GEN_SET);
        indexes.forEach((i) => { const r = out[i] || {}; const s = p.slides[i]; if (r.photo) { s.photo = r.photo; s.problems = r.problems; delete s.error; } else s.error = r.error; });
        return indexes.filter((i) => out[i]?.photo).length;
    }
    async function generateCozy(p, batchTopics) {
        const batch = (batchTopics.cozylist ||= { families: [], themes: [], titles: [], items: [], girls: [], descriptions: [] });
        const saved = readMap(COZY_KEY)[p.channelId] || {};
        const previous = {};
        for (const k of ['families', 'themes', 'titles', 'items', 'girls', 'descriptions']) previous[k] = [...(saved[k] || []), ...batch[k]].slice(-120);
        const data = await api('/generate-cozy-list', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: BATCH_MODEL, previous }),
        });
        if (!Array.isArray(data.slides) || data.slides.length < 6) throw new Error('The generator returned no Cozy list post. Restart the API server if it runs older code.');
        const add = { families: [data.family], themes: [data.theme], titles: [data.title], items: data.items || [], girls: [data.girl], descriptions: [data.description] };
        const all = readMap(COZY_KEY), mine = all[p.channelId] || {};
        for (const k of Object.keys(add)) { batch[k].push(...add[k]); mine[k] = [...(mine[k] || []), ...add[k]].slice(-120); }
        all[p.channelId] = mine; writeMap(COZY_KEY, all);
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            storyMode: 'cozylist', storySource: { family: data.family || '', theme: data.theme || '' },
            slides: storySlides.buildCozySlides(data),
        });
        const drawn = await drawCozySlides(p, p.slides.map((_, i) => i));
        if (!drawn) throw new Error(`No slide was drawn: ${p.slides[0]?.error || 'image model failed'}`);
    }
    const DUMP_MOVES_KEY = 'endo_dump_moves';
    async function generateDump(p, batchTopics) {
        const fresh = !batchTopics.endodump;
        const sets = [storySlides.DUMP_HOOK_SET, storySlides.DUMP_COUPLE_SET, storySlides.DUMP_PHOTO_SET, storySlides.DUMP_REAL_SET];
        if (fresh) sets.forEach((set) => listCache.delete(set));
        const [faces, couples, dump, real] = await Promise.all(sets.map((set) => folderImages(set).catch(() => [])));
        // Once photos of the real person are in the "real" folder, every non-couple hook takes one of them.
        const hooks = real.length ? real : faces, hookFolder = real.length ? storySlides.DUMP_REAL_SET : storySlides.DUMP_HOOK_SET;
        if (!dump.length) throw new Error(`No photos in "${storySlides.DUMP_PHOTO_SET}".`);
        const batch = (batchTopics.endodump ||= { moves: [] });
        const previousMoves = [...new Set([...(readMap(DUMP_MOVES_KEY)[p.channelId] || []), ...batch.moves])].slice(-60);
        const data = await api('/generate-ss-slideshow', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ format: 'endo_dump', model: BATCH_MODEL, previousMoves }),
        });
        if (!Array.isArray(data.slides) || data.slides.length < 3 || data.slides.length > 4 || data.slides[1]?.role !== 'card') throw new Error('The generator returned no Foto-Dump post. Restart the API server if it runs older code.');
        const moves = Array.isArray(data.moves) ? data.moves.filter(Boolean) : [];
        batch.moves.push(...moves);
        const all = readMap(DUMP_MOVES_KEY); all[p.channelId] = [...(all[p.channelId] || []), ...moves].slice(-60); writeMap(DUMP_MOVES_KEY, all);
        const taken = new Set();
        const hookSet = data.hookPhoto === 'couple' && couples.length ? storySlides.DUMP_COUPLE_SET : hookFolder;
        const hookNames = hookSet === storySlides.DUMP_COUPLE_SET ? couples : hooks;
        const photos = data.slides.map((x) => (x.role === 'notes' ? null
            : x.role === 'hook' ? (hookNames.length ? pickHackPhoto(p.channelId, hookSet, hookNames, taken) : null)
                : pickHackPhoto(p.channelId, storySlides.DUMP_PHOTO_SET, dump, taken)));
        Object.assign(p, {
            title: data.title || '', description: data.description || '', hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
            storyMode: 'endodump', storySource: { family: data.family || '', hook: data.hookId || '' },
            slides: storySlides.buildDumpSlides(data, photos),
        });
    }
    // Any photo of the format's folders for the slide on screen: a folder list and its thumbnails.
    function storyPhotoPicker(p, slide, locked) {
        const wrap = el('div', { className: 'batch-hook-picker' });
        const select = el('select', { className: 'select-input' });
        const grid = el('div', { className: 'ss-library-grid batch-hook-grid' });
        async function fill() {
            const set = select.value, names = await folderImages(set);
            grid.replaceChildren(...names.map((name) => {
                const button = el('button', { type: 'button', className: `ss-library-thumb-wrap${slide.photo?.set === set && slide.photo?.name === name ? ' is-selected' : ''}`, title: 'Use this photo on this slide' });
                button.disabled = locked;
                button.append(el('img', { className: 'ss-library-thumb', loading: 'lazy', src: ssLibraryFileUrl(set, name), alt: `Photo ${name}` }));
                button.addEventListener('click', () => {
                    // (A mirror hook keeps the top of the selfie in the frame, where its big words go.)
                    // (A congrats slide works out its own crop from where the face is.)
                    if (['congrats', 'explain'].includes(p.storyMode)) { slide.photo = { set, name }; delete slide.offsets; }
                    else slide.photo = { set, name, ...(storySlides.isMirrorHook(slide) ? storySlides.MIRROR_CROP : storySlides.freshCrop()) };
                    markUsed(p.channelId, set, [name]);
                    save(); renderStage(); ensurePreviews(p, currentSlide);
                    grid.querySelectorAll('.is-selected').forEach((b) => b.classList.remove('is-selected'));
                    button.classList.add('is-selected');
                });
                return button;
            }));
            if (!names.length) grid.append(el('p', { className: 'batch-hint', textContent: 'No photos in this folder.' }));
        }
        const folders = p.storyMode === 'congrats'
            ? Promise.resolve([congratsSlides.SET])
            : p.storyMode === 'explain'
            ? Promise.resolve([`${explainSlides.ROOT}/${p.storySource?.topic}`, congratsSlides.SET])
            : p.storyMode === 'endodump'
            ? Promise.resolve([storySlides.DUMP_PHOTO_SET, storySlides.DUMP_HOOK_SET, storySlides.DUMP_COUPLE_SET, storySlides.DUMP_REAL_SET])
            : p.storyMode === 'mood'
            ? hackLibrary().then((lib) => [storySlides.HACK_MIRROR_SET, ...lib.folders.map((f) => f.set)])
            : p.storyMode === 'hack'
            // (The folder of generated photos exists once an old-look post was made.)
            ? hackLibrary().then((lib) => [...(p.hackHook === 'mirror' ? [storySlides.HACK_MIRROR_SET] : []), storySlides.HACK_HOOK_SET, storySlides.HACK_CTA_SET, ...lib.folders.map((f) => f.set), ...(p.hackLook === 'old' ? [storySlides.HACK_GEN_SET] : [])])
            : Promise.resolve([storySlides.SET, storySlides.APP_SET]);
        folders.then((ids) => {
            select.append(...ids.map((id) => new Option(id.split('/').slice(-2).join(' / '), id)));
            select.value = ids.includes(slide.photo?.set) ? slide.photo.set : ids[0] || '';
            if (select.value) return fill();
        }).catch(() => grid.append(el('p', { className: 'batch-hint', textContent: 'The photo folders could not load.' })));
        select.disabled = locked;
        select.addEventListener('change', () => fill().catch(() => {}));
        wrap.append(el('label', { className: 'batch-field' }, [el('span', { textContent: 'Pick a photo from' }), select]), grid);
        return wrap;
    }
    // How dark the layer over the photo is. "All" moves every slide but the hook and becomes the
    // default for new weird hack posts; without it only the slide on screen changes.
    function storyDimControl(p, slide, locked) {
        // One value for the whole post (the user, 2026-11-11): moving it changes every photo but the hook at once.
        const current = Number(p.dim ?? p.slides.find((x) => x.role !== 'hook')?.dim) || 0;
        const range = el('input', { type: 'range', min: '0', max: '90', step: '5', value: String(Math.round(current * 100)) });
        const value = el('span', { className: 'batch-range-value', textContent: `${range.value}%` });
        let timer = null;
        const apply = () => {
            const dim = Number(range.value) / 100;
            value.textContent = `${range.value}%`;
            p.slides.forEach((x) => { if (x.role !== 'hook') x.dim = dim; });
            p.dim = dim;
            renderStage();
            // The small previews of all slides follow while the slider moves.
            clearTimeout(timer);
            timer = setTimeout(async () => { for (let i = 0; i < p.slides.length; i++) if (p.slides[i].role !== 'hook') await ensurePreviews(p, i); }, 120);
        };
        range.addEventListener('input', apply);
        range.addEventListener('change', () => {
            apply(); save();
            if (p.storyMode === 'hack') { try { localStorage.setItem(hackDimKey(p.hackLook), String(Number(range.value) / 100)); } catch { /* storage blocked */ } }
            if (p.storyMode === 'mood') { try { localStorage.setItem(MOOD_DIM_KEY, String(Number(range.value) / 100)); } catch { /* storage blocked */ } }
        });
        range.disabled = locked;
        return el('div', {}, [
            el('label', { className: 'batch-field batch-range' }, [el('span', { textContent: 'Dark layer over all photos after the hook' }), el('div', {}, [range, value])]),
        ]);
    }
    async function newStoryPhoto(p, slide) {
        if (p.storyMode === 'congrats') {
            const set = congratsSlides.SET;
            // The app slide keeps to photos with room for its card.
            const names = (await folderImages(set)).filter((n) => slide.role !== 'cta' || congratsSlides.roomy(n));
            const photo = pickHackPhoto(p.channelId, set, names, new Set(p.slides.map((x) => (x.photo ? `${x.photo.set}|${x.photo.name}` : ''))));
            if (!photo) throw new Error(`"${set}" has no photo`);
            slide.photo = { set, name: photo.name };
            delete slide.offsets;
            return;
        }
        if (p.storyMode === 'explain') {
            // Another photo of this topic, from any slide of it that is not in the post yet.
            const set = `${explainSlides.ROOT}/${p.storySource?.topic}`, names = await folderImages(set);
            const taken = new Set(p.slides.map((x) => (x.photo ? `${x.photo.set}|${x.photo.name}` : '')));
            if (!names.some((n) => !taken.has(`${set}|${n}`))) throw new Error('every photo of this topic is in the post, pick one from the list below');
            slide.photo = { set, name: pickHackPhoto(p.channelId, set, names, taken).name };
            delete slide.offsets;
            return;
        }
        if (p.storyMode === 'endodump') {
            if (slide.role === 'notes') throw new Error('this slide has no photo');
            const set = slide.photo?.set || (slide.role === 'hook' ? storySlides.DUMP_HOOK_SET : storySlides.DUMP_PHOTO_SET);
            const photo = pickHackPhoto(p.channelId, set, await folderImages(set), new Set(p.slides.map((x) => (x.photo ? `${x.photo.set}|${x.photo.name}` : ''))));
            if (!photo) throw new Error(`"${set}" has no photo`);
            slide.photo = photo;
            return;
        }
        if (p.storyMode === 'mood') {
            if (slide.role === 'chart' || slide.role === 'plan') throw new Error('this slide has no photo');
            const mirror = slide.role === 'hook' && (slide.hookLook || 'mirror') === 'mirror';
            const set = slide.photo?.set || (mirror ? storySlides.HACK_MIRROR_SET : storySlides.HACK_SET);
            const photo = pickHackPhoto(p.channelId, set, await folderImages(set), new Set(p.slides.map((x) => (x.photo ? `${x.photo.set}|${x.photo.name}` : ''))));
            if (!photo) throw new Error(`"${set}" has no photo`);
            slide.photo = mirror ? { ...photo, ...storySlides.MIRROR_CROP } : photo;
            return;
        }
        if (p.storyMode === 'hack') {
            // (A generated photo belongs to one hack, so "New photo" on it goes back to the folder photos.)
            const own = slide.photo?.set === storySlides.HACK_GEN_SET ? '' : slide.photo?.set;
            const set = own || (slide.role === 'hook' ? storySlides.HACK_HOOK_SET : slide.role === 'cta' ? storySlides.HACK_CTA_SET : storySlides.HACK_SET);
            const photo = pickHackPhoto(p.channelId, set, await folderImages(set), new Set(p.slides.map((x) => (x.photo ? `${x.photo.set}|${x.photo.name}` : ''))));
            if (!photo) throw new Error(`"${set}" has no photo`);
            slide.photo = storySlides.isMirrorHook(slide) ? { ...photo, ...storySlides.MIRROR_CROP } : photo;
            return;
        }
        const lib = await storyLibrary();
        const taken = new Set(p.slides.map((x) => x.photo?.name).filter(Boolean));
        const kind = slide.role === 'hook' ? 'hook' : slide.role === 'cta' ? 'app' : slide.wish || 'couple';
        const photo = pickStoryPhoto(p.channelId, lib, kind, taken);
        if (!photo) throw new Error(`"${kind === 'app' ? storySlides.APP_SET : storySlides.SET}" has no fitting photo`);
        slide.photo = photo;
    }
    // The line under the notes field: how many of the user's real items are still unused.
    function syncStoryNotes() {
        const field = $('story-field'); if (!field) return;
        const show = selectedFormats().some((f) => f.story === 'did' || f.story === 'year');
        field.hidden = !show;
        if (!show) return;
        const left = storyNotesLeft($('account').value).length, all = storyNotes().length;
        $('story-status').textContent = all
            ? `${left} of ${all} not posted yet on this account. A post takes up to 4 and builds them in.`
            : 'Nothing here yet: the model fills in small details of the waiting. Real ones make true posts.';
    }
    const storyPng = (slide, type = 'image/png') => storySlides.render(slide).then((canvas) => new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), type)));
    const cardsPng = (slide, type = 'image/png') => explainCards.render(slide).then((canvas) => new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), type)));

    // Group Chat and Quiz videos: the same endpoints as their own tabs. The worker is free again
    // once the render is queued; pollVideos follows the server's render queue.
    const videoSrc = (p, download = false) => {
        const key = (localStorage.getItem('TIKTOK_API_KEY') || localStorage.getItem('TIKTOK_API_PASSWORD') || '').trim();
        return `${API_BASE}/${p.video.type}/video?id=${encodeURIComponent(p.video.id)}${key ? `&key=${encodeURIComponent(key)}` : ''}${download ? '&download=1' : ''}`;
    };
    const jsonPost = (route, body) => api(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    async function generateVideo(p, batchTopics) {
        const type = FORMATS.find((f) => f.id === p.formatId)?.video;
        if (type === 'groupchat') {
            // A topic already in this batch is drawn once more.
            let topic = null;
            for (let i = 0; i < 3 && (!topic || batchTopics.includes(topic.topic)); i++) topic = await jsonPost('/groupchat/topic', { kind: '', model: BATCH_MODEL });
            batchTopics.push(topic.topic);
            const script = await jsonPost('/groupchat/script', { topic: topic.topic, kind: topic.kind, notes: '', model: BATCH_MODEL });
            const { id } = await jsonPost('/groupchat/render', { script });
            Object.assign(p, { title: script.topic, description: script.caption || '', hashtags: (script.hashtags || []).map((h) => `#${String(h).replace(/^#/, '')}`) });
            p.video = { type, id, status: 'queued', progress: 'Waiting for the renderer…' };
        } else if (type === 'quiz') {
            const quiz = await jsonPost('/quiz/write', { angle: '', notes: '', model: BATCH_MODEL });
            const { id } = await jsonPost('/quiz/render', { quiz });
            Object.assign(p, { title: `${quiz.hook} · ${quiz.sub}`, description: quiz.caption || '', hashtags: (quiz.hashtags || []).map((h) => `#${String(h).replace(/^#/, '')}`) });
            p.video = { type, id, status: 'queued', progress: 'Waiting for the renderer…' };
        } else if (type === 'kitty') {
            // The last 4 topics of this browser and this batch's topics are skipped.
            batchTopics.kitty ||= [];
            const recent = [...readList(KITTY_TOPICS_KEY).slice(-4), ...batchTopics.kitty];
            const script = await jsonPost('/kitty/write', { cta: p.cta || 'native', recentTopics: recent, model: BATCH_MODEL });
            batchTopics.kitty.push(script.topic.lane);
            writeList(KITTY_TOPICS_KEY, [...readList(KITTY_TOPICS_KEY).filter((t) => t !== script.topic.lane), script.topic.lane], 10);
            const { id } = await jsonPost('/kitty/render', { script });
            Object.assign(p, { title: script.title, description: script.caption || '', hashtags: (script.hashtags || []).map((h) => `#${String(h).replace(/^#/, '')}`) });
            p.video = { type, id, status: 'queued', progress: 'Waiting for the renderer…' };
        } else throw new Error('Unknown video format.');
        pollVideos();
    }
    async function rerenderVideos(list) {
        let ok = 0;
        for (const p of list) {
            try {
                await api(`/${p.video.type}/jobs/${encodeURIComponent(p.video.id)}/rerender`, { method: 'POST' });
                Object.assign(p.video, { status: 'queued', progress: 'Waiting for the renderer…', ready: false, error: '' });
                ok++;
            } catch (error) { p.video.error = error.message; }
        }
        save(); renderAll();
        notify(ok ? `${ok} video${ok === 1 ? '' : 's'} rendering again, one at a time.` : 'Nothing could be rendered again.', ok ? 'success' : 'error');
        pollVideos();
    }
    const videoPending = (p) => p.kind === 'video' && p.video && !p.video.ready && p.video.status !== 'failed' && p.status !== 'failed';
    let videoTimer = null;
    async function pollVideos() {
        clearTimeout(videoTimer);
        const pending = posts.filter(videoPending);
        if (!pending.length) return;
        for (const type of new Set(pending.map((p) => p.video.type))) {
            try {
                const { jobs } = await api(`/${type}/jobs`);
                for (const p of pending.filter((q) => q.video.type === type)) {
                    const job = jobs.find((j) => j.id === p.video.id);
                    if (!job) { Object.assign(p.video, { status: 'failed', error: 'The render job is gone (server restarted?).' }); continue; }
                    Object.assign(p.video, { status: job.status, progress: job.progress, ready: Boolean(job.ready), seconds: job.seconds, error: job.error });
                }
            } catch { /* try again next round */ }
        }
        save(); renderQueue();
        if (pending.some((p) => p.id === currentId)) renderReview();
        if (posts.some(videoPending)) videoTimer = setTimeout(pollVideos, 5000);
    }

    // "Mixed" deals the three CTA modes out evenly and shuffles them, so a batch of 24 gets eight
    // of each in random order rather than whatever a coin flip per post happens to produce.
    const CTA_LABEL = { slide: 'app slide', native: 'native CTA', none: 'no CTA' };
    function ctaModes(count) {
        const choice = $('cta').value;
        if (choice !== 'mixed') return Array(count).fill(choice);
        // A random starting mode, so the leftover post of an uneven batch is not always the app slide.
        const start = Math.floor(Math.random() * 3);
        return shuffle(Array.from({ length: count }, (_, i) => ['slide', 'native', 'none'][(start + i) % 3]));
    }

    // The formats ticked in the setup row, in list order.
    const FORMAT_KEY = 'batch_format';
    const selectedFormats = () => FORMATS.filter((f) => $('format-menu')?.querySelector(`input[value="${f.id}"]`)?.checked);
    // Several formats share a batch evenly: each gets the same number of posts, the leftover
    // posts of an uneven batch go to different formats at random, and the order is shuffled so
    // the two workers never run a whole block of one format.
    function dealFormats(formats, count) {
        const extra = new Set(shuffle(formats).slice(0, count % formats.length));
        return shuffle(formats.flatMap((f) => Array(Math.floor(count / formats.length) + (extra.has(f) ? 1 : 0)).fill(f)));
    }

    async function startBatch() {
        if (running) return;
        const channelId = $('account').value, formats = selectedFormats();
        const count = Number($('count').value), language = $('language').value;
        if (!channelId) return notify('Pick an account first.', 'error');
        if (!formats.length) return notify('Tick at least one format.', 'error');
        running = true; syncControls();
        // Photos added since the last batch should be in the draw, without reloading the page:
        // the folder lists and the theme folders' sizes are read fresh for every run.
        if (formats.some((f) => f.kind === 'pack')) listCache.delete(starterPack.WOMEN_SET);
        [...(state.ssStepPhotoSets || []).map((s) => s.id), VENT.couples, VENT.solo].forEach((set) => listCache.delete(set));
        try {
            const sizes = new Map(((await api('/image-library')).sets || []).map((s) => [s.id, s.count]));
            (state.ssStepPhotoSets || []).forEach((s) => { if (sizes.has(s.id)) s.count = sizes.get(s.id); });
        } catch { /* keep the sizes from page load */ }
        const dealt = dealFormats(formats, count);
        // CTA modes are dealt over the posts that have the choice, so "Mixed" stays even there.
        const ctas = ctaModes(dealt.filter(hasCtaChoice).length);
        let ctaCursor = 0;
        const fresh = dealt.map((formatDef) => {
            const cta = hasCtaChoice(formatDef) ? ctas[ctaCursor++] : null;
            return {
                id: crypto.randomUUID(), kind: formatDef.kind, formatId: formatDef.id,
                ...(cta ? { cta } : {}),
                ...(formatDef.tab ? { memeTab: formatDef.tab } : {}),
                ...(formatDef.variant ? { variant: formatDef.variant } : {}),
                formatLabel: cta ? `${formatDef.label} · ${CTA_LABEL[cta]}` : formatDef.label,
                channelId, language, status: 'queued', createdAt: Date.now(), slides: [],
            };
        });
        // "Start at part": the unhinged posts of this batch get that part and the ones after it, in
        // list order. The counter is set to the last of them, so the next batch carries on from
        // there even when it was higher before. The field empties again: it is for one batch.
        const start = Math.round(Number($('part-start').value));
        const unhinged = fresh.filter((p) => p.kind === 'unhinged');
        if (!$('part-field').hidden && start >= 1 && start <= 999 && unhinged.length) {
            for (const series of SERIES) {
                const list = unhinged.filter((p) => seriesOf(p) === series);
                if (!list.length) continue;
                list.forEach((p, i) => { p.part = start + i; });
                const parts = readMap(partKey(series)); parts[seriesKey(channelId)] = start + list.length - 1; delete parts[channelId]; writeMap(partKey(series), parts);
            }
            $('part-start').value = ''; syncPartField();
        }
        const maxxing = fresh.filter((p) => p.kind === 'maxxing');
        if (!$('part-field').hidden && start >= 1 && start <= 999 && maxxing.length) {
            maxxing.forEach((p, i) => { p.part = start + i; });
            const parts = readMap(MAXXING_PART_KEY); parts[seriesKey(channelId)] = start + maxxing.length - 1; writeMap(MAXXING_PART_KEY, parts);
            $('part-start').value = ''; syncPartField();
        }
        const endoDeepPosts = fresh.filter((p) => p.kind === 'endodeep');
        if (start >= 1 && start <= 999 && endoDeepPosts.length) {
            endoDeepPosts.forEach((p, i) => { p.part = start + i; });
            const parts = readMap(ENDO_DEEP_PART_KEY); parts[seriesKey(channelId)] = start + endoDeepPosts.length - 1; writeMap(ENDO_DEEP_PART_KEY, parts);
            $('part-start').value = ''; syncPartField();
        }
        posts = [...posts, ...fresh]; save(); renderAll();
        await generatePosts(fresh);
        running = false; syncControls();
        const done = fresh.filter((p) => p.status === 'ready').length;
        notify(`${done} of ${count} posts ready to review.`, done ? 'success' : 'error');
        renderVentStock().catch(() => {});
        if (!currentId || !post(currentId)) openPost(fresh.find((p) => p.status === 'ready')?.id);
    }

    // Two at a time: fast enough for 10 posts, and each one still sees the texts and topics of the
    // posts finished before it, so the batch does not repeat itself.
    async function generatePosts(list) {
        const batchTexts = [], batchTopics = [];
        let cursor = 0;
        const worker = async () => {
            while (cursor < list.length) {
                const p = list[cursor++];
                p.status = 'generating'; delete p.error; save(); renderAll();
                try {
                    if (p.kind === 'ss') await generateSs(p, FORMATS.find((f) => f.id === p.formatId), p.language, batchTexts);
                    else if (p.kind === 'pack') await generatePack(p, batchTopics);
                    else if (p.kind === 'cards') await generateCards(p, batchTopics);
                    else if (p.kind === 'maxxing') await generateMaxxing(p, batchTopics);
                    else if (p.kind === 'endodeep') await generateEndoDeep(p, batchTopics);
                    else if (p.kind === 'unhinged') await generateUnhinged(p, batchTopics);
                    else if (p.kind === 'story') await generateStory(p, batchTopics);
                    else if (p.kind === 'video') await generateVideo(p, batchTopics);
                    else await generateMeme(p, p.language, batchTopics);
                    p.status = 'ready';
                } catch (error) {
                    p.status = 'failed';
                    // a fetch that never got an answer: the API server was down or restarting
                    p.error = /failed to fetch|networkerror|load failed/i.test(error?.message || '')
                        ? 'The API server did not answer (it restarted or is down). Try again once it is up.'
                        : error.message || 'Generation failed.';
                }
                save(); renderAll();
            }
        };
        await Promise.all([worker(), worker()]);
    }

    // A failed post is written again from scratch with its own format, account and language.
    async function retryFailed(list) {
        if (running || !list.length) return;
        running = true; syncControls();
        list.forEach((p) => { p.slides = []; delete p.video; p.status = 'queued'; });
        save(); renderAll();
        await generatePosts(list);
        running = false; syncControls();
        const done = list.filter((p) => p.status === 'ready').length;
        notify(`${done} of ${list.length} posts ready to review.`, done ? 'success' : 'error');
        if (list.some((p) => p.id === currentId)) openPost(currentId);
    }

    // ---- Rendering ----------------------------------------------------------------------------
    // Each post carries its own text style (font, colour, outline). The Slideshows tab keeps one
    // global style in its preview controls, which is what renderSsSlideToCanvas reads, so a
    // render swaps the post's style into those controls and puts the tab's own back afterwards.
    const SS_DEFAULT_STYLE = { fontFamily: 'TikTok Sans', textColor: '#ffffff', outlineEnabled: true };
    function currentTabStyle() {
        if (!state.textStyleCustomized) return { ...SS_DEFAULT_STYLE };
        const s = getTextOverlayStyleSettings();
        return { fontFamily: s.fontFamily, textColor: s.textColor, outlineEnabled: s.outlineEnabled };
    }
    const styleOf = (p) => ({ ...SS_DEFAULT_STYLE, ...(p.textStyle || {}) });
    const slideStyle = (p, slide) => ({ ...styleOf(p), ...(slide?.textColor ? { textColor: slide.textColor } : {}) });
    async function withTextStyle(style, task) {
        const font = elements.previewTextFontFamilySelect, color = elements.previewTextColorInput, outline = elements.previewTextOutlineToggle;
        const saved = { font: font?.value, color: color?.value, outline: outline?.checked };
        if (font) font.value = style.fontFamily;
        if (color) color.value = style.textColor;
        if (outline) outline.checked = style.outlineEnabled;
        try { return await task(); }
        finally {
            if (font) font.value = saved.font;
            if (color) color.value = saved.color;
            if (outline) outline.checked = saved.outline;
        }
    }
    async function renderSsSlide(p, slide, type = 'image/jpeg') {
        slide.image = slide.imageRef ? await imageData(slide.imageRef.set, slide.imageRef.name) : null;
        // Batch posts always carry their text on the image; the native-text option is for the
        // Slideshows tab's manual export.
        const toggle = elements.ssNativeTextToggle, wasNative = Boolean(toggle?.checked);
        if (toggle) toggle.checked = false;
        try {
            const canvas = document.createElement('canvas');
            await withTextStyle(styleOf(p), () => renderSsSlideToCanvas(slide, canvas));
            if (slide.overlay) canvas.getContext('2d').drawImage(await loadOverlay(slide.overlay), 0, 0, canvas.width, canvas.height);
            return type === 'image/png'
                ? await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png'))
                : canvas.toDataURL('image/jpeg', 0.82);
        } finally { if (toggle) toggle.checked = wasNative; delete slide.image; }
    }
    // Same metrics as syncSsPreviewMetrics, but from the post's style instead of the tab's.
    function styleOverlay(frame, overlay, style) {
        const ratio = (frame.getBoundingClientRect().width || 380) / 1080;
        if (applySsNativeOverlay(overlay, style, ratio)) return;
        const fontStack = `"${style.fontFamily}", ${style.fontFamily === 'TikTok Sans' ? 'Arial, sans-serif' : '"TikTok Sans", Arial, sans-serif'}`;
        overlay.style.fontSize = `${49 * ratio}px`;
        overlay.style.setProperty('--ss-text-color', style.textColor);
        overlay.style.setProperty('--ss-font-family', fontStack);
        overlay.style.setProperty('--ss-outline-width', style.outlineEnabled ? `${Math.max(6, 49 * 0.17) * ratio}px` : '0px');
        overlay.style.setProperty('--ss-outline-color', style.outlineEnabled ? 'rgba(0, 0, 0, 0.96)' : 'transparent');
        overlay.style.setProperty('--ss-shadow-blur', style.outlineEnabled ? `${49 * 0.08 * ratio}px` : '0px');
        overlay.style.setProperty('--ss-shadow-offset', style.outlineEnabled ? `${49 * 0.05 * ratio}px` : '0px');
    }
    async function renderPreview(p, index) {
        if (p.kind === 'ss') return renderSsSlide(p, p.slides[index]);
        if (p.kind === 'pack') return (await starterPack.render(p.slides[index])).toDataURL('image/jpeg', 0.85);
        if (p.kind === 'cards') return (await explainCards.render(p.slides[index])).toDataURL('image/jpeg', 0.85);
        if (p.kind === 'maxxing') return (await dbtMaxxing.render(p.slides[index])).toDataURL('image/jpeg', 0.85);
        if (p.kind === 'endodeep') return (await endoDeep.render(p.slides[index])).toDataURL('image/jpeg', 0.85);
        if (p.kind === 'unhinged') return (await unhingedTips.render(p.slides[index])).toDataURL('image/jpeg', 0.85);
        if (p.kind === 'story') return (await storySlides.render(p.slides[index])).toDataURL('image/jpeg', 0.85);
        const blob = await withEditor(p, async (editor) => { loadIntoEditor(editor, p); return editor.png(index); });
        return URL.createObjectURL(blob);
    }
    async function ensurePreviews(p, only = null) {
        const list = previews.get(p.id) || [];
        previews.set(p.id, list);
        const indices = only === null ? p.slides.map((_, i) => i).filter((i) => !list[i]) : [only];
        for (const i of indices) {
            if (list[i]?.startsWith('blob:')) URL.revokeObjectURL(list[i]);
            try { list[i] = await renderPreview(p, i); } catch (error) {
                list[i] = ''; console.error('[Batch] preview', error);
                if (p.kind === 'pack' && p.id === currentId) notify(`Slide ${i + 1} could not render: ${error.message}`, 'error');
            }
            if (p.id === currentId) renderStage();
        }
    }

    // ---- Review -------------------------------------------------------------------------------
    function openPost(id) {
        if (id !== currentId) stopSound();
        currentId = id || null; currentSlide = 0;
        renderAll();
        const p = post(currentId);
        if (p?.slides?.length) ensurePreviews(p);
    }
    function step(delta) {
        const list = reviewable();
        if (!list.length) return;
        const at = list.findIndex((p) => p.id === currentId);
        openPost(list[(at + delta + list.length) % list.length].id);
    }
    function decide(status) {
        const p = post(currentId);
        // A downloaded post can be approved again to download it once more.
        if (!p || !['ready', 'approved', 'rejected', 'downloaded'].includes(p.status)) return;
        p.status = p.status === status ? 'ready' : status;
        save();
        // Move on to the next post still waiting for a decision.
        const next = reviewable().find((q) => q.status === 'ready' && q.id !== p.id);
        if (p.status !== 'ready' && next) openPost(next.id); else renderAll();
    }

    let rerenderTimer = null;
    function scheduleRerender(p, index) {
        clearTimeout(rerenderTimer);
        rerenderTimer = setTimeout(() => ensurePreviews(p, index), 350);
    }

    async function newImage() {
        const p = post(currentId); if (!p) return;
        const button = $('new-image'); button.disabled = true;
        try {
            if (p.kind === 'ss') {
                const slide = p.slides[currentSlide];
                const isHook = slide.ss.role === 'hook';
                // Healing posts keep each slide in its own category folder.
                const set = isHook ? (p.hookSet || state.ssHookSet) : p.healing ? slide.imageRef?.set : p.stepSet;
                const all = (await folderImages(set)).filter((name) => name !== slide.imageRef?.name);
                if (!all.length) throw new Error('No other photo in this folder.');
                // Never a photo another slide of this post already shows, unless the folder has
                // nothing else left.
                const onPost = new Set(p.slides.map((s) => s.imageRef?.set === set && s.imageRef.name).filter(Boolean));
                const unused = all.filter((name) => !onPost.has(name));
                const others = unused.length ? unused : all;
                // The hook takes the least used photo this account has not had in its last 40 posts.
                const name = isHook ? freshest(p.channelId, set, allowedHooks(p, set, others), 1)[0] : others[Math.floor(Math.random() * others.length)];
                slide.imageRef = { set, name };
                if (isHook) { markUsed(p.channelId, set, [name]); recordHook(p, set, name); }
                await refreshPostColor(p);
            }
            save(); await ensurePreviews(p, currentSlide);
        } catch (error) { notify(error.message, 'error'); }
        finally { button.disabled = false; }
    }

    // ---- Meme images ------------------------------------------------------------------------
    // The same three ways the Meme Slides tab offers: AI for the whole post, AI for one slide,
    // and picking from the library by hand. All of it runs on the headless editor.
    let memeLibrary = null;
    async function memeAssets() {
        memeLibrary ??= api('/meme-assets').then((data) => (data.cats || []).filter((cat) => typeof cat.src === 'string' && /^assets\/meme-slides\//.test(cat.src)))
            .catch((error) => { memeLibrary = null; throw error; });
        return memeLibrary;
    }
    async function arrangeMeme(p, only, button) {
        if (button) { button.disabled = true; button.textContent = 'Choosing images…'; }
        try {
            await withEditor(p, async (editor) => {
                loadIntoEditor(editor, p);
                const ok = await editor.autoArrange(only);
                if (!ok) throw new Error(editor.$('status').textContent || 'Image selection failed.');
                setScenes(p, editor.serialize().scenes);
            });
            delete p.warning; save();
            if (only === null) previews.set(p.id, []);
            renderReview(); await ensurePreviews(p, only);
        } catch (error) { notify(error.message, 'error'); renderReview(); }
    }
    const SLOT_LABEL = { left: 'Left', right: 'Right', accentLeft: 'Small left', accentRight: 'Small right' };
    function slotOf(image) {
        if (image.slot) return image.slot;
        return image.x < 540 ? 'left' : 'right';
    }
    async function placeMemeImage(p, index, asset, slot) {
        try {
            await withEditor(p, async (editor) => {
                loadIntoEditor(editor, p);
                await editor.loadImage(asset.src);
                const object = { ...editor.placement(asset, slot, index), ai: false };
                // One image per spot: picking a new one replaces whatever sat there.
                editor.scenes[index].images = editor.scenes[index].images.filter((o) => o.gauge || o.template || slotOf(o) !== slot);
                editor.scenes[index].images.push(object);
                setScenes(p, editor.serialize().scenes);
            });
            delete p.warning; save(); renderReview(); await ensurePreviews(p, index);
        } catch (error) { notify(error.message, 'error'); }
    }
    function removeMemeImage(p, index, id) {
        const scene = p.scenes?.[index];
        if (!scene) return;
        scene.images = scene.images.filter((o) => o.id !== id);
        p.scenesRev = (p.scenesRev || 0) + 1;
        save(); renderReview(); ensurePreviews(p, index);
    }
    function placedList(p, index, locked, placed = (p.scenes?.[index]?.images || []).filter((o) => !o.gauge && !o.template)) {
        if (!placed.length) return el('p', { className: 'batch-hint', textContent: 'No images yet. Let the AI choose, or pick some below.' });
        return el('div', { className: 'batch-placed' }, placed.map((o) => {
            const remove = el('button', { type: 'button', className: 'batch-placed-remove', textContent: '×', title: 'Remove this image' });
            remove.setAttribute('aria-label', `Remove ${o.name}`);
            remove.disabled = locked;
            remove.addEventListener('click', () => removeMemeImage(p, index, o.id));
            return el('div', { className: 'batch-placed-item' }, [
                el('img', { src: o.src, alt: o.name }),
                el('span', { textContent: SLOT_LABEL[slotOf(o)] || '' }),
                remove,
            ]);
        }));
    }
    // Starter pack review: the woman of a type slide (also on the cover), the six objects, the
    // background colour and the layout seed.
    function packImageTools(p, slide, locked) {
        const index = currentSlide;
        const wrap = el('div', { className: 'batch-pack-tools' });
        const rerender = (alsoCover = false) => {
            save(); renderReview();
            ensurePreviews(p, index).then(() => (alsoCover && index !== 0 ? ensurePreviews(p, 0) : null));
        };
        const setWoman = (name) => {
            slide.woman = { set: starterPack.WOMEN_SET, name };
            const cover = p.slides[0];
            if (cover?.women) cover.women[index - 1] = slide.woman;
            markUsed(p.channelId, starterPack.WOMEN_SET, [name]);
            rerender(true);
        };
        const buttons = [];
        if (slide.role !== 'hook') {
            const random = el('button', { type: 'button', className: 'btn btn-secondary', textContent: 'Random woman' });
            random.addEventListener('click', async () => {
                const names = (await folderImages(starterPack.WOMEN_SET).catch(() => [])).filter((n) => n !== slide.woman?.name);
                if (!names.length) return notify('No other photo in the Women folder.', 'error');
                setWoman(freshest(p.channelId, starterPack.WOMEN_SET, names, 1)[0]);
            });
            buttons.push(random);
        }
        const shuffleLayout = el('button', { type: 'button', className: 'btn btn-secondary', textContent: 'Shuffle layout' });
        shuffleLayout.addEventListener('click', () => { slide.seed = Math.floor(Math.random() * 1e9); rerender(); });
        if (slide.offsets && Object.keys(slide.offsets).length) {
            const reset = el('button', { type: 'button', className: 'btn ss-btn-quiet btn-sm', textContent: 'Reset moved stickers' });
            reset.addEventListener('click', () => { delete slide.offsets; rerender(); });
            buttons.push(reset);
        }
        const color = el('input', { type: 'color', value: slide.bg, className: 'batch-color' });
        color.setAttribute('aria-label', 'Background colour');
        color.addEventListener('change', () => { slide.bg = color.value; rerender(); });
        const nextColor = el('button', { type: 'button', className: 'btn ss-btn-quiet btn-sm', textContent: 'Next colour' });
        nextColor.addEventListener('click', () => {
            const list = starterPack.PALETTE, at = list.indexOf(slide.bg);
            slide.bg = list[(at + 1) % list.length]; rerender();
        });
        buttons.push(shuffleLayout);
        for (const b of [...buttons, color, nextColor]) b.disabled = locked;
        wrap.append(el('div', { className: 'batch-pack-row' }, buttons),
            el('label', { className: 'batch-field' }, [el('span', { textContent: 'Background' }), el('div', { className: 'batch-pack-row' }, [color, nextColor])]));

        // Objects: one select per sticker, from the object library.
        const objectRow = el('div', { className: 'batch-pack-objects' });
        starterPack.objects().then((names) => {
            objectRow.replaceChildren(...(slide.objects || []).slice(0, slide.app ? 3 : 6).map((current, k) => {
                const select = el('select', { className: 'select-input' });
                select.append(...names.map((n) => new Option(n.replace(/_/g, ' '), n)));
                select.value = current; select.disabled = locked;
                select.setAttribute('aria-label', `Object ${k + 1}`);
                select.addEventListener('change', () => { slide.objects[k] = select.value; rerender(); });
                return el('div', { className: 'batch-pack-object' }, [el('img', { src: `assets/starter-pack/objects/${current}.png`, alt: '' }), select]);
            }));
        });
        wrap.append(el('label', { className: 'batch-field' }, [el('span', { textContent: slide.role === 'hook' ? 'Cover stickers' : 'Object stickers' }), objectRow]));

        // The woman: any photo of the Women folder.
        if (slide.role !== 'hook') {
            const grid = el('div', { className: 'ss-library-grid batch-hook-grid' });
            folderImages(starterPack.WOMEN_SET).then((names) => {
                grid.replaceChildren(...names.map((name) => {
                    const button = el('button', { type: 'button', className: `ss-library-thumb-wrap${slide.woman?.name === name ? ' is-selected' : ''}`, title: 'Use this woman on this slide' });
                    button.disabled = locked;
                    button.append(el('img', { className: 'ss-library-thumb', loading: 'lazy', src: ssLibraryFileUrl(starterPack.WOMEN_SET, name), alt: `Woman ${name}` }));
                    button.addEventListener('click', () => setWoman(name));
                    return button;
                }));
                if (!names.length) grid.append(el('p', { className: 'batch-hint', textContent: `No photos in "${starterPack.WOMEN_SET}" yet.` }));
            }).catch(() => grid.append(el('p', { className: 'batch-hint', textContent: 'The Women folder could not load.' })));
            wrap.append(el('label', { className: 'batch-field' }, [el('span', { textContent: 'Woman (also changes her spot on the cover)' }), grid]));
        } else {
            wrap.append(el('p', { className: 'batch-hint', textContent: 'The cover shows the women of the type slides. Change a woman on her slide.' }));
        }
        return wrap;
    }
    function memeImageTools(p, slide, locked) {
        const wrap = el('div', { className: 'batch-meme-tools' });
        const allButton = el('button', { type: 'button', className: 'btn btn-secondary', textContent: 'AI: all slides' });
        const oneButton = el('button', { type: 'button', className: 'btn btn-secondary', textContent: 'AI: this slide' });
        allButton.disabled = locked;
        oneButton.disabled = locked || slide.role === 'cta';
        allButton.addEventListener('click', () => arrangeMeme(p, null, allButton));
        oneButton.addEventListener('click', () => arrangeMeme(p, currentSlide, oneButton));
        wrap.append(el('div', { className: 'batch-meme-ai' }, [allButton, oneButton]));
        if (slide.role === 'cta') {
            wrap.append(el('p', { className: 'batch-hint', textContent: 'The app slide is fixed artwork.' }));
            return wrap;
        }
        const index = currentSlide;
        const placed = (p.scenes?.[index]?.images || []).filter((o) => !o.gauge && !o.template);
        // Acts on whatever is selected on the canvas, like the Meme Slides tab's object controls.
        const toolbar = el('div', { className: 'batch-canvas-tools' }, [['front', 'Forward'], ['back', 'Back'], ['reset-one', 'Reset'], ['remove', 'Remove']].map(([name, label]) => {
            const button = el('button', { type: 'button', className: 'btn ss-btn-quiet btn-sm', textContent: label });
            button.disabled = locked;
            button.addEventListener('click', () => liveAction(name));
            return button;
        }));
        wrap.append(el('span', { className: 'batch-field-label', textContent: 'Selected on the slide' }), toolbar,
            el('p', { className: 'batch-hint', textContent: 'Click an image or text on the slide, then drag it. The dot rotates, the square resizes, arrow keys nudge, Delete removes.' }));
        wrap.append(el('span', { className: 'batch-field-label', textContent: 'Images on this slide' }));
        wrap.append(el('div', { className: 'batch-placed-host' }, [placedList(p, index, locked, placed)]));
        const slots = slide.role === 'hook' ? ['left', 'right', 'accentLeft', 'accentRight'] : ['left', 'right'];
        const slotSelect = el('select', { className: 'select-input' });
        slotSelect.append(...slots.map((s) => new Option(SLOT_LABEL[s], s)));
        // Default to the first empty spot so clicking a few images in a row fills the slide.
        slotSelect.value = slots.find((s) => !placed.some((o) => slotOf(o) === s)) || 'left';
        const search = el('input', { type: 'search', className: 'text-input', placeholder: 'Search cats and stickers' });
        const grid = el('div', { className: 'ss-library-grid batch-meme-grid' });
        const more = el('button', { type: 'button', className: 'btn ss-btn-quiet btn-sm', hidden: true });
        let expanded = false;
        const fill = async () => {
            const query = search.value.trim().toLowerCase();
            const cats = (await memeAssets()).filter((cat) => !query || [cat.name, cat.override, cat.labels?.description, cat.labels?.meaning, cat.labels?.emotion, ...(cat.labels?.tags || [])].join(' ').toLowerCase().includes(query));
            const visible = expanded ? cats : cats.slice(0, 24);
            grid.replaceChildren(...visible.map((cat) => {
                const button = el('button', { type: 'button', className: 'ss-library-thumb-wrap batch-meme-thumb', title: cat.labels?.meaning || cat.name });
                button.disabled = locked;
                button.append(el('img', { className: 'ss-library-thumb', loading: 'lazy', src: cat.src, alt: cat.name }));
                button.addEventListener('click', () => placeMemeImage(p, index, cat, slotSelect.value));
                return button;
            }));
            if (!cats.length) grid.append(el('p', { className: 'batch-hint', textContent: 'No images match.' }));
            more.hidden = cats.length <= 24;
            more.textContent = expanded ? 'Show fewer' : `Show all ${cats.length}`;
        };
        let searchTimer = null;
        search.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { expanded = false; fill().catch(() => {}); }, 200); });
        more.addEventListener('click', () => { expanded = !expanded; fill().catch(() => {}); });
        slotSelect.disabled = search.disabled = locked;
        fill().catch(() => grid.append(el('p', { className: 'batch-hint', textContent: 'The image library could not load.' })));
        wrap.append(el('label', { className: 'batch-field' }, [el('span', { textContent: 'Add from library to' }), slotSelect]), search, grid, more);
        return wrap;
    }

    // ---- Sending ------------------------------------------------------------------------------
    // Per-account pause after TikTok restricts an account for posting too often (a 429 or its
    // "temporarily restricted" message). Kept in browser storage so a reload does not lift it.
    const RESTRICTION_PATTERN = /temporarily restricted|posting too frequently|error 429|too many requests/i;
    const COOLDOWN_KEY = 'batch_account_cooldowns';
    const COOLDOWN_MS = 24 * 60 * 60 * 1000;
    function cooldowns() { try { return JSON.parse(localStorage.getItem(COOLDOWN_KEY) || '{}'); } catch { return {}; } }
    function cooldownUntil(channelId) {
        const until = Number(cooldowns()[channelId] || 0);
        return until > Date.now() ? until : 0;
    }
    function setCooldown(channelId) {
        try { localStorage.setItem(COOLDOWN_KEY, JSON.stringify({ ...cooldowns(), [channelId]: Date.now() + COOLDOWN_MS })); } catch { /* storage blocked */ }
    }

    // One send run at a time. The button used to come back on during a run (every status change
    // re-enabled it), and each extra click started a second loop over the same posts: five posts
    // went out fifteen times, and TikTok answered the flood with 429s.
    let sendRun = null;
    // Uploads to AdaptlyPost are spaced a little so image hosting and the API are not hammered.
    const SEND_GAP_MS = 12000;

    // TikTok caps API uploads per account per day (drafts count, and so does every other app
    // posting there) and restricts accounts that get bursts. Measured on all four accounts
    // (2026-10-06 to 10-09): about 6 drafts a day got through, the 7th and 8th were refused as
    // "temporarily restricted" every day. So a batch reaches each account spread out: one post
    // per hour, at most 5 in any 24 hours (one below the measured limit, since manual uploads
    // count too). Any number simply runs further ahead; AdaptlyPost holds each post until its time.
    const DAILY_CAP = 5;
    const SLOT_GAP_MS = 60 * 60 * 1000;
    const DAY_MS = 24 * 60 * 60 * 1000;
    const SLOTS_KEY = 'batch_account_slots';
    function slotLog() { try { return JSON.parse(localStorage.getItem(SLOTS_KEY) || '{}'); } catch { return {}; } }
    function accountSlots(channelId) { return (slotLog()[channelId] || []).filter((t) => t > Date.now() - DAY_MS).sort((a, b) => a - b); }
    function recordSlot(channelId, time) {
        const log = slotLog();
        log[channelId] = [...(log[channelId] || []).filter((t) => t > Date.now() - DAY_MS), time];
        try { localStorage.setItem(SLOTS_KEY, JSON.stringify(log)); } catch { /* storage blocked */ }
    }
    // The earliest delivery time after the slots already taken that keeps the hour gap and the cap.
    // A paused account (TikTok restricted it) starts at the end of its pause instead of now.
    function nextSlot(taken, notBefore = 0) {
        const now = Math.max(Date.now(), notBefore);
        let time = taken.length ? Math.max(now, taken[taken.length - 1] + SLOT_GAP_MS) : now;
        for (;;) {
            const inWindow = taken.filter((t) => t > time - DAY_MS && t <= time);
            if (inWindow.length < DAILY_CAP) return time;
            time = inWindow[inWindow.length - DAILY_CAP] + DAY_MS;
        }
    }
    // "1 per day at US peak": every post gets its own New York calendar day at 7 pm Eastern (4 pm
    // Pacific), the US evening peak, plus 0 to 20 random minutes so the posts are not on the dot.
    // A day that already holds a post for the account (this browser's record or AdaptlyPost's
    // bookings) is skipped, so a second batch continues after the first one.
    const PEAK_TZ = 'America/New_York', PEAK_HOUR = 19;
    const zoneParts = (t) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: PEAK_TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
        .formatToParts(t).filter((x) => x.type !== 'literal').map((x) => [x.type, Number(x.value)]));
    const peakDay = (t) => { const z = zoneParts(t); return `${z.year}-${z.month}-${z.day}`; };
    // New York wall-clock time to a timestamp (the offset is read from the zone, so DST is right).
    function newYorkTime(year, month, day, hour, minute) {
        let t = Date.UTC(year, month - 1, day, hour, minute);
        for (let i = 0; i < 2; i++) { const z = zoneParts(t); t -= Date.UTC(z.year, z.month - 1, z.day, z.hour, z.minute) - Date.UTC(year, month - 1, day, hour, minute); }
        return t;
    }
    function nextPeakSlot(taken, notBefore = 0) {
        const earliest = Math.max(Date.now() + 10 * 60 * 1000, notBefore);
        const today = zoneParts(Date.now()), used = new Set(taken.map(peakDay));
        for (let i = 0; i < 800; i++) {
            const d = new Date(Date.UTC(today.year, today.month - 1, today.day + i));
            const time = newYorkTime(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), PEAK_HOUR, Math.floor(Math.random() * 21));
            if (time >= earliest && !used.has(peakDay(time))) return time;
        }
        throw new Error('No free day found in the next two years.');
    }
    const scheduleMode = () => ($('schedule')?.value === 'spread' ? 'spread' : 'peak');
    // Taken slots = this browser's record plus what AdaptlyPost already has booked for the account.
    async function planSlots(queue) {
        const taken = new Map(), scheduled = [];
        for (const p of queue) {
            if (!taken.has(p.channelId)) {
                const booked = await api(`/publish/scheduled?accountId=${encodeURIComponent(p.channelId)}`)
                    .then((r) => (r.times || []).map((t) => Date.parse(t)).filter(Number.isFinite)).catch(() => []);
                taken.set(p.channelId, [...new Set([...accountSlots(p.channelId), ...booked])].sort((a, b) => a - b));
            }
            const slots = taken.get(p.channelId);
            const time = scheduleMode() === 'peak' ? nextPeakSlot(slots, cooldownUntil(p.channelId)) : nextSlot(slots, cooldownUntil(p.channelId));
            slots.push(time);
            scheduled.push({ p, time });
        }
        return { scheduled };
    }
    const when = (time) => new Date(time).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

    async function sendApproved() {
        if (sendRun) return;
        // Posts for a paused account are not held back any more: they are scheduled from the end
        // of the pause, so nothing reaches TikTok while the restriction may still be on.
        const queue = posts.filter((p) => p.status === 'approved' && !isDownloadOnly(p));
        if (!queue.length) return notify('Approve at least one post first.', 'error');
        sendRun = { done: 0, total: queue.length };
        syncControls();
        try {
            const { scheduled } = await planSlots(queue);
            const status = await api('/publish/status').catch(() => ({}));
            if (!status.storage) return notify('Image hosting is not set up: add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to server/.env and restart the server.', 'error');
            const sentNow = [];
            for (const [n, { p, time }] of scheduled.entries()) {
                // Re-read: the post may have been removed or rejected while earlier ones were sending.
                if (!post(p.id) || p.status !== 'approved') continue;
                if (n > 0) await new Promise((resolve) => setTimeout(resolve, SEND_GAP_MS));
                if (await sendOne(p, time)) { sentNow.push(p); recordSlot(p.channelId, time); }
                sendRun.done = n + 1; syncControls();
            }
            const later = sentNow.filter((p) => p.delivery === 'scheduled');
            notify(`${sentNow.length} of ${scheduled.length} posts sent to AdaptlyPost${later.length ? `, ${later.length} of them scheduled from ${when(Math.min(...later.map((p) => p.scheduledFor)))} to ${when(Math.max(...later.map((p) => p.scheduledFor)))} (${scheduleMode() === 'peak' ? 'one a day at 7 pm New York time per account' : `one per hour, at most ${DAILY_CAP} a day per account`})` : ''}.`, sentNow.length ? 'success' : 'error');
            verifyDelivery(sentNow.filter((p) => p.delivery === 'checking'));
        } finally { sendRun = null; syncControls(); }
    }
    // Scheduled drafts are checked once their time has passed, while this page is open or on the next visit.
    function checkDueScheduled() {
        const due = posts.filter((p) => p.status === 'sent' && p.delivery === 'scheduled' && p.draftId && p.scheduledFor + 60000 < Date.now());
        if (!due.length) return;
        for (const p of due) p.delivery = 'checking';
        save(); renderAll();
        verifyDelivery(due);
    }
    setInterval(checkDueScheduled, 2 * 60 * 1000);
    async function sendOne(p, time = Date.now()) {
        p.status = 'sending'; save(); renderAll();
        try {
                // A fresh folder per attempt: re-uploading over the same files while TikTok was still
                // fetching them is how a draft arrived with images missing.
                const folder = `batch/${new Date().toISOString().slice(0, 10)}/${p.id}/${Date.now()}`;
                // The first post per account goes right away; later ones wait for their hour.
                const later = time - Date.now() > 2 * 60 * 1000;
                const urls = [];
                const isVideo = p.kind === 'video';
                if (isVideo) {
                    if (!p.video?.ready) throw new Error('The video is not rendered yet.');
                    const { url } = await api('/publish/upload-video', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: p.video.type, id: p.video.id, path: `${folder}/video.mp4` }) });
                    urls.push(url);
                }
                for (let i = 0; !isVideo && i < p.slides.length; i++) {
                    const blob = await slideJpeg(p, i);
                    const { url } = await api(`/publish/upload?path=${encodeURIComponent(`${folder}/slide-${i + 1}.jpg`)}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
                    urls.push(url);
                }
                // The title travels in its own TikTok field, so the caption is description + tags,
                // plus the chosen sound as a last line to add by hand and delete before posting.
                // Instagram posts go live with no title field and no way to add a sound afterwards,
                // so the title leads the caption and the sound line stays out.
                const instagram = isInstagram(p.channelId);
                // A video's title is internal (the topic), so it never leads the caption.
                const text = instagram ? [isVideo ? '' : p.title, captionText(p, false)].filter(Boolean).join('\n\n') : captionText(p, true);
                const { post: draft } = await api('/publish/draft', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    // With a sound chosen, TikTok must not add its own; without one it may.
                    body: JSON.stringify({ channelId: p.channelId, platform: instagram ? 'instagram' : 'tiktok', text: text || p.title || ' ', title: p.title, imageUrls: urls, autoAddMusic: !p.sound, ...(isVideo ? { video: true } : {}), ...(instagram && isVideo && p.igAudio?.id ? { audioId: p.igAudio.id } : {}), ...(later ? { scheduledAt: new Date(time).toISOString() } : {}) }),
                });
                Object.assign(p, { status: 'sent', draftId: draft.id, sentAt: Date.now(), scheduledFor: later ? time : Date.now(), delivery: later ? 'scheduled' : 'checking' }); delete p.error;
            save(); renderAll();
            return true;
        } catch (error) {
            p.status = 'approved'; p.error = `Not sent: ${error.message}`;
            save(); renderAll();
            return false;
        }
    }
    const slidePng = (p, i) => (p.kind === 'ss'
        ? renderSsSlide(p, p.slides[i], 'image/png')
        : p.kind === 'cards' ? cardsPng(p.slides[i])
        : p.kind === 'maxxing' || p.kind === 'endodeep' ? (p.kind === 'endodeep' ? endoDeep : dbtMaxxing).render(p.slides[i]).then((canvas) => new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png')))
        : p.kind === 'unhinged' ? unhingedPng(p.slides[i])
        : p.kind === 'story' ? storyPng(p.slides[i])
        : p.kind === 'pack'
            ? starterPack.render(p.slides[i]).then((canvas) => new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png')))
            : withEditor(p, async (editor) => { loadIntoEditor(editor, p); return editor.png(i); }));
    // TikTok photo posts take only JPEG or WebP, so 2.5 MB PNGs left the conversion to
    // AdaptlyPost/TikTok, and drafts sometimes arrived with black or missing slides
    // (2026-11-09; the PNGs in Storage were all complete). A flat JPEG on white is about 5x
    // smaller and is what TikTok and Instagram want anyway. TokPortal zips keep the PNG.
    async function slideJpeg(p, i) {
        const bitmap = await createImageBitmap(await slidePng(p, i));
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width; canvas.height = bitmap.height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bitmap, 0, 0); bitmap.close();
        return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('JPEG export failed'))), 'image/jpeg', 0.92));
    }
    // TikTok: at most 5 hashtags, each with a leading #, no duplicates.
    const cleanHashtags = (tags) => [...new Set((tags || []).map((h) => String(h).trim().replace(/^#+/, '').toLowerCase()).filter(Boolean))].slice(0, 5).map((h) => `#${h}`);
    const captionText = (p, withSound) => [p.description, cleanHashtags(p.hashtags).join(' '), withSound ? soundLine(p.sound) : ''].filter(Boolean).join('\n\n');

    // One .zip with a folder per post (slide PNGs or the video, title, caption, sound), for any
    // account. TokPortal posts are marked downloaded (approving one again downloads it again).
    // Posts for a real account stay approved, so they can still be scheduled after the download;
    // ones already sent or scheduled are included once until they have been downloaded
    // (2026-11-09: the user wants to schedule a post and also keep the files).
    let downloadRun = null;
    const downloadQueue = () => posts.filter((p) => p.status === 'approved' || (['sent', 'sending'].includes(p.status) && !p.downloadedAt && !isDownloadOnly(p)));
    async function downloadApproved() {
        if (downloadRun) return;
        const queue = downloadQueue();
        if (!queue.length) return notify('Approve at least one post first.', 'error');
        if (typeof JSZip !== 'function') return notify('The zip library did not load. Reload the page.', 'error');
        downloadRun = { done: 0, total: queue.length };
        syncControls();
        try {
            const zip = new JSZip();
            const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
            const done = [];
            for (const [n, p] of queue.entries()) {
                try {
                    const first = p.kind === 'video' ? p.title : p.kind === 'ss' ? p.slides[0]?.text.split('\n')[0] : p.slides[0]?.headline;
                    const slug = String(first || p.title || 'post').toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
                    const folder = zip.folder(`${String(n + 1).padStart(2, '0')}-${slug || 'post'}`);
                    if (p.kind === 'video') {
                        const response = await fetch(videoSrc(p), { headers: getApiAuthHeaders() });
                        if (!response.ok) throw new Error(`video ${response.status}`);
                        folder.file('video.mp4', await response.blob());
                    }
                    for (let i = 0; p.kind !== 'video' && i < p.slides.length; i++) folder.file(`slide-${i + 1}.png`, await slidePng(p, i));
                    folder.file('title.txt', p.title || '');
                    folder.file('caption.txt', captionText(p, false));
                    if (p.sound) folder.file('sound.txt', soundLine(p.sound).replace(/^🎵 Sound: /, ''));
                    done.push(p);
                } catch (error) { p.error = `Not downloaded: ${error.message}`; }
                downloadRun.done = n + 1; syncControls();
            }
            if (!done.length) return notify('No post could be rendered for download.', 'error');
            const link = el('a', { href: URL.createObjectURL(await zip.generateAsync({ type: 'blob' })), download: `${done.every(isDownloadOnly) ? 'tokportal' : 'posts'}-${stamp}.zip` });
            document.body.append(link); link.click(); link.remove();
            setTimeout(() => URL.revokeObjectURL(link.href), 60000);
            for (const p of done) {
                if (isDownloadOnly(p)) p.status = 'downloaded';
                p.downloadedAt = Date.now(); delete p.error;
            }
            const kept = done.filter((p) => p.status === 'approved').length;
            notify(`${done.length} of ${queue.length} posts downloaded.${kept ? ` ${kept} stay approved, so you can still schedule them.` : ''}`, done.length === queue.length ? 'success' : 'error');
        } catch (error) { notify(`Download failed: ${error.message}`, 'error'); }
        finally { downloadRun = null; save(); renderAll(); }
    }

    // AdaptlyPost hands the draft to TikTok in the background (about 40 s). A post TikTok refuses
    // goes back to "approved" with the reason, so it can simply be sent again.
    async function verifyDelivery(list) {
        const pending = new Set(list.filter((p) => p.draftId));
        for (let round = 0; round < 24 && pending.size; round++) {
            await new Promise((resolve) => setTimeout(resolve, 10000));
            for (const p of [...pending]) {
                if (!post(p.id)) { pending.delete(p); continue; }
                try {
                    const result = await api(`/publish/draft-status?id=${encodeURIComponent(p.draftId)}`);
                    if (result.status === 'processing' || result.status === 'scheduled') continue;
                    pending.delete(p);
                    if (result.delivered) p.delivery = 'delivered';
                    else {
                        const reason = result.error || result.status;
                        // A posting restriction is lifted by waiting, not retrying: every attempt
                        // can extend it. The account is locked for sending until then.
                        const restricted = RESTRICTION_PATTERN.test(reason);
                        if (restricted) { setCooldown(p.channelId); p.cooldownApplied = true; }
                        Object.assign(p, { status: 'approved', error: restricted
                            ? `TikTok restricted this account for posting too often: ${reason} The account is paused for 24 hours: sending it again schedules it for after the pause.`
                            : `${isInstagram(p.channelId) ? 'Instagram did not take the post' : 'TikTok did not take the draft'}: ${reason}. Send it again.` });
                        delete p.delivery; delete p.draftId;
                    }
                    save(); renderAll();
                } catch { /* try again next round */ }
            }
        }
        const failed = list.filter((p) => post(p.id) && p.status === 'approved').length;
        if (list.length) notify(failed ? `${failed} post${failed === 1 ? '' : 's'} not accepted and back in the queue to send again.` : 'All sent posts arrived (TikTok inbox / live on Instagram).', failed ? 'error' : 'success');
    }

    function clearFinished() {
        const before = posts.length;
        syncUnhingedParts();
        posts.filter((p) => ['rejected', 'failed'].includes(p.status)).forEach(releaseHook);
        posts = posts.filter((p) => !['sent', 'downloaded', 'rejected', 'failed'].includes(p.status));
        for (const id of [...previews.keys()]) if (!post(id)) previews.delete(id);
        if (!post(currentId)) currentId = null;
        save(); renderAll();
        notify(`${before - posts.length} posts cleared.`, 'info');
    }

    // ---- Views --------------------------------------------------------------------------------
    function el(tag, props = {}, children = []) {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...children);
        return node;
    }
    function syncControls() {
        // TokPortal needs no AdaptlyPost account, so generating always works.
        $('generate').disabled = running;
        $('generate').textContent = running ? 'Generating…' : 'Generate batch';
        const approved = posts.filter((p) => p.status === 'approved' && !isDownloadOnly(p)).length;
        $('send').disabled = Boolean(sendRun) || !approved || running;
        $('send').textContent = sendRun
            ? `Sending ${Math.min(sendRun.done + 1, sendRun.total)} of ${sendRun.total}…`
            : scheduleMode() === 'peak'
                ? (approved ? `Schedule ${approved} · 1 a day, US peak` : 'Schedule · 1 a day, US peak')
                : (approved ? `Send ${approved} as drafts` : 'Send as drafts');
        const toDownload = downloadQueue().length;
        $('download').hidden = false;
        $('download').disabled = Boolean(downloadRun) || !toDownload || running;
        $('download').textContent = downloadRun
            ? `Rendering ${Math.min(downloadRun.done + 1, downloadRun.total)} of ${downloadRun.total}…`
            : toDownload ? `Download ${toDownload} (.zip)` : 'Download (.zip)';
    }
    function renderQueue() {
        const counts = posts.reduce((acc, p) => ({ ...acc, [p.status]: (acc[p.status] || 0) + 1 }), {});
        $('summary').textContent = posts.length
            ? [['ready', 'to review'], ['approved', 'approved'], ['sent', 'sent'], ['downloaded', 'downloaded'], ['rejected', 'rejected'], ['failed', 'failed'], ['generating', 'writing'], ['queued', 'queued']]
                .filter(([k]) => counts[k]).map(([k, label]) => `${counts[k]} ${label}`).join(' / ')
            : '';
        const list = $('queue'); list.replaceChildren();
        if (!posts.length) {
            list.append(el('p', { className: 'batch-empty', textContent: 'No posts yet. Pick an account, a format and a count, then generate.' }));
            return;
        }
        posts.forEach((p, i) => {
            const item = el('button', { type: 'button', className: `batch-chip is-${p.status}${p.id === currentId ? ' is-current' : ''}`, title: p.error || p.formatLabel });
            item.disabled = ['queued', 'generating'].includes(p.status);
            item.append(el('span', { className: 'batch-chip-n', textContent: String(i + 1) }),
                el('span', { className: 'batch-chip-text', textContent: p.kind === 'video' ? `${p.video?.type === 'quiz' ? '🎬 Quiz' : p.video?.type === 'kitty' ? '🎬 Kitty' : '🎬 Chat'} · ${p.title || p.formatLabel}` : p.slides?.[0] ? (p.kind === 'ss' ? p.slides[0].text.split('\n')[0] : p.hackHook === 'mirror' ? p.title : p.slides[0].headline) : p.formatLabel }),
                el('span', { className: 'batch-chip-status', textContent: p.status === 'sent' ? (p.delivery === 'delivered' ? (isInstagram(p.channelId) ? 'Live on Instagram' : 'In TikTok inbox') : p.delivery === 'checking' ? 'Sent, checking…' : p.delivery === 'scheduled' ? `Arrives ${when(p.scheduledFor)}` : STATUS_LABEL.sent) : STATUS_LABEL[p.status] || p.status }));
            item.addEventListener('click', () => openPost(p.id));
            // The remove button sits beside the chip, not inside it: a button cannot hold a button.
            const remove = el('button', { type: 'button', className: 'batch-chip-remove', textContent: '×', title: 'Remove this post' });
            remove.setAttribute('aria-label', `Remove post ${i + 1}`);
            remove.disabled = p.status === 'sending';
            remove.addEventListener('click', (event) => { event.stopPropagation(); removePost(p.id); });
            list.append(el('div', { className: 'batch-chip-row' }, [item, remove]));
        });
    }
    // Drops the post from the queue only. A post already sent stays in TikTok's inbox.
    function removePost(id) {
        const index = posts.findIndex((p) => p.id === id);
        if (index < 0) return;
        for (const url of previews.get(id) || []) if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
        previews.delete(id);
        // A post that never went out gives its hook photo back.
        if (!['sent', 'downloaded', 'approved', 'sending'].includes(posts[index].status)) releaseHook(posts[index]);
        posts.splice(index, 1);
        save();
        if (currentId === id) {
            const list = reviewable();
            openPost((list.find((p) => p.status === 'ready') || list[Math.min(index, list.length - 1)])?.id);
        } else renderAll();
    }
    function field(labelText, value, onInput, rows = 2) {
        const input = el('textarea', { className: 'prompt-textarea', rows, value: value || '' });
        input.addEventListener('input', () => onInput(input.value));
        return el('label', { className: 'batch-field' }, [el('span', { textContent: labelText }), input]);
    }
    // Slideshow slides are reviewed on a live layer like the Slideshows tab: the photo with the
    // text as draggable DOM on top, so moving and resizing needs no re-render. The strip keeps
    // the canvas renders, which are what actually gets uploaded.
    let stageKey = '';
    function renderSsStage(p) {
        const stage = $('stage'), slide = p.slides[currentSlide];
        const key = `${p.id}|${currentSlide}|${slide.imageRef?.set}|${slide.imageRef?.name}`;
        if (key === stageKey && stage.querySelector('.batch-ss-stage')) return;
        stageKey = key;
        // Not .ss-slide-preview: the tab's own metrics sync would restyle this layer with its style.
        const frame = el('div', { className: `batch-ss-stage${slide.aspect === '3:4' ? ' is-3x4' : ''}` });
        const overlay = el('div', { className: `ss-overlay-text selected${slide.ss?.role === 'hook' ? ' is-hook' : ''}`, title: 'Drag to move. Double-click to reset.' });
        overlay.innerHTML = ssOverlayParasHtml(slide.text);
        placeOverlay(overlay, slide);
        // The phone layer sits between the photo and the draggable text.
        if (slide.overlay) frame.append(el('img', { src: slide.overlay, alt: 'Endumi on a phone', className: 'batch-ss-app-overlay' }));
        frame.append(overlay);
        stage.replaceChildren(frame);
        styleOverlay(frame, overlay, slideStyle(p, slide));
        if (slide.imageRef) {
            imageData(slide.imageRef.set, slide.imageRef.name).then((src) => {
                if (stageKey !== key) return;
                frame.prepend(el('img', { src, alt: `Photo for slide ${currentSlide + 1}` }));
            }).catch(() => notify('This photo could not load. Pick another one.', 'error'));
        }
        overlay.addEventListener('pointerdown', (event) => {
            if (['sent', 'sending'].includes(p.status) || event.button !== 0) return;
            const rect = frame.getBoundingClientRect(), start = { x: event.clientX, y: event.clientY }, from = { ...(slide.position || SS_TEXT_HOME) };
            overlay.setPointerCapture(event.pointerId);
            const move = (e) => {
                slide.position = {
                    x: Math.max(0, Math.min(100, from.x + (e.clientX - start.x) / rect.width * 100)),
                    y: Math.max(0, Math.min(100, from.y + (e.clientY - start.y) / rect.height * 100)),
                };
                placeOverlay(overlay, slide);
            };
            const end = () => {
                overlay.removeEventListener('pointermove', move);
                // A dragged text stays where it was put, even outside the safe zone (the outline is
                // only a guide); native text just has to stay inside the frame.
                slide.manualPosition = true;
                if (styleOf(p).fontFamily === SS_NATIVE_FONT) { slide.position = ssClampToSafeZone(slide, slide.position, SS_FRAME_ZONE); placeOverlay(overlay, slide); }
                save(); ensurePreviews(p, currentSlide);
            };
            overlay.addEventListener('pointermove', move);
            overlay.addEventListener('pointerup', end, { once: true });
            overlay.addEventListener('pointercancel', end, { once: true });
            event.preventDefault();
        });
        overlay.addEventListener('dblclick', () => {
            slide.position = { ...ssTextHome(slide, p.slides.indexOf(slide), { native: p.nativeHome, hookSet: p.hookSet }) }; slide.ssTextScale = p.nativeHome ? ssFitTextScale(slide) : 1;
            // Back to automatic: the text returns to the calmest spot of its photo.
            delete slide.manualPosition;
            placeText(p).then(() => { placeOverlay(overlay, slide); save(); renderReview(); ensurePreviews(p, currentSlide); });
        });
    }
    function placeOverlay(overlay, slide) {
        const pos = slide.position || ssTextHome(slide, -1);
        overlay.style.left = `${pos.x}%`; overlay.style.top = `${pos.y}%`;
        overlay.style.transform = `translate(-50%, -50%) scale(${slide.ssTextScale || 1})`;
    }
    function refreshSsOverlay() {
        const p = post(currentId), overlay = $('stage').querySelector('.batch-ss-stage .ss-overlay-text');
        if (!p || p.kind !== 'ss' || !overlay) return;
        const slide = p.slides[currentSlide];
        overlay.innerHTML = ssOverlayParasHtml(slide.text);
        placeOverlay(overlay, slide);
    }

    // A finished-render stage where parts of the slide can be dragged: the starter pack's
    // stickers (woman, object, phone, Pantone, note) or an unhinged slide's text block. The move
    // is stored as an offset on the slide, so exports and later renders keep it.
    let dragging = false;
    const DRAG_KINDS = {
        // In the layout's design coordinates: the collage is drawn scaled into the visible band,
        // and the stickers' spots and drag offsets live in those coordinates.
        pack: { render: (s) => starterPack.render(s), at: (s, x, y) => starterPack.stickerAt(s, x, y), toPoint: (x, y) => starterPack.toDesign(x, y), title: 'Drag a sticker to move it' },
        unhinged: { render: (s) => unhingedTips.render(s), at: (s, x, y) => unhingedTips.textAt(s, x, y), toPoint: (x, y) => ({ x, y }), title: 'Drag the text to move it, the corner square to resize it', className: ' is-square', box: (s) => unhingedTips.textBox(s), width: unhingedTips.TEXT_W, scale: unhingedTips.TEXT_SCALE, homeX: unhingedTips.HOME_X },
        // 9:16, so the text frame's vertical percentages run over 1920, not 1080.
        story: { render: (s) => storySlides.render(s), at: (s, x, y) => storySlides.textAt(s, x, y), toPoint: (x, y) => ({ x, y }), title: 'Drag the text to move it, the corner square to resize it', className: ' is-story', box: (s) => storySlides.textBox(s), height: 1920, width: 760 },
    };
    const isTwoByThree = (p, slide) => p?.kind === 'story' && storySlides.heightOf(slide) === 1620;
    function packStage(p, index, url) {
        const slide = p.slides[index];
        // White "but make it unhinged" slides are 9:16 and have nothing to drag: text is edited in the panel.
        if (isClean(p)) return el('div', { className: 'batch-pack-stage is-story' }, [el('img', { src: url, alt: `Slide ${index + 1}` })]);
        // A Cozy list slide is one finished 3:4 picture: nothing to drag, words are edited in the panel and the slide drawn again.
        if (slide?.look === 'cozylist') return el('div', { className: 'batch-pack-stage is-3x4' }, [el('img', { src: url, alt: `Slide ${index + 1}` })]);
        const kind = DRAG_KINDS[p.kind] || DRAG_KINDS.pack;
        const box = el('div', { className: `batch-pack-stage${kind.className || ''}` }, [el('img', { src: url, alt: `Slide ${index + 1}` })]);
        // The old weird-hack look is 2:3: the box takes the slide's shape, or its sides would be cut off.
        if (isTwoByThree(p, slide)) box.classList.add('is-2x3');
        if (['congrats', 'explain'].includes(slide?.look)) box.classList.add('is-portrait');
        if (['sent', 'sending'].includes(p.status)) return box;
        box.classList.add('is-draggable');
        box.title = kind.title;
        const point = (e) => {
            const r = box.firstElementChild.getBoundingClientRect(), k = 1080 / r.width;
            return kind.toPoint((e.clientX - r.left) * k, (e.clientY - r.top) * k);
        };
        // A text box (unhinged) gets a dashed outline and a corner square: dragging the square
        // sideways changes the wrap width, up or down the text size.
        const frame = kind.box ? el('div', { className: 'batch-text-frame' }, [el('div', { className: 'batch-text-handle', title: 'Drag: sideways = wider/narrower, down/up = bigger/smaller' })]) : null;
        const placeFrame = () => {
            const b = frame && kind.box(slide);
            if (!b) { if (frame) frame.hidden = true; return; }
            frame.hidden = false;
            const pct = (v) => `${(v / 1080) * 100}%`;
            const right = Math.max(b.x1, b.wrapRight || b.x1);
            // (A story slide in the old weird-hack look is 2:3, 1620 high.)
            const pctY = (v) => `${(v / ((p.kind === 'story' && storySlides.heightOf(slide)) || kind.height || 1080)) * 100}%`;
            Object.assign(frame.style, { left: pct(2 * (b.x0 + b.x1) / 2 - right), top: pctY(b.y0), width: pct(2 * (right - (b.x0 + b.x1) / 2)), height: pctY(b.y1 - b.y0) });
        };
        // Centre guides: a vertical and a horizontal line through the slide's middle. A dragged text
        // block snaps to them when its centre comes within SNAP px, and the line lights up.
        const SNAP = 18;
        const guides = frame ? [el('div', { className: 'batch-guide is-v' }), el('div', { className: 'batch-guide is-h' })] : [];
        // Unhinged text is centred in the safe zone, so its vertical guide sits there too.
        if (frame && kind.homeX) guides[0].style.left = `calc(${(kind.homeX / 1080) * 100}% - 0.5px)`;
        const extras = () => (frame ? [...guides, frame] : []);
        const show = (node) => { box.replaceChildren(node, ...extras()); placeFrame(); };
        box.append(...extras());
        // The unhinged hit test and frame need one render of this slide in this browser session.
        if (p.kind === 'unhinged') unhingedTips.render(slide).then(placeFrame).catch(() => {});
        if (p.kind === 'story') storySlides.render(slide).then(placeFrame).catch(() => {});
        let drag = null;
        const draw = async () => {
            if (drag.busy) { drag.pending = true; return; }
            drag.busy = true;
            try { show(await kind.render(slide)); } catch { /* keep the last frame */ }
            drag.busy = false;
            if (drag.pending && dragging) { drag.pending = false; draw(); }
        };
        box.addEventListener('pointermove', (e) => {
            if (!drag) { const { x, y } = point(e); box.classList.toggle('is-over-sticker', Boolean(kind.at(slide, x, y))); return; }
            const { x, y } = point(e);
            drag.moved ||= Math.hypot(x - drag.start.x, y - drag.start.y) > 4;
            if (!drag.moved) return;
            if (drag.resize) {
                // Width grows on both sides of the centre, so twice the sideways move.
                slide.textSize = {
                    width: Math.round(Math.max(240, Math.min(1060, drag.base.width + 2 * (x - drag.start.x)))),
                    scale: Math.round(Math.max(0.4, Math.min(2.5, drag.base.scale * (1 + (y - drag.start.y) / Math.max(120, drag.base.height)))) * 100) / 100,
                };
            } else {
                let dx = Math.round(drag.base.dx + x - drag.start.x), dy = Math.round(drag.base.dy + y - drag.start.y);
                // Offset 0 is dead centre (unhinged slides), so snapping is a pull towards 0.
                if (frame) {
                    if (Math.abs(dx) < SNAP) dx = 0;
                    if (Math.abs(dy) < SNAP) dy = 0;
                    guides[0].classList.toggle('is-on', dx === 0); guides[1].classList.toggle('is-on', dy === 0);
                }
                slide.offsets = { ...slide.offsets, [drag.key]: { dx, dy } };
            }
            draw();
        });
        frame?.firstElementChild.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            e.preventDefault(); e.stopPropagation();
            box.setPointerCapture(e.pointerId);
            dragging = true; box.classList.add('is-dragging');
            const b = kind.box(slide) || { y0: 0, y1: 200 };
            drag = { resize: true, start: point(e), base: { width: kind.width || 640, scale: kind.scale || 1, ...slide.textSize, height: b.y1 - b.y0 }, moved: false, busy: false, pending: false };
        });
        box.addEventListener('pointerdown', (e) => {
            const start = point(e);
            const key = kind.at(slide, start.x, start.y);
            if (!key || e.button !== 0) return;
            e.preventDefault();
            box.setPointerCapture(e.pointerId);
            dragging = true; box.classList.add('is-dragging');
            drag = { key, start, base: { dx: 0, dy: 0, ...slide.offsets?.[key] }, moved: false, busy: false, pending: false };
        });
        const end = () => {
            if (!drag) return;
            const moved = drag.moved;
            drag = null; dragging = false; box.classList.remove('is-dragging');
            guides.forEach((g) => g.classList.remove('is-on'));
            if (!moved) return;
            // The live frame stays up until the new preview is ready, so nothing jumps back.
            save();
            ensurePreviews(p, index).then(() => { if (p.id === currentId) renderReview(); });
        };
        box.addEventListener('pointerup', end);
        box.addEventListener('pointercancel', end);
        return box;
    }

    function renderStage() {
        const p = post(currentId);
        const stage = $('stage'), strip = $('strip');
        if (p?.kind === 'video' && p.video) {
            // The finished MP4 plays in place; until then the render progress shows.
            const key = `video|${p.id}|${p.video.ready ? 'ready' : `${p.video.status}|${p.video.progress}`}`;
            if (key !== stageKey) {
                stageKey = key;
                stage.replaceChildren(p.video.ready
                    ? el('video', { src: videoSrc(p), controls: true, preload: 'metadata', playsInline: true, className: 'batch-video' })
                    : el('p', { className: 'batch-empty', textContent: p.video.status === 'failed'
                        ? `Render failed: ${p.video.error || 'unknown error'}`
                        : `Rendering the video: ${p.video.progress || 'waiting…'} · The server renders one video at a time (group chat about 4 min, quiz 1 to 2 min).` }));
            }
            strip.replaceChildren();
            return;
        }
        if (!p || !p.slides?.length) {
            stageKey = '';
            if (p?.status === 'failed') {
                // write the failed post again, or every failed post at once
                const failed = posts.filter((x) => x.status === 'failed');
                const buttons = [el('button', { type: 'button', className: 'btn btn-primary', textContent: 'Try again', disabled: running, onclick: () => retryFailed([p]) })];
                if (failed.length > 1) buttons.push(el('button', { type: 'button', className: 'btn btn-secondary', textContent: `Try all ${failed.length} failed again`, disabled: running, onclick: () => retryFailed(failed) }));
                stage.replaceChildren(el('div', { className: 'batch-failed' }, [
                    el('p', { className: 'batch-empty', textContent: `This post failed: ${p.error}` }),
                    el('div', { className: 'batch-failed-actions' }, buttons),
                ]));
            } else stage.replaceChildren(el('p', { className: 'batch-empty', textContent: 'Select a post on the left to review it.' }));
            strip.replaceChildren();
            return;
        }
        const urls = previews.get(p.id) || [];
        const url = urls[currentSlide];
        if (p.kind === 'ss') renderSsStage(p);
        else if (p.kind === 'cards' || p.kind === 'maxxing' || p.kind === 'endodeep') {
            // A finished render; the text is edited in the panel.
            stageKey = '';
            stage.replaceChildren(url
                ? el('div', { className: `batch-pack-stage${p.kind === 'maxxing' || p.kind === 'endodeep' ? ' is-portrait' : ''}` }, [el('img', { src: url, alt: `Slide ${currentSlide + 1}` })])
                : el('p', { className: 'batch-empty', textContent: 'Rendering…' }));
        }
        else if (p.kind === 'unhinged' || p.kind === 'story') {
            // A finished render; the text is edited in the panel and dragged right on the slide.
            stageKey = '';
            if (!dragging) stage.replaceChildren(url ? packStage(p, currentSlide, url) : el('p', { className: 'batch-empty', textContent: 'Rendering…' }));
        }
        else if (p.kind === 'pack') {
            // A starter pack slide is a finished render; text and pictures are edited in the
            // panel, and any sticker can be dragged to a new spot right on the slide.
            stageKey = '';
            if (!dragging) stage.replaceChildren(url
                ? packStage(p, currentSlide, url)
                : el('p', { className: 'batch-empty', textContent: 'Rendering… The first render of a new photo cuts out the woman, about 3 seconds.' }));
        }
        else {
            stageKey = '';
            showLiveStage(p, stage);
            // A sent post is final: its canvas stays visible but no longer takes edits.
            liveEditor.exporting = ['sent', 'sending'].includes(p.status);
        }
        strip.replaceChildren(...p.slides.map((_, i) => {
            const b = el('button', { type: 'button', className: `batch-thumb${i === currentSlide ? ' is-current' : ''}${p.slides[i]?.aspect === '3:4' ? ' is-3x4' : ''}${isTwoByThree(p, p.slides[i]) ? ' is-2x3' : ''}${['congrats', 'explain'].includes(p.slides[i]?.look) ? ' is-4x5' : ''}`, title: `Slide ${i + 1}` });
            b.setAttribute('aria-label', `Show slide ${i + 1}`);
            if (urls[i]) b.append(el('img', { src: urls[i], alt: '' })); else b.textContent = String(i + 1);
            b.addEventListener('click', () => { currentSlide = i; renderReview(); });
            return b;
        }));
    }
    // The editor column: a sticky decision bar (who, what, status, approve/reject) on top, then
    // one accordion per job. It grew one field at a time into a single long column where the
    // approve button sat below ten groups; the sections keep the slide's text in reach and fold
    // the post-wide settings away. Which sections are open is remembered in this browser.
    const ACC_KEY = 'batch_editor_open';
    const ACC_DEFAULT = { text: true };
    function accOpen() { try { return { ...ACC_DEFAULT, ...JSON.parse(localStorage.getItem(ACC_KEY) || '{}') }; } catch { return { ...ACC_DEFAULT }; } }
    function section(key, title, meta, children) {
        const details = el('details', { className: 'batch-acc', open: Boolean(accOpen()[key]) });
        details.dataset.section = key;
        const summary = el('summary', { className: 'batch-acc-head' }, [
            el('span', { className: 'batch-acc-title', textContent: title }),
            el('span', { className: 'batch-acc-meta', textContent: meta }),
        ]);
        details.addEventListener('toggle', () => {
            try { localStorage.setItem(ACC_KEY, JSON.stringify({ ...accOpen(), [key]: details.open })); } catch { /* storage blocked */ }
        });
        details.append(summary, el('div', { className: 'batch-acc-body' }, children.filter(Boolean)));
        return details;
    }
    const ROLE_LABEL = { question: 'Question', answer: 'Answer', hook: 'Hook', cta: 'App', point: 'Tip', skill: 'Tip', type: 'Type', app: 'App type', photo: 'Photo', cover: 'Cover', tip: 'Tip', outro: 'Outro', story: 'Story' };
    const COLOR_NAME = { '#141414': 'black', '#000000': 'black', '#ffffff': 'white', '#fdfea9': 'yellow', '#eff0b2': 'yellow' };
    const folderLabel = (set) => String(set || '').split(/[\\/]/).pop() || 'photos';

    function renderReview() {
        renderStage();
        const p = post(currentId), panel = $('editor');
        panel.replaceChildren();
        const list = reviewable();
        $('position').textContent = p ? `Post ${list.findIndex((q) => q.id === p.id) + 1} of ${list.length}` : '';
        const isVideo = p?.kind === 'video' && Boolean(p.video);
        if (!p || (!p.slides?.length && !isVideo)) return;
        const locked = ['sent', 'sending'].includes(p.status);
        const slide = isVideo ? null : p.slides[currentSlide];
        const role = isVideo ? '' : p.kind === 'ss' ? slide.ss?.role : slide.role;

        // Decision bar: stays at the top of the column while the sections below scroll.
        const approve = el('button', { type: 'button', className: 'btn btn-primary', textContent: p.status === 'approved' ? 'Approved' : 'Approve' });
        const reject = el('button', { type: 'button', className: 'btn btn-secondary', textContent: p.status === 'rejected' ? 'Rejected' : 'Reject' });
        approve.append(el('kbd', { className: 'batch-kbd', textContent: 'A' }));
        reject.append(el('kbd', { className: 'batch-kbd', textContent: 'X' }));
        approve.disabled = reject.disabled = locked || p.status === 'failed';
        // A video can be approved once its render is finished.
        if (isVideo && !p.video.ready) { approve.disabled = true; approve.title = 'Waiting for the render to finish'; }
        approve.addEventListener('click', () => decide('approved'));
        reject.addEventListener('click', () => decide('rejected'));
        panel.append(el('div', { className: 'batch-editor-top' }, [
            el('div', { className: 'batch-editor-head' }, [
                el('div', { className: 'batch-editor-who' }, [
                    accountPicker(p),
                    el('strong', { className: 'batch-editor-format', textContent: p.formatLabel }),
                ]),
                el('span', { className: `batch-badge is-${p.status}`, textContent: STATUS_LABEL[p.status] }),
            ]),
            el('div', { className: 'batch-decide' }, [approve, reject]),
        ]));
        if (p.warning) panel.append(el('p', { className: 'batch-warning', textContent: p.warning }));
        if (p.error && p.status !== 'failed') panel.append(el('p', { className: 'batch-warning', textContent: p.error }));

        // A video is finished on the server; here only its caption, sound note and an MP4 link.
        if (isVideo) {
            const info = [el('p', { className: 'batch-hint', textContent: p.video.ready
                ? `${p.video.seconds ? `${Math.round(p.video.seconds)} s · ` : ''}${p.video.type === 'kitty' ? 'With German voice. To change it, write a new one.' : 'Silent video. To change the chat or quiz itself, edit it in its own tab and render it there.'}`
                : p.video.status === 'failed' ? `Render failed: ${p.video.error || ''}` : `Rendering: ${p.video.progress || 'waiting…'}` })];
            if (p.video.ready) info.push(el('a', { href: videoSrc(p, true), className: 'btn ss-btn-quiet btn-sm', textContent: 'Download MP4' }));
            // A render lost to a server restart (or a failed one) renders again from the saved text.
            if (p.video.status === 'failed' && !locked) {
                const failed = posts.filter((q) => q.kind === 'video' && q.video?.status === 'failed' && !['sent', 'sending'].includes(q.status));
                const again = el('button', { type: 'button', className: 'btn btn-secondary btn-sm', textContent: failed.length > 1 ? `Render all ${failed.length} failed videos again` : 'Render again' });
                again.addEventListener('click', () => rerenderVideos(failed));
                info.push(again);
            }
            panel.append(section('video', 'Video', p.video.ready ? 'Rendered' : p.video.status, info));
            panel.append(isInstagram(p.channelId)
                ? section('sound', 'Sound', p.igAudio ? p.igAudio.title : 'None chosen', [igSoundPicker(p, locked)])
                : section('sound', 'Sound', p.sound ? p.sound.title : 'None chosen', [soundPicker(p, locked)]));
            panel.append(section('caption', 'Caption', p.title || 'No title yet', [
                field('Title (internal only: video posts have no title field)', p.title, (v) => { p.title = v; save(); }, 1),
                field('Description', p.description, (v) => { p.description = v; save(); }, 3),
                field('Hashtags', (p.hashtags || []).join(' '), (v) => { p.hashtags = v.split(/\s+/).filter(Boolean); save(); }, 1),
            ]));
            panel.querySelectorAll('textarea').forEach((t) => { t.disabled = locked; });
            return;
        }

        // 1. The text of the slide on screen.
        const textBody = [];
        if (p.kind === 'ss') {
            textBody.push(field('Slide text (blank line between headline and body)', slide.text, (v) => { slide.text = v; save(); refreshSsOverlay(); scheduleRerender(p, currentSlide); }, 6));
            const size = el('input', { type: 'range', min: '50', max: '170', step: '5', value: String(Math.round((slide.ssTextScale || 1) * 100)) });
            const sizeValue = el('span', { className: 'batch-range-value', textContent: `${size.value}%` });
            size.addEventListener('input', () => {
                slide.ssTextScale = Number(size.value) / 100; sizeValue.textContent = `${size.value}%`;
                refreshSsOverlay(); save(); scheduleRerender(p, currentSlide);
            });
            size.disabled = locked;
            textBody.push(el('label', { className: 'batch-field batch-range' }, [el('span', { textContent: 'Text size' }), el('div', {}, [size, sizeValue])]),
                el('p', { className: 'batch-hint', textContent: 'Drag the text on the slide to move it. Double-click it to reset position and size.' }));
        } else if (p.kind === 'cards') {
            const changed = () => { slide.headline = explainCards.headlineOf(slide); save(); scheduleRerender(p, currentSlide); };
            const hint = el('p', { className: 'batch-hint', textContent: 'Answer cards: "- " starts a bullet, **word** is bold. Question cards: *word* is italic.' });
            if (slide.role === 'hook') textBody.push(field('Cover title (*word* = italic)', slide.title, (v) => { slide.title = v; changed(); }, 2), field('Subline', slide.sub, (v) => { slide.sub = v; changed(); }, 2));
            else if (slide.role === 'question') textBody.push(field('Question', slide.q, (v) => { slide.q = v; changed(); }, 2), hint);
            else if (slide.role === 'answer') textBody.push(field('Answer', slide.body, (v) => { slide.body = v; changed(); }, 8), hint);
            else textBody.push(field('App card headline', slide.q, (v) => { slide.q = v; changed(); }, 2), field('App card text', slide.body, (v) => { slide.body = v; changed(); }, 4));
            const colours = el('button', { type: 'button', className: 'btn btn-secondary', textContent: 'Next colour' });
            colours.disabled = locked;
            colours.addEventListener('click', () => {
                const all = explainCards.TRIOS.flat(), at = all.findIndex((c) => c[0] === slide.colors?.[0]);
                slide.colors = all[(at + 1) % all.length]; save(); scheduleRerender(p, currentSlide);
            });
            textBody.push(colours);
        } else if (p.kind === 'endodeep') {
            const changed = () => { save(); scheduleRerender(p, currentSlide); };
            if (slide.role === 'cover') {
                textBody.push(field('Teil (ungerade = jenseits von Wärmflasche und Tee, gerade = Deep Dive)', String(slide.part || ''), (v) => {
                    const n = Math.round(Number(v));
                    if (n >= 1 && n <= 999) { slide.part = n; p.part = n; slide.series = n % 2 ? 'jenseits' : 'deepdive'; p.title = endoDeep.coverTitle(n); slide.headline = p.title; changed(); }
                }, 1));
            } else if (slide.role === 'tier') {
                textBody.push(field('Title', slide.title || '', (v) => { slide.title = v; changed(); }, 1));
                for (const [t, list] of Object.entries(slide.tiers || {})) list.forEach((it, i) => textBody.push(
                    field(`${t} ${i + 1}${i === 0 ? ` (${slide.tierDesc?.[t] || ''})` : ''}`, it.label, (v) => { it.label = v; changed(); }, 1)));
                textBody.push(el('p', { className: 'batch-hint', textContent: 'S+ says "nächste slide erklärt", F ends with "? deine option (kommentar)". Labels: 1 to 3 words, no drug names.' }));
            } else if (slide.role === 'splus') {
                textBody.push(field('S+ headline', slide.headline || '', (v) => { slide.headline = v; changed(); }, 1));
                (slide.items || []).forEach((it, i) => textBody.push(
                    field(`S+ ${i + 1} label`, it.label, (v) => { it.label = v; changed(); }, 1),
                    field(`S+ ${i + 1} line`, it.line, (v) => { it.line = v; changed(); }, 2)));
                textBody.push(field('Endumi row', slide.appLine || '', (v) => { slide.appLine = v; changed(); }, 3),
                    field('Line above the store card', slide.cta || '', (v) => { slide.cta = v; changed(); }, 1));
            } else {
                const pick = el('select', { className: 'select-input' }, endoDeep.LAYOUTS.map((l) => el('option', { value: l, textContent: endoDeep.LAYOUT_LABEL[l], selected: (slide.layout || 'grid') === l })));
                pick.disabled = locked;
                pick.addEventListener('change', async () => {
                    slide.layout = pick.value; p.endoDeepLayout = pick.value;
                    if (slide.layout === 'hero' && !slide.hero) slide.hero = endoDeepSecondHero(p, (await maxxingNames(endoDeep.SET.hero)).map((n) => `${n}.png`), endoDeepCoverPictures(p));
                    changed(); renderAll();
                });
                textBody.push(el('label', { className: 'batch-field' }, [el('span', { textContent: 'Layout of slide 2' }), pick]));
                textBody.push(field('Title', slide.title || '', (v) => { slide.title = v; changed(); }, 1));
                (slide.cells || []).forEach((c, i) => textBody.push(
                    field(`Cell ${i + 1} label${c.app ? ' (Endumi)' : ''}`, c.label, (v) => { c.label = v; changed(); }, 1),
                    field(`Cell ${i + 1} text`, c.body, (v) => { c.body = v; changed(); }, 2)));
                textBody.push(el('p', { className: 'batch-hint', textContent: 'Cell 9 is always "? deine option (kommentar)". Write effects with "kann", no healing promises, no drug names.' }));
            }
        } else if (p.kind === 'maxxing') {
            const changed = () => { save(); scheduleRerender(p, currentSlide); };
            if (slide.role === 'cover') {
                textBody.push(field('Part number', String(slide.part || ''), (v) => {
                    const n = Math.round(Number(v));
                    if (n >= 1 && n <= 999) { slide.part = n; p.part = n; p.title = `how to DBTmaxxing pt${n}`; changed(); }
                }, 1), field('Line under DBTmaxxing', slide.sub || '', (v) => { slide.sub = v; changed(); }, 1));
                const coverPick = el('select', { className: 'select-input' }, dbtMaxxing.COVERS.map((l) => el('option', { value: l, textContent: MAXXING_COVER_LABEL[l], selected: (slide.coverLayout || 'classic') === l })));
                coverPick.disabled = locked;
                coverPick.addEventListener('change', async () => {
                    p.coverLayout = coverPick.value;
                    try { await maxxingApplyCover(p); } catch (error) { notify(error.message, 'error'); }
                    changed(); renderAll();
                });
                textBody.push(el('label', { className: 'batch-field' }, [el('span', { textContent: 'Layout of slide 1' }), coverPick]));
            } else if (slide.role === 'tier') {
                textBody.push(field('Title', slide.title || '', (v) => { slide.title = v; changed(); }, 1));
                for (const [t, list] of Object.entries(slide.tiers || {})) list.forEach((it, i) => textBody.push(
                    field(`${t} ${i + 1}${i === 0 ? ` (${slide.tierDesc?.[t] || ''})` : ''}`, it.label, (v) => { it.label = v; changed(); }, 1)));
                textBody.push(el('p', { className: 'batch-hint', textContent: 'S+ says "next slide explained", F ends with "? your option (comment)". Labels: 1 to 3 words.' }));
            } else if (slide.role === 'splus') {
                textBody.push(field('S+ headline', slide.headline || '', (v) => { slide.headline = v; changed(); }, 1));
                (slide.items || []).forEach((it, i) => textBody.push(
                    field(`S+ ${i + 1} label`, it.label, (v) => { it.label = v; changed(); }, 1),
                    field(`S+ ${i + 1} line`, it.line, (v) => { it.line = v; changed(); }, 2)));
                textBody.push(field('DBT-Mind row', slide.appLine || '', (v) => { slide.appLine = v; changed(); }, 3),
                    field('Line above the store card', slide.cta || '', (v) => { slide.cta = v; changed(); }, 1));
            } else {
                const pick = el('select', { className: 'select-input' }, dbtMaxxing.LAYOUTS.map((l) => el('option', { value: l, textContent: MAXXING_LAYOUT_LABEL[l], selected: (slide.layout || 'grid') === l })));
                pick.disabled = locked;
                pick.addEventListener('change', async () => {
                    slide.layout = pick.value; p.maxxingLayout = pick.value;
                    if (slide.layout === 'hero' && !slide.hero) {
                        const heroes = (await maxxingNames(dbtMaxxing.SET.hero)).map((n) => `${n}.png`).filter((n) => n !== p.slides[0]?.hero?.name);
                        if (heroes.length) slide.hero = { set: dbtMaxxing.SET.hero, name: pickFresh(p.channelId, dbtMaxxing.SET.hero, heroes, 1)[0] };
                    }
                    changed(); renderAll();
                });
                textBody.push(el('label', { className: 'batch-field' }, [el('span', { textContent: 'Layout of slide 2' }), pick]));
                textBody.push(field('Title', slide.title || '', (v) => { slide.title = v; changed(); }, 1));
                (slide.cells || []).forEach((c, i) => textBody.push(
                    field(`Cell ${i + 1} label${c.app ? ' (app cell)' : ''}`, c.label, (v) => { c.label = v; changed(); }, 1),
                    field(`Cell ${i + 1} text`, c.body, (v) => { c.body = v; changed(); }, 2)));
                textBody.push(el('p', { className: 'batch-hint', textContent: 'Cell 9 is always "? your option (comment)". Long texts shrink to fit their cell.' }));
            }
        } else if (p.kind === 'unhinged') {
            const changed = () => { save(); scheduleRerender(p, currentSlide); };
            if (slide.role === 'clean_tip') {
                textBody.push(field(`Headline (the trick)${slide.app ? ' (app tip)' : ''}`, slide.headline, (v) => { slide.headline = v; changed(); }, 2),
                    field('Script line under it (optional)', slide.small, (v) => { slide.small = v; changed(); }, 1),
                    field('Tip text', slide.body, (v) => { slide.body = v; changed(); }, 4));
            } else if (slide.role === 'clean_cover') {
                textBody.push(field('Part', String(slide.part || ''), (v) => { slide.part = Number(v) || slide.part; slide.headline = `bpd tips but make it unhinged pt. ${slide.part}`; changed(); }, 1));
            } else if (slide.role === 'equation') {
                textBody.push(field('Moment', slide.problem, (v) => { slide.problem = v; changed(); }, 2),
                    field(`Trick, in green${slide.app ? ' (app trick)' : ''}`, slide.trick, (v) => { slide.trick = v; changed(); }, 2),
                    field('Result', slide.result, (v) => { slide.result = v; changed(); }, 1),
                    el('p', { className: 'batch-hint', textContent: 'Each label should stay within 3 lines on the slide.' }));
            } else {
                textBody.push(field(slide.role === 'cover' ? 'Cover text' : slide.role === 'outro' ? 'Outro text' : `Tip${slide.weird ? ' (the bizarre one)' : ''}${slide.app ? ' (app tip)' : ''}`, slide.headline, (v) => { slide.headline = v; changed(); }, slide.role === 'tip' ? 4 : 2));
                if (slide.role !== 'cover') textBody.push(field('Small line underneath (optional)', slide.small, (v) => { slide.small = v; changed(); }, 1));
            }
        } else if (p.kind === 'story') {
            const changed = () => { save(); scheduleRerender(p, currentSlide); };
            const hack = p.storyMode === 'hack';
            const mirrorHook = storySlides.isMirrorHook(slide);
            if (p.storyMode === 'cozylist') {
                const sp = slide.spec || (slide.spec = {});
                const edit = (k, label, rows) => field(label, sp[k] || '', (v) => { sp[k] = v; save(); }, rows);
                if (sp.role === 'cover') textBody.push(edit('kicker', 'Small caps above the title', 1), edit('title', 'Title', 2), edit('pill', 'Search pill', 1));
                else if (sp.role === 'outro') textBody.push(edit('question', 'Question on the card', 1));
                else {
                    textBody.push(edit('name', 'Big name', 1), edit('tag', 'Tagline (caps)', 1), edit('body', 'Short line', 3), edit('search', 'Search bar', 1), edit('st1', 'Sticker note 1', 1), edit('st2', 'Sticker note 2', 1));
                    if (sp.screen && ['note', 'checklist', 'worksheet'].includes(sp.screen.kind)) textBody.push(field('Phone screen: title, then one line per row', [sp.screen.title || '', ...(sp.screen.lines || [])].join('\n'), (v) => { const [t, ...rows] = v.split('\n'); sp.screen = { ...sp.screen, title: t.trim(), lines: rows.map((r) => r.trim()).filter(Boolean) }; save(); }, 5));
                    if (sp.screen?.kind === 'lock') textBody.push(field('Lock screen sentence', sp.screen.text || '', (v) => { sp.screen = { ...sp.screen, text: v }; save(); }, 2));
                    if (sp.screen?.kind === 'scene') textBody.push(field('Phone screen picture', sp.screen.scene || '', (v) => { sp.screen = { ...sp.screen, scene: v }; save(); }, 3));
                }
                textBody.push(el('p', { className: 'batch-hint', textContent: `The words are part of the picture: change them here, then "Draw this slide again" under Picture. Family: ${p.storySource?.family || ''}, theme ${sp.theme || ''}. No em dashes.` }));
            } else if (p.storyMode === 'congrats') {
                const cover = slide.role === 'hook';
                textBody.push(field(cover ? 'Cover (one line each)' : 'Prize', slide.headline, (v) => { slide.headline = v; changed(); }, cover ? 3 : 1));
                textBody.push(field(cover ? 'Line at the bottom' : 'Text', slide.body || '', (v) => { slide.body = v; changed(); }, cover ? 1 : 3));
                if (slide.entries) slide.entries.forEach((entry, i) => textBody.push(field(`App entry ${i + 1}: time | mood 1 to 10 | text`, [entry.time, entry.mood, entry.text].join(' | '), (v) => {
                    const [time = '', mood = '', ...rest] = v.split('|');
                    slide.entries[i] = { time: time.trim(), mood: Number(mood) || 5, text: rest.join('|').trim() }; changed();
                }, 1)));
                else if (!cover) textBody.push(field('White box', slide.box || '', (v) => { slide.box = v; changed(); }, 2));
                textBody.push(el('p', { className: 'batch-hint', textContent: slide.role === 'cta' ? 'The app slide. Check that the app really does what it says. Text and card drag on their own.' : `Topic: ${p.storySource?.topic || 'your own'}. Text and box drag on their own; the corner square resizes them.` }));
            } else if (p.storyMode === 'explain') {
                const two = ['hook', 'end'].includes(slide.role), src = p.storySource || {};
                textBody.push(field(slide.role === 'hook' ? 'Cover (one line each)' : two ? 'What they say' : 'Text', slide.headline, (v) => { slide.headline = v; changed(); }, two ? 2 : 5));
                if (two) textBody.push(field(slide.role === 'hook' ? 'Small line under it' : 'What she answers', slide.body || '', (v) => { slide.body = v; changed(); }, 1));
                if (slide.card) textBody.push(field('Number on the app card (0 to 100)', String(slide.card.level), (v) => { slide.card = { ...slide.card, level: Math.max(0, Math.min(100, Math.round((Number(v) || 0) / 10) * 10)) }; changed(); }, 1));
                textBody.push(el('p', { className: 'batch-hint', textContent: slide.role === 'cta' ? 'The app slide. Check that the app really does what it says. Text and card drag on their own.' : `Topic ${src.number} of ${src.of}, round ${src.round}. The topics come in a fixed order and start again after the last one.` }));
            } else if (p.storyMode === 'endodump') {
                const label = slide.role === 'notes' ? 'Notiz (Titel, eine Leerzeile, dann pro Zeile "ding N/10 | (kurze Klammer)")'
                    : slide.role === 'hook' ? 'Hook (pinke Schrift), eine Leerzeile, dann die kleine Zeile darunter'
                        : 'Text (Hauptzeile, eine Leerzeile, dann die kleinere Zeile)';
                textBody.push(field(label, slide.headline, (v) => { slide.headline = v; changed(); }, slide.role === 'notes' ? 8 : 4));
                textBody.push(el('p', { className: 'batch-hint', textContent: slide.role === 'card' ? 'Die Karte zeigt Endumi; der Text nennt die App nie (nur die Bewertung darf "(ich nutz endumi)" sagen). Beispieldaten auf der Karte: 14 von 30 Tagen.' : `Folge: ${p.storySource?.family || 'eigene'}. Kein Heilversprechen, keine Medikamente. Text ziehen zum Verschieben.` }));
            } else if (p.storyMode === 'mood') {
                const label = slide.role === 'hook' ? 'Hook (big lines, the last one largest; a blank line, then the line under the photo)'
                    : slide.role === 'chart' ? (slide.chartHook ? 'Hook above the chart (one block), a blank line, then the text under the chart' : 'Text under the chart (a blank line between paragraphs)')
                        : slide.role === 'plan' ? 'Checklist (title, a blank line, one "when | what" per line; a blank line and an optional foot line)'
                            : 'Tip (blank lines between: move, when, what she does, why)';
                textBody.push(field(label, slide.headline, (v) => { slide.headline = v; changed(); }, slide.role === 'hook' ? 4 : 7));
                textBody.push(el('p', { className: 'batch-hint', textContent: slide.role === 'story' ? 'The second block (when) and the last (why) are set smaller. Keep the why hedged: "can", "often", never a promise.' : slide.role === 'chart' ? 'The chart is the app’s Mood Progress card (client/assets/mood/mood_card.png). Drag the text to move it.' : `Angle: ${p.storySource?.angle || 'your own'}. Drag to move.` }));
            } else
            textBody.push(field(mirrorHook ? 'Hook (four blocks with a blank line between them: big words, connector, symptom, last line)' : slide.role === 'hook' ? 'Hook' : slide.role === 'cta' ? (hack ? 'App hack' : 'App slide') : hack ? 'Hack (blank line between the hack and its reason)' : 'Story', slide.headline, (v) => { slide.headline = v; changed(); }, hack ? 6 : slide.role === 'hook' ? 2 : 3));
            if (['mood', 'endodump', 'congrats', 'explain'].includes(p.storyMode)) { /* hint added above */ }
            else if (hack) textBody.push(el('p', { className: 'batch-hint', textContent: mirrorHook ? `Topic: ${p.storySource?.topic || 'none'}. Hook wording: ${p.storySource?.hookShape || 'your own'}. Drag each of the three text blocks on its own; the corner square resizes all three.` : slide.role === 'hook' ? `Topic: ${p.storySource?.topic || 'none'}. Drag the text to move it, the corner square to resize it.` : 'Check that the hack is something you would stand behind, and that the app hack says only what the app does.' }));
            // What this post was written from, so the user can check every line is true for them.
            else if (slide.role === 'hook') {
                const src = p.storySource || {};
                textBody.push(el('p', { className: 'batch-hint', textContent: src.feature
                    ? `Part ${p.part || 1} of the series, about ${src.feature}. Check that the app really does what the slides say.`
                    : `Theme: ${src.theme || 'none'}. ${src.notes?.length ? `${src.notes.length} of your real details are in it; check the other lines.` : 'Details of the waiting are filled in by the model: change what was not like that for you two.'}` }));
            }
        } else if (p.kind === 'pack') {
            const changed = () => { save(); scheduleRerender(p, currentSlide); };
            if (slide.role === 'hook') {
                textBody.push(field('Cover title', slide.headline, (v) => { slide.headline = v; changed(); }, 2),
                    field('Subtitle', slide.sub, (v) => { slide.sub = v; changed(); }, 1));
            } else {
                textBody.push(field('Type', slide.headline, (v) => { slide.headline = v; changed(); }, 2));
                [0, 1, 2].forEach((k) => textBody.push(field(`Quote ${k + 1}`, slide.quotes[k], (v) => { slide.quotes[k] = v; changed(); }, 1)));
                textBody.push(field('Pantone colour name', slide.pantone.name, (v) => { slide.pantone.name = v; changed(); }, 1));
            }
        } else {
            const keys = [['headline', 'Headline'], ['body', slide.role === 'hook' ? 'Subtitle' : 'Explanation']];
            if (slide.role === 'point') keys.push(['leftLabel', 'Left caption'], ['rightLabel', 'Right caption']);
            for (const [key, labelText] of keys) textBody.push(field(labelText, slide[key], (v) => { slide[key] = v; save(); refreshLive(); scheduleRerender(p, currentSlide); }, key === 'body' ? 3 : 2));
        }
        panel.append(section('text', 'Slide text', `Slide ${currentSlide + 1} of ${p.slides.length} · ${(p.healing && role === 'app' ? 'App' : ROLE_LABEL[role]) || role || ''}`, textBody));

        // 2. Photos: this slide's photo, and the theme for the slides after the hook.
        const photoBody = [];
        let photoMeta = '';
        if (p.kind === 'ss') {
            if (role === 'hook') photoBody.push(hookPicker(p, slide, locked));
            const imageButton = el('button', { type: 'button', id: 'batch-new-image', className: 'btn btn-secondary', textContent: role === 'hook' ? 'Random hook photo' : 'New photo for this slide' });
            imageButton.disabled = locked;
            imageButton.addEventListener('click', () => newImage());
            photoBody.push(imageButton);
            if (state.ssStepPhotoSets?.length && !p.healing) {
                const theme = el('select', { className: 'select-input' });
                theme.append(...state.ssStepPhotoSets.map((s) => new Option(/pink$/i.test(s.id) ? 'Pink skies' : 'Green fields', s.id)));
                theme.value = p.stepSet;
                theme.disabled = locked;
                theme.addEventListener('change', () => changeTheme(p, theme.value));
                photoBody.push(el('label', { className: 'batch-field' }, [el('span', { textContent: 'Photo theme for slides 2 onwards' }), theme]));
            }
            photoMeta = role === 'hook' || p.healing ? folderLabel(slide.imageRef?.set) : (/pink$/i.test(p.stepSet || '') ? 'Pink skies' : /green$/i.test(p.stepSet || '') ? 'Green fields' : folderLabel(p.stepSet));
        } else if (p.kind === 'unhinged') {
            if (slide.role === 'equation') {
                [['a', 'New moment photo'], ['b', 'New trick photo'], ['c', 'New result photo']].forEach(([k, text]) => {
                    const button = el('button', { type: 'button', className: 'btn btn-secondary', textContent: text });
                    button.disabled = locked;
                    button.addEventListener('click', async () => {
                        button.disabled = true;
                        try { await newMathPhoto(p, slide, k); save(); scheduleRerender(p, currentSlide); renderAll(); }
                        catch (error) { notify(`No new photo: ${error.message}`, 'error'); button.disabled = false; }
                    });
                    photoBody.push(button);
                });
                photoBody.push(el('p', { className: 'batch-hint', textContent: `From "${unhingedMath.MEME_SET}". The file name decides the spot: sad faces for the moment, silly ones for the trick, sleepy or happy ones for the result.` }));
            } else if (slide.role !== 'cover' && slide.role !== 'clean_cover') {
                const button = el('button', { type: 'button', className: 'btn btn-secondary', textContent: 'New cat photo' });
                button.disabled = locked;
                button.addEventListener('click', async () => {
                    button.disabled = true;
                    try { await newUnhingedPhoto(p, slide); save(); scheduleRerender(p, currentSlide); renderAll(); }
                    catch (error) { notify(`No new photo: ${error.message}`, 'error'); button.disabled = false; }
                });
                photoBody.push(button, el('p', { className: 'batch-hint', textContent: slide.photo?.set ? `From "${slide.photo.set}".` : `Stand-in: a library cat on a room photo. Put full cat meme photos into "${unhingedTips.MEME_SET}" to use real ones.` }));
            }
            if (slide.role === 'cover' || slide.role === 'clean_cover') {
                const hookMath = isMath(p) || isClean(p);
                const button = el('button', { type: 'button', className: 'btn btn-secondary', textContent: 'Next hook image' });
                button.disabled = locked;
                button.addEventListener('click', async () => {
                    button.disabled = true;
                    try { const cover = await nextUnhingedHook(p.channelId, hookMath); if (!cover) throw new Error(`"${(hookMath ? unhingedMath : unhingedTips).HOOK_SET}" is empty`); slide.photo = cover; save(); scheduleRerender(p, currentSlide); renderAll(); }
                    catch (error) { notify(`No hook image: ${error.message}`, 'error'); button.disabled = false; }
                });
                photoBody.push(button, el('p', { className: 'batch-hint', textContent: `Hook images from "${(hookMath ? unhingedMath : unhingedTips).HOOK_SET}" go round in order${isClean(p) ? ', cut out by the server' : ''}.` }));
            }
            photoMeta = slide.role === 'clean_cover' ? 'Hook image (cut out)' : slide.role === 'cover' ? (slide.photo?.set ? 'Hook image' : 'Emoji cover') : slide.role === 'equation' ? 'Meme photos' : slide.photo?.set ? 'Meme photo' : 'Stand-in cat';
        } else if (p.kind === 'story') {
            const act = (label, run) => {
                const button = el('button', { type: 'button', className: 'btn btn-secondary', textContent: label });
                button.disabled = locked;
                button.addEventListener('click', async () => {
                    button.disabled = true;
                    try { await run(); save(); scheduleRerender(p, currentSlide); renderAll(); }
                    catch (error) { notify(`No new photo: ${error.message}`, 'error'); button.disabled = false; }
                });
                return button;
            };
            // The mood chart and the checklist are drawn on cream: nothing to pick.
            if (p.storyMode === 'cozylist') {
                photoBody.push(act(`Draw this slide again (about $${COZY_PRICE.toFixed(2)})`, async () => {
                    if (!(await drawCozySlides(p, [currentSlide]))) throw new Error(slide.error || 'the image model returned no picture, try again');
                }));
                if (slide.problems?.length) photoBody.push(el('p', { className: 'batch-hint', textContent: `Spelling check still saw: ${slide.problems.join('; ')}` }));
                if (slide.error) photoBody.push(el('p', { className: 'batch-hint', textContent: `Last try failed: ${slide.error}` }));
                photoBody.push(el('p', { className: 'batch-hint', textContent: 'Drawn by gpt-image 2.6 from our own style slides in "Posts/Cozy List/Style"; the app screens come from "Posts/Cozy List/Screens" and "App".' }));
            } else if (p.storyMode === 'congrats') {
                const next = { '': 'top', top: 'split', split: 'bottom', bottom: '' };
                photoBody.push(act('New photo', () => newStoryPhoto(p, slide)));
                photoBody.push(act(`Move the text (now: ${slide.place || 'automatic'})`, () => { slide.place = next[slide.place || '']; delete slide.offsets; }));
                photoBody.push(el('p', { className: 'batch-hint', textContent: `From "${congratsSlides.SET}", least used first. The prize was written about this photo, so change the text with it.` }));
                photoBody.push(storyPhotoPicker(p, slide, locked));
            } else if (p.storyMode === 'explain') {
                const next = { '': 'strip', strip: 'photo', photo: '' };
                photoBody.push(act('New photo', () => newStoryPhoto(p, slide)));
                photoBody.push(act(`Text on: ${{ strip: 'black strip', photo: 'the photo' }[slide.place] || 'automatic'}`, () => { slide.place = next[slide.place || '']; delete slide.offsets; }));
                photoBody.push(el('p', { className: 'batch-hint', textContent: 'The first folder has the photos picked for this topic, the second one is the shared animal pool.' }));
                photoBody.push(storyPhotoPicker(p, slide, locked));
            } else if (p.storyMode === 'endodump' && slide.role === 'notes') {
                photoBody.push(el('p', { className: 'batch-hint', textContent: 'Diese Slide hat kein Foto: sie ist eine gezeichnete Notiz.' }));
            } else if (p.storyMode === 'mood' && (slide.role === 'chart' || slide.role === 'plan')) {
                photoBody.push(el('p', { className: 'batch-hint', textContent: 'This slide has no photo: it is drawn on cream.' }));
            } else {
            // Old look of the weird hacks: the photo is made from this description, and can be made again.
            if (p.hackLook === 'old' && slide.role === 'story') {
                photoBody.push(field('What the photo shows (words in "quotation marks" are written in the photo)', slide.scene || '', (v) => { slide.scene = v; save(); }, 4));
                photoBody.push(act(`Make a new photo (about $${HACK_PHOTO_PRICE.toFixed(2)})`, async () => {
                    if (!String(slide.scene || '').trim()) throw new Error('describe what the photo shows first');
                    const [photo] = await makeHackPhotos(p, [{ scene: slide.scene, shot: slide.shot || 'object', slide: currentSlide + 1 }]);
                    if (!photo) throw new Error('the image model returned no photo, try again');
                    slide.photo = photo;
                }));
            }
            photoBody.push(act(p.hackLook === 'old' && slide.role === 'story' ? 'Folder photo instead' : 'New photo', () => newStoryPhoto(p, slide)));
            if (slide.role !== 'cta') photoBody.push(act('New crop', () => { slide.photo = { ...slide.photo, ...storySlides.freshCrop() }; }));
            photoBody.push(el('p', { className: 'batch-hint', textContent: `From "${slide.photo?.set || storySlides.SET}", least used first. Add photos to that folder and they join the next batch.` }));
            photoBody.push(storyPhotoPicker(p, slide, locked), storyDimControl(p, slide, locked));
            }
            photoMeta = p.storyMode === 'explain' ? (slide.photo?.name || '').replace(/^s\d[a-z]?__/, '').split('__')[0].replace(/-/g, ' ') : p.storyMode === 'congrats' ? (slide.photo?.name || '').split('__')[0].replace(/-/g, ' ') : p.storyMode === 'cozylist' ? (slide.photo ? (slide.problems?.length ? 'Check spelling' : 'Drawn') : 'Not drawn') : p.storyMode === 'endodump' ? (slide.role === 'notes' ? 'Notiz' : slide.role === 'hook' ? 'Hook-Foto' : `${slide.role === 'card' ? 'Karte + ' : ''}Dunkel ${Math.round((Number(slide.dim) || 0) * 100)}%`) : p.storyMode === 'mood' ? (slide.role === 'chart' ? (slide.card ? 'Data card' : 'Mood chart') : slide.role === 'plan' ? 'Checklist' : slide.role === 'hook' ? ((slide.hookLook || 'mirror') === 'mirror' ? 'Mirror selfie' : 'Hook photo') : `Dark layer ${Math.round((Number(slide.dim) || 0) * 100)}%`) : p.storyMode === 'hack' ? (slide.role === 'hook' ? 'Hook photo' : `Dark layer ${Math.round((Number(slide.dim) || 0) * 100)}%`) : slide.role === 'cta' || slide.wish === 'app' ? 'App' : 'Couple photo';
        } else if (p.kind === 'pack') {
            photoBody.push(packImageTools(p, slide, locked));
            photoMeta = slide.role === 'hook' ? `${slide.women?.length || 0} women` : slide.woman?.name || '';
        } else if (p.kind === 'endodeep') {
            photoBody.push(endoDeepImageTools(p, slide, locked));
            photoMeta = slide.role === 'cover' ? (slide.hero?.name || '').replace(/\.png$/, '') : `${(slide.cells || []).filter((c) => c.image).length} pictures`;
        } else if (p.kind === 'maxxing') {
            photoBody.push(maxxingImageTools(p, slide, locked));
            photoMeta = slide.role === 'cover' ? (slide.hero?.name || '').replace(/\.png$/, '') : `${(slide.cells || []).filter((c) => c.image).length} pictures`;
        } else if (p.kind !== 'cards') {
            photoBody.push(memeImageTools(p, slide, locked));
            const placed = (p.scenes?.[currentSlide]?.images || []).filter((o) => !o.gauge && !o.template).length;
            photoMeta = role === 'cta' ? 'App slide' : `${placed} on this slide`;
        }
        if (p.kind !== 'cards') panel.append(section('photos', p.kind === 'ss' ? 'Photos' : p.kind === 'pack' ? 'Woman, objects, colour' : p.kind === 'maxxing' ? 'Pictures' : 'Images', photoMeta, photoBody));

        // 3-5. Post-wide settings.
        if (p.kind === 'ss') {
            const style = styleOf(p);
            panel.append(section('style', 'Text style', `${style.fontFamily} · ${COLOR_NAME[String(style.textColor).toLowerCase()] || style.textColor}${style.outlineEnabled ? ' · outline' : ''}`, [textStylePicker(p, locked)]));
        }
        // Meta allows no API music on photo carousels; a sound is added in the Instagram app.
        panel.append(isInstagram(p.channelId)
            ? section('sound', 'Sound', 'Not via API', [el('p', { className: 'batch-hint', textContent: 'Instagram carousels cannot get music through the API. Add a sound in the Instagram app after it goes live, or use a video format for sound.' })])
            : section('sound', 'Sound', p.sound ? p.sound.title : 'None chosen', [soundPicker(p, locked)]));
        panel.append(section('caption', 'Caption', p.title ? p.title : 'No title yet', [
            field('Title', p.title, (v) => { p.title = v; save(); }, 1),
            field('Description', p.description, (v) => { p.description = v; save(); }, 3),
            field('Hashtags', (p.hashtags || []).join(' '), (v) => { p.hashtags = v.split(/\s+/).filter(Boolean); save(); }, 1),
        ]));
        panel.querySelectorAll('textarea').forEach((t) => { t.disabled = locked; });
    }
    // Slide 1 can take any photo from any hook folder, like the Slideshows tab's picker.
    let hookSets = null;
    async function hookFolders() {
        hookSets ??= ((await api('/image-library')).sets || []).filter((s) => /hook|couple/i.test(s.id));
        return hookSets;
    }
    function hookPicker(p, slide, locked) {
        const wrap = el('div', { className: 'batch-hook-picker' });
        const select = el('select', { className: 'select-input' });
        const grid = el('div', { className: 'ss-library-grid batch-hook-grid' });
        const more = el('button', { type: 'button', className: 'btn ss-btn-quiet btn-sm', hidden: true });
        let expanded = false;
        const folderName = (id) => { const name = String(id).split(/[\\/]/).pop() || id; return name.charAt(0).toUpperCase() + name.slice(1); };
        async function fill() {
            const set = select.value;
            // Photos from the account's last 40 posts go to the end, greyed out; a click still takes one.
            const blocked = blockedHooks(p);
            const isBlocked = (name) => blocked.has(`${set}|${name}`);
            const names = (await folderImages(set)).slice().sort((a, b) => isBlocked(a) - isBlocked(b));
            const visible = expanded ? names : names.slice(0, 12);
            grid.replaceChildren(...visible.map((name) => {
                const used = isBlocked(name);
                const button = el('button', { type: 'button', className: `ss-library-thumb-wrap${slide.imageRef?.set === set && slide.imageRef?.name === name ? ' is-selected' : ''}${used ? ' is-recent' : ''}`, title: used ? 'Used in this account\'s last 40 posts' : 'Use this photo on slide 1' });
                button.disabled = locked;
                button.append(el('img', { className: 'ss-library-thumb', loading: 'lazy', src: ssLibraryFileUrl(set, name), alt: `Hook photo ${name}` }));
                button.addEventListener('click', () => {
                    slide.imageRef = { set, name }; p.hookSet = set;
                    recordHook(p, set, name);
                    refreshPostColor(p).then(() => { save(); previews.set(p.id, []); renderReview(); ensurePreviews(p); });
                    save();
                    grid.querySelectorAll('.is-selected').forEach((b) => b.classList.remove('is-selected'));
                    button.classList.add('is-selected');
                    renderStage(); ensurePreviews(p, currentSlide);
                });
                return button;
            }));
            if (!names.length) grid.append(el('p', { className: 'batch-hint', textContent: 'No photos in this folder.' }));
            more.hidden = names.length <= 12;
            more.textContent = expanded ? 'Show fewer' : `Show all ${names.length}`;
        }
        hookFolders().then((sets) => {
            select.append(...sets.map((s) => new Option(`${folderName(s.id)} (${s.count})`, s.id)));
            select.value = slide.imageRef?.set && sets.some((s) => s.id === slide.imageRef.set) ? slide.imageRef.set : sets[0]?.id || '';
            if (select.value) fill().catch(() => {});
        }).catch(() => grid.append(el('p', { className: 'batch-hint', textContent: 'Hook folders could not load.' })));
        select.disabled = locked;
        select.addEventListener('change', () => { expanded = false; fill().catch(() => {}); });
        more.addEventListener('click', () => { expanded = !expanded; fill().catch(() => {}); });
        wrap.append(el('label', { className: 'batch-field' }, [el('span', { textContent: 'Hook photo folder' }), select]), grid, more);
        return wrap;
    }
    // ---- Sound ----------------------------------------------------------------------------------
    // TikTok's posting API cannot attach a sound, so the pick travels as a caption line (name,
    // artist, link) to the inbox draft, where it is added by hand and the line deleted. Slideshow
    // posts draw from the Slideshows tab's pool, meme posts from the meme pool.
    const soundShown = new Map();   // post id -> suggestions on screen
    let soundAudio = null;
    function stopSound() {
        if (soundAudio) { soundAudio.pause(); soundAudio = null; }
        document.querySelectorAll('.batch-sound .ss-sound-play').forEach((b) => { b.textContent = '▶'; b.dataset.playing = 'false'; });
    }
    function playSound(sound, button) {
        const wasPlaying = soundAudio?.dataset.soundId === sound.id && !soundAudio.paused;
        stopSound();
        if (wasPlaying) return;
        // An <audio> element cannot send headers, so the key rides in the query string.
        const key = (localStorage.getItem('TIKTOK_API_KEY') || localStorage.getItem('TIKTOK_API_PASSWORD') || '').trim();
        const audio = new Audio(`${API_BASE}/ss-sounds/audio?id=${encodeURIComponent(sound.id)}${key ? `&key=${encodeURIComponent(key)}` : ''}`);
        audio.dataset.soundId = sound.id;
        audio.addEventListener('ended', stopSound);
        audio.addEventListener('error', () => { stopSound(); notify('This sound cannot be played. Pick another one.', 'error'); });
        soundAudio = audio; button.textContent = '❚❚'; button.dataset.playing = 'true';
        audio.play().catch(() => stopSound());
    }
    const soundLine = (sound) => (sound ? `🎵 Sound: ${[sound.title, sound.artist].filter(Boolean).join(' – ')}${sound.link ? `\n${sound.link}` : ''}` : '');
    function soundPicker(p, locked) {
        const wrap = el('div', { className: 'batch-field batch-sound' });
        const status = el('span', { className: 'batch-hint' });
        const list = el('div', { className: 'ss-sound-list' });
        const more = el('button', { type: 'button', className: 'btn ss-btn-quiet btn-sm', textContent: 'Other suggestions' });
        more.disabled = locked;
        const card = (sound) => {
            const selected = p.sound?.id === sound.id;
            const item = el('div', { className: 'ss-sound-card', tabIndex: locked ? -1 : 0 });
            item.dataset.selected = String(selected);
            item.setAttribute('role', 'button'); item.setAttribute('aria-pressed', String(selected));
            const play = el('button', { type: 'button', className: 'ss-sound-play', textContent: '▶' });
            play.setAttribute('aria-label', `Play ${sound.title}`);
            play.addEventListener('click', (event) => { event.stopPropagation(); playSound(sound, play); });
            const main = el('div', { className: 'ss-sound-main' }, [
                el('div', { className: 'ss-sound-title', textContent: sound.title }),
                el('div', { className: 'ss-sound-meta', textContent: [sound.artist, sound.duration ? `${sound.duration}s` : ''].filter(Boolean).join(' · ') }),
            ]);
            const pick = () => {
                if (locked) return;
                // Clicking the chosen sound again clears it.
                p.sound = selected ? null : { id: sound.id, title: sound.title, artist: sound.artist || '', link: sound.link || '' };
                save(); render();
            };
            item.append(play, main, el('span', { className: 'ss-sound-check', textContent: selected ? '✓' : '' }));
            item.addEventListener('click', pick);
            item.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(); } });
            return item;
        };
        const render = () => {
            const shown = soundShown.get(p.id) || [];
            // The chosen sound stays on screen even when it is not in the current suggestions.
            const cards = p.sound && !shown.some((s) => s.id === p.sound.id) ? [p.sound, ...shown] : shown;
            list.replaceChildren(...cards.map(card));
            status.textContent = p.sound
                ? 'Goes to the end of the caption as a line with name, artist and link. Add it in TikTok, then delete the line.'
                : 'No sound chosen yet. Pick one to put it in the caption.';
        };
        const load = async (refresh = false) => {
            more.disabled = true;
            try {
                const query = new URLSearchParams({ count: '3' });
                if (p.kind === 'meme' || p.kind === 'unhinged') query.set('flow', 'meme');
                // Starter packs run on catchy pop hooks, not the meme or Vent Now sounds.
                if (p.kind === 'pack') query.set('flow', 'pack');
                const exclude = (soundShown.get(p.id) || []).map((s) => s.id).join(',');
                if (refresh && exclude) query.set('exclude', exclude);
                const data = await api(`/ss-sounds?${query}`);
                soundShown.set(p.id, data.sounds || []);
                render();
            } catch (error) { status.textContent = `Sounds could not load: ${error.message}`; }
            finally { more.disabled = locked; }
        };
        more.addEventListener('click', () => load(true));
        wrap.append(el('span', { textContent: 'Sound' }), list, el('div', { className: 'batch-sound-foot' }, [status, more]));
        render();
        if (!soundShown.has(p.id)) load();
        return wrap;
    }

    // Instagram reels take a real track: AdaptlyPost searches the catalogue Meta clears for apps
    // on this account (trending when the search is empty), and the chosen audio_id goes with the
    // post, so Instagram lays the track under the silent video itself. Kept apart from p.sound
    // (the TikTok caption line), so moving a post between accounts keeps both picks.
    const igSearchCache = new Map();   // "account|type|query" -> tracks
    // Default view: the curated cat-meme sounds (server/data/ig_sound_pool.json). Typing a
    // search switches to Meta's music search; "Trending" is that search left empty.
    let igSearch = { query: '', type: 'curated' };
    function playPreview(id, url, button) {
        const wasPlaying = soundAudio?.dataset.soundId === id && !soundAudio.paused;
        stopSound();
        if (wasPlaying || !url) return;
        const audio = new Audio(url);
        audio.dataset.soundId = id;
        audio.addEventListener('ended', stopSound);
        audio.addEventListener('error', () => { stopSound(); notify('This preview has expired or cannot play. Search again.', 'error'); });
        soundAudio = audio; button.textContent = '❚❚'; button.dataset.playing = 'true';
        audio.play().catch(() => stopSound());
    }
    function igSoundPicker(p, locked) {
        const wrap = el('div', { className: 'batch-field batch-sound' });
        const status = el('span', { className: 'batch-hint' });
        const list = el('div', { className: 'ss-sound-list' });
        const input = el('input', { type: 'search', className: 'prompt-textarea', placeholder: 'Search songs or artists', value: igSearch.query });
        input.setAttribute('aria-label', 'Search Instagram sounds');
        const type = el('select', { className: 'select-input' });
        type.append(new Option('Cat-meme sounds', 'curated'), new Option('Music (empty = trending)', 'music'), new Option('Original sounds', 'original_sound'));
        type.value = igSearch.type;
        const go = el('button', { type: 'button', className: 'btn ss-btn-quiet btn-sm', textContent: 'Search' });
        [input, type, go].forEach((c) => { c.disabled = locked; });
        let tracks = [];
        const card = (track) => {
            const selected = p.igAudio?.id === track.id;
            const item = el('div', { className: 'ss-sound-card', tabIndex: locked ? -1 : 0 });
            item.dataset.selected = String(selected);
            item.setAttribute('role', 'button'); item.setAttribute('aria-pressed', String(selected));
            const play = el('button', { type: 'button', className: 'ss-sound-play', textContent: '▶' });
            play.setAttribute('aria-label', `Play ${track.title}`);
            play.disabled = !track.preview;
            play.addEventListener('click', (event) => { event.stopPropagation(); playPreview(track.id, track.preview, play); });
            const pick = () => {
                if (locked) return;
                p.igAudio = selected ? null : { id: track.id, title: track.title, artist: track.artist, duration: track.duration, preview: track.preview };
                save(); render();
            };
            item.append(play, el('div', { className: 'ss-sound-main' }, [
                // a cat-meme sound shows the song it is; the Instagram upload it comes from goes under it
                el('div', { className: 'ss-sound-title', textContent: track.meme ? track.meme.replace(' | ', ' · ') : track.title }),
                el('div', { className: 'ss-sound-meta', textContent: [track.meme ? `IG original sound by ${track.artist}` : track.artist, track.duration ? `${track.duration}s` : ''].filter(Boolean).join(' · ') }),
            ]), el('span', { className: 'ss-sound-check', textContent: selected ? '✓' : '' }));
            item.addEventListener('click', pick);
            item.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(); } });
            return item;
        };
        const render = () => {
            const cards = p.igAudio && !tracks.some((t) => t.id === p.igAudio.id) ? [p.igAudio, ...tracks] : tracks;
            list.replaceChildren(...cards.slice(0, igSearch.type === 'curated' ? 40 : 12).map(card));
            const meta = wrap.closest('details')?.querySelector('.batch-acc-meta');
            if (meta) meta.textContent = p.igAudio ? p.igAudio.title : 'None chosen';
            if (!status.dataset.error) status.textContent = p.igAudio
                ? `Instagram puts "${p.igAudio.title}" under the reel when it goes live.`
                : 'No sound chosen: the reel goes live silent.';
        };
        const load = async () => {
            // Words typed while the curated list is shown search Meta's music catalogue.
            if (type.value === 'curated' && input.value.trim()) type.value = 'music';
            igSearch = { query: type.value === 'curated' ? '' : input.value.trim(), type: type.value };
            if (igSearch.type === 'curated') input.value = '';
            const key = `${p.channelId}|${igSearch.type}|${igSearch.query}`;
            go.disabled = true; delete status.dataset.error;
            status.textContent = igSearch.type === 'curated' ? 'Loading the cat-meme sounds… (about 8 s the first time)'
                : igSearch.query ? `Searching "${igSearch.query}"…` : 'Loading trending sounds…';
            try {
                if (!igSearchCache.has(key)) {
                    const query = new URLSearchParams({ accountId: p.channelId, type: igSearch.type, query: igSearch.query });
                    igSearchCache.set(key, (await api(`/publish/instagram-audio?${query}`)).tracks || []);
                }
                tracks = igSearchCache.get(key);
                if (!tracks.length) { status.dataset.error = '1'; status.textContent = 'Nothing found. Try other words.'; }
                render();
            } catch (error) { status.dataset.error = '1'; status.textContent = `Sounds could not load: ${error.message}`; }
            finally { go.disabled = locked; }
        };
        go.addEventListener('click', load);
        type.addEventListener('change', load);
        input.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); load(); } });
        wrap.append(el('span', { textContent: 'Instagram sound' }),
            el('div', { className: 'batch-ig-search' }, [input, type, go]),
            list, el('div', { className: 'batch-sound-foot' }, [status]));
        render();
        load();
        return wrap;
    }

    // Font, colour and outline for every slide of this post, with the Slideshows tab's font list.
    function textStylePicker(p, locked) {
        const style = styleOf(p);
        const font = el('select', { className: 'select-input' });
        const fonts = [...(elements.previewTextFontFamilySelect?.options || [])].map((o) => o.value);
        font.append(...(fonts.length ? fonts : ['TikTok Sans']).map((name) => new Option(name, name)));
        font.value = style.fontFamily;
        const color = el('input', { type: 'color', value: style.textColor, className: 'batch-color' });
        color.setAttribute('aria-label', 'Text colour');
        const outline = el('input', { type: 'checkbox', checked: style.outlineEnabled });
        let timer = null;
        const apply = () => {
            // Picking a colour by hand ends the colour chosen from the photos.
            // Picking a colour or the outline by hand ends the look chosen from the photos.
            const prev = styleOf(p);
            if (prev.textColor !== color.value || prev.outlineEnabled !== outline.checked) { p.autoColor = false; p.slides.forEach((slide) => { delete slide.textColor; }); }
            p.textStyle = { fontFamily: font.value, textColor: color.value, outlineEnabled: outline.checked };
            save();
            const frame = $('stage').querySelector('.batch-ss-stage'), overlay = frame?.querySelector('.ss-overlay-text');
            if (frame && overlay) styleOverlay(frame, overlay, slideStyle(p, p.slides[currentSlide]));
            // Every slide changes, so the strip re-renders once the picking has settled.
            clearTimeout(timer);
            timer = setTimeout(() => { previews.set(p.id, []); ensurePreviews(p); }, 400);
        };
        for (const input of [font, color, outline]) { input.disabled = locked; input.addEventListener('input', apply); input.addEventListener('change', apply); }
        const swatches = textColorSwatches(color, apply);
        return el('div', { className: 'batch-field' }, [
            el('span', { textContent: 'Text style for all slides' }),
            el('div', { className: 'batch-style-row' }, [
                font,
                el('div', { className: 'batch-color-pick' }, [color, swatches]),
                el('label', { className: 'batch-check' }, [outline, el('span', { textContent: 'Outline' })]),
            ]),
        ]);
    }
    async function changeTheme(p, set) {
        try {
            const steps = shuffle(await folderImages(set));
            if (!steps.length) throw new Error('That photo folder is empty.');
            p.stepSet = set;
            // Every slide after the hook gets its own photo (an older post that repeated one gets
            // them split up here too); slides that pick their own text colour get it measured.
            let next = 0;
            p.slides.forEach((slide) => {
                if (slide.ss.role === 'hook') return;
                slide.imageRef = { set, name: steps[next++ % steps.length] };
            });
            await refreshPostColor(p);
            save();
            previews.set(p.id, []);
            renderStage(); await ensurePreviews(p);
        } catch (error) { notify(error.message, 'error'); }
    }
    // A post's account can change until it is sent, e.g. posts made for TokPortal that should go
    // to a AdaptlyPost account after all. Its hook photo moves to the new account's 40-post
    // history and use log, so neither account sees it come back too soon.
    const accountChoices = () => [
        ...sendable().map((c) => [c.id, accountLabel(c)]),
        [TOKPORTAL, 'TokPortal (download only)'],
    ];
    const movable = (p) => !['sent', 'sending'].includes(p.status);
    function moveToAccount(p, channelId) {
        if (!movable(p) || p.channelId === channelId) return;
        releaseHook(p);
        p.channelId = channelId;
        const hook = p.kind === 'ss' && p.slides.find((s) => s.ss?.role === 'hook')?.imageRef;
        if (hook) { recordHook(p, hook.set, hook.name); markUsed(channelId, hook.set, [hook.name]); }
        // A post already downloaded for TokPortal waits for approval again on its new account.
        if (p.status === 'downloaded') p.status = 'approved';
    }
    function accountPicker(p) {
        if (!movable(p)) return el('span', { className: 'batch-editor-account', textContent: channelName(p.channelId) });
        const select = el('select', { className: 'select-input batch-account-pick', title: 'Account this post goes to' });
        select.setAttribute('aria-label', 'Account for this post');
        select.append(...accountChoices().map(([id, name]) => new Option(name, id)));
        if (!accountChoices().some(([id]) => id === p.channelId)) select.append(new Option(channelName(p.channelId), p.channelId));
        select.value = p.channelId;
        // The other unsent posts still on this post's old account can follow it in one click.
        const all = el('button', { type: 'button', className: 'btn ss-btn-quiet btn-sm', hidden: true });
        let from = p.channelId;
        select.addEventListener('change', () => {
            const left = posts.filter((q) => q !== p && q.channelId === from && movable(q));
            moveToAccount(p, select.value);
            save(); renderQueue(); syncControls();
            all.hidden = !left.length;
            all.textContent = `Move the other ${left.length} ${channelName(from)} post${left.length === 1 ? '' : 's'} too`;
            all.onclick = () => {
                left.forEach((q) => moveToAccount(q, select.value));
                save(); renderAll();
                notify(`${left.length + 1} posts now go to ${channelName(select.value)}.`, 'success');
            };
            from = select.value;
        });
        return el('div', { className: 'batch-account-move' }, [select, all]);
    }
    function renderChannels() {
        const select = $('account');
        const previous = select.value || localStorage.getItem('batch_channel') || '';
        const accounts = sendable();
        select.replaceChildren(
            ...accounts.map((c) => new Option(`${accountLabel(c)}${c.needsReconnect ? ' (reconnect in AdaptlyPost)' : ''}`, c.id)),
            new Option('TokPortal (download only, no AdaptlyPost)', TOKPORTAL));
        if (previous === TOKPORTAL || accounts.some((c) => c.id === previous)) select.value = previous;
    }
    function renderAll() { renderQueue(); renderReview(); syncControls(); }

    async function init() {
        if (init.done) return;
        init.done = true;
        // Formats are checkboxes: a batch can mix several, dealt out evenly (dealFormats). The
        // saved choice was one id before, a list now; both load.
        // No stored choice yet starts with the first format; a stored empty list stays empty.
        let saved = null;
        try { const raw = localStorage.getItem(FORMAT_KEY); if (raw) saved = raw.startsWith('[') ? JSON.parse(raw) : [raw]; } catch { /* storage blocked */ }
        saved = Array.isArray(saved) ? saved.filter((id) => FORMATS.some((f) => f.id === id)) : [FORMATS[0].id];
        $('format-menu').replaceChildren(...FORMAT_APPS.flatMap(([app, appName]) => {
            const mine = FORMATS.filter((f) => appOf(f) === app);
            if (!mine.length) return [];
            return [el('div', { className: 'batch-format-app', textContent: appName }),
                ...FORMAT_KINDS.flatMap(([kind, kindName]) => {
                    const list = mine.filter((f) => kindOf(f) === kind);
                    return list.length ? [el('div', { className: 'batch-format-kind', textContent: kindName }),
                        ...list.map((f) => el('label', { className: 'batch-format-option', title: f.label }, [
                            el('input', { type: 'checkbox', value: f.id, checked: saved.includes(f.id) }),
                            el('span', { textContent: shortLabel(f) }),
                        ]))] : [];
                })];
        }));
        const syncFormatSummary = () => {
            const picked = selectedFormats();
            $('format-summary').textContent = !picked.length ? 'No format'
                : picked.length === 1 ? picked[0].label : `${picked.length} formats, mixed evenly`;
            $('format').title = picked.map((f) => f.label).join('\n');
        };
        $('format-menu').addEventListener('change', (event) => {
            // Every format can be unticked; Generate asks for one when none is ticked.
            try { localStorage.setItem(FORMAT_KEY, JSON.stringify(selectedFormats().map((f) => f.id))); } catch { /* storage blocked */ }
            // The event bubbles on to the picker, where the CTA field and stock line listen.
            syncFormatSummary();
        });
        // The menu closes on a click outside it or on Escape, like a select.
        document.addEventListener('click', (event) => { if ($('format').open && !$('format').contains(event.target)) $('format').open = false; });
        $('format').addEventListener('keydown', (event) => { if (event.key === 'Escape' && $('format').open) { $('format').open = false; $('format').querySelector('summary').focus(); } });
        syncFormatSummary();
        // App CTA matters for meme posts and the Endo slideshow; the other slideshows mention the
        // app in their own copy.
        const syncCtaField = () => { $('cta-field').hidden = !selectedFormats().some(hasCtaChoice); };
        try { const savedCta = localStorage.getItem('batch_cta'); if (['mixed', 'slide', 'native', 'none'].includes(savedCta)) $('cta').value = savedCta; } catch { /* storage blocked */ }
        $('cta').addEventListener('change', () => { try { localStorage.setItem('batch_cta', $('cta').value); } catch { /* storage blocked */ } });
        $('format').addEventListener('change', syncCtaField);
        $('format').addEventListener('change', syncPartField);
        $('account').addEventListener('change', syncPartField);
        syncPartField();
        $('format').addEventListener('change', () => { renderVentStock().catch(() => {}); });
        $('account').addEventListener('change', () => { renderVentStock().catch(() => {}); });
        syncCtaField();
        // Couple story: the user's real moments, one per line, kept in this browser.
        try { $('story-notes').value = localStorage.getItem(STORY_NOTES_KEY) || ''; } catch { /* storage blocked */ }
        $('story-notes').addEventListener('input', () => { try { localStorage.setItem(STORY_NOTES_KEY, $('story-notes').value); } catch { /* storage blocked */ } syncStoryNotes(); });
        $('format').addEventListener('change', syncStoryNotes);
        $('account').addEventListener('change', syncStoryNotes);
        syncStoryNotes();
        $('account').addEventListener('change', () => { try { localStorage.setItem('batch_channel', $('account').value); } catch { /* storage blocked */ } syncControls(); });
        $('generate').addEventListener('click', startBatch);
        $('send').addEventListener('click', sendApproved);
        try { if (['peak', 'spread'].includes(localStorage.getItem('batch_schedule'))) $('schedule').value = localStorage.getItem('batch_schedule'); } catch { /* storage blocked */ }
        $('schedule').addEventListener('change', () => { try { localStorage.setItem('batch_schedule', $('schedule').value); } catch { /* storage blocked */ } syncControls(); });
        $('download').addEventListener('click', downloadApproved);
        $('clear').addEventListener('click', clearFinished);
        $('prev').addEventListener('click', () => step(-1));
        $('next').addEventListener('click', () => step(1));
        document.addEventListener('keydown', (event) => {
            if (document.body.dataset.service !== 'batch' || event.metaKey || event.ctrlKey || event.altKey) return;
            // The meme canvas uses the arrow keys to nudge and Delete to remove, so it keeps them.
            if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], canvas')) return;
            if (event.key === 'ArrowRight') step(1);
            else if (event.key === 'ArrowLeft') step(-1);
            else if (event.key === 'ArrowDown') { const p = post(currentId); if (p) { currentSlide = Math.min(p.slides.length - 1, currentSlide + 1); renderReview(); } }
            else if (event.key === 'ArrowUp') { if (post(currentId)) { currentSlide = Math.max(0, currentSlide - 1); renderReview(); } }
            else if (event.key.toLowerCase() === 'a') decide('approved');
            else if (event.key.toLowerCase() === 'x') decide('rejected');
            else return;
            event.preventDefault();
        });
        renderAll();
        $('connection').textContent = 'Loading AdaptlyPost accounts…';
        try {
            const result = await api('/publish/channels');
            channels = result.channels || [];
            const status = await api('/publish/status');
            const count = (service) => channels.filter((c) => c.service === service).length;
            const tt = count('tiktok'), ig = count('instagram');
            $('connection').textContent = [
                tt || ig ? `Connected via AdaptlyPost: ${tt} TikTok, ${ig} Instagram.` : 'No TikTok or Instagram accounts connected in AdaptlyPost.',
                ig ? 'Instagram has no drafts: sent posts go live as carousels (max 10 slides).' : '',
                status.storage ? '' : 'Sending needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env.',
            ].filter(Boolean).join(' ');
        } catch (error) { $('connection').textContent = `Accounts could not load: ${error.message}`; }
        renderChannels(); syncControls(); syncPartField();
        syncUnhingedParts();
        renderVentStock().catch(() => {});
        // Videos still rendering when the page was closed are followed again.
        pollVideos();
        if (!currentId) openPost(reviewable().find((p) => p.status === 'ready')?.id || reviewable()[0]?.id);
        // A reload during the delivery check picks it back up.
        // Posts refused before the pause existed still carry TikTok's restriction message.
        // Once per post, or the old message would restart the pause every time it ran out.
        for (const p of posts) {
            if (p.status === 'approved' && !p.cooldownApplied && RESTRICTION_PATTERN.test(p.error || '')) {
                if (!cooldownUntil(p.channelId)) setCooldown(p.channelId);
                p.cooldownApplied = true; save();
            }
        }
        // Sends from before the daily limit existed still count toward it.
        if (localStorage.getItem(SLOTS_KEY) === null) {
            for (const p of posts) if (p.status === 'sent' && (p.scheduledFor || p.sentAt) > Date.now() - DAY_MS) recordSlot(p.channelId, p.scheduledFor || p.sentAt);
        }
        syncControls();
        const mixed = posts.filter((p) => p.slides?.some((s) => s.textColor));
        for (const p of mixed) { p.slides.forEach((s) => { delete s.textColor; }); p.autoColor = true; }
        if (mixed.length) Promise.all(mixed.map((p) => refreshPostColor(p).catch(() => {}))).then(() => { save(); mixed.forEach((p) => previews.set(p.id, [])); renderAll(); const cur = post(currentId); if (cur) ensurePreviews(cur); });
        const unchecked = posts.filter((p) => p.status === 'sent' && p.delivery === 'checking' && p.draftId);
        if (unchecked.length) verifyDelivery(unchecked);
        checkDueScheduled();
    }

    document.querySelectorAll('.service-btn[data-service="batch"]').forEach((button) => button.addEventListener('click', () => init()));
    if (document.body.dataset.service === 'batch') init();
})();
