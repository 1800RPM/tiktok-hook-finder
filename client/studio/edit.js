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
            });
        }
        return per.get(id);
    }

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
            if (j.status === 'done') await markEdited(id);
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
            if (xhr.status >= 200 && xhr.status < 300 && j.ok !== false) s.uploads[slot] = { ...s.uploads[slot], state: 'done', progress: 1, ...j };
            else s.uploads[slot] = { ...s.uploads[slot], state: 'error', error: j.error || `HTTP ${xhr.status}` };
            paintDrop(slot); paintOptions(); paintRender();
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

    function resultHtml() {
        const v = variant(); const s = st(); const r = s.render;
        if (r.status !== 'done' || !r.file) return '';
        const src = /^https?:/.test(r.file) ? r.file : S.mediaUrl(r.file);
        const poster = r.preview ? (/^https?:/.test(r.preview) ? r.preview : S.mediaUrl(r.preview)) : '';
        const doneN = POST_CHECKS.filter(([k]) => s.posted[k]).length;
        return `<section class="us-ed-result" aria-label="Result">
            <div class="us-ed-player"><video src="${esc(src)}"${poster ? ` poster="${esc(poster)}"` : ''} controls playsinline preload="metadata"></video></div>
            <div class="us-ed-after">
                <div class="us-ed-actions">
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
                <button type="button" class="us-sh-big" data-act="posted">I posted it${ic('right')}</button>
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
                        <div data-drop-slot="app">${dropHtml('app')}</div>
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
        const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'SELECT') return;
        const act = b.dataset.act; const s = variantId ? st() : null;
        if (act === 'burn') { s.opts.burnText = b.dataset.v === '1'; paintOptions(); }
        else if (act === 'app') { s.opts.appClip = b.dataset.v; paintOptions(); }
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
