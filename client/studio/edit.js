// UGC Studio, Edit and render: upload the filmed clip (+ optional app screen recording), render
// with ffmpeg on the server, then copy text/caption and run the posting checklist.
// Needs client/studio/shell.js (window.UgcStudio).
(() => {
    if (!window.UgcStudio) return;
    const S = window.UgcStudio;
    const esc = S.esc;

    const ICONS = {
        upload: '<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>',
        download: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>',
        copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
        check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
        alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>',
        film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
        phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
        render: '<path d="M4 5h16v11H4zM9 20h6M12 16v4"/><path d="M10 8.5l4 2-4 2z"/>',
        right: '<path d="M5 12h14M13 6l6 6-6 6"/>',
        music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
        grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
        shield: '<path d="M12 3l7 2.8v5.4c0 4.3-2.9 7.3-7 8.8-4.1-1.5-7-4.5-7-8.8V5.8z"/><path d="M9.3 12.2l2 2 3.6-4.2"/>',
        send: '<path d="M21 3L10.5 13.5"/><path d="M21 3l-6.8 17.4-3.7-6.9L3.6 9.8z"/>',
        x: '<path d="M6 6l12 12M18 6L6 18"/>',
    };
    const ic = (n, cls = '') => `<svg class="us-lb-ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
    const asList = (x, key) => (Array.isArray(x) ? x : (x && Array.isArray(x[key]) ? x[key] : []));
    const num = (x) => (Number.isFinite(+x) ? +x : 0);
    const fmtSec = (x) => (Math.round(num(x) * 10) / 10).toString();
    const apiBase = () => (typeof API_BASE !== 'undefined' ? API_BASE : '');
    const authHeaders = () => (typeof getApiAuthHeaders === 'function' ? getApiAuthHeaders() : {});

    async function copyText(text, btn) {
        try { await navigator.clipboard.writeText(text); } catch {
            const ta = document.createElement('textarea');
            ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
        }
        if (!btn) return;
        btn.classList.add('is-done');
        const label = btn.querySelector('.us-lb-copy-label'); const old = label?.textContent;
        if (label) label.textContent = 'Copied';
        setTimeout(() => { btn.classList.remove('is-done'); if (label) label.textContent = old; }, 1300);
    }
    const copyBtn = (key, label) => `<button type="button" class="us-lb-copy" data-copy="${key}">${ic('copy')}<span class="us-lb-copy-label">${label}</span></button>`;

    const APP_MODES = [
        ['none', 'No app clip'], ['end', 'At the end'], ['second-half', 'Second half'], ['pip', 'Picture in picture'],
    ];
    const POST_CHECKS = [
        ['brand', 'Content disclosure > Your brand: ON', 'You are the founder. UWG §5a, and TikTok wants it.'],
        ['sound', 'Pick the sound in the TikTok library', 'Search the terms below, use a library sound, volume low.'],
        ['time', 'Post between 18 and 21 h German time', 'The US evening wave follows a few hours later.'],
        ['reply', 'Reply to the first 10 comments', 'Within the first hour. Short, warm, no app pitch.'],
        ['pin', 'Pin the comment', 'Post the pinned comment from below, then pin it.'],
    ];

    // ---- state ----
    let root = null;
    let variants = [];
    let loadState = 'idle', loadError = null;
    let variantId = null;
    const per = new Map(); // variantId -> { uploads:{main,app}, opts, render, posted:{} }
    let pollTimer = null;

    const formats = () => asList(S.state?.formats, 'formats');
    const variant = () => variants.find((v) => v.id === variantId) || null;
    const formatOf = (v) => formats().find((f) => f.id === v?.formatId) || null;

    function guessAppMode(f) {
        const t = String(f?.appPlacement || '').toLowerCase();
        if (/\bpip\b|picture.in.picture/.test(t)) return 'pip';
        if (/second half|pacer/.test(t)) return 'second-half';
        if (/\bend\b|last shot|outro/.test(t)) return 'end';
        return 'none';
    }
    function st(id = variantId) {
        if (!per.has(id)) {
            const v = variants.find((x) => x.id === id);
            per.set(id, {
                uploads: { main: null, app: null },
                opts: { burnText: false, appClip: guessAppMode(formatOf(v)), appStartSec: '' },
                render: { status: 'idle', progress: 0 },
                posted: JSON.parse(sessionStorage.getItem(`us-postcheck-${id}`) || '{}'),
                // contact-sheet take picker + privacy flagging, per clip
                tools: {
                    main: { mode: null, frames: null, pickIn: null, pickOut: null, reason: '', flags: new Set(), big: false, busy: false, note: null },
                    app: { mode: null, frames: null, pickIn: null, pickOut: null, reason: '', flags: new Set(), big: false, busy: false, note: null },
                },
                // privacy re-check of the rendered final.mp4
                final: { frames: null, big: false, busy: false, note: null },
                // batch checks + AdaptlyPost publishing
                pub: { accountId: localStorage.getItem('us-pub-account') || '', scheduledAt: '', busy: false, result: null, error: null, draft: null },
            });
        }
        return per.get(id);
    }

    // shared across variants
    let pubAccounts = null, pubAccountsErr = null, pubAccountsLoading = false;
    let batch = null, batchState = 'idle';

    async function loadVariants() {
        if (loadState === 'loading') return;
        loadState = 'loading'; render();
        try { variants = asList(await S.api('/studio/variants'), 'variants'); loadState = 'ok'; loadError = null; }
        catch (e) { loadState = 'error'; loadError = e.message; }
        const editable = variants.filter((v) => v.status === 'filmed' || v.status === 'edited');
        if (!variantId || !variant()) variantId = editable[0]?.id || null;
        render();
        if (variantId) fetchRender(variantId);
    }

    // ---- render job ----
    const pct = (p) => { const x = num(p); return Math.max(0, Math.min(100, x <= 1 ? x * 100 : x)); };
    async function fetchRender(id) {
        try {
            const j = await S.api(`/studio/render/${encodeURIComponent(id)}`);
            const s = st(id);
            s.render = { ...s.render, ...j, error: j.error || null };
            if (j.status === 'running') schedulePoll(id);
            if (j.status === 'done') { await markEdited(id); if (id === variantId) ensurePubData(); }
        } catch (e) {
            if (st(id).render.status === 'running') { st(id).render = { status: 'error', progress: 0, error: e.message }; }
        }
        if (id === variantId) paintRender();
    }
    function schedulePoll(id) {
        clearTimeout(pollTimer);
        pollTimer = setTimeout(() => { if (root?.isConnected && id === variantId) fetchRender(id); }, 1500);
    }
    async function startRender() {
        const v = variant(); if (!v) return;
        const s = st();
        s.render = { status: 'running', progress: 0 };
        paintRender();
        try {
            const body = { burnText: s.opts.burnText, appClip: s.opts.appClip, font: 'tiktok' };
            if (s.opts.appClip !== 'none' && s.opts.appStartSec !== '') body.appStartSec = num(s.opts.appStartSec);
            await S.api(`/studio/render/${encodeURIComponent(v.id)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            schedulePoll(v.id);
        } catch (e) { s.render = { status: 'error', progress: 0, error: e.message }; paintRender(); }
    }
    async function markEdited(id) {
        const v = variants.find((x) => x.id === id);
        if (!v || v.status !== 'filmed') return;
        try {
            await S.api(`/studio/variants/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'edited' }) });
            v.status = 'edited';
            S.state?.refresh?.('variants')?.catch?.(() => {});
        } catch { /* status is cosmetic here; render result still shows */ }
    }

    // ---- take picker + privacy flags (contact sheets from /studio/frames) ----
    const r2 = (x) => Math.round(num(x) * 100) / 100;
    const privacyWindows = (v, slot) => (Array.isArray(v?.privacy?.flags) ? v.privacy.flags : []).filter((f) => (f.slot || 'app') === slot);

    async function saveVariantPatch(patch) {
        const v = variant(); if (!v) return null;
        const j = await S.api(`/studio/variants/${encodeURIComponent(v.id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
        const i = variants.findIndex((x) => x.id === v.id);
        if (i >= 0 && j.variant) variants[i] = j.variant;
        S.state?.refresh?.('variants')?.catch?.(() => {});
        return j.variant;
    }

    function openTool(slot, mode) {
        const tool = st().tools[slot];
        if (tool.mode === mode) { tool.mode = null; paintTools(slot); return; }
        tool.mode = mode; tool.note = null;
        const v = variant();
        if (mode === 'takes' && tool.pickIn == null && v?.takes?.[slot]) {
            tool.pickIn = num(v.takes[slot].inSec); tool.pickOut = num(v.takes[slot].outSec); tool.reason = String(v.takes[slot].reason || '');
        }
        paintTools(slot);
        // takes: a frame every 0.5 s; privacy: 8 fps, every frame counts
        if (!tool.frames || tool.frames.fps !== (mode === 'privacy' ? 8 : 2)) loadFrames(slot, mode === 'privacy' ? 8 : 2);
    }

    async function loadFrames(slot, fps) {
        const v = variant(); if (!v) return;
        const tool = st(v.id).tools[slot];
        tool.frames = { state: 'loading' };
        paintTools(slot);
        try {
            const j = await S.api(`/studio/frames/${encodeURIComponent(v.id)}`, { method: 'POST', body: { source: 'upload', slot, fps } });
            tool.frames = { state: 'ok', fps: j.fps, durationSec: j.durationSec, frames: j.frames || [] };
            if (tool.mode === 'privacy') initFlagsFromVariant(v, slot);
        } catch (e) { tool.frames = { state: 'error', error: e.message }; }
        if (v.id === variantId) paintTools(slot);
    }

    function initFlagsFromVariant(v, slot) {
        const tool = st(v.id).tools[slot];
        const fr = tool.frames; if (fr?.state !== 'ok') return;
        tool.flags = new Set();
        const windows = privacyWindows(v, slot);
        fr.frames.forEach((f, i) => {
            if (windows.some((w) => num(w.from) < f.t + 1 / fr.fps && f.t < num(w.to))) tool.flags.add(i);
        });
    }

    async function saveTake(slot) {
        const v = variant(); const tool = st().tools[slot];
        if (!v || tool.pickIn == null || tool.pickOut == null || !(tool.pickOut > tool.pickIn)) { tool.note = { kind: 'error', text: 'Pick an in and an out frame first (click two frames).' }; paintTools(slot); return; }
        tool.busy = true; paintTools(slot);
        try {
            const takes = { ...(v.takes || {}) };
            takes[slot] = { inSec: r2(tool.pickIn), outSec: r2(tool.pickOut), ...(tool.reason.trim() ? { reason: tool.reason.trim().slice(0, 200) } : {}) };
            await saveVariantPatch({ takes });
            tool.note = { kind: 'ok', text: `Saved: the render uses ${fmtSec(tool.pickIn)}-${fmtSec(tool.pickOut)} s of this clip.` };
        } catch (e) { tool.note = { kind: 'error', text: `Could not save: ${e.message}` }; }
        tool.busy = false; paintTools(slot);
    }

    async function clearTake(slot) {
        const v = variant(); const tool = st().tools[slot];
        tool.busy = true; paintTools(slot);
        try {
            const takes = { ...(v.takes || {}) };
            delete takes[slot];
            await saveVariantPatch({ takes });
            tool.pickIn = null; tool.pickOut = null; tool.reason = '';
            tool.note = { kind: 'ok', text: 'Cleared: the render uses the whole clip again.' };
        } catch (e) { tool.note = { kind: 'error', text: `Could not save: ${e.message}` }; }
        tool.busy = false; paintTools(slot);
    }

    async function savePrivacy(slot, nothingUnsafe) {
        const v = variant(); const tool = st().tools[slot];
        const fr = tool.frames;
        if (!v || (!nothingUnsafe && fr?.state !== 'ok')) return;
        tool.busy = true; paintTools(slot);
        try {
            let windows = [];
            if (!nothingUnsafe && tool.flags.size) {
                const step = 1 / fr.fps;
                const idx = [...tool.flags].sort((a, b) => a - b);
                for (const i of idx) {
                    const t = fr.frames[i].t;
                    const last = windows[windows.length - 1];
                    if (last && i - last._i <= 1) { last.to = r2(t + step + 0.06); last._i = i; }
                    else windows.push({ slot, from: r2(Math.max(0, t - 0.06)), to: r2(t + step + 0.06), _i: i });
                }
                windows.forEach((w) => delete w._i);
            }
            const others = (Array.isArray(v.privacy?.flags) ? v.privacy.flags : []).filter((f) => (f.slot || 'app') !== slot);
            await saveVariantPatch({ privacy: { ...(v.privacy || {}), flags: [...others, ...windows], sourceReviewedAt: new Date().toISOString() } });
            if (nothingUnsafe) tool.flags = new Set();
            tool.note = { kind: 'ok', text: windows.length ? `Saved: ${windows.length} unsafe window${windows.length > 1 ? 's' : ''} will be cut out of the render.` : 'Saved: nothing unsafe in this clip.' };
        } catch (e) { tool.note = { kind: 'error', text: `Could not save: ${e.message}` }; }
        tool.busy = false; paintTools(slot);
    }

    // ---- privacy re-check of the rendered final.mp4 ----
    async function loadFinalFrames() {
        const v = variant(); if (!v) return;
        const fin = st().final;
        fin.frames = { state: 'loading' };
        paintRender();
        try {
            const j = await S.api(`/studio/frames/${encodeURIComponent(v.id)}`, { method: 'POST', body: { source: 'final', fps: 8 } });
            fin.frames = { state: 'ok', fps: j.fps, durationSec: j.durationSec, frames: j.frames || [] };
        } catch (e) { fin.frames = { state: 'error', error: e.message }; }
        paintRender();
    }

    async function approveFinal() {
        const v = variant(); if (!v) return;
        const fin = st().final;
        fin.busy = true; paintRender();
        try {
            await saveVariantPatch({ privacy: { flags: [], ...(v.privacy || {}), finalReviewedAt: new Date().toISOString() } });
            fin.note = null;
            await fetchRender(v.id);
        } catch (e) { fin.note = { kind: 'error', text: `Could not save: ${e.message}` }; }
        fin.busy = false; paintRender();
    }

    // ---- batch checks + AdaptlyPost publishing ----
    async function loadBatch(force) {
        if (batchState === 'loading' || (batch && !force)) return;
        batchState = 'loading'; paintRender();
        try { batch = await S.api('/studio/batch-check'); batchState = 'ok'; }
        catch (e) { batch = { error: e.message }; batchState = 'error'; }
        paintRender();
    }

    async function loadAccounts() {
        if (pubAccountsLoading || pubAccounts) return;
        pubAccountsLoading = true;
        try {
            const j = await S.api('/publish/channels');
            pubAccounts = (j.channels || []).filter((c) => c.service === 'tiktok');
            pubAccountsErr = null;
        } catch (e) { pubAccountsErr = e.message; }
        pubAccountsLoading = false;
        paintRender();
    }

    async function loadDraft(id = variantId) {
        const v = variants.find((x) => x.id === id);
        if (!v?.publish?.draftId) return;
        try {
            const j = await S.api(`/studio/publish/${encodeURIComponent(id)}`);
            st(id).pub.draft = j.draft || null;
        } catch { /* status is cosmetic */ }
        if (id === variantId) paintRender();
    }

    function ensurePubData() {
        loadBatch();
        loadAccounts();
        if (variant()?.publish && !st().pub.draft) loadDraft();
    }

    async function doPublish(dryRun) {
        const v = variant(); const p = st().pub;
        if (!v || p.busy) return;
        if (!p.accountId) { p.error = 'Pick the TikTok account first.'; p.result = null; paintRender(); return; }
        p.busy = true; p.error = null; p.result = null; paintRender();
        try {
            const body = { accountId: p.accountId, dryRun };
            if (p.scheduledAt) body.scheduledAt = new Date(p.scheduledAt).toISOString();
            const j = await S.api(`/studio/publish/${encodeURIComponent(v.id)}`, { method: 'POST', body });
            p.result = dryRun
                ? { kind: 'ok', text: 'Dry run passed: AdaptlyPost accepts this post (nothing was created).' }
                : { kind: 'ok', text: `Sent: TikTok draft ${j.post?.id || ''} is on its way to the inbox${p.scheduledAt ? ` (scheduled)` : ''}.` };
            if (!dryRun) {
                const i = variants.findIndex((x) => x.id === v.id);
                if (i >= 0) variants[i] = { ...variants[i], publish: { draftId: j.post?.id, accountId: p.accountId, at: new Date().toISOString() } };
                loadDraft(v.id);
            }
            loadBatch(true);
        } catch (e) { p.error = e.message; }
        p.busy = false; paintRender();
    }

    // ---- upload with progress (XHR, fetch has no upload progress) ----
    function upload(slot, file) {
        const v = variant(); if (!v || !file) return;
        const s = st();
        if (!/^video\//.test(file.type)) { s.uploads[slot] = { state: 'error', error: `${file.name} is not a video file.` }; paintDrop(slot); return; }
        const local = URL.createObjectURL(file);
        s.uploads[slot] = { state: 'uploading', progress: 0, name: file.name, size: file.size, local };
        paintDrop(slot);
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${apiBase()}/studio/upload/${encodeURIComponent(v.id)}?slot=${slot}`);
        Object.entries(authHeaders()).forEach(([k, val]) => xhr.setRequestHeader(k, val));
        xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');
        xhr.upload.onprogress = (e) => { if (e.lengthComputable) { s.uploads[slot].progress = e.loaded / e.total; paintDrop(slot, true); } };
        xhr.onload = () => {
            let j = {}; try { j = JSON.parse(xhr.responseText); } catch { /* keep empty */ }
            if (xhr.status >= 200 && xhr.status < 300 && j.ok !== false) {
                s.uploads[slot] = { ...s.uploads[slot], state: 'done', progress: 1, ...j };
                // a new clip voids any previous contact sheet of it
                s.tools[slot].frames = null;
            }
            else s.uploads[slot] = { ...s.uploads[slot], state: 'error', error: j.error || `HTTP ${xhr.status}` };
            paintDrop(slot); paintTools(slot); paintOptions(); paintRender();
        };
        xhr.onerror = () => { s.uploads[slot] = { ...s.uploads[slot], state: 'error', error: 'Network error. Is the API running?' }; paintDrop(slot); };
        xhr.send(file);
    }

    // ---- markup ----
    function dropHtml(slot) {
        const u = st().uploads[slot];
        const title = slot === 'main' ? 'Main clip' : 'App screen recording';
        const sub = slot === 'main' ? 'The filmed video, 9:16' : 'Optional. Screen recording of dbt-mind';
        let inner;
        if (!u) inner = `${ic(slot === 'main' ? 'film' : 'phone', 'us-ed-drop-ic')}<span class="us-ed-drop-title">${title}</span><span class="us-ed-drop-sub">${sub}. Drop here or tap to pick.</span>`;
        else if (u.state === 'uploading') inner = `<span class="us-ed-drop-title">${esc(u.name)}</span><span class="us-ed-bar"><i style="transform:scaleX(${num(u.progress)})"></i></span><span class="us-ed-drop-sub us-lb-tab">Uploading ${Math.round(num(u.progress) * 100)} %</span>`;
        else if (u.state === 'done') inner = `${u.local ? `<video class="us-ed-thumb" src="${esc(u.local)}" muted playsinline preload="metadata"></video>` : ''}<span class="us-ed-drop-title">${ic('check')} ${title}</span><span class="us-ed-drop-sub us-lb-tab">${u.durationSec ? `${fmtSec(u.durationSec)} s` : ''}${u.width ? ` · ${u.width}×${u.height}` : ''}${u.width && u.height && Math.abs(u.width / u.height - 9 / 16) > 0.02 ? ' · not 9:16' : ''}</span><span class="us-ed-drop-sub">Drop again to replace.</span>`;
        else inner = `${ic('alert', 'us-ed-drop-ic')}<span class="us-ed-drop-title">${title}: upload failed</span><span class="us-ed-drop-sub">${esc(u.error)}</span><span class="us-ed-drop-sub">Drop or tap to try again.</span>`;
        return `<label class="us-ed-drop is-${u?.state || 'empty'}" data-drop="${slot}">
            <input type="file" accept="video/*" data-file="${slot}" class="us-lb-sr">${inner}</label>`;
    }

    // ---- take picker + privacy panels ----
    function noteHtml(note) {
        if (!note) return '';
        return note.kind === 'error' ? `<p class="us-lb-error">${ic('alert')}<span>${esc(note.text)}</span></p>` : `<p class="us-tk-ok">${ic('check')}<span>${esc(note.text)}</span></p>`;
    }

    function gridHtml(fr, mode, selState, big) {
        if (!fr || fr.state === 'loading') return `<div class="us-tk-grid${big ? ' is-big' : ''}" aria-hidden="true">${Array.from({ length: 8 }, () => '<div class="us-lb-sk us-tk-sk"></div>').join('')}</div>`;
        if (fr.state === 'error') return `<p class="us-lb-error">${ic('alert')}<span>${esc(fr.error)}</span></p>`;
        if (!fr.frames.length) return '<p class="us-ed-hint">No frames came back. Is the clip readable?</p>';
        return `<div class="us-tk-grid${big ? ' is-big' : ''}" role="listbox" aria-label="${mode === 'privacy' ? 'Frames; click to flag unsafe ones' : 'Frames; click in and out'}">${fr.frames.map((f, i) => {
            let cls = '';
            if (mode === 'privacy') cls = selState.flags.has(i) ? ' is-flag' : '';
            else if (selState.pickIn != null) {
                if (f.t === selState.pickIn) cls = ' is-in';
                else if (selState.pickOut != null && f.t > selState.pickIn && f.t < selState.pickOut) cls = ' is-sel';
            }
            return `<button type="button" class="us-tk-f${cls}" data-frame="${i}" title="${f.t.toFixed(2)} s">
                <img src="${S.mediaUrl(f.file)}" alt="Frame at ${f.t.toFixed(1)} s" loading="lazy">
                <span class="us-tk-t">${f.t.toFixed(1)}</span>
            </button>`;
        }).join('')}</div>`;
    }

    function panelHtml(slot) {
        const tool = st().tools[slot];
        const fr = tool.frames;
        const head = `<div class="us-lb-row"><p class="us-lb-label">${tool.mode === 'privacy' ? `${esc(slot === 'app' ? 'App recording' : 'Main clip')} · privacy check (8 fps)` : `${esc(slot === 'app' ? 'App recording' : 'Main clip')} · pick the best take`}</p>
            <span class="us-tk-headbtns">
                <button type="button" class="us-lb-toggle" data-act="tk-big" data-slot="${slot}" aria-pressed="${tool.big}">${tool.big ? 'Smaller' : 'Bigger'} frames</button>
                <button type="button" class="us-lb-icon-btn is-small" data-act="tk-close" data-slot="${slot}" aria-label="Close">${ic('x')}</button>
            </span></div>`;
        let controls;
        if (tool.mode === 'privacy') {
            const n = tool.flags.size;
            controls = `<p class="us-ed-hint">Click every frame that shows <strong>diary-card entries, vent texts, crisis contacts or real names</strong>. Flagged windows are cut out of the render and spliced.</p>
                <div class="us-tk-row">
                    <button type="button" class="us-lb-btn is-primary is-small" data-act="priv-save" data-slot="${slot}"${tool.busy || fr?.state !== 'ok' ? ' disabled' : ''}>${ic('shield')}<span>${n ? `Save ${n} flagged frame${n > 1 ? 's' : ''}` : 'Save (no flags)'}</span></button>
                    <button type="button" class="us-lb-btn is-ghost is-small" data-act="priv-none" data-slot="${slot}"${tool.busy ? ' disabled' : ''}>Nothing unsafe</button>
                </div>`;
        } else {
            controls = `<p class="us-ed-hint">Only the best 2-3 s survive: click the <strong>in</strong> frame, then the <strong>out</strong> frame. Prefer the take where the emotion is already in frame 1, eyes to camera, clean background.</p>
                <div class="us-tk-row">
                    <label class="us-lb-field"><span class="us-lb-label">In (s)</span><input class="us-lb-input us-lb-tab" type="number" min="0" step="0.1" data-tk="in" data-slot="${slot}" value="${tool.pickIn != null ? esc(String(tool.pickIn)) : ''}"></label>
                    <label class="us-lb-field"><span class="us-lb-label">Out (s)</span><input class="us-lb-input us-lb-tab" type="number" min="0" step="0.1" data-tk="out" data-slot="${slot}" value="${tool.pickOut != null ? esc(String(tool.pickOut)) : ''}"></label>
                    <label class="us-lb-field is-grow"><span class="us-lb-label">Why this take (one line)</span><input class="us-lb-input" data-tk="reason" data-slot="${slot}" value="${esc(tool.reason)}" placeholder="e.g. emotion already in frame 1, no squint"></label>
                </div>
                <div class="us-tk-row">
                    <button type="button" class="us-lb-btn is-primary is-small" data-act="tk-save" data-slot="${slot}"${tool.busy ? ' disabled' : ''}>${ic('check')}<span>Use ${tool.pickIn != null && tool.pickOut != null ? `${fmtSec(tool.pickIn)}-${fmtSec(tool.pickOut)} s` : 'this pick'}</span></button>
                    ${variant()?.takes?.[slot] ? `<button type="button" class="us-lb-btn is-ghost is-small" data-act="tk-clear" data-slot="${slot}"${tool.busy ? ' disabled' : ''}>Use the whole clip</button>` : ''}
                </div>`;
        }
        return `<div class="us-tk-panel" data-tk-mode="${tool.mode}" data-slot="${slot}">${head}${gridHtml(fr, tool.mode, tool, tool.big)}${controls}${noteHtml(tool.note)}</div>`;
    }

    function toolsHtml(slot) {
        const s = st(); const v = variant(); if (!v) return '';
        const u = s.uploads[slot];
        const take = v.takes?.[slot];
        const windows = privacyWindows(v, slot);
        const hasClip = u?.state === 'done' || take || windows.length || v.privacy?.sourceReviewedAt;
        if (!hasClip && slot === 'app') return '';
        const tool = s.tools[slot];
        return `<div class="us-tk-bar">
                <button type="button" class="us-lb-btn is-ghost is-small" data-act="tk-open" data-tool="takes" data-slot="${slot}" aria-pressed="${tool.mode === 'takes'}">${ic('grid')}<span>Pick take</span>${take ? `<span class="us-tk-tag us-lb-tab">${fmtSec(take.inSec)}-${fmtSec(take.outSec)} s</span>` : ''}</button>
                <button type="button" class="us-lb-btn is-ghost is-small" data-act="tk-open" data-tool="privacy" data-slot="${slot}" aria-pressed="${tool.mode === 'privacy'}">${ic('shield')}<span>Privacy check</span>${windows.length ? `<span class="us-tk-tag is-flag us-lb-tab">${windows.length} cut${windows.length > 1 ? 's' : ''}</span>` : ''}</button>
            </div>
            ${tool.mode ? panelHtml(slot) : ''}`;
    }

    function optionsHtml() {
        const s = st(), f = formatOf(variant());
        const o = s.opts;
        const appMissing = o.appClip !== 'none' && s.uploads.app?.state !== 'done';
        return `<div class="us-ed-opt">
                <span class="us-lb-label" id="us-ed-burn-l">On-screen text</span>
                <div class="us-lb-seg" role="radiogroup" aria-labelledby="us-ed-burn-l">
                    <button type="button" role="radio" aria-checked="${!o.burnText}" class="${!o.burnText ? 'is-on' : ''}" data-act="burn" data-v="0">Type in TikTok</button>
                    <button type="button" role="radio" aria-checked="${o.burnText}" class="${o.burnText ? 'is-on' : ''}" data-act="burn" data-v="1">Burn in</button>
                </div>
                <p class="us-ed-hint">${o.burnText ? 'Text is drawn into the video. Fine for a quick test, but TikTok cannot read it.' : 'Recommended. Native TikTok text is searchable and counts as native, which helps reach. Copy the timeline after the render.'}</p>
            </div>
            <div class="us-ed-opt">
                <span class="us-lb-label" id="us-ed-app-l">App clip</span>
                <div class="us-lb-seg is-wrap" role="radiogroup" aria-labelledby="us-ed-app-l">
                    ${APP_MODES.map(([k, l]) => `<button type="button" role="radio" aria-checked="${o.appClip === k}" class="${o.appClip === k ? 'is-on' : ''}" data-act="app" data-v="${k}">${l}</button>`).join('')}
                </div>
                ${f?.appPlacement ? `<p class="us-ed-hint">Format says: ${esc(f.appPlacement)}</p>` : ''}
                ${o.appClip !== 'none' ? `<label class="us-lb-field us-ed-start"><span class="us-lb-label">App starts at (s)</span><input class="us-lb-input us-lb-tab" type="number" min="0" step="0.1" data-opt="appStartSec" value="${esc(o.appStartSec)}" placeholder="auto"></label>` : ''}
                ${appMissing ? `<p class="us-ed-warn">${ic('alert')}<span>No app recording uploaded yet. Upload one or pick "No app clip".</span></p>` : ''}
            </div>`;
    }

    function renderBoxHtml() {
        const s = st(); const r = s.render; const mainOk = s.uploads.main?.state === 'done';
        const running = r.status === 'running';
        let out = `<button type="button" class="us-lb-btn is-primary us-ed-go" data-act="render"${running ? ' disabled' : ''}>${ic('render')}<span>${running ? 'Rendering…' : r.status === 'done' ? 'Render again' : 'Render'}</span></button>`;
        if (!mainOk && r.status !== 'done' && !running) out += '<p class="us-ed-hint">Upload the main clip first (or render an earlier upload if the server still has it).</p>';
        if (running) out += `<div class="us-ed-bar is-big"><i style="transform:scaleX(${pct(r.progress) / 100})"></i></div><p class="us-ed-hint us-lb-tab">${Math.round(pct(r.progress))} % · ffmpeg on the server</p>`;
        if (r.status === 'error') out += `<p class="us-lb-error">${ic('alert')}<span>Render failed: ${esc(r.error || 'unknown error')}</span></p>`;
        return out;
    }

    function timelineText(v) {
        return (v.textTimeline || []).map((r) => `${fmtSec(r.from)}-${fmtSec(r.to)} s  ${r.text}`).join('\n');
    }
    const captionFull = (v) => {
        const cap = String(v.caption || '');
        const tags = (v.hashtags || []).map((t) => (t.startsWith('#') ? t : `#${t}`)).filter((t) => !cap.toLowerCase().includes(t.toLowerCase()));
        return [cap.trim(), tags.join(' ')].filter(Boolean).join(' ');
    };

    function finalGateHtml() {
        const s = st(); const fin = s.final; const gate = s.render.finalCheck || {};
        return `<section class="us-tk-panel us-tk-final" aria-label="Privacy gate">
            <div class="us-lb-row"><p class="us-lb-label">${ic('shield')} Privacy gate: check the rendered video</p>
                ${fin.frames?.state === 'ok' ? `<button type="button" class="us-lb-toggle" data-act="fin-big" aria-pressed="${fin.big}">${fin.big ? 'Smaller' : 'Bigger'} frames</button>` : ''}</div>
            <p class="us-ed-hint">${gate.stale ? 'The video was rendered again since the last check. ' : ''}A cut can still flash a frame, so the finished video gets the same 8 fps frame check as the sources before the posting steps unlock.</p>
            ${fin.frames ? gridHtml(fin.frames, 'view', {}, fin.big) : `<div class="us-tk-row"><button type="button" class="us-lb-btn is-secondary" data-act="fin-extract">${ic('grid')}<span>Extract frames (8 fps)</span></button></div>`}
            ${fin.frames?.state === 'ok' ? `<div class="us-tk-row">
                <button type="button" class="us-lb-btn is-primary" data-act="fin-approve"${fin.busy ? ' disabled' : ''}>${ic('check')}<span>All safe, unlock posting</span></button>
                <p class="us-ed-hint">Found something? Flag the window on the source clip above (Privacy check) and render again.</p>
            </div>` : ''}
            ${noteHtml(fin.note)}
        </section>`;
    }

    function publishHtml() {
        const v = variant(); const s = st(); const p = s.pub;
        const mine = (batch?.issues || []).filter((i) => i.variantId === v.id);
        const blocks = mine.filter((i) => i.severity === 'block').length;
        const others = (batch?.issues || []).length - mine.length;
        let checksBody;
        if (batchState === 'loading' || batchState === 'idle') checksBody = '<div class="us-lb-sk" style="height:38px"></div>';
        else if (batch?.error) checksBody = `<p class="us-lb-error">${ic('alert')}<span>Batch check failed: ${esc(batch.error)}</span></p>`;
        else if (!mine.length) checksBody = `<p class="us-tk-ok">${ic('check')}<span>Caption, pinned comment, hashtags and app-name wording pass the batch checks${others > 0 ? ` (${others} issue${others > 1 ? 's' : ''} on other open variants, see their cards in the Script lab)` : ''}.</span></p>`;
        else checksBody = `<ul class="us-pub-issues">${mine.map((i) => `<li class="is-${i.severity === 'block' ? 'block' : 'warn'}">${ic('alert')}<span><strong>${esc(i.rule)}</strong> ${esc(i.text)}</span></li>`).join('')}</ul>`;
        const accounts = pubAccounts || [];
        const draft = p.draft;
        return `<section class="us-pub" aria-label="Publish">
            <div class="us-lb-row"><p class="us-lb-label">${ic('send')} Batch checks + TikTok draft (AdaptlyPost)</p>
                <button type="button" class="us-lb-copy" data-act="batch-reload">Re-check</button></div>
            ${checksBody}
            <div class="us-pub-row">
                <label class="us-lb-field us-pub-acc"><span class="us-lb-label">TikTok account</span>
                    <select class="us-lb-input" data-pub="accountId">
                        <option value="">${pubAccountsErr ? 'Accounts failed to load' : pubAccounts === null ? 'Loading accounts…' : accounts.length ? 'Pick an account' : 'No TikTok account connected'}</option>
                        ${accounts.map((a) => `<option value="${esc(a.id)}"${a.id === p.accountId ? ' selected' : ''}>@${esc(a.name)}${a.needsReconnect ? ' (reconnect in AdaptlyPost)' : ''}</option>`).join('')}
                    </select></label>
                <label class="us-lb-field"><span class="us-lb-label">Deliver at (optional)</span><input class="us-lb-input us-lb-tab" type="datetime-local" data-pub="scheduledAt" value="${esc(p.scheduledAt)}"></label>
            </div>
            <div class="us-tk-row">
                <button type="button" class="us-lb-btn is-ghost is-small" data-act="pub-dry"${p.busy ? ' disabled' : ''}>Dry run</button>
                <button type="button" class="us-lb-btn is-primary is-small" data-act="pub-send"${p.busy || blocks ? ' disabled' : ''}>${ic('send')}<span>${p.busy ? 'Sending…' : 'Send as TikTok draft'}</span></button>
                ${blocks ? '<p class="us-ed-hint">Fix the blocking issues in the Script lab first.</p>' : '<p class="us-ed-hint">Arrives in the TikTok inbox as a draft; sound and final check happen in the app.</p>'}
            </div>
            ${p.error ? `<p class="us-lb-error">${ic('alert')}<span>${esc(p.error)}</span></p>` : ''}
            ${p.result ? noteHtml(p.result) : ''}
            ${v.publish ? `<p class="us-ed-hint us-lb-tab">Sent ${new Date(v.publish.at).toLocaleString()} · draft ${esc(v.publish.draftId || '')}${v.publish.scheduledAt ? ` · scheduled ${new Date(v.publish.scheduledAt).toLocaleString()}` : ''}${draft ? ` · status: ${esc(draft.status)}${draft.error ? ` (${esc(draft.error)})` : ''}` : ''}</p>` : ''}
        </section>`;
    }

    function resultHtml() {
        const v = variant(); const s = st(); const r = s.render;
        if (r.status !== 'done' || !r.file) return '';
        const src = /^https?:/.test(r.file) ? r.file : S.mediaUrl(r.file);
        const poster = r.preview ? (/^https?:/.test(r.preview) ? r.preview : S.mediaUrl(r.preview)) : '';
        const doneN = POST_CHECKS.filter(([k]) => s.posted[k]).length;
        const gate = r.finalCheck;
        const gated = gate && gate.required && !gate.ok;
        return `<section class="us-ed-result" aria-label="Result">
            <div class="us-ed-player"><video src="${esc(src)}"${poster ? ` poster="${esc(poster)}"` : ''} controls playsinline preload="metadata"></video></div>
            <div class="us-ed-after">
                ${gated ? finalGateHtml() : `<div class="us-ed-actions">
                    <a class="us-lb-btn is-secondary" href="${esc(src)}&download=1" download="${esc(v.id)}.mp4">${ic('download')}<span>Download</span></a>
                    ${copyBtn('timeline', 'Copy text timeline')}
                    ${copyBtn('caption', 'Copy caption')}
                    ${copyBtn('pinned', 'Copy pinned comment')}
                </div>
                ${!s.opts.burnText && v.textTimeline?.length ? `<pre class="us-ed-tl us-lb-tab">${esc(timelineText(v))}</pre>` : ''}
                <div class="us-ed-checklist">
                    <p class="us-sh-kicker">Posting checklist <span class="us-lb-tab">${doneN}/${POST_CHECKS.length}</span></p>
                    <ul class="us-sh-checks is-compact">${POST_CHECKS.map(([k, t, h]) => `<li><button type="button" class="us-sh-check${s.posted[k] ? ' is-on' : ''}" data-act="pcheck" data-k="${k}" aria-pressed="${!!s.posted[k]}">
                        <span class="us-sh-box">${ic('check')}</span><span><strong>${esc(t)}</strong><small>${esc(h)}</small>${k === 'sound' && v.sound?.search?.length ? `<span class="us-ed-terms">${v.sound.search.map((x) => `<code>${esc(x)}</code>`).join(' ')}</span>` : ''}</span></button></li>`).join('')}</ul>
                </div>
                ${publishHtml()}
                <button type="button" class="us-sh-big" data-act="posted">I posted it${ic('right')}</button>`}
            </div>
        </section>`;
    }

    function render() {
        if (!root) return;
        const v = variant();
        const editable = variants.filter((x) => x.status === 'filmed' || x.status === 'edited' || x.id === variantId);
        let body;
        if (loadState === 'loading' && !variants.length) {
            body = '<div class="us-ed-grid"><div class="us-lb-sk" style="height:180px"></div><div class="us-lb-sk" style="height:180px"></div></div>';
        } else if (loadState === 'error') {
            body = `<p class="us-lb-error">${ic('alert')}<span>Variants did not load: ${esc(loadError)}</span><button type="button" class="us-lb-link" data-act="reload">Retry</button></p>`;
        } else if (!v) {
            body = `<div class="us-lb-empty us-lab-empty-big">${ic('film')}<p><strong>Nothing filmed yet.</strong></p><p>Finish a variant in Shoot and press <em>Mark filmed</em>.</p><button type="button" class="us-lb-btn is-secondary" data-act="shoot">Open Shoot</button></div>`;
        } else {
            body = `<div class="us-ed-grid">
                    <section class="us-ed-col" aria-label="Clips">
                        <p class="us-lb-label">1 · Clips</p>
                        <div data-drop-slot="main">${dropHtml('main')}</div>
                        <div data-tools="main">${toolsHtml('main')}</div>
                        <div data-drop-slot="app">${dropHtml('app')}</div>
                        <div data-tools="app">${toolsHtml('app')}</div>
                    </section>
                    <section class="us-ed-col" aria-label="Options">
                        <p class="us-lb-label">2 · Options</p>
                        <div data-options>${optionsHtml()}</div>
                        <div class="us-ed-render" data-render>${renderBoxHtml()}</div>
                    </section>
                </div>
                <div data-result>${resultHtml()}</div>`;
        }
        root.innerHTML = `<div class="us-lb us-ed">
            <header class="us-lb-head">
                <div>
                    <h2 class="us-lb-title">Edit and render</h2>
                    ${v ? `<p class="us-sh-hook">${esc(v.hook)}</p>` : '<p class="us-lb-hint">Upload the clip, render, then post with native text.</p>'}
                </div>
                ${editable.length ? `<label class="us-sh-pick"><span class="us-lb-sr">Variant</span><select class="us-lb-input" data-act="pick">${editable.map((x) => `<option value="${esc(x.id)}"${x.id === variantId ? ' selected' : ''}>${esc(x.status)} · ${esc((x.hook || x.id).slice(0, 52))}</option>`).join('')}</select></label>` : ''}
            </header>
            ${body}
        </div>`;
    }
    const paintDrop = (slot, progressOnly) => {
        const box = root?.querySelector(`[data-drop-slot="${slot}"]`); if (!box) return;
        const u = st().uploads[slot];
        if (progressOnly && u?.state === 'uploading') {
            const bar = box.querySelector('.us-ed-bar i'); const lbl = box.querySelector('.us-ed-drop-sub');
            if (bar) bar.style.transform = `scaleX(${num(u.progress)})`;
            if (lbl) lbl.textContent = `Uploading ${Math.round(num(u.progress) * 100)} %`;
            return;
        }
        box.innerHTML = dropHtml(slot);
    };
    const paintOptions = () => { const el = root?.querySelector('[data-options]'); if (el) el.innerHTML = optionsHtml(); };
    const paintTools = (slot) => { const el = root?.querySelector(`[data-tools="${slot}"]`); if (el) el.innerHTML = toolsHtml(slot); };
    const paintRender = () => {
        const el = root?.querySelector('[data-render]'); if (el) el.innerHTML = renderBoxHtml();
        const res = root?.querySelector('[data-result]'); if (res) res.innerHTML = resultHtml();
    };

    // ---- events ----
    function onClick(e) {
        const copy = e.target.closest('[data-copy]');
        if (copy) {
            const v = variant(); if (!v) return;
            const k = copy.dataset.copy;
            copyText(k === 'timeline' ? timelineText(v) : k === 'caption' ? captionFull(v) : v.pinnedComment || '', copy);
            return;
        }
        const frameBtn = e.target.closest('[data-frame]');
        if (frameBtn) {
            const slot = frameBtn.closest('.us-tk-panel')?.dataset.slot;
            if (!slot || !variantId) return; // the final-check grid is view-only
            const tool = st().tools[slot];
            const fr = tool.frames; if (fr?.state !== 'ok') return;
            const i = +frameBtn.dataset.frame;
            if (tool.mode === 'privacy') { if (tool.flags.has(i)) tool.flags.delete(i); else tool.flags.add(i); }
            else {
                const t = fr.frames[i].t;
                if (tool.pickIn == null || tool.pickOut != null) { tool.pickIn = t; tool.pickOut = null; }
                else if (t >= tool.pickIn) tool.pickOut = r2(t + 1 / fr.fps);
                else tool.pickIn = t;
            }
            paintTools(slot);
            return;
        }
        const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'SELECT') return;
        const act = b.dataset.act; const s = variantId ? st() : null;
        if (act === 'burn') { s.opts.burnText = b.dataset.v === '1'; paintOptions(); }
        else if (act === 'app') { s.opts.appClip = b.dataset.v; paintOptions(); }
        else if (act === 'tk-open') openTool(b.dataset.slot, b.dataset.tool);
        else if (act === 'tk-close') { s.tools[b.dataset.slot].mode = null; paintTools(b.dataset.slot); }
        else if (act === 'tk-big') { const tool = s.tools[b.dataset.slot]; tool.big = !tool.big; paintTools(b.dataset.slot); }
        else if (act === 'tk-save') saveTake(b.dataset.slot);
        else if (act === 'tk-clear') clearTake(b.dataset.slot);
        else if (act === 'priv-save') savePrivacy(b.dataset.slot, false);
        else if (act === 'priv-none') savePrivacy(b.dataset.slot, true);
        else if (act === 'fin-extract') loadFinalFrames();
        else if (act === 'fin-approve') approveFinal();
        else if (act === 'fin-big') { s.final.big = !s.final.big; paintRender(); }
        else if (act === 'batch-reload') loadBatch(true);
        else if (act === 'pub-dry') doPublish(true);
        else if (act === 'pub-send') doPublish(false);
        else if (act === 'render') startRender();
        else if (act === 'pcheck') {
            s.posted[b.dataset.k] = !s.posted[b.dataset.k];
            sessionStorage.setItem(`us-postcheck-${variantId}`, JSON.stringify(s.posted));
            const res = root.querySelector('[data-result]'); if (res) res.innerHTML = resultHtml();
        }
        else if (act === 'posted') S.go('tracker', { variantId });
        else if (act === 'reload') loadVariants();
        else if (act === 'shoot') S.go('shoot', {});
    }
    function onChange(e) {
        const t = e.target;
        if (t.dataset.act === 'pick' && e.type === 'change') { variantId = t.value; clearTimeout(pollTimer); render(); fetchRender(variantId); return; }
        if (t.dataset.file && e.type === 'change') { upload(t.dataset.file, t.files?.[0]); t.value = ''; return; }
        if (t.dataset.tk) {
            const tool = st().tools[t.dataset.slot];
            if (t.dataset.tk === 'reason') tool.reason = t.value;
            else if (t.dataset.tk === 'in') tool.pickIn = t.value === '' ? null : num(t.value);
            else tool.pickOut = t.value === '' ? null : num(t.value);
            if (e.type === 'change' && t.dataset.tk !== 'reason') paintTools(t.dataset.slot);
            return;
        }
        if (t.dataset.pub) {
            const p = st().pub;
            p[t.dataset.pub] = t.value;
            if (t.dataset.pub === 'accountId') localStorage.setItem('us-pub-account', t.value);
            return;
        }
        if (t.dataset.opt) st().opts[t.dataset.opt] = t.value;
    }
    function onDrag(e) {
        const zone = e.target.closest?.('[data-drop]'); if (!zone) return;
        e.preventDefault();
        if (e.type === 'dragover' || e.type === 'dragenter') zone.classList.add('is-over');
        else if (e.type === 'dragleave') { if (!zone.contains(e.relatedTarget)) zone.classList.remove('is-over'); }
        else if (e.type === 'drop') { zone.classList.remove('is-over'); upload(zone.dataset.drop, e.dataTransfer?.files?.[0]); }
    }

    function applyCtx(ctx = {}) {
        if (ctx.variantId && ctx.variantId !== variantId) { variantId = ctx.variantId; clearTimeout(pollTimer); }
    }

    S.register('edit', {
        mount(el, ctx) {
            root = el;
            el.addEventListener('click', onClick);
            el.addEventListener('change', onChange);
            el.addEventListener('input', onChange);
            ['dragenter', 'dragover', 'dragleave', 'drop'].forEach((t) => el.addEventListener(t, onDrag));
            applyCtx(ctx);
            loadVariants();
        },
        onShow(ctx) {
            if (!root) return;
            applyCtx(ctx);
            loadVariants();
        },
    });
})();
