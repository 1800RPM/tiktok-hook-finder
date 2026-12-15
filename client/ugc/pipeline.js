// UGC Pipeline (/ugc.html). One screen, five stages, one decision per stage.
// Server contract: UGC_PIPELINE_BUILD.md — GET /api/studio/pipeline is the whole board.
// Auth pattern copied from client/studio: localStorage TIKTOK_API_KEY, x-api-key header,
// one-time ?apiKey= bootstrap. API base is /api (the dev server proxies it).
(() => {
    'use strict';

    const API_BASE = '/api';
    const root = document.getElementById('ugc-root');
    if (!root) return;

    // ---------- auth bootstrap ----------
    (function persistApiKeyFromQuery() {
        const params = new URLSearchParams(window.location.search);
        const key = (params.get('apiKey') || '').trim();
        if (!key) return;
        localStorage.setItem('TIKTOK_API_KEY', key);
        params.delete('apiKey');
        const qs = params.toString();
        history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
    })();
    const apiKey = () => (localStorage.getItem('TIKTOK_API_KEY') || localStorage.getItem('TIKTOK_API_PASSWORD') || '').trim();

    // ---------- helpers ----------
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const num = (x) => (Number.isFinite(+x) ? +x : 0);
    const k = (x) => {
        const n = num(x);
        return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(Math.round(n));
    };
    const DASH = '–';
    const kOr = (x) => (x == null || !Number.isFinite(+x) ? DASH : k(x));
    const pctOr = (x) => (x == null || !Number.isFinite(+x) ? DASH : (+x).toFixed(1) + ' %');
    const ageDays = (postedAt) => {
        if (!postedAt) return null;
        const t = Date.parse(String(postedAt).slice(0, 10));
        if (!Number.isFinite(t)) return null;
        return Math.max(0, Math.round((Date.now() - t) / 86400000));
    };
    // v2 contract: row.coverPath (servable via /studio/media). Older rows only carry
    // row.cover relative to the studio folder — same derivation the server uses.
    const coverPathOf = (e) => e?.coverPath || (e?.cover ? `studio/${e.cover}` : null);
    // Silence is the selling point for Timo: no-talk formats get a visible label.
    const voiceLabel = (e) => (e?.voice === 'silent' ? 'no talking' : e?.voice === 'borrowed' ? 'sound only' : e?.voice === 'talking' ? 'talking' : null);
    const mediaUrl = (rel) => (rel ? `${API_BASE}/studio/media?path=${encodeURIComponent(rel)}&key=${encodeURIComponent(apiKey())}` : '');
    const qstate = (e) => e?.queueState ?? e?.queue?.state ?? 'new';
    const savePctOf = (e) => {
        const s = e?.stats || {};
        if (s.savePct != null && Number.isFinite(+s.savePct)) return +s.savePct;
        if (s.saves != null && s.plays) return num(s.saves) / num(s.plays) * 100;
        return null;
    };

    async function api(route, opts = {}) {
        const headers = { ...(opts.headers || {}) };
        const key = apiKey();
        if (key) headers['x-api-key'] = key;
        let body = opts.body;
        if (body && typeof body === 'object') {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(body);
        }
        const r = await fetch(`${API_BASE}${route}`, { ...opts, headers, body });
        let j = null;
        try { j = await r.json(); } catch { /* non-JSON body */ }
        if (!r.ok) {
            const e = new Error(j?.error || `HTTP ${r.status}`);
            e.status = r.status;
            e.body = j;
            throw e;
        }
        return j || {};
    }

    const ICONS = {
        check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
        x: '<path d="M6 6l12 12M18 6L6 18"/>',
        chev: '<path d="M9 6l6 6-6 6"/>',
        copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
        pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',
        camera: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
        send: '<path d="M4 12l16-8-6 16-2.5-6.5z"/><path d="M20 4L11.5 13.5"/>',
        refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
        alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>',
        ext: '<path d="M14 4h6v6M20 4L10 14"/><path d="M20 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h6"/>',
        key: '<circle cx="8" cy="14" r="4"/><path d="M11 11l9-9M16 4l3 3M13 7l3 3"/>',
    };
    const ic = (n, cls = '') => `<svg class="up-ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

    // ---------- state ----------
    const state = { status: 'loading', data: null, error: null };
    const ui = {
        discardOpen: new Set(),   // proof ids showing the three discard reasons
        postOpen: new Set(),      // variant ids showing the TikTok URL input
        fmtPick: new Map(),       // proof id -> formats[] (draft came back 400, pick one)
        busy: new Set(),          // card keys with a request in flight
        errs: new Map(),          // card key -> inline error text
        checked: new Map(),       // variant id -> Set(shot index) — local shoot checklist
        urlErr: new Map(),        // variant id -> url validation message
        openCols: new Set(['shoot']), // mobile accordion: which stages are open
        refreshBusy: false,
    };
    const mobile = window.matchMedia('(max-width: 899px)');

    // review overlay state (one proof in focus, keyboard-first)
    const rv = {
        active: false,
        items: [],        // snapshot of the queue rows under review
        idx: 0,
        kept: 0,
        dropped: 0,
        reasonOpen: false,
        embed: new Map(), // proof id -> 'loading' | 'ok' | 'failed'
        timer: 0,
        el: null,
    };

    const STAGES = [
        { id: 'proof', name: 'Proof', decision: 'Would this stop you mid-scroll?' },
        { id: 'script', name: 'Script', decision: 'Would you say this to camera tomorrow?' },
        { id: 'shoot', name: 'Shoot', decision: 'Film it, then mark it filmed.' },
        { id: 'post', name: 'Post', decision: 'Post it on TikTok, paste the URL.' },
        { id: 'verdict', name: 'Verdict', decision: 'The numbers decide. You just read them.' },
    ];

    // ---------- data accessors (defensive: endpoints may still be in flight) ----------
    const proofs = () => state.data?.proofs?.queue || [];
    const scripts = () => state.data?.scripts?.items || [];
    const shoots = () => state.data?.shoot?.items || [];
    const postItems = () => state.data?.post?.items || [];
    const verdicts = () => state.data?.verdict?.posts || [];
    const plays = (e) => num(e?.stats?.plays ?? e?.plays);
    const captionFull = (v) => {
        const cap = String(v.caption || '').trim();
        const tags = (v.hashtags || []).map((t) => (String(t).startsWith('#') ? t : `#${t}`))
            .filter((t) => !cap.toLowerCase().includes(t.toLowerCase()));
        return [cap, tags.join(' ')].filter(Boolean).join(' ');
    };

    // ---------- load ----------
    async function load({ quiet = false } = {}) {
        if (!quiet) { state.status = 'loading'; render(); }
        try {
            state.data = await api('/studio/pipeline');
            state.status = 'ok';
            state.error = null;
        } catch (e) {
            if (e.status === 401) state.status = 'auth';
            else if (!state.data) { state.status = 'error'; state.error = e.message; }
            else state.error = e.message; // keep showing stale data, surface the error
        }
        render();
    }

    // ---------- render ----------
    const isEditing = () => {
        const a = document.activeElement;
        return !!a && root.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName);
    };
    let pendingRender = false;

    function render() {
        if (isEditing()) { pendingRender = true; return; }
        pendingRender = false;
        root.innerHTML = `
            <header class="up-head">
                <div class="up-head-row">
                    <h1 class="up-title">UGC Pipeline</h1>
                    <div class="up-week">${weekHtml()}</div>
                    <a class="up-studio-link" href="#tools">Studio-Tools${ic('ext')}</a>
                </div>
            </header>
            ${bannerHtml()}
            <main class="up-board" aria-label="Pipeline board">
                ${STAGES.map(colHtml).join('')}
            </main>`;
    }

    function weekHtml() {
        if (state.status === 'loading') return '<span class="up-skel" aria-hidden="true"></span>';
        const w = state.data?.week;
        if (!w) return '';
        const stats = `
            <span class="up-week-stat"><strong>${num(w.posted7d)}</strong>posted, 7 d</span>
            <span class="up-week-stat"><strong>${num(w.filmed7d)}</strong>filmed, 7 d</span>
            <span class="up-week-stat"><strong>${num(w.scriptsReady)}</strong>scripts ready</span>`;
        const today = (w.today || []).slice(0, 3).map((t) => `<span class="up-today">${esc(t)}</span>`).join('');
        return stats + (today ? `<span class="up-week-sep" aria-hidden="true"></span>${today}` : '');
    }

    function bannerHtml() {
        if (state.status === 'auth') {
            return `<div class="up-banner" role="alert">${ic('key')}
                <div><strong>API key required.</strong> Open this page once as
                <code>/ugc.html?apiKey=YOUR_KEY</code> — the key is stored in this browser
                (<code>localStorage.TIKTOK_API_KEY</code>, saved per origin) and sent as
                <code>x-api-key</code> with every request, the same way the Studio does it.</div>
                <button type="button" class="up-retry" data-act="reload">Retry</button>
            </div>`;
        }
        if (state.status === 'error') {
            return `<div class="up-banner is-error" role="alert">${ic('alert')}
                <div><strong>The pipeline did not load.</strong> ${esc(state.error || '')} —
                the server endpoints may still be starting up.</div>
                <button type="button" class="up-retry" data-act="reload">Retry</button>
            </div>`;
        }
        if (state.status === 'ok' && state.error) {
            return `<div class="up-banner is-error" role="alert">${ic('alert')}
                <div>Refresh failed: ${esc(state.error)}. Showing the last loaded board.</div>
                <button type="button" class="up-retry" data-act="reload">Retry</button>
            </div>`;
        }
        return '';
    }

    function colHtml(stage, i) {
        const items = { proof: proofs(), script: scripts(), shoot: shoots(), post: postItems(), verdict: verdicts() }[stage.id];
        const open = !mobile.matches || ui.openCols.has(stage.id);
        const loading = state.status === 'loading';
        const count = loading ? '' : `<span class="up-col-count">${items.length}</span>`;
        let headAction = '';
        if (stage.id === 'verdict') {
            headAction = `<button type="button" class="up-refresh-all${ui.refreshBusy ? ' is-busy' : ''}" data-act="refresh-all"${ui.refreshBusy ? ' disabled' : ''}>${ic('refresh')}<span>${ui.refreshBusy ? 'Refreshing' : 'Refresh all'}</span></button>`;
        } else if (stage.id === 'proof' && state.status === 'ok') {
            const n = proofs().filter((e) => qstate(e) === 'new').length;
            if (n) headAction = `<button type="button" class="up-refresh-all up-review-start" data-act="review">Start review<span class="up-num">(${n})</span></button>`;
        }
        let body;
        if (loading) body = skeletonCards(stage.id);
        else if (state.status === 'auth' || state.status === 'error') body = '';
        else if (!items.length) body = emptyHtml(stage.id);
        else body = items.map((it) => CARD[stage.id](it)).join('');
        return `<section class="up-col" data-stage="${stage.id}" id="col-${stage.id}" tabindex="-1" aria-label="${esc(stage.name)}">
            <header class="up-col-head">
                <button type="button" class="up-col-toggle" data-act="col-toggle" data-stage="${stage.id}" aria-expanded="${open}" aria-controls="colbody-${stage.id}">
                    ${ic('chev', 'up-col-chev')}
                    <span class="up-col-name">${esc(stage.name)}</span>
                    ${count}
                    <kbd class="up-key" title="Press ${i + 1} to jump here">${i + 1}</kbd>
                </button>
                ${headAction}
            </header>
            <div class="up-col-body${open ? '' : ' is-collapsed'}" id="colbody-${stage.id}">${body}</div>
        </section>`;
    }

    function skeletonCards(stageId) {
        const card = `<article class="up-card is-skel" aria-hidden="true">
            <span class="up-skel" style="width:88%;height:17px"></span>
            <span class="up-skel" style="width:62%;height:12px"></span>
            <span class="up-skel" style="width:100%;height:40px;border-radius:8px"></span>
        </article>`;
        return card.repeat(stageId === 'proof' ? 3 : 2);
    }

    function emptyHtml(stageId) {
        const map = {
            proof: ['No proofs in the queue.', 'Run the scout to fill the inbox with proven outside videos.'],
            script: ['No drafts.', 'Keep a proof on the left, then press Write draft.'],
            shoot: ['Nothing to shoot.', 'Mark a script Ready (with clean lint) and it lands here.'],
            post: ['Nothing to post.', 'Mark a shoot Filmed and the finished card lands here.'],
            verdict: ['No verdicts yet.', 'Post a video and paste its TikTok URL; the numbers follow.'],
        }[stageId];
        return `<div class="up-empty"><p><strong>${map[0]}</strong></p><p>${map[1]}</p></div>`;
    }

    const errHtml = (key) => (ui.errs.has(key) ? `<p class="up-card-err">${ic('alert')}<span>${esc(ui.errs.get(key))}</span></p>` : '');
    const busyAttr = (key) => (ui.busy.has(key) ? ' is-busy' : '');
    const detailsHtml = (inner) => `<details class="up-details"><summary>${ic('chev')}Details</summary><div class="up-details-body">${inner}</div></details>`;

    // ---------- cards: collapsed = headline + one proof line + the single decision ----------
    const CARD = {
        proof(e) {
            const key = `proof:${e.id}`;
            const cover = mediaUrl(coverPathOf(e));
            const thumb = `<span class="up-thumb" aria-hidden="true">${cover ? `<img src="${esc(cover)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>`;
            const line = ['@' + (e.handle || 'unknown'), e.archetype ? esc(e.archetype) : null, voiceLabel(e)].filter(Boolean).join(' · ');
            const age = ageDays(e.postedAt);
            const nums = [
                `<strong>${k(plays(e))}</strong> plays`,
                e.stats?.saves != null ? `<strong>${k(e.stats.saves)}</strong> saves` : null,
                e.stats?.shares != null ? `<strong>${k(e.stats.shares)}</strong> shares` : null,
                age != null ? `${age} d` : null,
                e.queueScore != null ? `score ${esc(String(e.queueScore))}` : null,
            ].filter(Boolean).join(' · ');
            let decide;
            if (ui.fmtPick.has(e.id)) {
                decide = `<div class="up-fmtpick">
                    <p class="up-reasons-label">Which format adapts it?</p>
                    <div class="up-reasons-row">
                        ${ui.fmtPick.get(e.id).map((f) => `<button type="button" class="up-reason" data-act="draft" data-id="${esc(e.id)}" data-fmt="${esc(f.id || f)}">${esc(f.name || f.id || f)}</button>`).join('')}
                        <button type="button" class="up-reason up-reason-cancel" data-act="fmt-cancel" data-id="${esc(e.id)}">Cancel</button>
                    </div>
                </div>`;
            } else if (ui.discardOpen.has(e.id)) {
                decide = `<div class="up-reasons">
                    <p class="up-reasons-label">Why discard? One tap teaches the scout.</p>
                    <div class="up-reasons-row">
                        ${['seen-it', 'off-niche', 'fake-vibe'].map((r) => `<button type="button" class="up-reason" data-act="discard-reason" data-id="${esc(e.id)}" data-reason="${r}">${r}</button>`).join('')}
                        <button type="button" class="up-reason up-reason-cancel" data-act="discard-cancel" data-id="${esc(e.id)}">Cancel</button>
                    </div>
                </div>`;
            } else if (qstate(e) === 'kept') {
                decide = `<span class="up-state-chip">kept</span>
                <div class="up-decide">
                    <button type="button" class="up-btn up-btn-main" data-act="draft" data-id="${esc(e.id)}">${ic('pen')}Write draft</button>
                </div>`;
            } else {
                decide = `<div class="up-decide">
                    <button type="button" class="up-btn up-btn-main" data-act="keep" data-id="${esc(e.id)}">${ic('check')}Keep</button>
                    <button type="button" class="up-btn up-btn-danger" data-act="discard" data-id="${esc(e.id)}">Discard</button>
                </div>`;
            }
            const details = [
                e.hookText ? `<blockquote class="up-quote">${esc(e.hookText)}</blockquote>` : '',
                e.hookMechanic ? `<p class="up-kv"><span class="up-kv-label">Mechanic</span>${esc(e.hookMechanic)}</p>` : '',
                e.queueScore != null ? `<p class="up-kv"><span class="up-kv-label">Queue score</span><span class="up-num">${esc(String(e.queueScore))}</span></p>` : '',
                e.url ? `<a class="up-ext" href="${esc(e.url)}" target="_blank" rel="noopener">Open original${ic('ext')}</a>` : '',
            ].filter(Boolean).join('');
            return `<article class="up-card up-card-proof${busyAttr(key)}" data-key="${esc(key)}">
                <div class="up-proof-row">
                    ${thumb}
                    <div class="up-proof-main">
                        <h3 class="up-headline">${esc(e.adaptation || e.hookText || 'Untitled proof')}</h3>
                        <p class="up-proofline">${line}</p>
                        ${nums ? `<p class="up-proofline up-nums">${nums}</p>` : ''}
                    </div>
                </div>
                ${errHtml(key)}
                ${decide}
                ${details ? detailsHtml(details) : ''}
            </article>`;
        },

        script(v) {
            const key = `script:${v.id}`;
            const line = v.referenceHandle
                ? `adapts @${esc(v.referenceHandle)}${v.referencePlays ? ` · <strong>${k(v.referencePlays)}</strong> plays` : ''}`
                : 'no reference pinned';
            const issues = v.lint?.issues || [];
            const lint = issues.length
                ? `<ul class="up-lint">${issues.map((i) => `<li class="${i.severity === 'block' ? 'is-block' : ''}">${esc(i.rule || '')}${i.rule ? ': ' : ''}${esc(i.text || '')}</li>`).join('')}</ul>`
                : (v.lint ? `<span class="up-lint-ok">${ic('check')}Lint clean</span>` : '');
            const isReady = v.status === 'ready';
            const decide = `${isReady ? '<span class="up-state-chip">ready, goes to Shoot</span>' : ''}
                <div class="up-decide">
                    ${isReady ? '' : `<button type="button" class="up-btn up-btn-main" data-act="ready" data-id="${esc(v.id)}">${ic('check')}Ready</button>`}
                    <button type="button" class="up-btn up-btn-quiet" data-act="rewrite" data-id="${esc(v.id)}">${ic('refresh')}Rewrite</button>
                    <button type="button" class="up-btn up-btn-danger" data-act="drop" data-id="${esc(v.id)}">Drop</button>
                </div>`;
            const details = [
                v.caption ? `<p class="up-kv"><span class="up-kv-label">Caption</span>${esc(v.caption)}</p>` : '',
                v.pinnedComment ? `<p class="up-kv"><span class="up-kv-label">Pinned comment</span>${esc(v.pinnedComment)}</p>` : '',
                v.shots?.length ? `<p class="up-kv"><span class="up-kv-label">Shots</span>${v.shots.map((s) => esc(s.what)).join(' · ')}</p>` : '',
                v.formatId ? `<p class="up-kv"><span class="up-kv-label">Format</span>${esc(v.formatId)}</p>` : '',
            ].filter(Boolean).join('');
            return `<article class="up-card${busyAttr(key)}" data-key="${esc(key)}">
                <label class="up-sr" for="hook-${esc(v.id)}">Hook</label>
                <textarea id="hook-${esc(v.id)}" class="up-hook" data-hook="${esc(v.id)}" rows="2" spellcheck="false">${esc(v.hook || '')}</textarea>
                <p class="up-hook-hint" data-hint="${esc(v.id)}">The hook is the only thing to edit here. Click away to save.</p>
                <p class="up-proofline">${line}</p>
                ${lint}
                ${errHtml(key)}
                ${decide}
                ${details ? detailsHtml(details) : ''}
            </article>`;
        },

        shoot(v) {
            const key = `shoot:${v.id}`;
            const done = ui.checked.get(v.id) || new Set();
            const shots = (v.shots || []).map((s, i) => `<li>
                <label class="up-check">
                    <input type="checkbox" data-shot="${esc(v.id)}" data-i="${i}"${done.has(i) ? ' checked' : ''}>
                    <span class="up-check-box">${ic('check')}</span>
                    <span class="up-check-text">${esc(s.what || '')}${s.framing ? ` <em>(${esc(s.framing)})</em>` : ''}</span>
                    ${s.sec ? `<span class="up-check-sec">${esc(String(s.sec))} s</span>` : ''}
                </label>
            </li>`).join('');
            const line = v.referenceHandle ? `adapts @${esc(v.referenceHandle)}` : (v.formatId ? esc(v.formatId) : '');
            return `<article class="up-card${busyAttr(key)}" data-key="${esc(key)}">
                <p class="up-prompter">${esc(v.hook || '')}</p>
                ${line ? `<p class="up-proofline">${line}</p>` : ''}
                ${shots ? `<ul class="up-checks">${shots}</ul>` : ''}
                ${errHtml(key)}
                <div class="up-decide">
                    <button type="button" class="up-btn up-btn-main" data-act="filmed" data-id="${esc(v.id)}">${ic('camera')}Filmed</button>
                </div>
            </article>`;
        },

        post(v) {
            const key = `post:${v.id}`;
            const cap = captionFull(v);
            const line = v.referenceHandle ? `adapts @${esc(v.referenceHandle)}${v.formatId ? ` · ${esc(v.formatId)}` : ''}` : (v.formatId ? esc(v.formatId) : '');
            const urlErr = ui.urlErr.get(v.id);
            const decide = ui.postOpen.has(v.id)
                ? `<form class="up-posturl" data-posturl="${esc(v.id)}">
                    <label for="url-${esc(v.id)}">TikTok URL of the posted video</label>
                    <div class="up-posturl-row">
                        <input id="url-${esc(v.id)}" type="url" inputmode="url" placeholder="https://www.tiktok.com/@you/video/..." autocomplete="off">
                        <button type="submit" class="up-btn up-btn-main">${ic('check')}Save</button>
                        <button type="button" class="up-btn up-btn-ghost" data-act="posted-cancel" data-id="${esc(v.id)}">Cancel</button>
                    </div>
                    ${urlErr ? `<p class="up-field-err">${esc(urlErr)}</p>` : ''}
                </form>`
                : `<div class="up-decide">
                    <button type="button" class="up-btn up-btn-main" data-act="posted" data-id="${esc(v.id)}">${ic('send')}Posted</button>
                </div>`;
            return `<article class="up-card${busyAttr(key)}" data-key="${esc(key)}">
                <h3 class="up-headline">${esc(v.hook || '')}</h3>
                ${line ? `<p class="up-proofline">${line}</p>` : ''}
                <div class="up-copyblock">
                    <div class="up-copyblock-top"><span class="up-copyblock-label">Caption</span>
                        <button type="button" class="up-copy" data-copy="caption" data-id="${esc(v.id)}">${ic('copy')}<span>Copy</span></button></div>
                    <p class="up-copyblock-text">${esc(cap) || '<em>empty</em>'}</p>
                </div>
                <div class="up-copyblock">
                    <div class="up-copyblock-top"><span class="up-copyblock-label">Pinned comment</span>
                        <button type="button" class="up-copy" data-copy="pinned" data-id="${esc(v.id)}">${ic('copy')}<span>Copy</span></button></div>
                    <p class="up-copyblock-text">${esc(v.pinnedComment || '') || '<em>empty</em>'}</p>
                </div>
                ${errHtml(key)}
                ${decide}
            </article>`;
        },

        verdict(p) {
            const verdict = String(p.verdict || 'pending').toLowerCase();
            const cls = ['worked', 'flat', 'failed'].includes(verdict) ? ` is-${verdict}` : '';
            const last = p.snapshots?.[p.snapshots.length - 1];
            const pl = num(p.plays ?? last?.plays);
            const when = (p.postedAt || p.createdAt || '').slice(0, 10);
            const line = [p.formatId ? esc(p.formatId) : null, when ? esc(when) : null].filter(Boolean).join(' · ');
            const share = last?.plays ? (num(last.shares) / num(last.plays) * 100).toFixed(1) : null;
            const details = [
                share != null ? `<p class="up-kv"><span class="up-kv-label">Share rate</span><span class="up-num">${share} %</span></p>` : '',
                p.url ? `<a class="up-ext" href="${esc(p.url)}" target="_blank" rel="noopener">Open post${ic('ext')}</a>` : '',
            ].filter(Boolean).join('');
            return `<article class="up-card" data-key="verdict:${esc(p.id)}">
                <h3 class="up-headline">${esc(p.hook || p.caption || p.url || 'Posted video')}</h3>
                ${line ? `<p class="up-proofline">${line}</p>` : ''}
                <div class="up-verdict-row">
                    <span class="up-verdict${cls}">${esc(verdict)}</span>
                    <span class="up-verdict-plays up-num">${k(pl)}<small>plays</small></span>
                </div>
                ${details ? detailsHtml(details) : ''}
            </article>`;
        },
    };

    // ---------- review mode: one proof in focus, keyboard-first ----------
    const rvCurrent = () => rv.items[rv.idx];
    const RV_REASONS = ['seen-it', 'off-niche', 'fake-vibe'];

    function openReview() {
        const items = proofs().filter((e) => qstate(e) === 'new');
        if (!items.length || rv.active) return;
        rv.active = true;
        rv.items = items.slice();
        rv.idx = 0;
        rv.kept = 0;
        rv.dropped = 0;
        rv.reasonOpen = false;
        rv.embed = new Map();
        if (!rv.el) {
            rv.el = document.createElement('div');
            rv.el.className = 'up-review';
            rv.el.setAttribute('role', 'dialog');
            rv.el.setAttribute('aria-modal', 'true');
            rv.el.setAttribute('aria-label', 'Proof review');
            rv.el.addEventListener('click', onReviewClick);
        }
        rv.el.innerHTML = `
            <header class="up-rv-top">
                <span class="up-rv-name">Proof review</span>
                <span class="up-rv-progress" data-rv="progress"></span>
                <button type="button" class="up-rv-close" data-act="rv-close">Close<kbd>Esc</kbd></button>
            </header>
            <div class="up-rv-stage" data-rv="stage"></div>`;
        document.body.append(rv.el);
        document.body.classList.add('up-noscroll');
        renderReview();
    }

    function closeReview() {
        if (!rv.active) return;
        rv.active = false;
        clearTimeout(rv.timer);
        rv.el?.remove();
        document.body.classList.remove('up-noscroll');
        load({ quiet: true });
    }

    function renderReview() {
        if (!rv.active || !rv.el) return;
        const prog = rv.el.querySelector('[data-rv="progress"]');
        const stage = rv.el.querySelector('[data-rv="stage"]');
        clearTimeout(rv.timer);
        const e = rvCurrent();
        if (!e) {
            const skipped = rv.items.length - rv.kept - rv.dropped;
            prog.textContent = '';
            stage.innerHTML = `<div class="up-rv-end">
                <h2>Review finished</h2>
                <p class="up-rv-end-sum up-num"><strong>${rv.kept}</strong> kept · <strong>${rv.dropped}</strong> dropped${skipped > 0 ? ` · ${skipped} skipped` : ''}</p>
                <p class="up-rv-end-hint">Kept proofs wait in the Proof column with a Write draft button.</p>
                <button type="button" class="up-btn up-btn-main" data-act="rv-done">Back to board</button>
            </div>`;
            stage.querySelector('[data-act="rv-done"]')?.focus();
            return;
        }
        prog.textContent = `${rv.idx + 1}/${rv.items.length}`;
        stage.innerHTML = `<div class="up-rv-body">
            <div class="up-rv-media" data-rv="media"></div>
            <div class="up-rv-meta" data-rv="meta"></div>
        </div>`;
        renderRvMedia();
        renderRvMeta();
    }

    // The iframe is created once per proof (lazy: only the proof on screen) and never
    // rebuilt while it loads, so a meta re-render cannot restart the embed.
    function renderRvMedia() {
        const e = rvCurrent();
        const box = rv.el?.querySelector('[data-rv="media"]');
        if (!e || !box) return;
        const id = String(e.id);
        // Photo posts have no embeddable player: TikTok serves an app interstitial
        // instead, so the cover is strictly more useful there.
        if (/\/photo\//.test(e.url || '') && rv.embed.get(id) !== 'failed') rv.embed.set(id, 'failed');
        const status = rv.embed.get(id) || 'loading';
        if (status === 'failed') {
            const cover = mediaUrl(coverPathOf(e));
            box.dataset.id = id;
            box.innerHTML = `<div class="up-rv-fallback">
                ${cover ? `<img class="up-rv-cover" src="${esc(cover)}" alt="" onerror="this.remove()">` : '<span class="up-rv-noimg">No preview available</span>'}
                ${e.url ? `<a class="up-ext up-rv-open" href="${esc(e.url)}" target="_blank" rel="noopener">Open on TikTok${ic('ext')}</a>` : ''}
            </div>`;
            return;
        }
        if (box.dataset.id !== id) {
            box.dataset.id = id;
            box.innerHTML = `<div class="up-rv-frame">
                <span class="up-skel up-rv-skel" aria-hidden="true"></span>
                <iframe class="up-rv-iframe" src="https://www.tiktok.com/embed/v2/${encodeURIComponent(id)}"
                    title="TikTok video" allow="encrypted-media; fullscreen"
                    referrerpolicy="strict-origin-when-cross-origin"></iframe>
            </div>`;
            const frame = box.querySelector('iframe');
            frame.addEventListener('load', () => {
                if (rv.embed.get(id) === 'failed') return;
                rv.embed.set(id, 'ok');
                if (box.dataset.id === id) box.querySelector('.up-rv-frame')?.classList.add('is-ready');
            });
            frame.addEventListener('error', () => {
                rv.embed.set(id, 'failed');
                if (rv.active && String(rvCurrent()?.id) === id) renderRvMedia();
            });
            rv.timer = setTimeout(() => {
                if ((rv.embed.get(id) || 'loading') !== 'loading') return;
                rv.embed.set(id, 'failed');
                if (rv.active && String(rvCurrent()?.id) === id) renderRvMedia();
            }, 4000);
        }
        if (status === 'ok') box.querySelector('.up-rv-frame')?.classList.add('is-ready');
    }

    function renderRvMeta() {
        const e = rvCurrent();
        const box = rv.el?.querySelector('[data-rv="meta"]');
        if (!e || !box) return;
        const age = ageDays(e.postedAt);
        const stats = [
            ['Plays', kOr(e.stats?.plays ?? e.plays)],
            ['Saves', kOr(e.stats?.saves)],
            ['Save rate', pctOr(savePctOf(e))],
            ['Comments', kOr(e.stats?.comments)],
            ['Shares', kOr(e.stats?.shares)],
            ['Followers', kOr(e.followers)],
            ['Age', age != null ? `${age} d` : DASH],
            ['Score', e.queueScore != null ? String(e.queueScore) : DASH],
        ];
        const actions = rv.reasonOpen
            ? `<div class="up-reasons">
                <p class="up-reasons-label">Why drop it? One tap teaches the scout.</p>
                <div class="up-reasons-row">
                    ${RV_REASONS.map((r, i) => `<button type="button" class="up-reason" data-act="rv-reason" data-reason="${r}"><kbd>${i + 1}</kbd>${r}</button>`).join('')}
                    <button type="button" class="up-reason up-reason-cancel" data-act="rv-reason-cancel">Cancel<kbd>Esc</kbd></button>
                </div>
            </div>`
            : `<div class="up-rv-actions">
                <button type="button" class="up-btn up-btn-main" data-act="rv-keep">${ic('check')}Keep<kbd>K</kbd></button>
                <button type="button" class="up-btn up-btn-danger" data-act="rv-drop">Drop<kbd>D</kbd></button>
                <button type="button" class="up-btn up-btn-ghost" data-act="rv-skip">Skip<kbd>→</kbd></button>
            </div>`;
        box.innerHTML = `
            <p class="up-rv-handle">@${esc(e.handle || 'unknown')}${e.archetype ? ` · ${esc(e.archetype)}` : ''}${voiceLabel(e) ? ` · ${voiceLabel(e)}` : ''}</p>
            ${e.hookText ? `<blockquote class="up-quote up-rv-quote">${esc(e.hookText)}</blockquote>` : ''}
            <div class="up-rv-adapt">
                <span class="up-rv-label">Our video</span>
                <p>${esc(e.adaptation || 'No adaptation written yet.')}</p>
            </div>
            ${e.hookMechanic ? `<p class="up-rv-mech">${esc(e.hookMechanic)}</p>` : ''}
            <dl class="up-rv-stats">${stats.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd class="up-num">${esc(v)}</dd></div>`).join('')}</dl>
            ${actions}`;
    }

    function rvAdvance() {
        rv.reasonOpen = false;
        rv.idx += 1;
        renderReview();
    }

    function rvKeep() {
        const e = rvCurrent();
        if (!e) return;
        keepProof(e.id); // same PUT /studio/evidence/:id {queueState:'kept'} as the board button
        rv.kept += 1;
        rvAdvance();
    }

    function rvDrop(reason) {
        const e = rvCurrent();
        if (!e) return;
        discardProof(e.id, reason); // same PUT {queueState:'discarded', queueReason} as the board
        rv.dropped += 1;
        rvAdvance();
    }

    function onReviewClick(ev) {
        const b = ev.target.closest('[data-act]');
        if (!b) return;
        const a = b.dataset.act;
        if (a === 'rv-close' || a === 'rv-done') closeReview();
        else if (a === 'rv-keep') rvKeep();
        else if (a === 'rv-drop') { rv.reasonOpen = true; renderRvMeta(); }
        else if (a === 'rv-reason-cancel') { rv.reasonOpen = false; renderRvMeta(); }
        else if (a === 'rv-reason') rvDrop(b.dataset.reason);
        else if (a === 'rv-skip') rvAdvance();
    }

    // ---------- actions (optimistic where cheap, then a quiet reload) ----------
    async function act(key, mutate, request) {
        ui.errs.delete(key);
        if (mutate) { mutate(); render(); }
        ui.busy.add(key);
        render();
        try {
            await request();
        } catch (e) {
            ui.errs.set(key, e.message);
        }
        ui.busy.delete(key);
        await load({ quiet: true });
    }

    async function keepProof(id) {
        // No quiet reload here: a reload could drop the kept row from the served queue
        // and with it the "Write draft" button. The card stays until the draft is written.
        const key = `proof:${id}`;
        const e = proofs().find((x) => String(x.id) === String(id));
        ui.errs.delete(key);
        if (e) e.queueState = 'kept';
        render();
        try {
            await api(`/studio/evidence/${encodeURIComponent(id)}`, { method: 'PUT', body: { queueState: 'kept' } });
        } catch (err) {
            if (e) e.queueState = 'new';
            ui.errs.set(key, err.message);
            render();
        }
    }

    function discardProof(id, reason) {
        ui.discardOpen.delete(id);
        act(`proof:${id}`,
            () => {
                const q = proofs();
                const i = q.findIndex((x) => String(x.id) === String(id));
                if (i >= 0) q.splice(i, 1);
            },
            () => api(`/studio/evidence/${encodeURIComponent(id)}`, { method: 'PUT', body: { queueState: 'discarded', queueReason: reason } }));
    }

    async function draftProof(id, formatId) {
        const key = `proof:${id}`;
        ui.errs.delete(key);
        ui.fmtPick.delete(id);
        ui.busy.add(key);
        render();
        try {
            const body = formatId ? { formatId } : {};
            const j = await api(`/studio/proofs/${encodeURIComponent(id)}/draft`, { method: 'POST', body });
            // optimistic move: the proof leaves the queue, its one draft appears in Script
            const q = proofs();
            const i = q.findIndex((x) => String(x.id) === String(id));
            if (i >= 0) q.splice(i, 1);
            if (j.variant) scripts().unshift(j.variant);
        } catch (e) {
            if (e.status === 400 && Array.isArray(e.body?.formats)) ui.fmtPick.set(id, e.body.formats);
            else ui.errs.set(key, e.message);
        }
        ui.busy.delete(key);
        render();
        await load({ quiet: true });
    }

    function setVariantStatus(stageKey, id, status, mutate) {
        act(`${stageKey}:${id}`, mutate,
            () => api(`/studio/variants/${encodeURIComponent(id)}`, { method: 'PUT', body: { status } }));
    }

    function readyScript(id) {
        setVariantStatus('script', id, 'ready', () => {
            const v = scripts().find((x) => String(x.id) === String(id));
            if (!v) return;
            v.status = 'ready';
            if (v.lint?.ok) shoots().push(v);
        });
    }

    function dropScript(id) {
        setVariantStatus('script', id, 'dropped', () => {
            const s = scripts();
            const i = s.findIndex((x) => String(x.id) === String(id));
            if (i >= 0) s.splice(i, 1);
        });
    }

    async function rewriteScript(id) {
        const key = `script:${id}`;
        const v = scripts().find((x) => String(x.id) === String(id));
        if (!v) return;
        if (!v.referenceId) { ui.errs.set(key, 'No reference pinned, so there is nothing to redraft from. Rewrite it in the Studio.'); render(); return; }
        ui.errs.delete(key);
        ui.busy.add(key);
        render();
        try {
            await api(`/studio/variants/${encodeURIComponent(id)}`, { method: 'DELETE' });
            const j = await api(`/studio/proofs/${encodeURIComponent(v.referenceId)}/draft`, { method: 'POST', body: v.formatId ? { formatId: v.formatId } : {} });
            const s = scripts();
            const i = s.findIndex((x) => String(x.id) === String(id));
            if (i >= 0) { if (j.variant) s.splice(i, 1, j.variant); else s.splice(i, 1); }
        } catch (e) {
            ui.errs.set(key, e.message);
        }
        ui.busy.delete(key);
        render();
        await load({ quiet: true });
    }

    function filmedShoot(id) {
        setVariantStatus('shoot', id, 'filmed', () => {
            const s = shoots();
            const i = s.findIndex((x) => String(x.id) === String(id));
            if (i >= 0) {
                const [v] = s.splice(i, 1);
                v.status = 'filmed';
                postItems().unshift(v);
            }
            ui.checked.delete(id);
        });
    }

    function submitPosted(id, url) {
        const v = postItems().find((x) => String(x.id) === String(id));
        let host = '';
        try { host = new URL(url).hostname; } catch { /* not a URL */ }
        if (!/(^|\.)tiktok\.com$/.test(host)) {
            ui.urlErr.set(id, 'That is not a tiktok.com URL. Paste the link of the posted video.');
            render();
            return;
        }
        ui.urlErr.delete(id);
        ui.postOpen.delete(id);
        act(`post:${id}`,
            () => {
                const items = postItems();
                const i = items.findIndex((x) => String(x.id) === String(id));
                if (i >= 0) items.splice(i, 1);
            },
            () => api('/studio/posts', { method: 'POST', body: { url, formatId: v?.formatId, variantId: id } }));
    }

    async function refreshAll() {
        if (ui.refreshBusy) return;
        ui.refreshBusy = true;
        render();
        try {
            await api('/studio/posts/refresh-all', { method: 'POST' });
            state.error = null;
        } catch (e) {
            state.error = `Refresh all failed: ${e.message}`;
        }
        ui.refreshBusy = false;
        await load({ quiet: true });
    }

    async function saveHook(id, hook, hintEl) {
        try {
            await api(`/studio/variants/${encodeURIComponent(id)}`, { method: 'PUT', body: { hook } });
            const v = scripts().find((x) => String(x.id) === String(id));
            if (v) v.hook = hook;
            const sv = shoots().find((x) => String(x.id) === String(id));
            if (sv) sv.hook = hook;
            if (hintEl) { hintEl.textContent = 'Hook saved.'; hintEl.classList.add('is-saved'); }
            load({ quiet: true });
        } catch (e) {
            ui.errs.set(`script:${id}`, `The hook did not save: ${e.message}`);
            render();
        }
    }

    async function copyText(text, btn) {
        try { await navigator.clipboard.writeText(text); } catch {
            const ta = document.createElement('textarea');
            ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
        }
        btn.classList.add('is-done');
        const label = btn.querySelector('span');
        if (label) label.textContent = 'Copied';
        setTimeout(() => { btn.classList.remove('is-done'); if (label) label.textContent = 'Copy'; }, 1300);
    }

    // ---------- events ----------
    root.addEventListener('click', (e) => {
        const copy = e.target.closest('[data-copy]');
        if (copy) {
            const v = postItems().find((x) => String(x.id) === String(copy.dataset.id));
            if (v) copyText(copy.dataset.copy === 'caption' ? captionFull(v) : (v.pinnedComment || ''), copy);
            return;
        }
        const b = e.target.closest('[data-act]');
        if (!b) return;
        const act_ = b.dataset.act;
        const id = b.dataset.id;
        if (act_ === 'reload') load();
        else if (act_ === 'col-toggle') {
            if (!mobile.matches) return;
            const st = b.dataset.stage;
            ui.openCols.has(st) ? ui.openCols.delete(st) : ui.openCols.add(st);
            render();
        }
        else if (act_ === 'keep') keepProof(id);
        else if (act_ === 'discard') { ui.discardOpen.add(id); render(); }
        else if (act_ === 'discard-cancel') { ui.discardOpen.delete(id); render(); }
        else if (act_ === 'discard-reason') discardProof(id, b.dataset.reason);
        else if (act_ === 'draft') draftProof(id, b.dataset.fmt);
        else if (act_ === 'fmt-cancel') { ui.fmtPick.delete(id); render(); }
        else if (act_ === 'ready') readyScript(id);
        else if (act_ === 'drop') dropScript(id);
        else if (act_ === 'rewrite') rewriteScript(id);
        else if (act_ === 'filmed') filmedShoot(id);
        else if (act_ === 'posted') { ui.postOpen.add(id); render(); root.querySelector(`#url-${CSS.escape(id)}`)?.focus(); }
        else if (act_ === 'posted-cancel') { ui.postOpen.delete(id); ui.urlErr.delete(id); render(); }
        else if (act_ === 'refresh-all') refreshAll();
        else if (act_ === 'review') openReview();
    });

    root.addEventListener('submit', (e) => {
        const form = e.target.closest('[data-posturl]');
        if (!form) return;
        e.preventDefault();
        submitPosted(form.dataset.posturl, form.querySelector('input').value.trim());
    });

    root.addEventListener('change', (e) => {
        const hookId = e.target.dataset?.hook;
        if (hookId) {
            saveHook(hookId, e.target.value.trim(), root.querySelector(`[data-hint="${CSS.escape(hookId)}"]`));
            return;
        }
        const shotId = e.target.dataset?.shot;
        if (shotId != null && shotId !== '') {
            const set = ui.checked.get(shotId) || new Set();
            const i = +e.target.dataset.i;
            e.target.checked ? set.add(i) : set.delete(i);
            ui.checked.set(shotId, set);
        }
    });

    root.addEventListener('focusout', () => {
        // a render was skipped while typing: run it once the field loses focus
        if (pendingRender && !isEditing()) setTimeout(() => { if (pendingRender && !isEditing()) render(); }, 0);
    });

    document.addEventListener('keydown', (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (rv.active) {
            if (e.key === 'Escape') {
                if (rv.reasonOpen) { rv.reasonOpen = false; renderRvMeta(); } else closeReview();
            } else if (rv.reasonOpen && ['1', '2', '3'].includes(e.key)) {
                rvDrop(RV_REASONS[+e.key - 1]);
            } else if (!rvCurrent()) {
                if (e.key !== 'Enter') return; // endscreen: Enter closes (the focused button)
                closeReview();
            } else if (e.key === 'k' || e.key === 'K') {
                rvKeep();
            } else if (e.key === 'd' || e.key === 'D') {
                rv.reasonOpen = true; renderRvMeta();
            } else if (e.key === 'ArrowRight') {
                rvAdvance();
            } else {
                return;
            }
            e.preventDefault();
            return;
        }
        const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
        if (e.key === 'Escape') {
            if (typing) { document.activeElement.blur(); return; }
            const open = root.querySelectorAll('.up-details[open]');
            if (open.length) { open.forEach((d) => { d.open = false; }); return; }
            if (ui.discardOpen.size || ui.postOpen.size || ui.fmtPick.size) {
                ui.discardOpen.clear(); ui.postOpen.clear(); ui.fmtPick.clear(); ui.urlErr.clear();
                render();
            }
            return;
        }
        if (typing) return;
        const n = +e.key;
        if (n >= 1 && n <= 5) {
            const stage = STAGES[n - 1];
            if (mobile.matches) { ui.openCols.add(stage.id); render(); }
            const col = document.getElementById(`col-${stage.id}`);
            col?.scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'nearest' });
            col?.focus({ preventScroll: true });
        }
    });

    mobile.addEventListener?.('change', () => render());

    // ---------- go ----------
    document.title = 'UGC Pipeline';
    render();
    load();
})();
