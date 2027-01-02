// UGC Studio · Mission Control (/ugc.html, #view-board). Design A verdrahtet mit der
// echten API — UGC_PIPELINE_BUILD.md "v3 (2026-12-15 nacht)".
// Markup/Töne/Copy aus client/ugc-designs/design-a.html; api()/Auth/Media/Embed-Logik
// aus der alten ugc/pipeline.js übernommen. Server unverändert:
//   GET  /studio/pipeline               das ganze Board
//   GET  /studio/evidence/queue?limit=50 volle Vorlagen-Rangliste (Review braucht alle "new")
//   POST /studio/proofs/:id/draft       Behalten -> Script (~30 s)
//   PUT  /studio/evidence/:id           {queueState, queueReason}
//   PUT  /studio/variants/:id           {status|hook}   DELETE /studio/variants/:id
//   POST /studio/posts                  {variantId, formatId, url}
//   POST /studio/posts/refresh-all      GET /studio/media?path=
(() => {
    'use strict';

    const API_BASE = '/api';
    const root = document.getElementById('ugc-root');
    if (!root) return;

    // ---------- auth bootstrap (?apiKey= einmalig, dann localStorage) ----------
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
    const kOr = (x) => (x == null || !Number.isFinite(+x) ? '-' : k(x));
    const ageDays = (postedAt) => {
        if (!postedAt) return null;
        const t = Date.parse(String(postedAt).slice(0, 10));
        if (!Number.isFinite(t)) return null;
        return Math.max(0, Math.round((Date.now() - t) / 86400000));
    };
    const coverPathOf = (e) => e?.coverPath || (e?.cover ? `studio/${e.cover}` : null);
    const voiceLabel = (e) => (e?.voice === 'silent' ? 'no talking' : e?.voice === 'borrowed' ? 'sound only' : e?.voice === 'talking' ? 'talking' : null);
    const mediaUrl = (rel) => (rel ? `${API_BASE}/studio/media?path=${encodeURIComponent(rel)}&key=${encodeURIComponent(apiKey())}` : '');
    const qstate = (e) => e?.queue?.state ?? e?.queueState ?? 'new';
    const plays = (e) => num(e?.stats?.plays ?? e?.plays);
    const initialsOf = (handle) => String(handle || '??').replace(/[^a-z0-9]/gi, '').slice(0, 2).toUpperCase() || '??';
    const gradOf = (handle) => 'g' + ((String(handle || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 5) + 1);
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
        if (body && typeof body === 'object' && !(body instanceof Blob)) {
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
        check: '<path d="M4 12.5l5 5L20 6.5"/>',
        chev: '<path d="M9 6l6 6-6 6"/>',
        down: '<path d="M12 5v14M12 19l-5-5M12 19l5-5"/>',
        play: '<path d="M8 5.5v13l11-6.5z"/>',
        ext: '<path d="M14 4h6v6M20 4L10 14"/><path d="M20 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h6"/>',
        key: '<circle cx="8" cy="14" r="4"/><path d="M11 11l9-9M16 4l3 3M13 7l3 3"/>',
        alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>',
        refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
        today: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none"/>',
        inbox: '<rect x="5" y="9" width="14" height="11" rx="2"/><path d="M7 5.5h10M9 2.5h6"/>',
        script: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"/>',
        cam: '<rect x="3.5" y="7" width="12" height="10" rx="2"/><path d="M15.5 11l5-2.8v7.6l-5-2.8z"/>',
        cut: '<circle cx="6.5" cy="6.5" r="2.5"/><circle cx="6.5" cy="17.5" r="2.5"/><path d="M8.7 8L20 17M8.7 16L20 7"/>',
        up: '<path d="M12 19V5M12 5l-5 5M12 5l5 5"/>',
        send: '<path d="M20.5 3.5L10 14M20.5 3.5l-6.5 17-3-7-7.5-3z"/>',
        tools: '<path d="M4 7.5h16M4 12h16M4 16.5h16"/><circle cx="9" cy="7.5" r="1.8" fill="var(--bg-primary)"/><circle cx="15" cy="12" r="1.8" fill="var(--bg-primary)"/><circle cx="7.5" cy="16.5" r="1.8" fill="var(--bg-primary)"/>',
    };
    const ic = (n, w = 1.6) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

    // Haken der Anleitung überstehen, dass das iPhone die Seite neu lädt, während er in TikTok schneidet.
    const CHECK_KEY = 'ugc-guide-checked';
    const loadChecked = () => { try { return new Map(Object.entries(JSON.parse(localStorage.getItem(CHECK_KEY) || '{}')).map(([id, list]) => [id, new Set(list)])); } catch { return new Map(); } };
    const saveChecked = () => { try { localStorage.setItem(CHECK_KEY, JSON.stringify(Object.fromEntries([...ui.checked].filter(([, set]) => set.size).slice(-40).map(([id, set]) => [id, [...set]])))); } catch { /* voll oder gesperrt: dann nur bis zum Neuladen */ } };

    // ---------- state ----------
    const state = { status: 'loading', data: null, fullQueue: [], evidence: [], formats: new Map(), error: null };
    const ui = {
        view: 'heute',             // heute | vorlagen | scripts | ideen | schnitt | gepostet
        busy: new Set(),           // keys with a request in flight
        errs: new Map(),           // key -> inline error text
        done: new Map(),           // key -> success text (kurz sichtbar)
        checked: loadChecked(),    // variant id -> Set("teil:schritt"), überlebt den Wechsel zu TikTok
        overOpen: new Set(),
        urlErr: new Map(),         // variant id -> url validation message
        order: new Map(),          // priority -> [ids] (lokale Überspringen-Rotation)
        pendingDelete: new Map(),  // variant id -> {timer, variant}
        hookSaved: new Set(),      // variant ids mit frisch gespeichertem Hook (Hint-Text)
        refreshBusy: false,
        animating: false,
        scriptSel: null,           // Scripts: id des gewählten Scripts (Master-Detail)
        scriptPane: null,          // Scripts: 'detail' | 'intake' | 'agent'
        scriptOpen: false,         // Scripts am Handy: Detail statt Liste
        intakeFam: 'action-proof',    // Eigene Idee: gewähltes Format
        intakeAct: 'squats',       // Eigene Idee, Format D: gewählte Handlung
        newAct: '',                // Schnitt, neuer Clip in Format D: gewählte Handlung
        origLink: new Map(),       // Clip-Id oder 'new' -> eingetippter Link zum Original
        agentFam: '',              // Idee-Agent: '' = alle Formate
        shootFam: '',              // Ideen, „Geplant“: Filter nach Format
        ideaPane: 'ideen',         // Ideen: 'ideen' (Clip-Ideen) | 'geplant' (Scripts)
        ideaFilter: '',
        ideaSel: null,             // gewählte Idee
        ideaHook: new Map(),       // Idee -> gewählte Hook
        ideaOpen: false,           // am Handy: Idee statt Liste
        listY: 0,                  // am Handy: wo die Liste stand
        cutId: null,               // Schnitt: offenes Script oder loser Clip (null = neuer Clip)
        cutNew: false,             // Schnitt am Handy: "neuer Clip" statt der Liste zeigen
        newFam: 'action-proof',    // Schnitt: Format für einen neuen Clip
        hooksOpen: new Set(),      // variant ids, deren andere Hooks gerade offen sind
        cuts: new Map(),           // id -> {state, draft, render, progress}
    };
    // Vorlagen-Review (ein Proof im Fokus, keyboard-first)
    const rv = {
        items: null,    // snapshot of the "new" proofs under review (null = not started)
        idx: 0,
        kept: 0,
        dropped: 0,
        reasonOpen: false,
        fmtPick: null,  // formats[] after a 400 from the draft endpoint
        busy: false,
        msg: null,      // {kind:'busy'|'done'|'error', text}
        embed: new Map(),
        timer: 0,
    };

    const VIEWS = [
        { id: 'heute', tip: 'Heute', icon: 'today' },
        { id: 'vorlagen', tip: 'Vorlagen', icon: 'inbox' },
        { id: 'scripts', tip: 'Scripts', icon: 'script' },
        { id: 'ideen', tip: 'Ideen', icon: 'cam' },
        { id: 'schnitt', tip: 'Schnitt', icon: 'cut' },
        { id: 'gepostet', tip: 'Gepostet', icon: 'send' },
    ];

    // ---------- data accessors ----------
    const dataOk = () => state.status === 'ok' && state.data;
    const proofCounts = () => state.data?.proofs?.counts || { new: 0, kept: 0, used: 0, discarded: 0 };
    const newProofs = () => state.fullQueue.filter((e) => qstate(e) === 'new');
    const allScripts = () => (state.data?.scripts?.items || []).filter((v) => !ui.pendingDelete.has(String(v.id)));
    const ideaScripts = () => allScripts().filter((v) => v.status === 'idea');
    const shootList = () => (state.data?.shoot?.items || []).filter((v) => !ui.pendingDelete.has(String(v.id)));
    // Gedrehte Clips warten im Schnitt, erst fertige Videos warten auf ihren Link.
    const produced = () => state.data?.post?.items || [];
    const toCut = () => produced().filter((v) => v.status === 'filmed');
    const postables = () => produced().filter((v) => v.status !== 'filmed');
    const posts = () => state.data?.verdict?.posts || [];
    const proofOf = (referenceId) => state.fullQueue.find((e) => String(e.id) === String(referenceId))
        || (state.data?.proofs?.queue || []).find((e) => String(e.id) === String(referenceId))
        || state.evidence.find((e) => String(e.id) === String(referenceId));
    const formatName = (id) => String(id) === 'eigene-idee' ? 'Eigene Idee' : (state.formats.get(String(id || '')) || String(id || '').replace(/-/g, ' '));
    const looseClips = () => state.data?.clips?.items || [];

    // Die Formate kommen vom Server (ugc_formats.ts), damit Regeln und Seite dasselbe sagen.
    const families = () => state.data?.families || [];
    const famById = (id) => families().find((f) => f.id === id) || null;
    const isAppShot = (x) => /^(screen rec|app screen)/i.test(x?.what || '');
    const hasApp = (id) => !!famById(id)?.appSec;                       // Formate mit App-Teil am Ende
    const needsHint = (id) => ['action-proof', 'hook-video'].includes(id); // „dbt app“ muss in der Zeile stehen
    const actions = () => state.data?.actions || [];
    const actById = (id) => actions().find((a) => a.id === id) || null;
    // Ältere Scripts tragen kein Format: Gesicht plus App-Aufnahme ist Format B, der Rest bleibt offen.
    const famOf = (v) => famById(v?.family) || (!v?.family && v?.shots?.some(isAppShot) && v.shots.some((x) => !isAppShot(x)) ? famById('hook-demo') : null);
    // Eine Regel für alle Seiten: Was muss sich ändern, bevor das Script gedreht werden kann? '' = passt.
    const formatIssue = (v) => {
        const bad = (v?.lint?.issues || []).find((x) => x.severity === 'block');
        if (v?.family === 'product-talking-head') return 'Hier müsstest du in die Kamera sprechen. Wir drehen stumm.';
        if (!famOf(v)) return 'Älteres Script ohne Format.';
        return bad ? bad.text : '';
    };
    const famChip = (v) => {
        const f = famOf(v);
        return f ? `<span class="chip fam"><b>${esc(f.letter)}</b>${esc(f.label)}</span>`
            : `<span class="chip lint-warn">${v?.family === 'product-talking-head' ? 'Talking-Head · alt' : 'Format offen'}</span>`;
    };
    const dayLabel = (iso) => {
        const d = new Date(`${iso}T12:00:00`);
        return Number.isFinite(+d) ? d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '') : '';
    };
    const testChip = (v) => (v?.test ? `<span class="chip kind num">${esc(v.test.name)} ${esc(v.test.n)}/${esc(v.test.of)}${v.test.postOn ? ` · ${esc(dayLabel(v.test.postOn))}` : ''}</span>` : '');
    const secs = (x) => String(Math.round(num(x) * 10) / 10).replace('.', ',');
    // Läuft ein Test, ist das nächste Video daraus die eine nächste Aktion.
    const nextTest = () => [...shootList(), ...produced()].filter((v) => v.test?.postOn)
        .sort((a, b) => String(a.test.postOn).localeCompare(String(b.test.postOn)))[0] || null;
    // Freigegebene Folgescripts eines Hits gehen vor.
    const nextFollow = () => [...produced(), ...shootList()].find((v) => v.followOf) || null;
    const isOwnIdea = (v) => !v?.followOf && (String(v?.formatId) === 'eigene-idee' || (!v?.referenceId && !v?.seedPostId));
    const loopInfo = () => state.data?.verdict?.loop || { live: 0, judged: 0, hits: 0, call: 'wait', best: [], hitPlays: 10000, judgeHours: 48, decideAt: 10 };
    const followScripts = () => ideaScripts().filter((v) => v.followOf);

    // Heute: die eine nächste Aktion. Reihenfolge aus der Spec.
    function priority() {
        if (!dataOk()) return 'none';
        if (nextFollow()) return 'follow';
        if (nextTest()) return 'test';
        if (postables().length) return 'post';
        if (shootList().length) return 'shoot';
        if (ideaScripts().length) return 'scripts';
        if (proofCounts().new > 0) return 'proofs';
        return 'done';
    }

    // Lokale Rotation (Überspringen): stabile Reihenfolge je Liste, neue hinten dran.
    function ordered(prio, items) {
        const ids = items.map((v) => String(v.id));
        let order = ui.order.get(prio) || [];
        order = order.filter((id) => ids.includes(id));
        for (const id of ids) if (!order.includes(id)) order.push(id);
        ui.order.set(prio, order);
        const byId = new Map(items.map((v) => [String(v.id), v]));
        return order.map((id) => byId.get(id));
    }
    const rotate = (prio) => {
        const order = ui.order.get(prio) || [];
        if (order.length > 1) { order.push(order.shift()); ui.order.set(prio, order); }
    };

    // ---------- load ----------
    async function load({ quiet = false } = {}) {
        if (!quiet) { state.status = 'loading'; renderAll(); }
        try {
            const [pipe, q, ev, list] = await Promise.all([
                api('/studio/pipeline'),
                api('/studio/evidence/queue?limit=50'),
                api('/studio/evidence'),
                api('/studio/ideas').catch(() => state.ideas || null),
            ]);
            state.ideas = list;
            state.data = pipe;
            state.fullQueue = Array.isArray(q.queue) ? q.queue : [];
            state.evidence = Array.isArray(ev.evidence) ? ev.evidence : [];
            state.status = 'ok';
            state.error = null;
            pollFollowups();
        } catch (e) {
            if (e.status === 401) state.status = 'auth';
            else if (!state.data) { state.status = 'error'; state.error = e.message; }
            else state.error = e.message; // stale Daten weiterzeigen, Fehler oben anmerken
        }
        renderAll();
    }
    // Format-Namen (chips): best effort, die App läuft auch ohne.
    api('/studio/formats').then((j) => {
        for (const f of j.formats || []) state.formats.set(String(f.id), String(f.name || f.id));
        renderAll();
    }).catch(() => {});

    // ---------- render plumbing ----------
    const isEditing = () => {
        const a = document.activeElement;
        return !!a && root.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName);
    };
    let pendingRender = false;

    let listView = '';
    function renderAll() {
        if (isEditing()) { pendingRender = true; return; }
        pendingRender = false;
        const flush = (['scripts', 'schnitt'].includes(ui.view) || (ui.view === 'ideen' && ui.ideaPane === 'ideen' && state.ideas)) && state.status === 'ok';
        const list = root.querySelector('.queue-list');
        const keep = list && listView === ui.view ? list.scrollTop : 0;
        listView = ui.view;
        root.innerHTML = `<div class="shell">
            ${tabsbarHtml()}
            ${flush ? `<main class="main is-flush">${mainHtml()}</main>`
                : `<main class="main"><div class="main-inner">${mainHtml()}</div></main>`}
        </div>`;
        if (ui.view === 'vorlagen') renderRvMedia();
        if (ui.view === 'schnitt' && dataOk()) wireCutPreview();
        autosizeHooks();
        const next = root.querySelector('.queue-list');
        if (next) next.scrollTop = keep;
        const step = root.querySelector('.flow-step.is-now');
        if (step) step.parentElement.scrollLeft = Math.max(0, step.offsetLeft - step.parentElement.offsetLeft - 20);
        // Am Handy ist die Leiste schmaler als ihre Tabs: den aktiven sichtbar halten.
        const bar = root.querySelector('.tabsbar');
        const on = bar?.querySelector('.is-active');
        if (on && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = on.offsetLeft - 90;
    }

    function autosizeHooks() {
        root.querySelectorAll('textarea.hook').forEach((t) => {
            t.style.height = 'auto';
            t.style.height = t.scrollHeight + 'px';
        });
    }

    // ---------- Tabs-Leiste (Design F: Top-Nav mit Labels + Zählern) ----------
    function tabsbarHtml() {
        const badge = {
            vorlagen: proofCounts().new,
            scripts: ideaScripts().length,
            schnitt: looseClips().length + toCut().length,
            gepostet: postables().length,
        };
        const items = VIEWS.map((v, i) => `
            <button type="button"${ui.view === v.id ? ' class="is-active" aria-current="page"' : ''} data-nav="${v.id}" title="${esc(v.tip)} (${i + 1})">
                ${esc(v.tip)}${dataOk() && badge[v.id] ? `<span class="n num">${badge[v.id]}</span>` : ''}
            </button>`).join('');
        const w = dataOk() ? (state.data.week || {}) : null;
        const test = w ? nextTest() : null;
        const status = w
            ? test ? `<div class="status"><span>${esc(test.test.name)}: nächstes Video <b class="num">${esc(test.test.n)}/${esc(test.test.of)}</b>, ${esc(dayLabel(test.test.postOn))}</span></div>`
            : `<div class="status"><span><b class="num">${num(w.posted7d)} von 3</b> diese Woche</span><span>Posttage Di · Do · Sa</span></div>`
            : '<div class="status"></div>';
        return `<header class="tabsbar">
            <div class="mark" aria-hidden="true">UG</div>
            <nav class="tabs" aria-label="Bereiche">${items}</nav>
            ${status}
        </header>`;
    }

    // ---------- main ----------
    function mainHtml() {
        if (state.status === 'loading') {
            return `${headHtml('Heute', dateLabel(), 'Lädt die Pipeline …')}
                <div class="stack"><div class="empty plain">
                    <span class="skel" style="width:70%;height:18px;margin:0 auto 10px"></span>
                    <span class="skel" style="width:45%;height:13px;margin:0 auto"></span>
                </div></div>`;
        }
        if (state.status === 'auth') return `${headHtml('UGC Studio', '', '')}${authBannerHtml()}`;
        if (state.status === 'error') {
            return `${headHtml('UGC Studio', '', '')}
                <div class="banner is-error" role="alert">${ic('alert', 1.8)}
                    <div><strong>Die Pipeline hat nicht geladen.</strong> ${esc(state.error || '')}</div>
                    <button type="button" class="btn" data-act="reload">Erneut versuchen</button>
                </div>`;
        }
        const stale = state.error
            ? `<div class="banner is-error" role="alert">${ic('alert', 1.8)}
                <div>Aktualisieren fehlgeschlagen: ${esc(state.error)}. Du siehst den letzten Stand.</div>
                <button type="button" class="btn" data-act="reload">Erneut versuchen</button></div>`
            : '';
        const view = { heute: heuteHtml, vorlagen: vorlagenHtml, scripts: scriptsHtml, ideen: ideenHtml, schnitt: schnittHtml, gepostet: gepostetHtml }[ui.view];
        return stale + view();
    }

    const headHtml = (title, date, sub, extra = '') => `
        <header class="main-head">
            <h1>${esc(title)}${date ? ` <span class="date">${esc(date)}</span>` : ''}</h1>
            ${sub ? `<p>${sub}</p>` : ''}
            ${extra}
        </header>`;

    const dateLabel = () => {
        const d = new Date();
        const wd = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()];
        const mon = d.toLocaleDateString('de-DE', { month: 'short' }).replace(/\.$/, '');
        return `${wd}, ${d.getDate()}. ${mon}`;
    };

    function authBannerHtml() {
        return `<div class="banner" role="alert">${ic('key', 1.8)}
            <div><strong>API-Key nötig.</strong> Öffne die Seite einmal als
            <code>/ugc.html?apiKey=DEIN_KEY</code> — der Key bleibt in diesem Browser
            (<code>localStorage.TIKTOK_API_KEY</code>) und geht als <code>x-api-key</code>
            mit jeder Anfrage mit, wie im Studio.</div>
            <button type="button" class="btn" data-act="reload">Erneut versuchen</button>
        </div>`;
    }

    // ---------- shared snippets ----------
    const statusHtml = (key, defaultText = '') => {
        if (ui.busy.has(key)) return `<div class="status is-busy" role="status"><span class="spinner"></span><span>${esc(defaultText || 'Wird gespeichert …')}</span></div>`;
        if (ui.done.has(key)) return `<div class="status is-done" role="status">${ic('check', 2.4)}<span>${esc(ui.done.get(key))}</span></div>`;
        if (ui.errs.has(key)) return `<div class="status is-error" role="alert">${ic('alert', 1.8)}<span>${esc(ui.errs.get(key))}</span></div>`;
        return '<div class="status"></div>';
    };
    const lintChip = (v) => {
        if (!v.lint) return '';
        if (v.lint.ok && !(v.lint.issues || []).length) return '<span class="chip lint-ok"><span class="dot"></span>Ehrlichkeits-Check bestanden</span>';
        const issues = v.lint.issues || [];
        if (!issues.length) return '<span class="chip lint-ok"><span class="dot"></span>Ehrlichkeits-Check bestanden</span>';
        const n = issues.length;
        return `<span class="chip lint-warn" title="${esc(issues.map((i) => i.text).join('\n'))}"><span class="dot"></span>${n} ${n === 1 ? 'Hinweis' : 'Hinweise'}: ${esc(issues[0].text || issues[0].rule || '')}</span>`;
    };
    // Qualitäts-Richter: Score 1-10 gegen das Original (Lint = regelkonform, Richter = stark genug).
    const judgeChip = (v) => {
        if (!v.judge || !v.judge.score) return '';
        const sc = v.judge.score;
        const cls = sc >= 8 ? 'judge-high' : sc >= 7 ? 'judge-mid' : 'judge-low';
        const tip = [v.judge.verdict, v.judge.fix ? `Besser: ${v.judge.fix}` : ''].filter(Boolean).join('\n');
        return `<span class="chip ${cls}" title="${esc(tip)}"><span class="dot"></span>Richter ${sc}/10</span>`;
    };
    const judgeLine = (v, { clamp = false } = {}) => {
        if (!v.judge || !v.judge.verdict) return '';
        const cls = `row-judge${v.judge.score < 7 ? ' is-low' : ''}${clamp ? ' clamp' : ''}`;
        return `<p class="${cls}"${clamp ? ' data-act="expand-text" title="Klicken zum Auf-/Zuklappen"' : ''}><span class="k">Richter</span>${esc(v.judge.verdict)}${v.judge.fix ? ` <em>Besser: ${esc(v.judge.fix)}</em>` : ''}</p>`;
    };
    const thumbHtml = (proof, { cls = 'thumb' } = {}) => {
        const cover = proof ? mediaUrl(coverPathOf(proof)) : '';
        const handle = proof?.handle || '';
        return `<div class="${cls} ${gradOf(handle)}">
            ${cover ? `<img class="cover" src="${esc(cover)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="initials" aria-hidden="true">${esc(initialsOf(handle))}</span>`}
            ${proof?.url ? `<a class="play" href="${esc(proof.url)}" target="_blank" rel="noopener" aria-label="Original auf TikTok ansehen" title="Original ansehen">${ic('play')}</a>` : ''}
            <div class="meta">
                ${proof?.app ? `<span class="appname">${esc(proof.app)}</span>` : ''}
                ${plays(proof) ? `<span class="plays num"> · ${k(plays(proof))} Aufrufe</span>` : ''}
            </div>
        </div>`;
    };

    // ---------- view: Heute ----------
    function heuteHtml() {
        const prio = priority();
        const c = proofCounts();
        const idea = ideaScripts();
        const ready = shootList();
        const toPost = postables();
        const w = state.data.week || {};
        const minutes = Math.max(1, Math.ceil(c.new * 1.5));

        const test = prio === 'test' ? nextTest() : prio === 'follow' ? nextFollow() : null;
        const todo = test ? (test.status === 'ready' ? 'Als Nächstes <strong>drehen</strong>.' : test.status === 'filmed' ? 'Der Clip ist da, als Nächstes <strong>schneiden</strong>.' : 'Fertig geschnitten, als Nächstes <strong>posten</strong>.') : '';
        const sub = {
            follow: test ? `Folgescript zu deinem Hit mit <strong class="num">${full(test.followOf?.plays)}</strong> Aufrufen. ${todo}` : '',
            test: test?.test ? `${esc(test.test.name)} ${esc(test.test.n)} von ${esc(test.test.of)}, geplant für <strong>${esc(dayLabel(test.test.postOn))}</strong>. ${todo}` : '',
            post: `Ein Video ist gedreht. <strong>Poste es auf TikTok und trag den Link ein</strong>, dann übernehmen die Zahlen.`,
            shoot: `${ready.length === 1 ? 'Ein Script liegt' : `<strong>${ready.length} Scripts liegen</strong>`} drehfertig bereit. <strong>Dreh jetzt</strong>, ca. 20 min vor der Kamera.`,
            scripts: `Noch kein Script ist freigegeben. <strong>Gib eins frei</strong> oder nimm eine fertige Clip-Idee, ca. 20 min vor der Kamera.`,
            proofs: `Keine offenen Scripts. <strong>Entscheide Vorlagen</strong>: ${c.new} warten, ca. ${minutes} min.`,
            done: `Alles entschieden, nichts offen. Lass den Scout neue Vorlagen suchen.`,
        }[prio];

        const flow = `<ol class="flow" aria-label="So funktioniert UGC Studio">
            ${flowStep(1, 'Vorlage wählen', `${c.new} offen`, prio === 'proofs')}
            ${flowSep()}
            ${flowStep(2, 'Script freigeben', `${idea.length} warten`, prio === 'scripts')}
            ${flowSep()}
            ${flowStep(3, 'Drehen', ready.length ? `${ready.filter((v) => famOf(v)).length || ready.length} drehfertig` : '~20 min', prio === 'shoot' || test?.status === 'ready')}
            ${flowSep()}
            ${flowStep(4, 'Schneiden', '~3 min', test?.status === 'filmed')}
            ${flowSep()}
            ${flowStep(5, 'Posten', test ? 'mit Link eintragen' : `${num(w.posted7d)}/3 diese Woche`, prio === 'post' || test?.status === 'edited')}
        </ol>`;

        let stack, bar = '', after = '', legend = '';
        if (test) {
            const left = [...ready, ...produced()].filter((v) => v.test).length;
            bar = stackBar('Als Nächstes', prio === 'follow' ? 'Folgescript' : `noch <strong>${left}</strong> im Test`);
            stack = `<div class="stack">${test.status === 'ready' ? tpCardHtml(test) : test.status === 'filmed' ? cutCardHtml(test) : postFormCardHtml(test)}</div>`;
            if (idea.length) after = afterHtml(`Danach: <b>${idea.length} Scripts freigeben</b>`);
        } else if (prio === 'scripts') {
            const items = ordered('scripts', idea);
            bar = stackBar('Als Nächstes', `<strong>${items.length}</strong> im Stapel`);
            stack = stackHtml(items.length, scriptTaskHtml(items[0]));
            if (c.new) after = afterHtml(`Danach: <b>${c.new} Vorlagen entscheiden</b> · ~${minutes} min`);
            legend = `<div class="legend">
                <span><kbd>A</kbd> freigeben</span><span><kbd>E</kbd> bearbeiten</span>
                <span><kbd>&#8594;</kbd> überspringen</span><span><kbd>1</kbd>–<kbd>6</kbd> Ansicht</span>
            </div>`;
        } else if (prio === 'shoot') {
            const items = ordered('shoot', ready);
            bar = stackBar('Dreh jetzt', `<strong>${items.length}</strong> drehfertig`);
            stack = `<div class="stack">${tpCardHtml(items[0])}</div>`;
            if (idea.length) after = afterHtml(`Danach: <b>${idea.length} Scripts freigeben</b>`);
        } else if (prio === 'post') {
            const items = ordered('post', toPost);
            bar = stackBar('Poste dein Video', `<strong>${items.length}</strong> offen`);
            stack = `<div class="stack">${postFormCardHtml(items[0])}</div>`;
            if (ready.length) after = afterHtml(`Danach: <b>${ready.length} Scripts drehen</b>`);
        } else if (prio === 'proofs') {
            bar = stackBar('Als Nächstes', `<strong>${c.new}</strong> Vorlagen`);
            stack = `<div class="stack"><div class="empty">
                <div class="ok">${ic('check', 2.2)}</div>
                <h2>Alle Scripts entschieden</h2>
                <p>${c.new} virale Vorlagen warten noch auf deine Entscheidung, ca. ${minutes} min.</p>
                <button type="button" class="btn primary" data-nav="vorlagen">Vorlagen entscheiden <kbd>K</kbd></button>
                <span class="sub">Behalten (K) heißt: Wir schreiben dir daraus 1 Script, ~30 s. Verwerfen (D) sortiert sie aus.</span>
            </div></div>`;
        } else {
            stack = `<div class="stack"><div class="empty">
                <div class="ok">${ic('check', 2.2)}</div>
                <h2>Alles erledigt</h2>
                <p>Keine Vorlagen, keine offenen Scripts, nichts zu posten. Lass den Scout neue Vorlagen suchen.</p>
            </div></div>`;
        }
        return headHtml('Heute', dateLabel(), sub, flow) + hitLineHtml() + bar + stack + newVideoHtml() + after + legend;
    }
    const newVideoHtml = () => `<div class="new-video">${ui.view === 'heute' && state.ideas ? `<p>Lust zu drehen? <button type="button" class="linkish" data-act="idea-pane" data-pane="ideen">${state.ideas.ideas.length} Clip-Ideen ansehen</button></p>` : ''}<p>Spontan etwas gedreht? <button type="button" class="linkish" data-act="cut-new">Clip hochladen, Hook und Beschreibung holen</button></p>
        <p>Nur eine Idee? <button type="button" class="linkish" data-act="new-video">Hook und Beschreibung dafür schreiben</button></p></div>`;

    const flowStep = (n, title, subline, now) => `<li class="flow-step${now ? ' is-now' : ''}">
        <span class="fn num">${n}</span>
        <span class="fw"><span class="ft">${title}</span><span class="fs num">${subline}</span></span>
    </li>`;
    const flowSep = () => `<li class="flow-sep" aria-hidden="true">${ic('chev', 1.8)}</li>`;
    const stackBar = (label, count) => `<div class="stack-bar">
        <span class="label">${label}</span><span class="count num">${count} </span>
    </div>`;
    const afterHtml = (inner) => `<div class="after">${ic('down', 1.8)}${inner}</div>`;
    const stackHtml = (count, cardInner) => `<div class="stack">
        <div class="ghost g2" style="opacity:${count > 2 ? 0.5 : 0}"></div>
        <div class="ghost g1" style="opacity:${count > 1 ? 0.85 : 0}"></div>
        ${cardInner}
    </div>`;

    // Script-Karte wie im Prototyp: Thumb über den referenceId-Proof, Chips, Hook editierbar.
    function scriptTaskHtml(v) {
        if (!v) return '';
        const key = `variant:${v.id}`;
        const proof = proofOf(v.referenceId);
        const proofLine = v.referenceHandle
            ? `<b>@${esc(v.referenceHandle)}</b>${proof?.app ? ` · ${esc(proof.app)}` : ''}${voiceLabel(proof) ? ` · ${esc(voiceLabel(proof))}` : ''}`
            : 'keine Vorlage verknüpft';
        const shot = v.shots?.[0]?.what || '';
        return `<article class="task" id="task" data-id="${esc(v.id)}" aria-live="polite">
            ${thumbHtml(proof)}
            <div class="task-body">
                <div class="task-kind">
                    <span class="chip kind">Script</span>
                    ${famChip(v) || `<span class="chip">${esc(formatName(v.formatId))}</span>`}
                    ${lintChip(v)}
                    ${judgeChip(v)}
                </div>
                <span class="hook-eyebrow" id="hook-label-${esc(v.id)}">Hook · der On-Screen-Text in den ersten 3 s deines Videos</span>
                <textarea class="hook" id="hook-${esc(v.id)}" data-hook="${esc(v.id)}" rows="1" spellcheck="false" aria-labelledby="hook-label-${esc(v.id)}">${esc(v.hook || '')}</textarea>
                <p class="hook-hint${ui.hookSaved.has(String(v.id)) ? ' is-saved' : ''}" data-hint="${esc(v.id)}">${ui.hookSaved.has(String(v.id)) ? 'Hook gespeichert.' : 'Der Hook ist hier direkt editierbar. Klick daneben speichert.'}</p>
                <ul class="facts">
                    <li><span class="k">Vorlage</span><span class="v">${proofLine}</span></li>
                    ${shot ? `<li><span class="k">Dein Dreh</span><span class="v">${esc(shot)}</span></li>` : ''}
                </ul>
                ${judgeLine(v)}
                <p class="lead">Lies den Hook. <b>Würdest du das drehen?</b> Dann gib das Script frei.</p>
                <div class="task-actions">
                    <div class="action">
                        <button type="button" class="btn primary" data-act="approve" data-id="${esc(v.id)}"${ui.busy.has(key) ? ' disabled' : ''}>
                            ${ui.busy.has(key) ? '<span class="spinner"></span>' : ''}Script freigeben <kbd>A</kbd></button>
                        <span class="sub">Liegt danach unter Ideen, „Geplant“</span>
                    </div>
                    <div class="action">
                        <button type="button" class="btn" data-act="edit" data-id="${esc(v.id)}">Bearbeiten <kbd>E</kbd></button>
                    </div>
                    <div class="action">
                        <button type="button" class="btn quiet" data-act="skip">Überspringen <kbd>&#8594;</kbd></button>
                        <span class="sub">Kommt ans Ende des Stapels</span>
                    </div>
                    <div class="action">
                        <button type="button" class="btn quiet small danger" data-act="discard-variant" data-id="${esc(v.id)}">Verwerfen</button>
                    </div>
                </div>
                ${statusHtml(key, 'Wird freigegeben … ~2 s')}
            </div>
        </article>`;
    }

    // ---------- view: Vorlagen (Review) ----------
    function rvItems() {
        if (!rv.items) {
            rv.items = newProofs().slice();
            rv.idx = 0; rv.kept = 0; rv.dropped = 0;
            rv.reasonOpen = false; rv.fmtPick = null; rv.msg = null;
        }
        return rv.items;
    }
    const rvCurrent = () => rvItems()[rv.idx];
    const RV_REASONS = ['seen-it', 'off-niche', 'fake-vibe'];

    function vorlagenHtml() {
        const items = rvItems();
        const e = rvCurrent();
        const head = headHtml('Vorlagen', '', 'Würde dich das mid-scroll stoppen? <strong>Behalten (K)</strong> schreibt dir daraus 1 Script, ~30 s. <strong>Verwerfen (D)</strong> sortiert aus und trainiert den Scout.');
        if (!items.length) {
            return head + `<div class="stack"><div class="empty">
                <div class="ok">${ic('check', 2.2)}</div>
                <h2>Keine offenen Vorlagen</h2>
                <p>Der Scout hat gerade nichts Neues. Schau in den Scripts-Stapel oder lass den Scan laufen.</p>
                <button type="button" class="btn primary" data-nav="heute">Zurück zu Heute</button>
            </div></div>`;
        }
        if (!e) {
            const skipped = items.length - rv.kept - rv.dropped;
            return head + `<div class="stack"><div class="empty">
                <div class="ok">${ic('check', 2.2)}</div>
                <h2>Review fertig</h2>
                <p class="num"><strong>${rv.kept}</strong> behalten · <strong>${rv.dropped}</strong> verworfen${skipped > 0 ? ` · ${skipped} übersprungen` : ''}</p>
                <button type="button" class="btn primary" data-nav="heute">Zurück zu Heute</button>
                <span class="sub">Jedes behaltene Script liegt jetzt im Heute-Stapel.</span>
            </div></div>`;
        }
        return head
            + stackBar('Vorlagen-Review', `<strong>${rv.idx + 1}</strong> von ${items.length}`)
            + `<div class="rv" aria-live="polite">
                <div class="rv-media" data-rv-media></div>
                <div class="rv-meta">${rvMetaHtml(e)}</div>
            </div>
            <div class="legend">
                <span><kbd>K</kbd> behalten</span><span><kbd>D</kbd> verwerfen</span>
                <span><kbd>&#8594;</kbd> überspringen</span><span><kbd>Esc</kbd> zurück</span>
            </div>`;
    }

    function rvMetaHtml(e) {
        const age = ageDays(e.postedAt);
        const stats = [
            ['Aufrufe', kOr(e.stats?.plays ?? e.plays)],
            ['Saves', kOr(e.stats?.saves)],
            ['Save-Rate', savePctOf(e) == null ? '-' : savePctOf(e).toFixed(1) + ' %'],
            ['Shares', kOr(e.stats?.shares)],
            ['Follower', kOr(e.followers)],
            ['Alter', age != null ? `${age} T` : '-'],
            ['Score', e.queueScore != null ? String(e.queueScore) : '-'],
            ['Stimme', voiceLabel(e) || '-'],
        ];
        let actions;
        if (rv.msg?.kind === 'busy') {
            actions = `<div class="status is-busy" role="status"><span class="spinner"></span><span>${esc(rv.msg.text)}</span></div>`;
        } else if (rv.msg?.kind === 'done') {
            actions = `<div class="status is-done" role="status">${ic('check', 2.4)}<span>${esc(rv.msg.text)}</span></div>`;
        } else if (rv.fmtPick) {
            actions = `<div class="reasons">
                <p class="label">Welches Format soll das Script nutzen?</p>
                <div class="reasons-row">
                    ${rv.fmtPick.map((f) => `<button type="button" class="reason" data-act="rv-keep" data-fmt="${esc(f.id || f)}">${esc(f.name || f.id || f)}</button>`).join('')}
                    <button type="button" class="reason cancel" data-act="rv-fmt-cancel">Abbrechen</button>
                </div>
            </div>`;
        } else if (rv.reasonOpen) {
            actions = `<div class="reasons">
                <p class="label">Warum weg damit? Ein Tipp trainiert den Scout.</p>
                <div class="reasons-row">
                    ${RV_REASONS.map((r, i) => `<button type="button" class="reason" data-act="rv-reason" data-reason="${r}"><kbd>${i + 1}</kbd>${r}</button>`).join('')}
                    <button type="button" class="reason cancel" data-act="rv-reason-cancel">Abbrechen <kbd>Esc</kbd></button>
                </div>
            </div>`;
        } else {
            actions = `<div class="task-actions rv-actions">
                <div class="action">
                    <button type="button" class="btn primary" data-act="rv-keep">Behalten <kbd>K</kbd></button>
                    <span class="sub">Wir schreiben daraus 1 Script, ~30 s</span>
                </div>
                <div class="action"><button type="button" class="btn danger" data-act="rv-drop">Verwerfen <kbd>D</kbd></button></div>
                <div class="action"><button type="button" class="btn quiet" data-act="rv-skip">Überspringen <kbd>&#8594;</kbd></button></div>
            </div>`;
        }
        const err = rv.msg?.kind === 'error' ? `<div class="status is-error" role="alert">${ic('alert', 1.8)}<span>${esc(rv.msg.text)}</span></div>` : '';
        return `
            <p class="rv-handle"><b>@${esc(e.handle || 'unknown')}</b>${e.app ? ` · ${esc(e.app)}` : ''}${e.archetype ? ` · ${esc(e.archetype)}` : ''}</p>
            ${e.hookText ? `<p class="rv-hook">${esc(e.hookText)}</p>` : ''}
            <div class="rv-adapt"><span class="k">Unser Video${famById(e.family) ? ` · Format ${esc(famById(e.family).letter)}, ${esc(famById(e.family).label)}` : ''}</span><p>${esc(e.adaptation || 'Noch keine Adaption notiert.')}</p></div>
            <dl class="rv-stats">${stats.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd class="num">${esc(v)}</dd></div>`).join('')}</dl>
            ${err}
            ${actions}`;
    }

    // Embed wie in der alten pipeline.js: iframe lazy je Proof, 4-s-Timeout, /photo/ -> Cover.
    function renderRvMedia() {
        const e = rvCurrent();
        const box = root.querySelector('[data-rv-media]');
        if (!e || !box) return;
        const id = String(e.id);
        if (/\/photo\//.test(e.url || '') && rv.embed.get(id) !== 'failed') rv.embed.set(id, 'failed');
        const status = rv.embed.get(id) || 'loading';
        if (status === 'failed') {
            const cover = mediaUrl(coverPathOf(e));
            box.dataset.id = id;
            box.innerHTML = `<div class="rv-fallback">
                ${cover ? `<img src="${esc(cover)}" alt="" onerror="this.remove()">` : '<span class="noimg">Keine Vorschau verfügbar</span>'}
                ${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">Auf TikTok öffnen ${ic('ext')}</a>` : ''}
            </div>`;
            return;
        }
        if (box.dataset.id !== id) {
            box.dataset.id = id;
            box.innerHTML = `<div class="rv-frame">
                <span class="skel" aria-hidden="true"></span>
                <iframe src="https://www.tiktok.com/embed/v2/${encodeURIComponent(id)}"
                    title="TikTok-Video" allow="encrypted-media; fullscreen"
                    referrerpolicy="strict-origin-when-cross-origin"></iframe>
            </div>`;
            const frame = box.querySelector('iframe');
            frame.addEventListener('load', () => {
                if (rv.embed.get(id) === 'failed') return;
                rv.embed.set(id, 'ok');
                if (box.dataset.id === id) box.querySelector('.rv-frame')?.classList.add('is-ready');
            });
            frame.addEventListener('error', () => {
                rv.embed.set(id, 'failed');
                if (ui.view === 'vorlagen' && String(rvCurrent()?.id) === id) renderRvMedia();
            });
            clearTimeout(rv.timer);
            rv.timer = setTimeout(() => {
                if ((rv.embed.get(id) || 'loading') !== 'loading') return;
                rv.embed.set(id, 'failed');
                if (ui.view === 'vorlagen' && String(rvCurrent()?.id) === id) renderRvMedia();
            }, 4000);
        }
        if (status === 'ok') box.querySelector('.rv-frame')?.classList.add('is-ready');
    }

    function renderRvMeta() {
        const box = root.querySelector('.rv-meta');
        const e = rvCurrent();
        if (box && e) box.innerHTML = rvMetaHtml(e);
        else renderAll();
    }

    function rvAdvance() {
        rv.reasonOpen = false;
        rv.fmtPick = null;
        rv.msg = null;
        rv.idx += 1;
        renderAll();
    }

    // K = Behalten: direkt POST /studio/proofs/:id/draft (markiert kept + schreibt 1 Script).
    async function rvKeep(formatId) {
        const e = rvCurrent();
        if (!e || rv.busy) return;
        rv.busy = true;
        rv.fmtPick = null;
        rv.msg = { kind: 'busy', text: 'Original wird frame-geprüft, Script geschrieben und vom Richter bewertet … ~90 s' };
        renderRvMeta();
        try {
            const j = await api(`/studio/proofs/${encodeURIComponent(e.id)}/draft`, { method: 'POST', body: formatId ? { formatId } : {} });
            rv.kept += 1;
            rv.msg = { kind: 'done', text: 'Script liegt im Stapel' };
            // Lokal nachziehen: Proof ist kept, das neue Script wandert in den Heute-Stapel.
            if (e.queue) e.queue.state = 'kept'; else e.queue = { state: 'kept' };
            const c = proofCounts();
            c.new = Math.max(0, c.new - 1); c.kept += 1;
            if (j.variant && state.data?.scripts?.items) state.data.scripts.items.unshift(j.variant);
            renderRvMeta();
            setTimeout(() => {
                rv.items.splice(rv.idx, 1);
                rv.msg = null;
                rv.busy = false;
                renderAll();
                load({ quiet: true });
            }, 900);
            return;
        } catch (err) {
            if (err.status === 400 && Array.isArray(err.body?.formats)) {
                rv.fmtPick = err.body.formats;
                rv.msg = null;
            } else {
                rv.msg = { kind: 'error', text: err.message };
            }
            rv.busy = false;
            renderRvMeta();
        }
    }

    function rvDrop(reason) {
        const e = rvCurrent();
        if (!e || rv.busy) return;
        rv.reasonOpen = false;
        rv.dropped += 1;
        rv.items.splice(rv.idx, 1);
        const qi = state.fullQueue.findIndex((x) => String(x.id) === String(e.id));
        if (qi >= 0) state.fullQueue.splice(qi, 1);
        const c = proofCounts();
        c.new = Math.max(0, c.new - 1); c.discarded += 1;
        renderAll();
        api(`/studio/evidence/${encodeURIComponent(e.id)}`, { method: 'PUT', body: { queueState: 'discarded', queueReason: reason } })
            .then(() => load({ quiet: true }))
            .catch((err) => {
                rv.dropped -= 1;
                rv.items.splice(rv.idx, 0, e);
                rv.msg = { kind: 'error', text: `Verwerfen fehlgeschlagen: ${err.message}` };
                load({ quiet: true });
            });
    }

    // ---------- view: Scripts (Master-Detail, Design F) ----------
    function scriptsHtml() {
        const items = ideaScripts();
        const own = items.filter(isOwnIdea);
        const follow = items.filter((v) => v.followOf);
        const cloned = items.filter((v) => !isOwnIdea(v) && !v.followOf);
        const sel = items.find((v) => String(v.id) === String(ui.scriptSel)) || follow[0] || own[0] || cloned[0] || null;
        if (sel) ui.scriptSel = String(sel.id);
        const pane = ['intake', 'agent'].includes(ui.scriptPane) ? ui.scriptPane : (sel ? 'detail' : 'intake');
        const queue = `<aside class="queue">
            <div class="queue-head">
                <h1>Scripts · <span class="num">${items.length}</span></h1>
                <p><strong>Freigeben</strong> schiebt zu Ideen, „Geplant“ · <strong>Verwerfen</strong> löscht (5 s Rückgängig)</p>
            </div>
            <div class="queue-list">
                ${follow.length ? `<div class="qgroup">Folgescripts zu Hits<span class="n">${follow.length}</span></div>${follow.map((v) => qrowHtml(v, pane, sel)).join('')}` : ''}
                ${own.length ? `<div class="qgroup">Eigene Ideen<span class="n">${own.length}</span></div>${own.map((v) => qrowHtml(v, pane, sel)).join('')}` : ''}
                ${cloned.length ? `<div class="qgroup">Nach Vorlage<span class="n">${cloned.length}</span></div>${cloned.map((v) => qrowHtml(v, pane, sel)).join('')}` : ''}
                ${!items.length ? `<div class="qgroup">Keine offenen Scripts</div>` : ''}
            </div>
            <div class="queue-foot">
                <button type="button" class="btn${pane === 'intake' ? ' is-on' : ''}" data-act="pane-intake">+ Eigene Idee einwerfen</button>
                <button type="button" class="btn${pane === 'agent' ? ' is-on' : ''}" data-act="pane-agent">Idee-Agent starten</button>
                <button type="button" class="btn" data-act="cut-new">Schon gedreht? Clip schneiden</button>
                <span class="hint">Der Agent zeigt nur Ideen mit 8 oder mehr Punkten · bis ~4 min</span>
            </div>
        </aside>`;
        const detail = pane === 'intake' ? intakePaneHtml()
            : pane === 'agent' ? agentPaneHtml()
            : sel ? detailPaneHtml(sel)
            : intakePaneHtml();
        return `<div class="md${ui.scriptOpen ? ' is-open' : ''}">${queue}<main class="detail"><button type="button" class="btn quiet small md-back" data-act="md-back">${ic('chev', 2)}Alle Scripts</button>${detail}</main></div>`;
    }

    function qrowHtml(v, pane, sel) {
        const on = pane === 'detail' && sel && String(sel.id) === String(v.id);
        const own = isOwnIdea(v);
        const proof = proofOf(v.referenceId);
        const cover = proof ? mediaUrl(coverPathOf(proof)) : '';
        const sc = v.judge?.score;
        const scCls = !sc ? 'none' : sc >= 8 ? 'hi' : sc >= 7 ? 'mid' : 'lo';
        const issues = (v.lint?.issues || []).length;
        const meta = v.followOf
            ? [famOf(v) ? famOf(v).letter : '', v.followOf.axis, issues ? `${issues} Hinweis${issues === 1 ? '' : 'e'}` : ''].filter(Boolean).join(' · ')
            : own
            ? [famOf(v) ? `${famOf(v).letter} · ${famOf(v).label}` : v.family === 'product-talking-head' ? 'Talking-Head' : '', v.skill, issues ? `${issues} Hinweis${issues === 1 ? '' : 'e'}` : ''].filter(Boolean).join(' · ') || 'Eigene Idee'
            : [famOf(v) ? famOf(v).letter : '', `@${v.referenceHandle || proof?.handle || '?'}`, v.referencePlays ? k(v.referencePlays) : plays(proof) ? k(plays(proof)) : '', v.skill || ''].filter(Boolean).join(' · ');
        return `<button type="button" class="qrow${on ? ' is-on' : ''}" data-act="sel-script" data-id="${esc(v.id)}"${on ? ' aria-current="true"' : ''}>
            <span class="mini${own ? ' own' : ''}">${own ? '<span>Du</span>' : cover ? `<img src="${esc(cover)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>
            <span class="mid"><span class="h">${esc(v.hook || 'Ohne Hook')}</span><span class="m">${esc(meta)}</span></span>
            <span class="qscore ${scCls} num">${sc || '·'}</span>
        </button>`;
    }

    function detailPaneHtml(v) {
        const key = `variant:${v.id}`;
        const own = isOwnIdea(v);
        const proof = proofOf(v.referenceId);
        const cover = proof ? mediaUrl(coverPathOf(proof)) : '';
        const fam = famOf(v);
        const shots = (v.shots || []).filter((x) => x.what);
        const lintOk = v.lint && v.lint.ok && !(v.lint.issues || []).length;
        const lintIssues = v.lint?.issues || [];
        const stop = formatIssue(v);
        const sc = v.judge?.score;
        const scCls = !sc ? '' : sc >= 8 ? 'hi' : sc >= 7 ? 'mid' : 'lo';
        const hookSecs = v.textTimeline?.length === 1 && v.textTimeline[0].to ? `steht die ganzen ${num(v.textTimeline[0].to)} Sekunden` : 'On-Screen-Text';
        const struct = proof?.structure ? [
            proof.structure.durationSec ? `${proof.structure.durationSec} s` : '',
            proof.structure.overlays != null ? `${proof.structure.overlays} Overlay${proof.structure.overlays === 1 ? '' : 's'}` : '',
            proof.structure.shots != null ? `${proof.structure.shots} Shot${proof.structure.shots === 1 ? '' : 's'}` : '',
            proof.structure.demo === false ? 'keine Demo' : proof.structure.demo ? 'mit Demo' : '',
        ].filter(Boolean).join(' · ') : '';
        return `<div class="d-inner">
            <div class="d-src">
                ${v.followOf ? '<span class="tag own">Folgescript</span>' : own ? '<span class="tag own">Eigene Idee</span>' : '<span class="tag clone">Nach Vorlage</span>'}
                ${fam ? `<span class="tag clone">${esc(fam.letter)} · ${esc(fam.label)}</span>` : v.voicePlan === 'talking' ? '<span class="tag clone">Talking-Head · du sprichst</span>' : ''}
                <span>${v.followOf ? `Zu deinem Hit mit <b class="num">${full(v.followOf.plays)}</b> Aufrufen: „${esc(v.followOf.hook)}“. Geändert: <b>${esc(v.followOf.axis)}</b>` : esc([own ? '' : `Struktur-Klon von @${v.referenceHandle || proof?.handle || '?'}`, v.skill ? `DBT-Skill: ${v.skill}` : '', formatName(v.formatId) !== 'Eigene Idee' && own ? '' : ''].filter(Boolean).join(' · ') || (own ? 'ohne Vorlage' : ''))}</span>
            </div>
            <span class="hook-eyebrow" id="hook-label-${esc(v.id)}">Hook · On-Screen-Text im Video (hier direkt editierbar)</span>
            <textarea class="hook d-hook${v.family === 'long-text' ? ' is-text' : ''}" data-hook="${esc(v.id)}" rows="1" spellcheck="false" aria-labelledby="hook-label-${esc(v.id)}">${esc(v.hook || '')}</textarea>
            ${v.family === 'long-text' && v.textTimeline?.[0]?.text && v.textTimeline[0].text !== v.hook ? `<p class="longtext">${esc(v.textTimeline.map((b) => b.text).join('\n'))}</p>` : ''}
            ${stop ? `<p class="d-stop" role="status"><b>Passt noch in kein Format.</b> ${esc(stop)} Unten umschreiben lassen, ~60 s.</p>` : ''}
            ${stop ? '' : textsHtml(v, { hook: false })}
            <p class="d-sub">${stop ? '' : esc(hookSecs)}${stop ? '' : ' · '} ${stop ? '' : `App: ${esc(fam.appWhere)}`}</p>
            ${shots.length ? `<div class="sect">
                <span class="k">Dein Dreh${v.voicePlan === 'talking' ? '' : ' · stumm'}</span>
                <ol class="shotlines">${shots.map((x) => `<li><span class="num">${x.sec ? `${esc(secs(x.sec))} s` : ''}</span><p>${esc(x.what)}</p></li>`).join('')}</ol>
            </div>` : ''}
            ${stop ? '' : `<div class="sect rewrite"><span class="k">Als anderes Format</span><div class="row-actions">${rewriteButtons(v)}</div>${statusHtml(`rewrite:${v.id}`, 'Wird umgeschrieben und neu bewertet … ~60 s')}</div>`}
            ${!stop && (v.judge?.verdict || sc) ? `<div class="sect">
                <span class="k">Richter · Zielviewer Gen-Z, 24, BPD</span>
                <div class="judge-head">
                    ${sc ? `<span class="big ${scCls} num">${sc}/10</span>` : ''}
                    ${lintOk ? '<span class="ok">Ehrlichkeits-Check bestanden</span>'
                        : lintIssues.length ? `<span class="warnt">${lintIssues.length} Hinweis${lintIssues.length === 1 ? '' : 'e'}</span>` : ''}
                </div>
                ${lintIssues.length ? `<ul class="hints">${lintIssues.map((x) => `<li>${esc(x.text || x.rule || '')}</li>`).join('')}</ul>` : ''}
                ${v.judge?.verdict ? `<p>${esc(v.judge.verdict)}</p>` : ''}
                ${v.judge?.fix ? `<div class="fixline"><span class="fk">Noch besser</span><p>${esc(v.judge.fix)}</p></div>` : ''}
            </div>` : ''}
            ${proof ? `<div class="sect">
                <span class="k">Original-Vorlage · daran messen</span>
                <div class="refstrip">
                    <span class="rthumb">${cover ? `<img src="${esc(cover)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="initials">${esc(initialsOf(proof.handle))}</span>`}</span>
                    <div class="t">
                        <b>@${esc(proof.handle || '')}${plays(proof) ? ` · ${k(plays(proof))} Plays` : ''}</b>
                        <span>${esc(struct)}${struct ? ' · ' : ''}${proof.voice === 'silent' ? 'ohne Reden' : ''}${proof.url ? ` · <a href="${esc(proof.url)}" target="_blank" rel="noopener">Original ansehen ${ic('ext', 1.8)}</a>` : ''}</span>
                    </div>
                </div>
            </div>` : ''}
        </div>
        <div class="d-acts"><div class="in${stop ? ' is-tight' : ''}">
            ${stop ? `<span class="act-label">Umschreiben</span>${rewriteButtons(v)}`
                : `<button type="button" class="btn primary" data-act="approve" data-id="${esc(v.id)}"${ui.busy.has(key) ? ' disabled' : ''}>${ui.busy.has(key) ? '<span class="spinner"></span>' : ''}Freigeben</button>`}
            <span class="spacer"></span>
            <button type="button" class="btn quiet danger" data-act="discard-variant" data-id="${esc(v.id)}">Verwerfen</button>
            ${stop ? statusHtml(`rewrite:${v.id}`, 'Wird umgeschrieben und neu bewertet … ~60 s') : ''}
            ${statusHtml(key, 'Wird freigegeben … ~2 s')}
        </div></div>`;
    }

    // Script in ein (anderes) Format umschreiben: vor allem für alte Scripts, die keinem Format folgen.
    function rewriteButtons(v) {
        const busy = ui.busy.has(`rewrite:${v.id}`);
        const old = formatIssue(v);
        return families().filter((f) => old || f.id !== famOf(v)?.id).map((f) => `<button type="button" class="btn small" data-act="rewrite" data-id="${esc(v.id)}" data-fam="${esc(f.id)}"${busy ? ' disabled' : ''}><b class="fl">${esc(f.letter)}</b>${esc(f.label)}</button>`).join('');
    }

    async function rewriteScript(id, family) {
        const key = `rewrite:${id}`;
        if (ui.busy.has(key)) return;
        ui.busy.add(key); ui.errs.delete(key); ui.done.delete(key); renderAll();
        try {
            await api(`/studio/variants/${encodeURIComponent(id)}/rewrite`, { method: 'POST', body: { family } });
            ui.done.set(key, 'Umgeschrieben und neu bewertet');
            await load({ quiet: true });
        } catch (e) { ui.errs.set(key, e.message || 'Fehlgeschlagen'); }
        ui.busy.delete(key);
        renderAll();
    }

    // ---------- die Formate als Auswahl ----------
    // Mini-Telefone zeigen den Aufbau: D Handlung -> abgehakter Schritt, A eine Zeile, B Gesicht -> App, C ein Absatz.
    const famGlyph = (f) => {
        const phone = (kind) => `<span class="ph ph-${kind}"><i></i><i></i><i></i><i></i></span>`;
        return `<span class="glyph" aria-hidden="true">${f.appSec ? `${phone('line')}${ic('chev', 2)}${f.id === 'action-proof' ? `<span class="ph ph-tick"><i></i><i></i><i></i>${ic('check', 3)}</span>` : phone('app')}` : phone(f.id === 'long-text' ? 'text' : 'line')}</span>`;
    };
    function famPickerHtml(name, selected) {
        return `<div class="fam-pick" role="group" aria-label="Format">${families().map((f) => `
            <button type="button" aria-pressed="${f.id === selected}" class="fam-card${f.main ? ' is-main' : ''}${f.id === selected ? ' is-on' : ''}" data-act="pick-fam" data-for="${esc(name)}" data-fam="${esc(f.id)}">
                ${famGlyph(f)}
                <span class="fam-name"><b class="fl">${esc(f.letter)}</b>${esc(f.label)}${f.main ? '<em>Schwerpunkt</em>' : ''}</span>
                <span class="fam-line">${esc(f.oneLiner)}</span>
                <span class="fam-facts num">${esc(f.secs[0])}–${esc(f.secs[1])} s · ${esc(f.words[0])}–${esc(f.words[1])} Wörter</span>
            </button>`).join('')}</div>`;
    }
    // Regeln + echte Beispiele des gewählten Formats, zugeklappt.
    function famDetailsHtml(id) {
        const f = famById(id);
        if (!f) return '';
        return `<details class="fam-more"><summary>${f.examples.length === 1 ? 'So macht es das Vorbild' : `So machen es die ${f.examples.length} Vorbilder`}</summary>
            <ul class="fam-dos">${f.dos.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
            <ul class="fam-ex">${f.examples.map((e) => `<li><a href="https://www.tiktok.com/@${esc(e.handle)}/video/${esc(e.id)}" target="_blank" rel="noopener"><b>${esc(e.app)}</b> @${esc(e.handle)} ${ic('ext', 1.8)}</a><span class="num">${k(e.plays)} Aufrufe · ${esc(secs(e.sec))} s${e.words ? ` · ${esc(e.words)} Wörter` : ''} · App: ${esc(e.appWhere)}</span></li>`).join('')}</ul>
        </details>`;
    }

    // Format D: nur Handlungen, die wirklich als Schritt in der App stehen (ugc_actions.ts).
    function actPickerHtml(where, selected, { empty = false } = {}) {
        const a = actById(selected);
        return `<div class="act-pick"><label class="lbl" for="act-${where}">Was machst du im Clip?</label>
            <select id="act-${where}" class="cut-input" data-actpick="${where}">${empty || !a ? `<option value=""${a ? '' : ' selected'}>Bitte wählen</option>` : ''}${actions().map((x) => `<option value="${esc(x.id)}"${x.id === selected ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select>
            <p class="act-step">${a ? `In der App: „${esc(a.exercise)}“, Schritt ${esc(a.step)}: „${esc(a.stepText)}“` : 'Nicht dabei? Nimm Format A. Da steht die App nur im Text, du brauchst keine App-Aufnahme.'}</p></div>`;
    }

    // Anleitung pro Video (ugc_guide.ts): Drehen, App abfilmen, Schneiden, Posten. Zum Abhaken am Handy.
    function guideHtml(v, { parts = null, open = '' } = {}) {
        const list = (v.guide || []).filter((p) => !parts || parts.includes(p.id));
        const done = ui.checked.get(String(v.id)) || new Set();
        return list.length ? `<div class="guide">${list.map((p) => {
            const key = `guide:${v.id}:${p.id}`;
            const n = p.steps.filter((_, i) => done.has(`${p.id}:${i}`)).length;
            const isOpen = ui.overOpen.has(key) || (open === p.id && !ui.overOpen.has(`${key}:zu`));
            return `<details data-over="${esc(key)}"${isOpen ? ' open' : ''}><summary><b>${esc(p.title)}</b><span class="num" data-gcount>${n === p.steps.length ? `${ic('check', 3)}fertig` : n ? `${n} von ${p.steps.length}` : esc(p.time)}</span>${ic('chev', 2)}</summary>
                <ol>${p.steps.map((x, i) => `<li><label class="check"><input type="checkbox" data-shot="${esc(v.id)}" data-i="${esc(p.id)}:${i}"${done.has(`${p.id}:${i}`) ? ' checked' : ''}><span class="box">${ic('check', 3)}</span><span class="text">${esc(x.t)}${x.hint ? `<small>${esc(x.hint)}</small>` : ''}</span></label>${x.copy ? copyBox(p.id === 'post' ? 'Angepinnter Kommentar' : '', x.copy) : ''}</li>`).join('')}</ol></details>`;
        }).join('')}</div>` : '';
    }

    function intakePaneHtml() {
        const isD = ui.intakeFam === 'action-proof';
        return `<div class="d-inner">
            <div class="d-src"><span class="tag own">Eigene Idee</span><span>ohne Vorlage · neues Script</span></div>
            <h1 class="hook" style="margin-bottom:6px">Eigene Idee einwerfen</h1>
            <p class="d-sub">${isD ? 'Handlung wählen, fertig.' : 'Format wählen, Szene in einem Satz.'} Du bekommst Hook, Beschreibung und die Anleitung vom Drehen bis zum Posten.</p>
            <div class="sect">
                ${famPickerHtml('intake', ui.intakeFam)}
                ${famDetailsHtml(ui.intakeFam)}
                <form class="own-idea" data-ownidea>
                    ${isD ? actPickerHtml('intake', ui.intakeAct) : ''}
                    <textarea name="idea" rows="${isD ? 2 : 3}"${isD ? '' : ' required'} aria-label="${isD ? 'Anlass' : 'Deine Idee'}" placeholder="${esc({ 'action-proof': 'Was war der Anlass? z. B. zu sauer zum Schlafen (optional)', 'hook-video': 'Was tust du, weil die App es will? z. B. Kniebeugen in der Küche, TIPP', 'hook-demo': 'Was sieht man, und welcher App-Screen antwortet darauf? z. B. Müsli essen, Spannung springt auf 60', 'long-text': 'Welche winzige Szene? z. B. ich lüge den Spannungs-Check an' }[ui.intakeFam] || '')}"></textarea>
                    <input name="hook" type="text" autocomplete="off" aria-label="Eigener Text" placeholder="${ui.intakeFam === 'long-text' ? 'Eigener Text (optional)' : 'Eigene Hook (optional)'}">
                    <div class="row-actions">
                        <button type="submit" class="btn primary"${ui.busy.has('own-idea') ? ' disabled' : ''}>${ui.busy.has('own-idea') ? '<span class="spinner"></span>' : ''}Script erzeugen</button>
                        <span class="own-idea-sub">Wird automatisch geprüft und bewertet · ~60 s</span>
                    </div>
                    ${statusHtml('own-idea', 'Script wird geschrieben und vom Richter bewertet … ~60 s')}
                </form>
            </div>
        </div>`;
    }

    function agentPaneHtml() {
        const cards = (ui.agentIdeas || []).map((idea, i) => {
            const key = `adopt:${i}`;
            return `<article class="agent-idea">
                <div class="row-line">
                    <span class="chip kind num">${esc(String(idea.score || '?'))}/10</span>
                    ${famChip(idea)}
                    ${idea.pov ? `<span class="chip">${idea.pov === 'user' ? 'User-POV' : 'Founder-POV'}</span>` : ''}
                    ${idea.category ? `<span class="chip">${esc(idea.category)}</span>` : ''}
                    ${idea.skill ? `<span class="chip">${esc(idea.skill)}</span>` : ''}
                </div>
                <p class="agent-hook">&ldquo;${esc(idea.hook || '')}&rdquo;</p>
                <p class="agent-scene">${esc(idea.scene || '')}</p>
                ${idea.verdict ? `<p class="agent-note">${esc(idea.verdict)}</p>` : ''}
                ${idea.risk ? `<p class="agent-note is-risk">Risiko: ${esc(idea.risk)}</p>` : ''}
                ${idea.fix ? `<p class="agent-note">Fix: ${esc(idea.fix)}</p>` : ''}
                <div class="row-actions">
                    <button type="button" class="btn primary small" data-act="adopt-idea" data-i="${i}"${ui.busy.has(key) ? ' disabled' : ''}>
                        ${ui.busy.has(key) ? '<span class="spinner"></span>' : ''}Script erzeugen</button>
                </div>
                ${statusHtml(key, 'Script wird geschrieben … ~60 s')}
            </article>`;
        }).join('');
        return `<div class="d-inner">
            <div class="d-src"><span class="tag own">Idee-Agent</span><span>zeigt nur Ideen, die der Zielviewer-Richter mit 8+ bewertet</span></div>
            <h1 class="hook" style="margin-bottom:6px">Ideen erfinden lassen</h1>
            <p class="d-sub">Bis zu 3 Runden à 12 Ideen, nur 8+/10 kommen durch · bis ~4 min</p>
            <div class="sect">
                <div class="seg" role="group" aria-label="Format">${[['', 'Alle'], ...families().map((f) => [f.id, `${f.letter} · ${f.label}`])].map(([id, l]) => `<button type="button" class="${ui.agentFam === id ? 'is-on' : ''}" aria-pressed="${ui.agentFam === id}" data-act="pick-fam" data-for="agent" data-fam="${esc(id)}">${esc(l)}</button>`).join('')}</div>
                <div class="row-actions" style="margin-bottom:${cards ? '16px' : '0'}">
                    <button type="button" class="btn primary" data-act="idea-agent"${ui.busy.has('idea-agent') ? ' disabled' : ''}>
                        ${ui.busy.has('idea-agent') ? '<span class="spinner"></span>Agent denkt … bis ~4 min' : `${ic('refresh', 1.8)}Ideen erfinden lassen`}</button>
                </div>
                ${statusHtml('idea-agent', 'Agent erfindet Ideen in bis zu 3 Runden, bis genug 8+ dabei sind … bis ~4 min')}
                ${cards ? `<div class="agent-list" style="margin-top:14px">${cards}</div>` : ''}
            </div>
        </div>`;
    }

    async function runIdeaAgent() {
        if (ui.busy.has('idea-agent')) return;
        ui.busy.add('idea-agent'); ui.errs.delete('idea-agent'); ui.done.delete('idea-agent'); renderAll();
        try {
            const j = await api('/studio/idea-agent', { method: 'POST', body: { count: 6, ...(ui.agentFam ? { family: ui.agentFam } : {}) } });
            ui.agentIdeas = Array.isArray(j.ideas) ? j.ideas : [];
            ui.busy.delete('idea-agent');
            ui.done.set('idea-agent', ui.agentIdeas.length
                ? `${ui.agentIdeas.length} Ideen mit ${j.minScore || 8}+/10 – aus ${j.generated || '?'} erfundenen in ${j.rounds || 1} Runde${j.rounds === 1 ? '' : 'n'}`
                : `Keine Idee hat ${j.minScore || 8}/10 geschafft (${j.generated || 0} geprüft) – nochmal versuchen`);
        } catch (e) {
            ui.busy.delete('idea-agent');
            ui.errs.set('idea-agent', e.message || 'Fehlgeschlagen');
        }
        renderAll();
    }

    async function adoptIdea(i) {
        const idea = (ui.agentIdeas || [])[i];
        const key = `adopt:${i}`;
        if (!idea || ui.busy.has(key)) return;
        ui.busy.add(key); ui.errs.delete(key); renderAll();
        try {
            await api('/studio/own-idea', { method: 'POST', body: { idea: `${idea.scene} DBT-Skill: ${idea.skill || ''}. ${idea.fix ? `Hinweis: ${idea.fix}` : ''}`.trim(), hook: idea.hook || '', ...(idea.family ? { family: idea.family } : {}), ...(idea.action ? { action: idea.action } : {}), ...(idea.pov ? { pov: idea.pov } : {}) } });
            ui.busy.delete(key);
            ui.agentIdeas = ui.agentIdeas.filter((_, x) => x !== i);
            ui.done.set('idea-agent', 'Script liegt unter Scripts – prüfen und freigeben');
            await load({ quiet: true });
        } catch (e) {
            ui.busy.delete(key);
            ui.errs.set(key, e.message || 'Fehlgeschlagen');
        }
        renderAll();
    }

    // ---------- view: Schnitt ----------
    // Clip rein, Text drauf, bei D und B den App-Teil dahinter. Ein Weg für Scripts aus der
    // Ideenliste und für Clips, die schon ohne Script gedreht sind.
    const allCuttable = () => [...looseClips(), ...produced(), ...shootList()];
    const cutItem = (id) => allCuttable().find((v) => String(v.id) === String(id)) || ui.cuts.get(String(id))?.state?.variant || null;
    const cutDraft = () => ui.cuts.get(ui.cutId)?.draft || null;

    // Muss zum Render passen (ugc_formats.ts textStyleFor/wrapBalanced), damit die Vorschau stimmt.
    const TEXT_STYLE = { hook: { px: 66, wrap: 24 }, text: { px: 47, wrap: 34 }, beat: { px: 58, wrap: 24 } };
    const TEXT_TOP = { top: 16.5, middle: 40, bottom: 60 };
    const POS_LABEL = { top: 'Oben', middle: 'Mitte', bottom: 'Unten' };
    function wrapLines(text, max) {
        const greedy = (ws, m) => ws.reduce((o, w) => {
            const last = o[o.length - 1];
            if (last != null && (last + ' ' + w).length <= m) o[o.length - 1] = last + ' ' + w; else o.push(w);
            return o;
        }, []);
        return String(text || '').split('\n').flatMap((p) => {
            const ws = p.trim().split(/\s+/).filter(Boolean);
            if (!ws.length) return [];
            let best = greedy(ws, max);
            const longest = Math.max(...ws.map((w) => w.length));
            for (let m = max - 1; m >= longest; m--) {
                const next = greedy(ws, m);
                if (next.length > best.length) break;
                best = next;
            }
            return best;
        });
    }
    const wordCount = (t) => String(t || '').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

    function openCut(id) {
        ui.cutId = String(id);
        // Ohne offene Änderungen frisch laden: Der Text kann inzwischen unter Scripts geändert sein.
        if (!ui.cuts.get(ui.cutId)?.dirty && !ui.busy.has(`build:${ui.cutId}`)) ui.cuts.delete(ui.cutId);
        if (ui.view !== 'schnitt') setView('schnitt'); else renderAll();
        window.scrollTo(0, 0);
    }

    async function loadCut(id, { keepDraft = false } = {}) {
        const key = `cut:${id}`;
        if (ui.busy.has(key)) return;
        ui.busy.add(key);
        try {
            const st = await api(`/studio/cut/${encodeURIComponent(id)}`);
            const old = ui.cuts.get(id);
            const c = { ...(old || {}), state: st };
            if (!old?.draft || !keepDraft) c.draft = draftFrom(st);
            const r = await api(`/studio/render/${encodeURIComponent(id)}`);
            c.render = !keepDraft && r.status === 'done' && st.variant.status === 'edited' ? r : null;
            if (c.render) c.renderV = Date.now();
            ui.cuts.set(id, c);
            ui.errs.delete(key);
        } catch (e) { ui.errs.set(key, e.message || 'Konnte den Clip nicht laden'); }
        ui.busy.delete(key);
        // Zur Handlung gibt es ein virales Vorbild: gleich dazulegen. Weggenommen (null) bleibt weg.
        const st = ui.cuts.get(id)?.state;
        const ref = refOf(st?.variant.action);
        if (ref && st.clips.main && st.variant.original === undefined && st.variant.status !== 'edited' && !ui.errs.has(`orig:${id}`)) attachOriginal(id, ref.url);
        if (ui.view === 'schnitt') renderAll();
        if (ui.autoHooks === String(id)) { ui.autoHooks = null; if (ui.cutId === String(id)) suggestTexts(); }
    }
    const takeToDraft = (t) => ({ from: num(t.inSec), len: Math.round((num(t.outSec) - num(t.inSec)) * 10) / 10 });
    // Sekunden im gewählten Teil, bis sich in der App etwas bewegt; null = Standbild (wie stillFor im Server).
    const stillFor = (clip, t) => {
        if (!clip?.motion || !t) return 0;
        const m = clip.motion.moving.find((x) => x.to > t.from + 0.05 && x.from < t.from + t.len - 0.05);
        return m ? Math.max(0, m.from - t.from) : null;
    };
    function motionHtml(c) {
        const app = c.state.clips.app;
        if (!hasApp(c.draft.family) || !app) return '';
        const w = stillFor(app, c.draft.app);
        if (w === null) return app.motion.moving.length ? 'Im gewählten App-Teil bewegt sich nichts. Verschieb den Start.' : 'Das ist ein Standbild. Der App-Teil muss ein Video sein.';
        return w > 1 ? `In der App bewegt sich erst nach ${secs(w)} s etwas. Besser später starten.` : '';
    }
    const freshTake = (clip, fam, slot) => {
        const f = famById(fam);
        const want = fam === 'action-proof' ? (slot === 'app' ? 2.5 : 6) : slot === 'app' ? 4 : fam === 'hook-demo' ? 4.5 : f ? f.faceSec[1] : 8;
        // App-Aufnahmen fangen oft mit Stillstand an: kurz vor der ersten Bewegung einsteigen.
        const first = slot === 'app' ? clip.motion?.moving[0]?.from || 0 : 0;
        const from = Math.max(0, Math.round(Math.min(first - 0.4, clip.durationSec - want) * 10) / 10);
        return { from, len: Math.round(Math.min(clip.durationSec - from, want) * 10) / 10 };
    };
    function draftFrom(st) {
        const tl = st.variant.textTimeline || [];
        const hook = tl.find((b) => b.role === 'hook') || tl[0];
        const beat = tl.find((b) => b !== hook && b.role === 'beat');
        const pos = (b, d) => Object.keys(TEXT_TOP).find((p) => b?.y && Math.abs(TEXT_TOP[p] / 100 - b.y) < 0.01) || d;
        return {
            family: famOf(st.variant)?.id || '', action: st.variant.action || '',
            hook: hook?.text || st.variant.hook || '', reaction: beat?.text || '',
            textPos: pos(hook, 'top'), reactionPos: pos(beat, 'bottom'),
            main: st.takes.main ? takeToDraft(st.takes.main) : null,
            app: st.takes.app ? takeToDraft(st.takes.app) : null,
        };
    }
    function cutChanged() {
        const c = ui.cuts.get(ui.cutId);
        if (c) { c.render = null; c.showEdit = false; c.dirty = true; }
        ui.errs.delete(`build:${ui.cutId}`);
    }
    function cutMissing(c) {
        const { main, app } = c.state.clips;
        if (!c.draft.family) return 'Wähl zuerst ein Format.';
        if (!main) return 'Es fehlt noch dein Clip.';
        if (c.draft.family === 'action-proof' && !c.draft.action) return 'Wähl, was du im Clip machst.';
        if (hasApp(c.draft.family) && !app) return 'Fürs Video fehlt noch der App-Clip.';
        if (hasApp(c.draft.family) && stillFor(app, c.draft.app) === null) return app.motion.moving.length ? 'Im App-Teil bewegt sich nichts.' : 'Der App-Teil ist ein Standbild.';
        return c.draft.hook.trim() ? '' : 'Es fehlt noch der Text.';
    }

    function schnittHtml() {
        const group = (title, items) => (items.length ? `<div class="qgroup">${title}<span class="n">${items.length}</span></div>${items.map(cutRowHtml).join('')}` : '');
        return `<div class="md${ui.cutId || ui.cutNew ? ' is-open' : ''}">
            <aside class="queue">
                <div class="queue-head"><h1>Schnitt</h1><p>Clip rein, Text prüfen, <strong>Video bauen</strong>.</p></div>
                <div class="queue-new"><button type="button" class="btn${ui.cutId ? '' : ' is-on'}" data-act="cut-new">${ic('up', 1.8)}Neuen Clip hochladen</button></div>
                <div class="queue-list">
                    ${group('Clip ist da', [...looseClips(), ...toCut()])}
                    ${group('Geplant, noch ohne Clip', shootList().filter((v) => famOf(v)))}
                    ${group('Fertig', postables())}
                    ${group('Älter, ohne Format', shootList().filter((v) => !famOf(v)))}
                </div>
            </aside>
            <main class="detail"><button type="button" class="btn quiet small md-back" data-act="md-back">${ic('chev', 2)}Alle Clips</button>${ui.cutId ? cutPaneHtml() : newClipHtml()}</main>
        </div>`;
    }

    function cutRowHtml(v) {
        const on = String(v.id) === ui.cutId;
        const f = famOf(v);
        const meta = [f?.label, v.test ? `${v.test.n}/${v.test.of} · ${dayLabel(v.test.postOn)}` : ''].filter(Boolean).join(' · ') || 'Format noch offen';
        return `<button type="button" class="qrow cutrow${on ? ' is-on' : ''}" data-act="cut-open" data-id="${esc(v.id)}"${on ? ' aria-current="true"' : ''}>
            <span class="fl-big">${esc(f?.letter || '?')}</span>
            <span class="mid"><span class="h">${esc(v.hook || v.notes || (actById(v.action) ? `${actById(v.action).label}, noch ohne Hook` : 'Clip ohne Text'))}</span><span class="m">${esc(meta)}</span></span>
        </button>`;
    }

    function newClipHtml() {
        const busy = ui.busy.has('new-clip');
        const needAct = ui.newFam === 'action-proof' && !actById(ui.newAct);
        return `<div class="d-inner">
            <h1 class="hook" style="margin-bottom:6px">Neuer Clip</h1>
            <p class="d-sub">Clip hochladen, dann schreibt das Studio 5 Hooks mit Beschreibung. Gehört er zu einem Script, nimm das Script aus der Liste.</p>
            <div class="sect">
                <span class="k">1 · Dein Video</span>
                ${ui.newFam === 'action-proof' ? actPickerHtml('new', ui.newAct, { empty: true }) : `<p class="new-fam">${esc(famById(ui.newFam)?.oneLiner || '')}</p>`}
                <details class="fam-more"><summary>Format: ${famChip({ family: ui.newFam })} ändern</summary>${famPickerHtml('new', ui.newFam)}</details>
            </div>
            <div class="sect">
                <span class="k">2 · Original (wenn du eins nachgedreht hast)</span>
                ${origInput('new', busy)}
            </div>
            <div class="sect">
                <span class="k">3 · Dein Clip</span>
                <label class="drop${busy || needAct ? ' is-busy' : ''}">
                    <input type="file" accept="video/*" data-cutfile="new"${busy || needAct ? ' disabled' : ''}>
                    ${busy ? '<span class="spinner"></span><b>Wird hochgeladen …</b>' : `${ic('up', 1.8)}<b>Video auswählen</b><span>${needAct ? 'Erst oben wählen, was du machst' : 'Hochkant, oben Platz für den Text'}</span>`}
                </label>
                ${statusHtml('new-clip-err')}
            </div>
        </div>`;
    }

    function cutPaneHtml() {
        const id = ui.cutId;
        const c = ui.cuts.get(id);
        if (!c?.state) {
            const loadErr = ui.errs.get(`cut:${id}`);
            return `<div class="d-inner">${loadErr ? `<div class="status is-error" role="alert">${ic('alert', 1.8)}<span>${esc(loadErr)}</span></div>`
                : '<span class="skel" style="width:60%;height:24px;margin-bottom:14px"></span><span class="skel" style="width:100%;height:260px"></span>'}</div>`;
        }
        const d = c.draft;
        const f = famById(d.family);
        const v = c.state.variant;
        const isB = hasApp(d.family);
        const isD = d.family === 'action-proof';
        const isC = d.family === 'long-text';
        const { main, app } = c.state.clips;
        const appShot = (v.shots || []).find(isAppShot)?.what?.replace(/^(screen recording|app screen, filmed off his phone):\s*/i, '') || '';
        const faceShot = (v.shots || []).find((x) => !isAppShot(x))?.what || '';
        const drop = (slot, clip, title, hint) => {
            const key = `up:${id}:${slot}`;
            const busy = ui.busy.has(key);
            return `<div class="dropwrap"><label class="drop small${clip ? ' has' : ''}${busy ? ' is-busy' : ''}">
                <input type="file" accept="video/*" data-cutfile="${slot}"${busy ? ' disabled' : ''}>
                ${clip ? `<img src="${esc(mediaUrl(clip.poster))}&v=${clip.v}" alt="">` : `<span class="drop-ic">${busy ? '<span class="spinner"></span>' : ic('up', 1.8)}</span>`}
                <span class="drop-t"><b>${esc(title)}</b><span>${busy ? 'Wird hochgeladen …' : clip ? `${esc(secs(clip.durationSec))} s · <u>ersetzen</u>` : esc(hint)}</span></span>
            </label>${ui.errs.has(key) ? `<p class="field-err">${esc(ui.errs.get(key))}</p>` : ''}</div>`;
        };
        const posSeg = (key, label) => `<span class="seg small" role="group" aria-label="${label}">${Object.keys(POS_LABEL).map((p) => `<button type="button" class="${d[key] === p ? 'is-on' : ''}" aria-pressed="${d[key] === p}" data-act="cut-pos" data-key="${key}" data-pos="${p}">${POS_LABEL[p]}</button>`).join('')}</span>`;
        const len = (slot, clip, label) => (d[slot] && clip ? `<div class="len"><span class="len-l">${label}</span>
            <label>ab <input type="number" inputmode="decimal" step="0.1" min="0" max="${esc(clip.durationSec)}" value="${esc(d[slot].from)}" data-cut="${slot}.from" aria-label="${label}: Start in Sekunden"> s</label>
            <label>Länge <input type="number" inputmode="decimal" step="0.1" min="0.5" max="${esc(clip.durationSec)}" value="${esc(d[slot].len)}" data-cut="${slot}.len" aria-label="${label}: Länge in Sekunden"> s</label></div>` : '');
        const hooks = v.clipHooks?.family === d.family ? v.clipHooks.hooks || [] : [];
        const picked = hooks.find((h) => h.hook === d.hook);
        const sugBusy = ui.busy.has(`hooks:${id}`);
        const missing = cutMissing(c);
        const building = ui.busy.has(`build:${id}`);
        const finished = c.render?.status === 'done' && !c.showEdit;
        const placeholder = {
            'action-proof': 'too mad to sleep so my dbt app has me doing …',
            'hook-video': 'holding … because my dbt app said so',
            'hook-demo': 'Die Zeile, auf die der App-Teil antwortet',
            'long-text': 'Eine kleine Szene, 25–52 Wörter, Pointe am Schluss',
        }[d.family];
        const moreBtn = () => `<div class="row-actions sug-act"><button type="button" class="btn small" data-act="cut-hooks"${!main || sugBusy ? ' disabled' : ''}>${sugBusy ? '<span class="spinner"></span>Hooks werden geschrieben … ~1 min' : v.original && hooks.length && v.clipHooks.originalId !== v.original.id ? '5 neue Hooks, mit Original' : hooks.length ? '5 neue Hooks' : '5 Hooks mit Beschreibung holen'}</button>
                    ${ui.errs.has(`hooks:${id}`) ? `<span class="field-err">${esc(ui.errs.get(`hooks:${id}`))}</span>` : ''}</div>`;
        const sugHtml = () => `<ul class="sug">${hooks.map((h, i) => `<li><button type="button" class="${h.hook === d.hook ? 'is-on' : ''}" data-act="cut-pick" data-i="${i}"><span class="qscore ${h.score >= 8 ? 'hi' : h.score >= 7 ? 'mid' : 'lo'} num">${esc(h.score || '?')}</span><span class="sug-t">${h.like ? '<i class="sug-like">Gebaut wie das Original</i>' : h.unhinged ? '<i class="sug-wild">Unhinged</i>' : ''}<b>${esc(h.hook)}</b>${h.reaction ? `<em>über der App: ${esc(h.reaction)}</em>` : ''}${h.caption ? `<em>Beschreibung: ${esc(h.caption)}</em>` : ''}${h.original ? '<small>Deine erste Hook</small>' : h.hook === d.hook && h.verdict ? `<small>${esc(h.verdict)}</small>` : ''}</span></button></li>`).join('')}</ul>`;
        const editor = () => `
            <section class="step"><h2><span class="num">1</span>${isB ? 'Clip und App' : 'Clip'}</h2>
                ${isD ? actPickerHtml('cut', d.action) : ''}
                <div class="drops">${drop('main', main, isB && !isD ? 'Dein Gesicht' : 'Dein Clip', (isD ? '' : faceShot) || 'Hochkant, oben Platz für Text')}${isB ? drop('app', app, 'App-Clip', isD ? 'Handy abgefilmt, Finger hakt den Schritt ab' : appShot || 'Video vom Bildschirm, kein Screenshot') : ''}</div>
            </section>
            <section class="step" id="cut-hook"><h2><span class="num">2</span>Hook</h2>
                ${hooks.length ? `${v.original?.text ? `<p class="orig-line"><b>Original:</b> „${esc(v.original.text)}“</p>` : ''}<p class="orig-hint">Tipp eine an, dann steht sie im Video.</p>${sugHtml()}${moreBtn()}` : ''}
                ${hooks.length || isB ? `<span class="lbl">${isD ? 'Text im Video, nur über deinem Clip' : isB ? 'Text über deinem Gesicht' : 'Text im Video'}</span>` : ''}
                <textarea class="cut-text${isC ? ' is-c' : ''}" rows="${isC ? 5 : 2}" data-cut="hook" aria-label="Text im Video" spellcheck="false" placeholder="${esc(placeholder)}">${esc(d.hook)}</textarea>
                <div class="cut-row"><span class="count num" data-count>${countHtml(d, f)}</span>${posSeg('textPos', 'Position des Textes')}</div>
                ${isB && !isD ? `<span class="lbl">Über der App (optional)</span><div class="cut-row react"><input type="text" class="cut-input" data-cut="reaction" maxlength="60" autocomplete="off" aria-label="Reaktion über dem App-Screen" placeholder="z. B. ah. 75." value="${esc(d.reaction)}">${posSeg('reactionPos', 'Position der Reaktion')}</div>` : ''}
                ${hooks.length ? '' : moreBtn()}
                ${picked ? `<div class="texts">${copyBox('Hook', picked.hook)}${picked.caption ? copyBox('Beschreibung', captionText({ caption: picked.caption, hashtags: v.hashtags?.length ? v.hashtags : v.clipHooks.hashtags })) : ''}</div>` : ''}
            </section>
            ${main ? `<section class="step"><h2><span class="num">3</span>Länge</h2>
                ${len('main', main, isB && !isD ? 'Gesicht' : 'Clip')}${isB ? len('app', app, 'App') : ''}
                <p class="field-err" data-motion>${esc(motionHtml(c))}</p>
                <p class="len-sum num" data-total>${totalHtml(d, f)}</p>
            </section>` : ''}
            ${v.guide?.length && v.family === d.family ? `<section class="step"><h2>Lieber in TikTok schneiden?</h2>${guideHtml(v, { parts: ['app', 'cut', 'post'] })}</section>` : ''}
            <details class="fam-more"><summary>Format ändern</summary>${famPickerHtml('cut', d.family)}</details>`;
        return `<div class="cut">
            <div class="cut-main">
                <div class="d-src">${testChip(v)}${f ? famChip({ family: d.family }) : ''}</div>
                ${finished ? finishedHtml(v)
                    : `<h1 class="cut-title">${esc(v.hook || 'Neuer Clip')}</h1>${f ? editor() : `<p class="d-sub cut-ask">Welches Format wird es?</p>${famPickerHtml('cut', '')}`}`}
            </div>
            <div class="cut-side">${finished
                ? `<div class="phones"><div class="phone is-final"><video src="${esc(mediaUrl(c.render.file))}&v=${c.renderV}" controls playsinline loop preload="metadata"></video></div></div><p class="phone-cap">So geht es raus</p>`
                : `${previewHtml(c)}${f ? `<section class="cut-orig"><h2>Original</h2>${originalHtml(id, v, paired(c))}</section>` : ''}`}</div>
        </div>
        <div class="d-acts"><div class="in is-wide">
            ${finished ? `<a class="btn primary" href="${esc(mediaUrl(c.render.file))}&download=1">${ic('down', 1.8)}Video herunterladen</a>
                <button type="button" class="btn" data-act="cut-edit">Nochmal ändern</button>`
                : `${hooks.length && !d.hook.trim() ? `<button type="button" class="btn primary" data-act="cut-tohooks">${hooks.length} Hooks ansehen</button>` : ''}<button type="button" class="btn${hooks.length && !d.hook.trim() ? '' : ' primary'}" data-act="cut-build"${missing || building ? ' disabled' : ''}>${building ? `<span class="spinner"></span>Wird gebaut … <span class="num"><span data-progress>${Math.round(num(c.progress) * 100)}</span> %</span>` : 'Video bauen'}</button>
                <span class="own-idea-sub" data-missing>${esc(missing || (building ? '' : '~10 s'))}</span>`}
            ${ui.errs.has(`build:${id}`) ? statusHtml(`build:${id}`) : ''}
        </div></div>`;
    }

    function countHtml(d, f) {
        const w = wordCount(d.hook);
        if (!w || !f) return f ? `<span>${f.words[0]}–${f.words[1]} Wörter</span>` : '';
        if (needsHint(d.family) && !/\b(dbt|skills?)\s+app\b/i.test(d.hook)) return '<span class="is-bad">„dbt app“ fehlt in der Zeile</span>';
        const ok = w >= f.words[0] && w <= f.words[1];
        return `<span class="${ok ? 'is-ok' : 'is-bad'}">${w} Wörter${ok ? ' · passt' : ` · gut sind ${f.words[0]}–${f.words[1]}`}</span>`;
    }
    function totalHtml(d, f) {
        if (!f) return '';
        if (hasApp(d.family) && !d.app) return `Der App-Teil kommt noch dazu, ~${d.family === 'action-proof' ? '2,5' : '4'} s.`;
        const total = num(d.main?.len) + (hasApp(d.family) ? num(d.app?.len) : 0);
        const ok = total >= f.secs[0] && total <= f.secs[1];
        return `Video: <b>${secs(total)} s</b> <span class="${ok ? 'is-ok' : 'is-bad'}">${ok ? 'passt' : `gut sind ${f.secs[0]}–${f.secs[1]} s`}</span>`;
    }

    // Live-Vorschau: ein Telefon je Szene, der Text liegt da, wo ihn das Render hinsetzt.
    function overlayHtml(text, kind, pos) {
        const st = TEXT_STYLE[kind];
        const lines = wrapLines(text, st.wrap);
        return lines.length ? `<div class="ov ov-${kind}" style="top:${TEXT_TOP[pos] || TEXT_TOP.top}%;font-size:${(st.px / 1080 * 100).toFixed(3)}cqw"><span>${lines.map(esc).join('<br>')}</span></div>` : '';
    }
    const hookOverlay = (d) => overlayHtml(d.hook, d.family === 'long-text' ? 'text' : 'hook', d.textPos);
    const beatOverlay = (d) => overlayHtml(d.reaction, 'beat', d.reactionPos);
    function previewHtml(c) {
        const d = c.draft;
        const { main, app } = c.state.clips;
        const phone = (slot, clip, inner, empty) => `<div class="phone" data-slot="${slot}">
            ${clip ? `<video src="${esc(mediaUrl(clip.file))}&v=${clip.v}" poster="${esc(mediaUrl(clip.poster))}&v=${clip.v}" muted playsinline autoplay preload="metadata"></video>` : `<span class="phone-empty">${esc(empty)}</span>`}
            <div data-ov="${slot}">${inner}</div></div>`;
        if (paired(c)) return `<div class="phones is-two"><figure>${phone('main', main, hookOverlay(d), 'Dein Clip')}<figcaption class="phone-cap">Dein Clip</figcaption></figure><figure><div class="phone">${origVideo(c.state.variant.original)}</div><figcaption class="phone-cap">Original</figcaption></figure></div>`;
        if (!hasApp(d.family)) return `<div class="phones">${phone('main', main, hookOverlay(d), 'Dein Clip')}</div><p class="phone-cap">Vorschau</p>`;
        return `<div class="phones is-two">${phone('main', main, hookOverlay(d), 'Dein Gesicht')}${ic('chev', 2)}${phone('app', app, beatOverlay(d), 'App-Aufnahme')}</div>
            <p class="phone-cap num" data-cutat>Harter Schnitt nach ${esc(secs(d.main?.len || 4.5))} s</p>`;
    }
    // Spielt nur den gewählten Ausschnitt in Schleife.
    function wireCutPreview() {
        if (!ui.cutId) return;
        if (!cutDraft()) { if (!ui.errs.has(`cut:${ui.cutId}`)) loadCut(ui.cutId); return; }
        // „5 Hooks ansehen“ nur, solange sie nicht zu sehen sind.
        const go = root.querySelector('[data-act="cut-tohooks"]');
        const list = root.querySelector('#cut-hook .sug');
        if (go && list) new IntersectionObserver(([x]) => { go.hidden = x.isIntersecting; }, { rootMargin: '-120px 0px -140px 0px' }).observe(list);
        root.querySelectorAll('.phone[data-slot] video').forEach((el) => {
            const slot = el.closest('.phone').dataset.slot;
            const span = () => cutDraft()?.[slot] || { from: 0, len: 99 };
            el.addEventListener('loadedmetadata', () => { el.currentTime = span().from; });
            el.addEventListener('timeupdate', () => {
                const { from, len } = span();
                if (el.currentTime < from - 0.3 || el.currentTime > from + len) el.currentTime = from;
            });
            el.addEventListener('ended', () => { el.currentTime = span().from; el.play().catch(() => {}); });
        });
    }

    function onCutInput(el) {
        const c = ui.cuts.get(ui.cutId);
        const d = c?.draft;
        if (!d) return;
        const [slot, key] = el.dataset.cut.split('.');
        if (key) {
            const max = num(c.state.clips[slot]?.durationSec);
            const val = Math.max(key === 'len' ? 0.5 : 0, Math.min(num(String(el.value).replace(',', '.')), max));
            d[slot] = { ...d[slot], [key]: val };
            // Start + Länge dürfen nicht über das Ende des Clips hinaus.
            if (d[slot].from + d[slot].len > max) d[slot].len = Math.max(0.5, Math.round((max - d[slot].from) * 10) / 10);
        } else d[slot] = el.value;
        if (slot === 'hook') d.judge = null;
        cutChanged();
        // Nur die Stellen anfassen, die sich ändern, damit der Cursor im Feld bleibt.
        const f = famById(d.family);
        const set = (sel, html) => { const node = root.querySelector(sel); if (node) node.innerHTML = html; };
        set('[data-ov="main"]', hookOverlay(d));
        set('[data-ov="app"]', beatOverlay(d));
        set('[data-count]', countHtml(d, f));
        set('[data-total]', totalHtml(d, f));
        set('[data-motion]', esc(motionHtml(c)));
        set('[data-cutat]', `Harter Schnitt nach ${esc(secs(d.main?.len || 4.5))} s`);
        const missing = cutMissing(c);
        const btn = root.querySelector('[data-act="cut-build"]');
        if (btn) btn.disabled = Boolean(missing) || ui.busy.has(`build:${ui.cutId}`);
        set('[data-missing]', esc(missing || '~10 s'));
    }

    function pickFam(where, fam) {
        if (where === 'intake') ui.intakeFam = fam;
        else if (where === 'agent') ui.agentFam = fam;
        else if (where === 'shoot') ui.shootFam = fam;
        else if (where === 'new') ui.newFam = fam;
        else if (where === 'cut') {
            const c = ui.cuts.get(ui.cutId);
            if (!c || c.draft.family === fam) return;
            c.draft.family = fam;
            // Andere Formate brauchen andere Längen.
            const { main, app } = c.state.clips;
            if (main) c.draft.main = freshTake(main, fam, 'main');
            if (app && hasApp(fam)) c.draft.app = freshTake(app, fam, 'app');
            cutChanged();
        }
        renderAll();
    }

    const sendClip = (id, slot, file) => api(`/studio/upload/${encodeURIComponent(id)}?slot=${slot}`, { method: 'POST', body: file, headers: { 'Content-Type': file.type || 'video/mp4' } });

    // Das Original, das er nachgedreht hat: Video, Text im Bild und warum es zieht. 2 der 5 Hooks folgen ihm.
    const refOf = (action) => ideaById(action)?.ref;
    const linkIn = (text) => String(text || '').match(/https?:\/\/[^\s]*tiktok\.com\/[^\s]+/i)?.[0] || '';
    function origInput(where, off = false) {
        const key = `orig:${where}`;
        const busy = ui.busy.has(key);
        return `<div class="orig-add"><div class="orig-row"><input type="url" class="cut-input" data-orig="${esc(where)}" inputmode="url" autocomplete="off" spellcheck="false" aria-label="TikTok-Link vom Original" placeholder="TikTok-Link vom Original" value="${esc(ui.origLink.get(where) || '')}"${busy || off ? ' disabled' : ''}>
            ${where === 'new' ? '' : `<button type="button" class="btn small" data-act="orig-add"${busy ? ' disabled' : ''}>${busy ? '<span class="spinner"></span>Wird geholt … ~20 s' : 'Dazulegen'}</button>`}</div>
            <p class="orig-hint">In TikTok: Teilen, dann „Link kopieren“. 2 der 5 Hooks werden dann wie das Original gebaut.</p>
            ${ui.errs.has(key) ? `<p class="field-err">${esc(ui.errs.get(key))}</p>` : ''}</div>`;
    }
    // Solange der App-Clip fehlt, ist neben dem eigenen Clip Platz: dort läuft das Original zum Vergleich.
    const paired = (c) => !!c.state.variant.original && !(hasApp(c.draft.family) && c.state.clips.app);
    const origVideo = (o) => `<div class="orig-vid"><video src="${esc(mediaUrl(o.file))}" poster="${esc(mediaUrl(o.poster))}" playsinline loop preload="none"></video><button type="button" data-act="orig-play" aria-label="Original abspielen">${ic('play', 1.8)}</button></div>`;
    function originalHtml(id, v, shown = false) {
        const o = v.original;
        if (!o) return origInput(id);
        return `<div class="orig${shown ? ' is-text' : ''}">${shown ? '' : origVideo(o)}
            <div class="orig-t">
                <p class="orig-by"><a href="${esc(o.url)}" target="_blank" rel="noopener">@${esc(o.handle)} ${ic('ext', 1.8)}</a><span class="num">${k(o.plays)} Aufrufe · ${esc(secs(o.sec))} s</span></p>
                ${o.text ? `<p class="orig-text">„${esc(o.text)}“</p>` : '<p class="orig-text is-none">Kein Text im Bild</p>'}
                ${o.why ? `<p><b>Warum es zieht:</b> ${esc(o.why)}</p>` : ''}
                <button type="button" class="linkish" data-act="orig-drop"${ui.busy.has(`orig:${id}`) ? ' disabled' : ''}>Anderes Original</button>
            </div></div>`;
    }
    async function attachOriginal(id, link) {
        const key = `orig:${id}`;
        if (ui.busy.has(key)) return;
        const url = link && linkIn(link);
        if (link && !url) { ui.errs.set(key, 'Das ist kein TikTok-Link.'); renderAll(); return; }
        ui.busy.add(key); ui.errs.delete(key); document.activeElement?.blur(); renderAll();
        try {
            const { original } = await api(`/studio/clips/${encodeURIComponent(id)}/original`, { method: 'POST', body: { url: url || '' } });
            const c = ui.cuts.get(id);
            if (c?.state) c.state.variant.original = original;
            ui.origLink.delete(id);
        } catch (e) { ui.errs.set(key, e.message || 'Das Original ließ sich nicht laden'); }
        ui.busy.delete(key);
        renderAll();
    }

    async function newClip(file) {
        if (ui.busy.has('new-clip')) return;
        const link = (ui.origLink.get('new') || '').trim();
        if (link && !linkIn(link)) { ui.errs.set('orig:new', 'Das ist kein TikTok-Link. Korrigier ihn oder lass das Feld leer.'); renderAll(); return; }
        ui.busy.add('new-clip'); ui.errs.delete('new-clip-err'); document.activeElement?.blur(); renderAll();
        try {
            const { variant } = await api('/studio/clips', { method: 'POST', body: { family: ui.newFam, ...(ui.newFam === 'action-proof' ? { action: ui.newAct } : {}) } });
            // Beides zugleich. Klappt das Original nicht, geht es ohne weiter und der Link bleibt zum Nachholen stehen.
            await Promise.all([sendClip(variant.id, 'main', file), ...(link || refOf(ui.newAct) ? [api(`/studio/clips/${encodeURIComponent(variant.id)}/original`, { method: 'POST', body: { url: linkIn(link) } })
                .catch((e) => { ui.errs.set(`orig:${variant.id}`, e.message || 'Das Original ließ sich nicht laden'); ui.origLink.set(variant.id, link); })] : [])]);
            ui.origLink.delete('new');
            ui.busy.delete('new-clip');
            await load({ quiet: true });
            // Bei B fehlt noch die App-Aufnahme, auf die der Hook antworten soll. Sonst gleich loslegen.
            if (ui.newFam !== 'hook-demo') ui.autoHooks = String(variant.id);
            openCut(variant.id);
        } catch (e) {
            ui.busy.delete('new-clip');
            ui.errs.set('new-clip-err', e.message || 'Hochladen fehlgeschlagen');
            renderAll();
        }
    }

    async function uploadCut(slot, file) {
        const id = ui.cutId;
        const key = `up:${id}:${slot}`;
        if (!id || ui.busy.has(key)) return;
        ui.busy.add(key); ui.errs.delete(key); document.activeElement?.blur(); renderAll();
        try {
            await sendClip(id, slot, file);
            ui.busy.delete(key);
            await loadCut(id, { keepDraft: true });
            // Neuer Clip: der alte Ausschnitt gilt nicht mehr, also die Länge des Formats nehmen.
            const c = ui.cuts.get(id);
            const clip = c?.state.clips[slot];
            if (clip) c.draft[slot] = freshTake(clip, c.draft.family, slot);
        } catch (e) { ui.busy.delete(key); ui.errs.set(key, e.message || 'Hochladen fehlgeschlagen'); }
        renderAll();
    }

    // Reisst die Verbindung ab (Handy gesperrt, Netz gewechselt), schreibt der Server trotzdem fertig und speichert.
    // Dann hier auf das Ergebnis warten, statt "Failed to fetch" zu zeigen.
    async function lateHooks(id, before) {
        for (let i = 0; i < 18; i++) {
            await new Promise((done) => setTimeout(done, 5000));
            const st = await api(`/studio/cut/${encodeURIComponent(id)}`).catch(() => null);
            if (st?.variant?.clipHooks?.at && st.variant.clipHooks.at !== before) return st;
        }
        throw new Error('Die Verbindung ist abgebrochen. Nochmal versuchen.');
    }

    async function suggestTexts() {
        const id = ui.cutId;
        const key = `hooks:${id}`;
        const c = ui.cuts.get(id);
        if (!c || ui.busy.has(key)) return;
        const before = c.state.variant.clipHooks?.at || '';
        ui.busy.add(key); ui.errs.delete(key); renderAll();
        try {
            const shots = (c.state.variant.shots || []).map((x) => x.what).filter(Boolean).join(' / ');
            const j = await api(`/studio/clips/${encodeURIComponent(id)}/hooks`, { method: 'POST', body: { family: c.draft.family, note: shots, ...(c.draft.action ? { action: c.draft.action } : {}) } })
                .catch((e) => (e.status && e.status < 502 ? Promise.reject(e) : lateHooks(id, before)));
            c.state.variant.clipHooks = j.variant?.clipHooks;
            if (j.variant?.guide) Object.assign(c.state.variant, { guide: j.variant.guide, family: j.variant.family, action: j.variant.action });
            if (!j.variant?.clipHooks?.hooks?.length) ui.errs.set(key, 'Kein Text hat die Prüfung geschafft. Nochmal versuchen.');
        } catch (e) { ui.errs.set(key, e.message || 'Fehlgeschlagen'); }
        ui.busy.delete(key);
        renderAll();
    }

    function pickSuggestion(i) {
        const c = ui.cuts.get(ui.cutId);
        const h = c?.state.variant.clipHooks?.hooks?.[i];
        if (!h) return;
        c.draft.hook = h.hook;
        c.draft.reaction = h.reaction || '';
        c.draft.judge = h.score ? { score: h.score, verdict: h.verdict || '', ...(h.fix ? { fix: h.fix } : {}), at: new Date().toISOString() } : null;
        cutChanged();
        renderAll();
    }

    async function buildCut() {
        const id = ui.cutId;
        const key = `build:${id}`;
        const c = ui.cuts.get(id);
        if (!c || ui.busy.has(key)) return;
        const d = c.draft;
        const take = (t) => (t ? { inSec: t.from, outSec: Math.round((t.from + t.len) * 100) / 100 } : undefined);
        ui.busy.add(key); ui.errs.delete(key); c.progress = 0; renderAll();
        try {
            const st = await api(`/studio/cut/${encodeURIComponent(id)}`, { method: 'POST', body: {
                family: d.family, hook: d.hook, reaction: d.reaction, textPos: d.textPos, reactionPos: d.reactionPos,
                main: take(d.main), ...(hasApp(d.family) ? { app: take(d.app) } : {}), ...(d.action ? { action: d.action } : {}), ...(d.judge ? { judge: d.judge } : {}),
            } });
            c.state = st;
            const stop = (st.variant.lint?.issues || []).find((i) => i.severity === 'block');
            if (stop) throw new Error(stop.text);
            await api(`/studio/render/${encodeURIComponent(id)}`, { method: 'POST', body: { burnText: true, appClip: hasApp(d.family) ? 'end' : 'none', keepAudio: true, textPos: 'high' } });
            for (let t = 0; t < 300; t++) {
                await new Promise((r) => setTimeout(r, 1000));
                const r = await api(`/studio/render/${encodeURIComponent(id)}`);
                c.progress = r.progress;
                if (r.status === 'error') throw new Error(r.error || 'Das Video konnte nicht gebaut werden');
                if (r.status === 'done') { c.render = r; c.renderV = Date.now(); c.showEdit = false; break; }
                // Nur die Zahl am Knopf, sonst springt die Vorschau jede Sekunde zurück.
                const n = ui.cutId === id ? root.querySelector('[data-progress]') : null;
                if (n) n.textContent = Math.round(num(c.progress) * 100);
            }
            if (!c.render) throw new Error('Das Bauen dauert ungewöhnlich lange. Seite neu laden und nachsehen.');
            c.state.variant.status = 'edited';
            c.dirty = false;
        } catch (e) { ui.errs.set(key, e.message || 'Fehlgeschlagen'); }
        ui.busy.delete(key);
        await load({ quiet: true });
    }

    function finishedHtml(v) {
        const box = (label, text) => (text ? copyBox(label, text) : '');
        return `<h1 class="cut-done">Video ist fertig</h1>
            <p class="d-sub">Herunterladen, posten, dann den Link <button type="button" class="linkish" data-nav="gepostet">unter Gepostet</button> eintragen.</p>
            ${box('Beschreibung', captionText(v))}
            <div class="row-actions cap-act">${capButton(v)}${ui.errs.has(`cap:${v.id}`) ? `<span class="field-err">${esc(ui.errs.get(`cap:${v.id}`))}</span>` : ''}</div>
            ${box('Angepinnter Kommentar', v.pinnedComment)}
            <ul class="post-notes">
                <li>Sound in TikTok wählen</li>
                <li>Inhaltsoffenlegung an, „Deine Marke“</li>
                ${hasApp(v.family) ? '<li>Kurz schauen: keine privaten Einträge im App-Teil?</li>' : ''}
            </ul>
            ${ideaById(v.action) && v.family === 'action-proof' ? `<div class="new-video"><p>Der Clip bleibt gespeichert. <button type="button" class="linkish" data-act="idea-open" data-id="${esc(v.action)}">Noch ein Video mit anderer Hook</button></p></div>` : ''}`;
    }

    async function newCaption(id) {
        const key = `cap:${id}`;
        if (!id || ui.busy.has(key)) return;
        ui.busy.add(key); ui.errs.delete(key); renderAll();
        try {
            const j = await api(`/studio/variants/${encodeURIComponent(id)}/caption`, { method: 'POST', body: {} });
            const c = ui.cuts.get(String(id));
            if (c?.state) c.state.variant.caption = j.variant.caption;
            await load({ quiet: true });
        } catch (e) { ui.errs.set(key, e.message || 'Fehlgeschlagen'); }
        ui.busy.delete(key);
        renderAll();
    }

    async function copyText(btn) {
        const label = btn.dataset.label ||= btn.textContent;
        try { await navigator.clipboard.writeText(btn.dataset.text || ''); btn.textContent = 'Kopiert'; } catch { btn.textContent = 'Bitte von Hand kopieren'; }
        setTimeout(() => { btn.textContent = label; }, 1800);
    }

    async function submitOwnIdea(form) {
        const idea = form.querySelector('[name="idea"]').value.trim();
        const hook = form.querySelector('[name="hook"]').value.trim();
        if ((!idea && ui.intakeFam !== 'action-proof') || ui.busy.has('own-idea')) return;
        ui.busy.add('own-idea'); ui.errs.delete('own-idea'); renderAll();
        try {
            const j = await api('/studio/own-idea', { method: 'POST', body: { idea, family: ui.intakeFam, ...(ui.intakeFam === 'action-proof' ? { action: ui.intakeAct } : {}), ...(hook ? { hook } : {}) } });
            ui.busy.delete('own-idea');
            // Das neue Script gleich zeigen: auf Hook und Beschreibung wartet er ja.
            if (j.variant?.id) { ui.scriptSel = String(j.variant.id); ui.scriptPane = 'detail'; }
            await load({ quiet: true });
        } catch (e) {
            ui.busy.delete('own-idea');
            ui.errs.set('own-idea', e.message || 'Fehlgeschlagen');
        }
        renderAll();
    }

    // ---------- view: Ideen ----------
    // Die Liste, aus der er dreht. Ein Clip reicht für mehrere Videos: Jede Hook ist ein eigenes Video.
    const ideas = () => state.ideas?.ideas || [];
    const ideaById = (id) => ideas().find((a) => a.id === id) || null;
    const isFilmedIdea = (a) => !!a.clip || a.videos.length > 0;
    const IDEA_FILTERS = [
        { id: '', label: 'Alle', ok: () => true },
        { id: 'free', label: 'Ohne Zubehör', ok: (a) => !a.need },
        { id: 'proven', label: 'Mit viralem Vorbild', ok: (a) => !!a.ref },
        { id: 'filmed', label: 'Gedreht', ok: isFilmedIdea },
    ];
    // Ohne Auswahl die erste Hook nehmen, die noch kein Video hat. -1 = alle benutzt.
    const ideaHookIndex = (a) => (ui.ideaHook.has(a.id) ? ui.ideaHook.get(a.id) : a.hooks.findIndex((h) => !h.used));
    const ideaSeg = () => `<div class="seg" role="group" aria-label="Was willst du sehen?">${[['ideen', 'Clip-Ideen', ideas().length], ['geplant', 'Geplant', shootList().filter((v) => famOf(v)).length]]
        .map(([id, l, c]) => `<button type="button" class="${ui.ideaPane === id ? 'is-on' : ''}" aria-pressed="${ui.ideaPane === id}" data-act="idea-pane" data-pane="${id}">${l}<span class="n num">${c}</span></button>`).join('')}</div>`;

    function ideenHtml() {
        if (ui.ideaPane === 'geplant') return drehlisteHtml();
        if (!state.ideas) {
            return `${headHtml('Ideen', '', '', ideaSeg())}<div class="banner is-error" role="alert">${ic('alert', 1.8)}<div>Die Ideen haben nicht geladen.</div><button type="button" class="btn" data-act="reload">Erneut versuchen</button></div>`;
        }
        const f = IDEA_FILTERS.find((x) => x.id === ui.ideaFilter) || IDEA_FILTERS[0];
        const list = ideas().filter(f.ok);
        const sel = ideaById(ui.ideaSel) || list[0] || ideas()[0];
        return `<div class="md${ui.ideaOpen ? ' is-open' : ''}">
            <aside class="queue">
                <div class="queue-head"><h1>Ideen</h1><p>Such dir eine aus und dreh sie. <strong>Ein Clip reicht für mehrere Videos</strong>, jedes mit einer anderen Hook.</p>${ideaSeg()}</div>
                <div class="idea-filter" role="group" aria-label="Ideen filtern">${IDEA_FILTERS.map((x) => {
                    const c = ideas().filter(x.ok).length;
                    return `<button type="button" class="${x.id === f.id ? 'is-on' : ''}" aria-pressed="${x.id === f.id}" data-act="idea-filter" data-f="${x.id}">${x.label}<span class="num">${c}</span></button>`;
                }).join('')}</div>
                <div class="queue-list">
                    ${[{ id: 'filmed', label: 'Schon gedreht, neues Video ohne Dreh' }, ...state.ideas.cats].map((c) => {
                        const rows = list.filter((a) => (a.clip ? 'filmed' : a.cat) === c.id);
                        return rows.length ? `<div class="qgroup">${esc(c.label)}<span class="n">${rows.length}</span></div>${rows.map((a) => ideaRowHtml(a, sel)).join('')}` : '';
                    }).join('') || '<p class="idea-none">Noch nichts gedreht. Such dir unter „Alle“ die erste Idee aus.</p>'}
                </div>
            </aside>
            <main class="detail"><button type="button" class="btn quiet small md-back" data-act="md-back">${ic('chev', 2)}Alle Ideen</button>${sel ? ideaPaneHtml(sel) : ''}</main>
        </div>`;
    }

    function ideaRowHtml(a, sel) {
        const on = sel?.id === a.id;
        const n = a.videos.length;
        const right = n ? `<span class="idea-state is-done">${ic('check', 3)}${n} ${n === 1 ? 'Video' : 'Videos'}</span>` : a.clip ? `<span class="idea-state is-done">${ic('check', 3)}Clip da</span>` : a.need ? `<span class="idea-state">${esc(a.need)}</span>` : '';
        return `<button type="button" class="qrow idea-row${on ? ' is-on' : ''}" data-act="idea-open" data-id="${esc(a.id)}"${on ? ' aria-current="true"' : ''}>
            <span class="idea-top"><span class="h">${esc(a.label)}</span>${right}</span>
            <span class="idea-hook">${esc(a.film)}</span>
        </button>`;
    }

    function ideaPaneHtml(a) {
        const key = `idea:${a.id}`;
        const at = ideaHookIndex(a);
        const line = a.hooks[at];
        const busy = ui.busy.has(key);
        const more = ui.busy.has(`${key}:hooks`);
        const wait = busy ? ' disabled' : '';
        const order = [...a.hooks.keys()].sort((x, y) => Number(a.hooks[x].used) - Number(a.hooks[y].used)); // benutzte nach unten
        const upload = (label, primary) => `<label class="btn${primary ? ' primary' : ''} file${!line || busy ? ' is-off' : ''}"><input type="file" accept="video/*" data-cutfile="idea"${!line || busy ? ' disabled' : ''}>${ic('up', 1.8)}${label}</label>`;
        const VIDEO_STATE = { clip: 'im Schnitt', filmed: 'im Schnitt', edited: 'wartet auf den Link', posted: 'live' };
        return `<div class="d-inner idea">
            <h1 class="cut-done">${esc(a.label)}</h1>
            <p class="idea-film">${esc(a.film)}.</p>
            <p class="idea-facts"><span>${a.need ? `Du brauchst: <b>${esc(a.need)}</b>` : 'Du brauchst nichts dafür'}</span>${a.ref ? `<span>Vorbild mit ${k(a.ref.plays)} Aufrufen: <a href="${esc(a.ref.url)}" target="_blank" rel="noopener">@${esc(a.ref.handle)} ${ic('ext', 1.8)}</a></span>` : ''}</p>
            ${a.ref ? `<p class="idea-why">${esc(a.ref.why)}</p>` : ''}
            ${a.clip ? `<div class="idea-clip"><img src="${esc(mediaUrl(a.clip.poster))}" alt="Dein Clip"><p><b>Dein Clip ist gespeichert.</b> Wähl eine andere Hook, dann wird daraus das nächste Video. Gedreht werden muss nichts mehr.</p></div>` : ''}
            <section class="idea-sect">
                <h2><span class="num">1</span>Hook wählen</h2>
                <ul class="sug idea-hooks">${order.map((i) => [a.hooks[i], i]).map(([h, i]) => `<li><button type="button" class="${i === at ? 'is-on' : ''}${h.used ? ' is-used' : ''}" aria-pressed="${i === at}" data-act="idea-hook" data-id="${esc(a.id)}" data-i="${i}"><span class="dotpick" aria-hidden="true"></span><span class="sug-t">${h.used ? `<i class="sug-used">${ic('check', 3)}Schon benutzt</i>` : h.unhinged ? '<i class="sug-wild">Unhinged</i>' : ''}<b>${esc(h.hook)}</b><em>Beschreibung: ${esc(h.caption)}</em></span></button></li>`).join('')}</ul>
                <div class="row-actions">${line ? `<button type="button" class="btn small" data-act="copy" data-text="${esc(line.hook)}">Hook kopieren</button><button type="button" class="btn small" data-act="copy" data-text="${esc(captionText({ caption: line.caption, hashtags: a.hashtags }))}">Beschreibung kopieren</button>` : ''}<button type="button" class="btn quiet small" data-act="idea-more" data-id="${esc(a.id)}"${more ? ' disabled' : ''}>${more ? '<span class="spinner"></span>Hooks werden geschrieben … ~50 s' : '5 weitere Hooks'}</button>${ui.errs.has(`${key}:hooks`) ? `<span class="field-err">${esc(ui.errs.get(`${key}:hooks`))}</span>` : ''}</div>
                ${line ? '' : '<p class="texts-hint">Alle Hooks haben schon ein Video. Hol dir 5 weitere.</p>'}
            </section>
            <section class="idea-sect">
                <h2><span class="num">2</span>${a.clip ? 'Schneiden und posten' : 'Drehen, schneiden, posten'}</h2>
                ${guideHtml({ id: key, guide: a.guide }, a.clip ? { parts: ['app', 'cut', 'post'] } : { open: 'film' })}
            </section>
            ${a.videos.length ? `<section class="idea-sect"><h2>Videos aus dieser Idee</h2><ul class="idea-vids">${a.videos.map((v) => `<li><span>${esc(v.hook)}</span><b class="num">${v.plays != null ? `${k(v.plays)} Aufrufe` : esc(VIDEO_STATE[v.status] || '')}</b></li>`).join('')}</ul></section>` : ''}
        </div>
        <div class="d-acts"><div class="in">
            ${a.clip ? `<button type="button" class="btn primary" data-act="idea-reuse" data-id="${esc(a.id)}"${!line || busy ? ' disabled' : ''}>${busy ? '<span class="spinner"></span>' : ic('cut', 1.8)}Neues Video mit dieser Hook</button>${upload('Anderer Clip', false)}`
                : `${upload(busy ? 'Wird hochgeladen …' : 'Gedreht: Clip hochladen', true)}`}
            <button type="button" class="btn quiet" data-act="idea-done" data-id="${esc(a.id)}"${line ? wait : ' disabled'}>Schon in TikTok geschnitten</button>
            ${statusHtml(key, 'Einen Moment …')}
        </div></div>`;
    }

    async function ideaVideo(id, extra = {}, file = null) {
        const a = ideaById(id);
        const key = `idea:${id}`;
        const at = a ? ideaHookIndex(a) : -1;
        if (!a || at < 0 || ui.busy.has(key)) return;
        ui.busy.add(key); ui.errs.delete(key); ui.done.delete(key); document.activeElement?.blur(); renderAll();
        try {
            const { variant } = await api(`/studio/ideas/${encodeURIComponent(id)}/video`, { method: 'POST', body: { hook: at, ...extra } });
            if (file) {
                await sendClip(variant.id, 'main', file);
                await api(`/studio/variants/${encodeURIComponent(variant.id)}`, { method: 'PUT', body: { status: 'filmed' } });
            }
            ui.busy.delete(key);
            // Nächstes Mal ist es ein neues Video: Haken weg, nächste freie Hook vorn.
            ui.checked.delete(key); saveChecked();
            ui.ideaHook.delete(id);
            await load({ quiet: true });
            if (extra.done) { ui.done.set(key, 'Gespeichert. Ist es gepostet, trag den Link unter „Gepostet“ ein.'); renderAll(); } else openCut(variant.id);
        } catch (e) {
            ui.busy.delete(key);
            ui.errs.set(key, `Nicht gespeichert: ${e.message || 'Hochladen fehlgeschlagen'}`);
            renderAll();
        }
    }

    async function moreIdeaHooks(id) {
        const key = `idea:${id}:hooks`;
        const had = ideaById(id)?.hooks.length || 0;
        if (ui.busy.has(key)) return;
        ui.busy.add(key); ui.errs.delete(key); renderAll();
        try {
            // Reißt die Verbindung ab, schreibt der Server trotzdem fertig: dann nachsehen, ob die neuen da sind.
            state.ideas = await api(`/studio/ideas/${encodeURIComponent(id)}/hooks`, { method: 'POST' }).catch(async (e) => {
                if (e.status && e.status < 502) throw e;
                for (let i = 0; i < 18; i++) {
                    await new Promise((done) => setTimeout(done, 5000));
                    const now = await api('/studio/ideas').catch(() => null);
                    if ((now?.ideas.find((a) => a.id === id)?.hooks.length || 0) > had) return now;
                }
                throw new Error('Die Verbindung ist abgebrochen. Nochmal versuchen.');
            });
            if ((ideaById(id)?.hooks.length || 0) > had) ui.ideaHook.set(id, had);
        } catch (e) { ui.errs.set(key, e.message || 'Fehlgeschlagen'); }
        ui.busy.delete(key);
        renderAll();
    }

    // ---------- view: Geplant (Scripts, die auf den Dreh warten) ----------
    function drehlisteHtml() {
        const all = shootList();
        const count = (id) => all.filter((v) => famOf(v)?.id === id).length;
        const old = all.filter((v) => !famOf(v));
        const items = ui.shootFam === 'none' ? old : ui.shootFam ? all.filter((v) => famOf(v)?.id === ui.shootFam) : all.filter((v) => famOf(v));
        const tabs = [['', 'Alle', all.length - old.length], ...families().map((f) => [f.id, `${f.letter} · ${f.label}`, count(f.id)]), ...(old.length ? [['none', 'Ohne Format', old.length]] : [])];
        const filter = all.length ? `<div class="seg" role="group" aria-label="Nach Format filtern">${tabs.map(([id, l, c]) => `<button type="button" class="${ui.shootFam === id ? 'is-on' : ''}" aria-pressed="${ui.shootFam === id}" data-act="pick-fam" data-for="shoot" data-fam="${esc(id)}">${esc(l)}<span class="n num">${c}</span></button>`).join('')}</div>` : '';
        const head = headHtml('Ideen', '', 'Freigegebene Scripts, die du noch drehen musst. Jede Karte hat die ganze Anleitung zum Abhaken. <strong>Schneiden</strong> geht in TikTok oder hier.', `<div class="idea-head">${ideaSeg()}${filter}</div>` + newVideoHtml());
        if (!items.length && all.length) return head + '<div class="empty plain"><p><strong>In diesem Format ist nichts offen.</strong> Wähl ein anderes oder schreib unter Scripts ein neues.</p></div>';
        if (!items.length) {
            return head + `<div class="empty plain"><p><strong>Nichts zu drehen.</strong> Gib ein Script frei (mit sauberem Ehrlichkeits-Check), dann landet es hier.</p></div>`;
        }
        return head + items.map(tpCardHtml).join('');
    }

    // Hook und Beschreibung eines Videos: hier kopieren, hier andere holen. Steht überall gleich.
    const captionText = (v) => [v.caption, ...(v.hashtags || [])].filter(Boolean).join(' ');
    const copyBox = (label, text, cls = '') => `<div class="copy${cls}">${label ? `<span class="k">${label}</span>` : ''}<p>${esc(text)}</p><button type="button" class="btn small" data-act="copy" data-text="${esc(text)}" aria-label="${label || 'Text'} kopieren">Kopieren</button></div>`;
    const capButton = (v) => {
        const busy = ui.busy.has(`cap:${v.id}`);
        return `<button type="button" class="btn small" data-act="cap-new" data-id="${esc(v.id)}"${busy ? ' disabled' : ''}>${busy ? '<span class="spinner"></span>Wird geschrieben … ~15 s' : v.caption ? 'Andere Beschreibung' : 'Beschreibung schreiben'}</button>`;
    };
    function textsHtml(v, { hook = true } = {}) {
        const id = String(v.id);
        const busy = ui.busy.has(`hooks:${id}`);
        const list = ui.hooksOpen.has(id) ? v.clipHooks?.hooks || [] : [];
        const caption = captionText(v);
        const err = ui.errs.get(`hooks:${id}`) || ui.errs.get(`cap:${id}`);
        return `<div class="texts">
            ${hook && v.hook ? copyBox('Hook · Text im Video', v.hook, ` is-hook${v.family === 'long-text' ? ' is-text' : ''}`) : ''}
            ${v.caption ? copyBox('Beschreibung', caption) : ''}
            <div class="row-actions">${hook && v.status !== 'edited' ? `<button type="button" class="btn small" data-act="hook-more" data-id="${esc(id)}"${busy ? ' disabled' : ''}>${busy ? '<span class="spinner"></span>Hooks werden geschrieben … ~50 s' : list.length ? 'Neue Hooks' : 'Andere Hooks'}</button>` : ''}${capButton(v)}</div>
            ${err ? `<p class="field-err">${esc(err)}</p>` : ''}
            ${list.length ? `<p class="texts-hint">Tipp eine an, dann steht sie oben. Die Beschreibung wechselt mit.</p>
            <ul class="sug">${list.map((h, i) => `<li><button type="button" class="${h.hook === v.hook ? 'is-on' : ''}" aria-pressed="${h.hook === v.hook}" data-act="hook-pick" data-id="${esc(id)}" data-i="${i}"><span class="qscore ${h.score >= 8 ? 'hi' : h.score >= 7 ? 'mid' : h.score ? 'lo' : 'none'} num">${esc(h.score || '·')}</span><span class="sug-t">${h.like ? '<i class="sug-like">Gebaut wie das Original</i>' : h.unhinged ? '<i class="sug-wild">Unhinged</i>' : ''}<b>${esc(h.hook)}</b>${h.reaction ? `<em>über der App: ${esc(h.reaction)}</em>` : ''}${h.caption ? `<em>Beschreibung: ${esc(h.caption)}</em>` : ''}<small>${h.original ? 'Deine erste Hook' : esc(h.verdict || '')}</small></span></button></li>`).join('')}</ul>` : ''}
        </div>`;
    }
    const findVariant = (id) => [...allScripts(), ...shootList(), ...produced()].find((v) => String(v.id) === String(id));
    async function moreHooks(id) {
        const key = `hooks:${id}`;
        const v = findVariant(id);
        if (!v || ui.busy.has(key)) return;
        ui.busy.add(key); ui.errs.delete(key); renderAll();
        try {
            const shots = (v.shots || []).map((x) => x.what).filter(Boolean).join(' / ');
            const j = await api(`/studio/clips/${encodeURIComponent(id)}/hooks`, { method: 'POST', body: { family: famOf(v)?.id, note: shots } });
            if (!j.variant?.clipHooks?.hooks?.some((h) => !h.original)) ui.errs.set(key, 'Kein Text hat die Prüfung geschafft. Nochmal versuchen.');
            else ui.hooksOpen.add(String(id));
            await load({ quiet: true });
        } catch (e) { ui.errs.set(key, e.message || 'Fehlgeschlagen'); }
        ui.busy.delete(key);
        renderAll();
    }
    async function useHook(id, index) {
        const key = `hooks:${id}`;
        if (ui.busy.has(key)) return;
        ui.errs.delete(key);
        try {
            await api(`/studio/clips/${encodeURIComponent(id)}/pick`, { method: 'POST', body: { index } });
            ui.cuts.delete(String(id)); // der Schnitt lädt den neuen Text
            await load({ quiet: true });
        } catch (e) { ui.errs.set(key, `Nicht gespeichert: ${e.message}`); }
        renderAll();
    }

    function tpCardHtml(v, i = 0) {
        const first = i === 0;
        if (!v) return '';
        const key = `variant:${v.id}`;
        const proof = proofOf(v.referenceId);
        const origCover = proof ? mediaUrl(coverPathOf(proof)) : '';
        const orig = proof ? `
            <div class="tp-orig">
                <a class="orig-thumb ${gradOf(proof.handle)}" href="${esc(proof.url || '')}" target="_blank" rel="noopener" title="Original auf TikTok ansehen">
                    ${origCover ? `<img src="${esc(origCover)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="initials" aria-hidden="true">${esc(initialsOf(proof.handle))}</span>`}
                </a>
                <div class="orig-body">
                    <span class="hook-eyebrow">Original-Vorlage · daran messen</span>
                    ${proof.hookText && proof.source !== 'format-example' ? `<p class="orig-hook">&ldquo;${esc(proof.hookText)}&rdquo;</p>` : ''}
                    ${proof.structure ? `<p class="orig-struct">${esc([
                        proof.structure.durationSec ? `${proof.structure.durationSec} s` : '',
                        proof.structure.overlays != null ? `${proof.structure.overlays} Text-Overlay${proof.structure.overlays === 1 ? '' : 's'}` : '',
                        proof.structure.shots != null ? `${proof.structure.shots} Shot${proof.structure.shots === 1 ? '' : 's'}` : '',
                        proof.structure.demo === false ? 'keine Demo' : proof.structure.demo ? 'mit Demo' : '',
                    ].filter(Boolean).join(' · '))}<span class="verified">Frame-geprüft</span></p>` : ''}
                    ${proof.hookMechanic ? `<p class="orig-why">${esc(proof.hookMechanic)}</p>` : ''}
                    <p class="orig-meta"><b>@${esc(proof.handle || '')}</b>${plays(proof) ? ` · ${k(plays(proof))} Plays` : ''}${proof.voice === 'silent' ? ' · ohne Reden' : ''}${proof.url ? ` · <a href="${esc(proof.url)}" target="_blank" rel="noopener">Original ansehen ${ic('ext', 1.8)}</a>` : ''}</p>
                </div>
            </div>` : '';
        const fam = famOf(v);
        const reaction = (v.textTimeline || []).find((b) => b.role === 'beat')?.text || '';
        const beats = (v.textTimeline || []).map((b) => `
            <li class="${b.role === 'hook' ? 'is-hook' : b.role === 'cta' ? 'is-cta' : ''}">
                <span class="t num">${num(b.from)}–${num(b.to)} s</span>
                <span class="x">${esc(b.text || '')}</span>
            </li>`).join('');
        return `<article class="tp" data-id="${esc(v.id)}">
            <div class="task-kind">
                ${testChip(v) || '<span class="chip kind">Drehfertig</span>'}
                ${famChip(v) || (isOwnIdea(v) ? '<span class="chip own">Eigene Idee</span>' : `<span class="chip">${esc(formatName(v.formatId))}</span>`)}
                ${v.voicePlan === 'talking' ? '<span class="chip kind">Talking-Head · du sprichst</span>' : ''}
            </div>
            ${textsHtml(v)}
            ${guideHtml(v, { open: first ? 'film' : '' }) || ((v.shots || []).length ? `<p class="tp-sec">Das drehst du</p><ul class="beats">${v.shots.map((x) => `<li><span class="x">${esc(x.what || '')}</span></li>`).join('')}</ul>` : '')}
            ${fam?.id === 'hook-demo' ? (reaction ? `<p class="tp-sec">Text über der App</p><ul class="beats"><li><span class="x">${esc(reaction)}</span></li></ul>` : '')
                : beats && (v.textTimeline || []).length > 1 ? `<p class="tp-sec">Text im Video</p><ul class="beats">${beats}</ul>` : ''}
            ${orig ? `<details class="fam-more"><summary>Vorbild: @${esc(v.referenceHandle || proof.handle || '')}</summary>${orig}</details>` : ''}
            <div class="tp-foot">
                <button type="button" class="btn primary" data-act="cut-open" data-id="${esc(v.id)}">${ic('up', 1.8)}Gedreht: Clip hochladen</button>
                <button type="button" class="btn" data-act="filmed" data-id="${esc(v.id)}"${ui.busy.has(key) ? ' disabled' : ''}>
                    ${ui.busy.has(key) ? '<span class="spinner"></span>' : ''}In TikTok geschnitten</button>
            </div>
            ${statusHtml(key, 'Wird gespeichert …')}
        </article>`;
    }

    // ---------- view: Gepostet ----------
    function gepostetHtml() {
        const open = postables();
        const all = posts();
        const l = loopInfo();
        const best = l.best.map((id) => all.find((p) => String(p.id) === String(id))).filter(Boolean);
        const hits = all.filter((p) => p.verdict === 'hit').sort((a, b) => playsNow(b) - playsNow(a));
        const running = all.filter((p) => !p.verdict);
        const over = all.filter((p) => p.verdict === 'drop' && !best.includes(p));
        const head = headHtml('Gepostet', '', `Trag den Link ein, sobald ein Video live ist. Die Zahlen holt das Studio selbst. <strong>Spätestens nach ${num(l.judgeHours)} Stunden</strong> weißt du, ob es ein Hit ist.`);
        const refresh = all.length ? `<div class="refresh-row"><button type="button" class="btn quiet small" data-act="refresh-all"${ui.refreshBusy ? ' disabled' : ''}>
            ${ui.refreshBusy ? '<span class="spinner"></span>Liest die Zahlen …' : `${ic('refresh', 1.8)}Zahlen jetzt aktualisieren`}</button>
            ${ui.errs.has('refresh') ? `<p class="field-err">${esc(ui.errs.get('refresh'))}</p>` : ''}</div>` : '';
        const bar = (label, n) => `<div class="sect-bar"><span class="label">${label}</span><span class="count num">${n}</span></div>`;
        const group = (label, list) => (list.length ? bar(label, list.length) + list.map(postedCardHtml).join('') : '');
        return head + callHtml(l, best) + patternHtml()
            + (open.length ? bar('Wartet auf Link', open.length) + open.map(postFormCardHtml).join('')
                : all.length ? '' : '<div class="empty plain"><p><strong>Noch nichts live.</strong> Bau im Schnitt ein Video und poste es. Dann wartet es hier auf seinen Link.</p></div>')
            + group('Hits', hits) + group('Deine stärksten zwei', best) + group('Läuft noch', running)
            + (over.length ? bar('Kein Hit', over.length) + `<div class="over">${over.map(overRowHtml).join('')}</div>` : '')
            + refresh;
    }

    // Abgehakte Videos brauchen keinen Platz: eine Zeile, Details auf Tippen.
    function overRowHtml(p) {
        const r = p.retention;
        const tag = p.statsError ? '<span class="warn">Zahlen fehlen</span>' : `<span class="leak">${r ? (r.part ? `Schwach: ${PART[r.part]}` : '') : 'Kurve fehlt'}</span>`;
        return `<details data-over="${esc(p.id)}"${ui.overOpen.has(String(p.id)) ? ' open' : ''}><summary><span class="h">${esc(p.hook || p.url || 'Gepostetes Video')}</span>${tag}<b class="num">${full(playsNow(p))}</b>${ic('chev', 2)}</summary>
            ${postedCardHtml(p)}</details>`;
    }

    // ---------- Zuschauerkurve: Screenshot rein, eine Antwort raus (Regeln: ugc_retention.ts) ----------
    const PART = { hook: 'Anfang', middle: 'Mitte', cut: 'Schnitt', app: 'App-Teil' };
    const komma = (x) => String(Math.round(num(x) * 10) / 10).replace('.', ',');
    const pctAt = (pts, sec) => {
        const i = pts.findIndex((p) => p.sec >= sec);
        if (i <= 0) return pts[i < 0 ? pts.length - 1 : 0].pct;
        const a = pts[i - 1], b = pts[i];
        return a.pct + (b.pct - a.pct) * ((sec - a.sec) / (b.sec - a.sec));
    };

    function curveHtml(p) {
        const r = p.retention;
        const pts = r?.points || [];
        if (!pts.length) return '';
        const end = Math.max(num(r.videoSec), pts[pts.length - 1].sec) || 1;
        const x = (s) => (s / end * 100).toFixed(2);
        const y = (v) => (100 - v).toFixed(2);
        const last = pts[pts.length - 1];
        const step = [1, 2, 5, 10, 20, 60].find((s) => end / s <= 6) || 60;
        const ticks = [];
        for (let s = 0; s < end - step * 0.6; s += step) ticks.push(s);
        const lossy = r.part && r.to > r.from;
        return `<figure class="curve" data-curve="${esc(p.id)}">
            <figcaption>Wie viele noch zuschauen</figcaption>
            <div class="curve-plot" role="img" aria-label="Zuschauer in Prozent: ${esc(pts.map((q) => `${komma(q.sec)} s ${Math.round(q.pct)} %`).join(', '))}">
                ${lossy ? `<span class="curve-loss" style="left:${x(r.from)}%;width:${x(r.to - r.from)}%"></span>` : ''}
                ${[100, 50, 0].map((v) => `<span class="curve-grid" style="top:${y(v)}%"><i class="num">${v} %</i></span>`).join('')}
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.map((q) => `${x(q.sec)},${y(q.pct)}`).join(' ')}"/></svg>
                ${r.cutSec ? `<span class="curve-cut" style="left:${x(r.cutSec)}%"><i>App</i></span>` : ''}
                ${lossy ? [r.from, r.to].filter((s) => s > 0 && s < last.sec).map((s) => `<span class="curve-at${s === r.from ? ' is-from' : ''}" style="left:${x(s)}%;top:${y(pctAt(pts, s))}%"><i class="num">${Math.round(pctAt(pts, s))} %</i></span>`).join('') : ''}
                <span class="curve-end" style="left:${x(last.sec)}%;top:${y(last.pct)}%"><i class="num">${Math.round(last.pct)} %</i></span>
                <span class="curve-dot" hidden><i class="num"></i></span>
            </div>
            <div class="curve-x num" aria-hidden="true">${ticks.map((s) => `<span style="left:${x(s)}%">${s}</span>`).join('')}<span style="left:100%">${komma(end)} s</span></div>
        </figure>`;
    }

    function retentionHtml(p) {
        const r = p.retention;
        const key = `ret:${p.id}`;
        const err = ui.errs.get(key);
        const input = `<input type="file" class="sr" accept="image/*" multiple data-retfile="${esc(p.id)}">`;
        if (ui.busy.has(key)) return '<div class="status is-busy ret-busy" role="status"><span class="spinner"></span><span>Liest die Kurve, ~10 s.</span></div>';
        const fail = err ? `<p class="field-err">${esc(err)}</p>` : '';
        // Beim Hit zählen die Folgescripts, die Kurve bleibt eine Zeile.
        const folded = p.verdict === 'hit' && r?.points?.length && !err;
        if (!r) {
            return `<div class="ret is-empty"><div><p class="ret-title">Wo steigen die Leute aus?</p>
                <p class="ret-how">In TikTok: Video öffnen, „Mehr Daten“, Screenshot der Zuschauerbindung.</p></div>
                <label class="btn small">${ic('up', 1.8)}Screenshot hochladen${input}</label>${fail}</div>`;
        }
        return `<div class="ret">
            <p class="ret-title">${esc(r.title)}</p>
            ${r.fix ? `<p class="ret-fix"><strong>Nächstes Mal:</strong> ${esc(r.fix)}</p>` : ''}
            ${r.mismatch ? `<p class="field-err">Der Screenshot zeigt ein Video von ${komma(r.videoSec)} s, geplant war eine andere Länge. Prüf, ob es das richtige Video ist. Solange lernt das Studio nicht daraus.</p>` : ''}
            ${folded ? `<details class="ret-more" data-over="curve:${esc(p.id)}"${ui.overOpen.has(`curve:${p.id}`) ? ' open' : ''}><summary>Kurve ansehen${ic('chev', 2)}</summary>` : ''}${curveHtml(p)}
            <div class="ret-foot">${r.note ? `<span>${esc(r.note)}</span>` : r.avgSec ? `<span>Durchschnittlich ${komma(r.avgSec)} s angesehen</span>` : '<span></span>'}
                <label class="btn quiet small">Neuer Screenshot${input}</label></div>${folded ? '</details>' : ''}${fail}
        </div>`;
    }

    // Ein Muster gilt erst ab zwei Videos desselben Formats mit derselben Schwachstelle.
    function patternHtml() {
        const seen = posts().filter((p) => p.retention?.points?.length && !p.retention.mismatch && p.family);
        let top = null;
        for (const fam of new Set(seen.map((p) => p.family))) for (const part of Object.keys(PART)) {
            const n = seen.filter((p) => p.family === fam && p.retention.part === part).length;
            if (n > 1 && (!top || n > top.n)) top = { fam, part, n, of: seen.filter((p) => p.family === fam).length };
        }
        if (!top) return '';
        const name = famById(top.fam)?.label || 'diesem Format';
        const what = { hook: 'der Anfang', middle: 'die Mitte', cut: 'der Schnitt auf die App', app: 'der App-Teil' }[top.part];
        return `<p class="pattern"><strong>Muster:</strong> Bei ${top.n} von ${top.of} Videos in „${esc(name)}“ ist ${what} die schwächste Stelle. Neue Scripts setzen genau dort an.</p>`;
    }

    // TikTok-Screenshots sind große PNGs; als JPEG gehen sie schnell durch die Leitung und bleiben lesbar.
    async function shrinkShot(file) {
        const bmp = await createImageBitmap(file);
        const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas');
        c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        bmp.close?.();
        return c.toDataURL('image/jpeg', 0.9).split(',')[1];
    }
    async function uploadCurve(id, files) {
        const key = `ret:${id}`;
        if (ui.busy.has(key) || !files.length) return;
        ui.busy.add(key); ui.errs.delete(key); renderAll();
        try {
            let images;
            try { images = await Promise.all([...files].slice(0, 3).map(shrinkShot)); } catch { throw new Error('Das Bild lässt sich nicht öffnen. Nimm einen normalen Screenshot.'); }
            const j = await api(`/studio/posts/${encodeURIComponent(id)}/retention`, { method: 'POST', body: { images } });
            const p = posts().find((x) => String(x.id) === String(id));
            if (p) p.retention = j.retention;
        } catch (e) { ui.errs.set(key, e.message || 'Das hat nicht geklappt. Versuch es noch einmal.'); }
        ui.busy.delete(key);
        renderAll();
    }

    const full = (x) => num(x).toLocaleString('de-DE');
    const playsNow = (p) => num(p.snapshots?.[p.snapshots.length - 1]?.plays);

    // Die eine Entscheidung über alle Videos (Regeln: ugc_loop.ts), mit dem Knopf dazu.
    function callHtml(l, best) {
        if (!l.live) return '';
        const left = Math.max(0, num(l.decideAt) - num(l.judged));
        const todo = followScripts();
        const writable = best.filter((p) => !p.followups?.busy && !(p.followups?.items || []).length);
        const check = todo.length ? `<button type="button" class="btn primary" data-act="follow-open" data-id="${esc(todo[0].id)}">${todo.length} ${todo.length === 1 ? 'Folgescript' : 'Folgescripts'} prüfen</button>` : '';
        const [title, text] = {
            hit: [`${l.hits} ${l.hits === 1 ? 'Hit' : 'Hits'}. Jetzt nachlegen.`, todo.length ? 'Gib die Folgescripts frei und dreh sie zuerst. Jedes ändert genau eine Sache.' : 'Dreh die freigegebenen Folgescripts zuerst, sie stehen oben in der Drehliste.'],
            wait: ['Weiter posten', `Noch kein Hit. Nach ${left === 1 ? 'einem weiteren Video' : `${left} weiteren Videos`} entscheidet sich, worauf du aufbaust.`],
            best: ['Auf den stärksten zwei aufbauen', `${num(l.judged)} Videos, kein Hit. Die nächsten 10 entstehen aus den zwei Zeilen, die am besten liefen.`],
            stop: ['Hier aufhören', `${num(l.judged)} Videos, kein Hit. Diese Formate tragen auf dem Account nicht, probier etwas anderes.`],
        }[l.call] || ['', ''];
        const action = l.call === 'best' && writable.length ? `<button type="button" class="btn primary" data-act="followups-best">${writable.length * 5} Folgescripts schreiben</button>` : check;
        const done = num(l.judged) - (num(l.decideAt) - 10);
        const side = action || (l.call === 'wait' ? `<div class="call-meter"><span class="cells" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('')}</span>
            <span class="num">${num(l.judged)} ${num(l.judged) === 1 ? 'Video' : 'Videos'} ausgewertet</span></div>` : '');
        return `<section class="call is-${esc(l.call)}" aria-label="Nächster Schritt"><div><h2>${esc(title)}</h2><p>${esc(text)}</p></div>${side}</section>`;
    }

    // Heute: Freigeben dauert eine Minute und bringt die Folgescripts an die Spitze von „Geplant“.
    function hitLineHtml() {
        const f = followScripts();
        if (!f.length) return '';
        return `<section class="call is-hit" aria-label="Hit"><div><h2><span class="num">${full(f[0].followOf.plays)}</span> Aufrufe. Jetzt nachlegen.</h2><p>„${esc(f[0].followOf.hook)}“ ist ein Hit. Gib die Folgescripts frei, dann drehst du sie zuerst.</p></div>
            <button type="button" class="btn primary" data-act="follow-open" data-id="${esc(f[0].id)}">${f.length} ${f.length === 1 ? 'Folgescript' : 'Folgescripts'} prüfen</button></section>`;
    }

    // Heute: gedreht, aber noch nicht geschnitten.
    const cutCardHtml = (v) => `<article class="tp">
        <div class="task-kind">${testChip(v)}${famChip(v)}</div>
        <p class="tp-hook${v.family === 'long-text' ? ' is-text' : ''}">${esc(v.hook || '')}</p>
        <div class="tp-foot"><button type="button" class="btn primary" data-act="cut-open" data-id="${esc(v.id)}">${ic('cut', 1.8)}Clip schneiden</button></div>
    </article>`;

    function postFormCardHtml(v) {
        if (!v) return '';
        const key = `variant:${v.id}`;
        const urlErr = ui.urlErr.get(String(v.id));
        return `<article class="post-card" data-id="${esc(v.id)}">
            <div class="task-kind">
                ${testChip(v) || `<span class="chip kind">${v.status === 'edited' ? 'Geschnitten' : 'Gedreht'}</span>`}
                ${famChip(v) || `<span class="chip">${esc(formatName(v.formatId))}</span>`}
                <button type="button" class="btn quiet small" data-act="cut-open" data-id="${esc(v.id)}">${v.status === 'edited' ? 'Video ansehen' : 'Clip schneiden'}</button>
            </div>
            ${textsHtml(v)}
            <form class="url-form" data-posturl="${esc(v.id)}">
                <label class="sr" for="url-${esc(v.id)}">TikTok-URL des geposteten Videos</label>
                <input id="url-${esc(v.id)}" type="url" inputmode="url" placeholder="https://www.tiktok.com/@du/video/…" autocomplete="off">
                <button type="submit" class="btn primary"${ui.busy.has(key) ? ' disabled' : ''}>
                    ${ui.busy.has(key) ? '<span class="spinner"></span>' : ''}Link speichern</button>
                ${urlErr ? `<p class="field-err">${esc(urlErr)}</p>` : ''}
            </form>
            ${statusHtml(key, 'Wird gespeichert …')}
        </article>`;
    }

    const FOLLOW_STATE = { idea: 'Ansehen', ready: 'Drehfertig', filmed: 'Im Schnitt', edited: 'Wartet auf Link', posted: 'Live' };
    function followHtml(p) {
        const f = p.followups || {};
        const items = [...(f.items || [])].sort((a, b) => (a.status !== 'idea') - (b.status !== 'idea'));
        const err = ui.errs.get(`follow:${p.id}`) || (!f.busy && !items.length && f.error) || '';
        const list = items.length ? `<ol class="follow">${items.map((x) => {
            const live = x.status === 'idea';
            const inner = `<span class="ax">${esc(x.axis)}</span><span class="h">${esc(x.hook)}</span><span class="st${live ? ' is-open' : ''}">${esc(FOLLOW_STATE[x.status] || '')}${live ? ic('chev', 2) : ''}</span>`;
            return `<li${live ? '' : ' class="is-done"'}>${live ? `<button type="button" data-act="follow-open" data-id="${esc(x.id)}">${inner}</button>` : `<div>${inner}</div>`}</li>`;
        }).join('')}</ol>` : '';
        // Für die stärksten zwei steht der Knopf schon oben.
        const wants = p.verdict === 'hit';
        const action = f.busy ? '<div class="status is-busy" role="status"><span class="spinner"></span><span>Schreibt 5 Folgescripts, ~1 bis 3 min. Du kannst weiterarbeiten.</span></div>'
            : wants && !items.length ? `<button type="button" class="btn primary" data-act="followups" data-id="${esc(p.id)}">5 Folgescripts schreiben</button>` : '';
        return list + action + (err ? `<p class="field-err">${esc(err)}</p>` : '');
    }

    function postedCardHtml(p) {
        const l = loopInfo();
        const last = p.snapshots?.[p.snapshots.length - 1] || {};
        const pl = playsNow(p);
        const ageH = (Date.now() - Date.parse(p.postedAt)) / 36e5;
        const left = Math.ceil(num(l.judgeHours) - ageH);
        const hit = p.verdict === 'hit';
        const top = l.best.includes(String(p.id));
        const chip = hit ? '<span class="call-chip is-hit">Hit</span>' : p.verdict === 'drop' ? `<span class="call-chip is-drop">${top ? 'Top 2' : 'Kein Hit'}</span>` : '<span class="call-chip">Läuft noch</span>';
        const note = p.statsError ? `<p class="field-err">Das ist der letzte bekannte Stand. TikTok liefert gerade keine Zahlen, schau nach, ob das Video noch online ist.</p>`
            : hit ? '' : p.verdict === 'drop' ? `<p class="post-note">${top ? 'Kein Hit, aber eines deiner stärksten. Darauf baust du auf.' : `Unter ${full(l.hitPlays)}. Dieses Video nicht nachdrehen.`}</p>` : `<p class="post-note">${left > 0 ? `Auswertung in ${left > 36 ? `${Math.round(left / 24)} Tagen` : `${left} Std.`}. Ab ${full(l.hitPlays)} Aufrufen ist es sofort ein Hit.` : 'Auswertung, sobald die nächsten Zahlen da sind'}</p>`;
        const day = p.postedAt ? new Date(p.postedAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }) : '';
        return `<article class="post-card is-live${hit ? ' is-hit' : ''}">
            <div class="task-kind">${chip}${famChip(p)}<span class="post-day num">${esc(day)}</span>
                ${p.url ? `<a class="post-link" href="${esc(p.url)}" target="_blank" rel="noopener" aria-label="Auf TikTok öffnen"><span>Auf TikTok</span>${ic('ext')}</a>` : ''}</div>
            <p class="post-hook${p.family === 'long-text' ? ' is-text' : ''}">${esc(p.hook || p.url || 'Gepostetes Video')}</p>
            <dl class="post-stats">
                <div class="is-main"><dt>Aufrufe</dt><dd class="num">${full(pl)}</dd></div>
                <div><dt>Likes</dt><dd class="num">${full(last.likes)}</dd></div>
                <div><dt>Shares</dt><dd class="num">${full(last.shares)}</dd></div>
                <div><dt>Kommentare</dt><dd class="num">${full(last.comments)}</dd></div>
            </dl>
            ${hit ? '' : `<div class="to-hit" role="img" aria-label="${pl} von ${num(l.hitPlays)} Aufrufen bis zum Hit"><i style="width:${Math.min(100, Math.max(1, pl / num(l.hitPlays) * 100)).toFixed(1)}%"></i></div>`}
            ${note}${p.retention || !hit ? retentionHtml(p) + followHtml(p) : followHtml(p) + retentionHtml(p)}
        </article>`;
    }

    // ---------- actions ----------
    function setView(view, { fromHash = false } = {}) {
        if (!VIEWS.some((v) => v.id === view)) view = 'heute';
        if (ui.view === view) return;
        if (ui.view === 'vorlagen') { rv.items = null; clearTimeout(rv.timer); }
        ui.view = view;
        ui.done.clear();
        if (!fromHash && location.hash !== `#${view}`) history.replaceState(null, '', `#${view}`);
        ui.scriptOpen = false;
        ui.ideaOpen = false;
        renderAll();
        window.scrollTo(0, 0);
    }

    // Stack-Animation: Karte raus, Daten ändern, Karte rein (wie im Prototyp).
    function advanceStack(change) {
        const el = root.querySelector('#task') || root.querySelector('.stack .tp, .stack .post-card');
        if (!el) { change(); renderAll(); return; }
        el.classList.add('is-leaving');
        setTimeout(() => {
            change();
            renderAll();
            const next = root.querySelector('#task') || root.querySelector('.stack .tp, .stack .post-card');
            if (next) {
                next.classList.add('is-entering');
                requestAnimationFrame(() => requestAnimationFrame(() => next.classList.remove('is-entering')));
            }
            ui.animating = false;
        }, 200);
    }

    // Script freigeben = PUT status ready. Spinner im Button, Success-Zeile, dann weiter.
    async function approveVariant(id) {
        const key = `variant:${id}`;
        if (ui.busy.has(key)) return;
        const v = allScripts().find((x) => String(x.id) === String(id));
        if (!v) return;
        const stop = formatIssue(v);
        if (stop) { ui.errs.set(key, `Noch nicht freigegeben. ${stop}`); renderAll(); return; }
        ui.errs.delete(key);
        ui.busy.add(key);
        renderAll();
        try {
            await api(`/studio/variants/${encodeURIComponent(id)}`, { method: 'PUT', body: { status: 'ready' } });
            ui.busy.delete(key);
            ui.done.set(key, 'Freigegeben · liegt jetzt unter Ideen, „Geplant“');
            renderAll();
            setTimeout(() => {
                ui.done.delete(key);
                const fromToday = ui.view === 'heute';
                const change = () => {
                    v.status = 'ready';
                    if (v.lint?.ok && state.data?.shoot?.items && !state.data.shoot.items.some((x) => String(x.id) === String(id))) {
                        state.data.shoot.items.push(v);
                    }
                };
                if (fromToday) advanceStack(change); else { change(); renderAll(); }
                load({ quiet: true });
            }, 850);
        } catch (e) {
            ui.busy.delete(key);
            ui.errs.set(key, `Freigeben fehlgeschlagen: ${e.message}`);
            renderAll();
        }
    }

    // Verwerfen = DELETE, aber erst nach 5 s Undo-Fenster (confirm-frei).
    let toastEl = null;
    function showToast(text, onUndo) {
        hideToast();
        toastEl = document.createElement('div');
        toastEl.className = 'toast';
        toastEl.setAttribute('role', 'status');
        toastEl.innerHTML = `<span>${esc(text)}</span><button type="button" class="btn small">Rückgängig</button>`;
        toastEl.querySelector('button').addEventListener('click', onUndo);
        document.body.append(toastEl);
    }
    function hideToast() { toastEl?.remove(); toastEl = null; }

    function discardVariant(id) {
        id = String(id);
        if (ui.pendingDelete.has(id)) return;
        const v = allScripts().find((x) => String(x.id) === id);
        if (!v) return;
        const timer = setTimeout(async () => {
            ui.pendingDelete.delete(id);
            hideToast();
            try {
                await api(`/studio/variants/${encodeURIComponent(id)}`, { method: 'DELETE' });
                const items = state.data?.scripts?.items || [];
                const i = items.findIndex((x) => String(x.id) === id);
                if (i >= 0) items.splice(i, 1);
            } catch (e) {
                ui.errs.set(`variant:${id}`, `Löschen fehlgeschlagen: ${e.message}`);
            }
            renderAll();
            load({ quiet: true });
        }, 5000);
        ui.pendingDelete.set(id, { timer, variant: v });
        showToast('Script verworfen', () => {
            clearTimeout(timer);
            ui.pendingDelete.delete(id);
            hideToast();
            renderAll();
        });
        renderAll();
    }
    window.addEventListener('pagehide', () => {
        // Offene Undo-Fenster beim Verlassen noch ausführen (best effort).
        for (const [id] of ui.pendingDelete) {
            fetch(`${API_BASE}/studio/variants/${encodeURIComponent(id)}`, {
                method: 'DELETE', keepalive: true, headers: { 'x-api-key': apiKey() },
            }).catch(() => {});
        }
    });

    function filmedVariant(id) {
        const key = `variant:${id}`;
        if (ui.busy.has(key)) return;
        ui.errs.delete(key);
        ui.busy.add(key);
        renderAll();
        api(`/studio/variants/${encodeURIComponent(id)}`, { method: 'PUT', body: { status: 'edited' } })
            .then(() => {
                ui.busy.delete(key);
                const s = state.data?.shoot?.items || [];
                const i = s.findIndex((x) => String(x.id) === String(id));
                if (i >= 0) {
                    const [v] = s.splice(i, 1);
                    v.status = 'edited';
                    (state.data.post.items ||= []).unshift(v);
                }
                ui.checked.delete(String(id)); saveChecked();
                renderAll();
                load({ quiet: true });
            })
            .catch((e) => {
                ui.busy.delete(key);
                ui.errs.set(key, `Speichern fehlgeschlagen: ${e.message}`);
                renderAll();
            });
    }

    // Folgescripts entstehen im Hintergrund; die Seite fragt nach, bis sie da sind.
    let followPoll = 0;
    function pollFollowups() {
        clearTimeout(followPoll);
        if (!posts().some((p) => p.followups?.busy)) return;
        followPoll = setTimeout(async () => { if (isEditing()) pollFollowups(); else await load({ quiet: true }); }, 6000);
    }
    async function writeFollowups(id) {
        const p = posts().find((x) => String(x.id) === String(id));
        if (!p || p.followups?.busy) return;
        ui.errs.delete(`follow:${id}`);
        p.followups = { ...(p.followups || {}), busy: true };
        renderAll();
        try {
            await api(`/studio/posts/${encodeURIComponent(id)}/followups`, { method: 'POST' });
        } catch (e) {
            p.followups.busy = false;
            ui.errs.set(`follow:${id}`, `Hat nicht geklappt: ${e.message}`);
            renderAll();
        }
        pollFollowups();
    }

    function submitPosted(id, url) {
        const key = `variant:${id}`;
        if (ui.busy.has(key)) return;
        const v = postables().find((x) => String(x.id) === String(id));
        let host = '';
        try { host = new URL(url).hostname; } catch { /* keine URL */ }
        if (!/(^|\.)tiktok\.com$/i.test(host)) {
            ui.urlErr.set(String(id), 'Das ist keine tiktok.com-URL. Füg den Link des geposteten Videos ein.');
            renderAll();
            return;
        }
        ui.urlErr.delete(String(id));
        ui.errs.delete(key);
        ui.busy.add(key);
        renderAll();
        api('/studio/posts', { method: 'POST', body: { url, formatId: v?.formatId, variantId: id } })
            .then((j) => {
                ui.busy.delete(key);
                const items = postables();
                const i = items.findIndex((x) => String(x.id) === String(id));
                if (i >= 0) items.splice(i, 1);
                if (j.post && state.data?.verdict?.posts) state.data.verdict.posts.unshift(j.post);
                renderAll();
                load({ quiet: true });
            })
            .catch((e) => {
                ui.busy.delete(key);
                ui.errs.set(key, `Speichern fehlgeschlagen: ${e.message}`);
                renderAll();
            });
    }

    async function refreshAll() {
        if (ui.refreshBusy) return;
        ui.refreshBusy = true;
        ui.errs.delete('refresh');
        renderAll();
        try {
            await api('/studio/posts/refresh-all', { method: 'POST' });
        } catch (e) {
            ui.errs.set('refresh', `Aktualisieren fehlgeschlagen: ${e.message}`);
        }
        ui.refreshBusy = false;
        await load({ quiet: true });
    }

    async function saveHook(id, hook, hintEl) {
        try {
            await api(`/studio/variants/${encodeURIComponent(id)}`, { method: 'PUT', body: { hook } });
            const v = (state.data?.scripts?.items || []).find((x) => String(x.id) === String(id));
            if (v) v.hook = hook;
            const sv = (state.data?.shoot?.items || []).find((x) => String(x.id) === String(id));
            if (sv) sv.hook = hook;
            if (hintEl) { hintEl.textContent = 'Hook gespeichert.'; hintEl.classList.add('is-saved'); }
            ui.hookSaved.add(String(id));
            setTimeout(() => { ui.hookSaved.delete(String(id)); renderAll(); }, 2500);
            load({ quiet: true });
        } catch (e) {
            ui.errs.set(`variant:${id}`, `Der Hook wurde nicht gespeichert: ${e.message}`);
            renderAll();
        }
    }

    function focusHook(id) {
        const t = root.querySelector(`textarea[data-hook="${CSS.escape(String(id))}"]`);
        if (!t) return;
        t.focus();
        t.setSelectionRange(t.value.length, t.value.length);
    }

    // ---------- events ----------
    root.addEventListener('click', (e) => {
        const nav = e.target.closest('[data-nav]');
        if (nav) { setView(nav.dataset.nav); return; }
        const b = e.target.closest('[data-act]');
        if (!b) return;
        const a = b.dataset.act;
        const id = b.dataset.id;
        if (/^(cut-|pick-fam|idea-)/.test(a) && isEditing()) document.activeElement.blur();
        if (a === 'reload') load();
        else if (a === 'approve') approveVariant(id);
        else if (a === 'edit') focusHook(id);
        else if (a === 'skip') {
            if (ui.animating) return;
            const prio = priority();
            if ((ui.order.get(prio) || []).length < 2) return;
            ui.animating = true;
            advanceStack(() => rotate(prio));
        }
        else if (a === 'idea-agent') runIdeaAgent();
        else if (a === 'adopt-idea') adoptIdea(+b.dataset.i);
        else if (a === 'idea-pane') { ui.ideaPane = b.dataset.pane; ui.ideaOpen = false; if (ui.view === 'ideen') renderAll(); else setView('ideen'); window.scrollTo(0, 0); }
        else if (a === 'idea-filter') { ui.ideaFilter = b.dataset.f; renderAll(); }
        else if (a === 'idea-open') { ui.listY = ui.view === 'ideen' ? window.scrollY : 0; ui.ideaPane = 'ideen'; ui.ideaSel = id; setView('ideen'); ui.ideaOpen = true; renderAll(); window.scrollTo(0, 0); }
        else if (a === 'idea-hook') { ui.ideaHook.set(id, Number(b.dataset.i)); renderAll(); }
        else if (a === 'idea-more') moreIdeaHooks(id);
        else if (a === 'idea-reuse') ideaVideo(id, { from: ideaById(id)?.clip?.id });
        else if (a === 'idea-done') ideaVideo(id, { done: true });
        else if (a === 'sel-script') { ui.scriptSel = String(id); ui.scriptPane = 'detail'; ui.scriptOpen = true; renderAll(); window.scrollTo(0, 0); }
        else if (a === 'pane-intake') { ui.scriptPane = 'intake'; ui.scriptOpen = true; renderAll(); window.scrollTo(0, 0); }
        else if (a === 'pane-agent') { ui.scriptPane = 'agent'; ui.scriptOpen = true; renderAll(); window.scrollTo(0, 0); }
        else if (a === 'rewrite') rewriteScript(id, b.dataset.fam);
        else if (a === 'pick-fam') pickFam(b.dataset.for, b.dataset.fam);
        else if (a === 'cut-new') { ui.cutId = null; ui.cutNew = true; if (ui.view === 'schnitt') renderAll(); else setView('schnitt'); window.scrollTo(0, 0); }
        else if (a === 'md-back') { ui.cutId = null; ui.cutNew = false; ui.scriptOpen = false; ui.ideaOpen = false; renderAll(); window.scrollTo(0, ui.view === 'ideen' ? ui.listY : 0); }
        else if (a === 'cut-open') openCut(id);
        else if (a === 'cut-hooks') suggestTexts();
        else if (a === 'cut-tohooks') document.getElementById('cut-hook')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        else if (a === 'orig-add') attachOriginal(ui.cutId, ui.origLink.get(ui.cutId) || ' ');
        else if (a === 'orig-drop') attachOriginal(ui.cutId, '');
        else if (a === 'orig-play') {
            const vid = b.parentElement.querySelector('video');
            if (vid.paused) vid.play().then(() => b.classList.add('is-on')).catch(() => {}); else { vid.pause(); b.classList.remove('is-on'); }
        }
        else if (a === 'cut-pick') pickSuggestion(Number(b.dataset.i));
        else if (a === 'cut-pos') { const d = cutDraft(); if (d) { d[b.dataset.key] = b.dataset.pos; cutChanged(); renderAll(); } }
        else if (a === 'cut-build') buildCut();
        else if (a === 'cut-edit') { const c = ui.cuts.get(ui.cutId); if (c) { c.showEdit = true; renderAll(); } }
        else if (a === 'copy') copyText(b);
        else if (a === 'cap-new') newCaption(id);
        else if (a === 'hook-more') moreHooks(id);
        else if (a === 'hook-pick') useHook(id, Number(b.dataset.i));
        else if (a === 'new-video') { ui.scriptPane = 'intake'; setView('scripts'); ui.scriptOpen = true; renderAll(); window.scrollTo(0, 0); }
        else if (a === 'discard-variant') discardVariant(id);
        else if (a === 'filmed') filmedVariant(id);
        else if (a === 'refresh-all') refreshAll();
        else if (a === 'followups') writeFollowups(id);
        else if (a === 'followups-best') loopInfo().best.forEach((x) => writeFollowups(x));
        else if (a === 'follow-open') { ui.scriptSel = String(id); ui.scriptPane = 'detail'; setView('scripts'); ui.scriptOpen = true; renderAll(); window.scrollTo(0, 0); }
        else if (a === 'rv-keep') rvKeep(b.dataset.fmt);
        else if (a === 'rv-drop') { rv.reasonOpen = true; renderRvMeta(); }
        else if (a === 'rv-reason') rvDrop(b.dataset.reason);
        else if (a === 'rv-reason-cancel') { rv.reasonOpen = false; renderRvMeta(); }
        else if (a === 'rv-fmt-cancel') { rv.fmtPick = null; renderRvMeta(); }
        else if (a === 'rv-skip') { if (!rv.busy) rvAdvance(); }
    });

    root.addEventListener('submit', (e) => {
        const ideaForm = e.target.closest('[data-ownidea]');
        if (ideaForm) { e.preventDefault(); submitOwnIdea(ideaForm); return; }
        const form = e.target.closest('[data-posturl]');
        if (!form) return;
        e.preventDefault();
        submitPosted(form.dataset.posturl, form.querySelector('input').value.trim());
    });

    root.addEventListener('toggle', (e) => {
        const id = e.target.dataset?.over;
        if (id) { e.target.open ? ui.overOpen.add(id) : ui.overOpen.delete(id); e.target.open ? ui.overOpen.delete(`${id}:zu`) : ui.overOpen.add(`${id}:zu`); }
    }, true);

    // Wert unter dem Finger oder der Maus ablesen.
    root.addEventListener('pointermove', (e) => {
        const plot = e.target.closest?.('.curve-plot');
        root.querySelectorAll('.curve-dot:not([hidden])').forEach((d) => { if (!plot?.contains(d)) d.hidden = true; });
        const p = plot && posts().find((x) => String(x.id) === plot.parentNode.dataset.curve);
        if (!p) return;
        const box = plot.getBoundingClientRect();
        const pts = p.retention.points;
        const end = Math.max(num(p.retention.videoSec), pts[pts.length - 1].sec);
        const sec = Math.min(pts[pts.length - 1].sec, Math.max(0, (e.clientX - box.left) / box.width * end));
        const v = pctAt(pts, sec);
        const dot = plot.querySelector('.curve-dot');
        dot.hidden = false;
        dot.style.left = `${sec / end * 100}%`; dot.style.top = `${100 - v}%`;
        dot.classList.toggle('is-left', sec / end > 0.7);
        dot.firstElementChild.textContent = `${komma(sec)} s: ${Math.round(v)} %`;
    });

    root.addEventListener('change', (e) => {
        const shotFor = e.target.dataset?.retfile;
        if (shotFor) { uploadCurve(shotFor, e.target.files); return; }
        const slot = e.target.dataset?.cutfile;
        if (slot) { const f = e.target.files[0]; if (f) (slot === 'new' ? newClip(f) : slot === 'idea' ? ideaVideo(root.querySelector('.idea-row.is-on')?.dataset.id, {}, f) : uploadCut(slot, f)); return; }
        const hookId = e.target.dataset?.hook;
        if (hookId) {
            saveHook(hookId, e.target.value.trim(), root.querySelector(`[data-hint="${CSS.escape(hookId)}"]`));
            return;
        }
        const shotId = e.target.dataset?.shot;
        if (shotId != null && shotId !== '') {
            const set = ui.checked.get(String(shotId)) || new Set();
            const i = e.target.dataset.i;
            e.target.checked ? set.add(i) : set.delete(i);
            ui.checked.set(String(shotId), set);
            saveChecked();
            const box = e.target.closest('details'), all = box.querySelectorAll('input'), on = box.querySelectorAll('input:checked').length;
            box.querySelector('[data-gcount]').innerHTML = on === all.length ? `${ic('check', 3)}fertig` : `${on} von ${all.length}`;
        }
        const pick = e.target.dataset?.actpick;
        if (pick) {
            if (pick === 'intake') ui.intakeAct = e.target.value;
            else if (pick === 'new') {
                // Vorbild der Handlung vorschlagen, aber keinen selbst eingefügten Link überschreiben.
                const now = ui.origLink.get('new') || '';
                if (!now || now === refOf(ui.newAct)?.url) ui.origLink.set('new', refOf(e.target.value)?.url || '');
                ui.newAct = e.target.value;
            }
            else { const d = cutDraft(); if (d) { d.action = e.target.value; cutChanged(); } }
            e.target.blur();
            renderAll();
        }
    });

    root.addEventListener('input', (e) => {
        if (e.target.dataset?.cut) { onCutInput(e.target); return; }
        if (e.target.dataset?.orig) { ui.origLink.set(e.target.dataset.orig, e.target.value); ui.errs.delete(`orig:${e.target.dataset.orig}`); return; }
        if (e.target.matches('textarea.hook')) {
            e.target.style.height = 'auto';
            e.target.style.height = e.target.scrollHeight + 'px';
        }
    });

    root.addEventListener('focusout', () => {
        if (pendingRender && !isEditing()) setTimeout(() => { if (pendingRender && !isEditing()) renderAll(); }, 0);
    });

    document.addEventListener('keydown', (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        // Nicht reinfunken, wenn das alte Studio (#tools) vorn ist.
        if (document.getElementById('view-board')?.hidden) return;
        const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
        if (e.key === 'Escape') {
            if (typing) { document.activeElement.blur(); return; }
            if (ui.view === 'vorlagen') {
                if (rv.fmtPick) { rv.fmtPick = null; renderRvMeta(); }
                else if (rv.reasonOpen) { rv.reasonOpen = false; renderRvMeta(); }
                else setView('heute');
                e.preventDefault();
            }
            return;
        }
        if (typing) return;
        const n = +e.key;
        if (n >= 1 && n <= VIEWS.length && !(ui.view === 'vorlagen' && rv.reasonOpen)) {
            setView(VIEWS[n - 1].id);
            e.preventDefault();
            return;
        }
        if (ui.view === 'vorlagen') {
            if (rv.busy) return;
            if (rv.reasonOpen && ['1', '2', '3'].includes(e.key)) { rvDrop(RV_REASONS[+e.key - 1]); e.preventDefault(); return; }
            if (!rvCurrent()) return;
            if (e.key === 'k' || e.key === 'K') { rvKeep(); e.preventDefault(); }
            else if (e.key === 'd' || e.key === 'D') { rv.reasonOpen = true; renderRvMeta(); e.preventDefault(); }
            else if (e.key === 'ArrowRight') { rvAdvance(); e.preventDefault(); }
            return;
        }
        if (ui.view === 'heute') {
            const prio = priority();
            if (prio === 'scripts') {
                const order = ui.order.get('scripts') || [];
                const id = order[0];
                if (!id) return;
                if (e.key === 'a' || e.key === 'A') { approveVariant(id); e.preventDefault(); }
                else if (e.key === 'e' || e.key === 'E') { focusHook(id); e.preventDefault(); }
                else if (e.key === 'ArrowRight') {
                    if (order.length > 1 && !ui.animating) { ui.animating = true; advanceStack(() => rotate('scripts')); }
                    e.preventDefault();
                }
            } else if (prio === 'proofs' && (e.key === 'k' || e.key === 'K')) {
                setView('vorlagen');
                e.preventDefault();
            } else if ((prio === 'shoot' || prio === 'post') && e.key === 'ArrowRight') {
                const order = ui.order.get(prio) || [];
                if (order.length > 1 && !ui.animating) { ui.animating = true; advanceStack(() => rotate(prio)); }
                e.preventDefault();
            }
        }
    });

    // ---------- hash routing (neben studio-globals: #tools/#studio gehören dem alten Studio) ----------
    function viewFromHash() {
        const h = location.hash.replace(/^#/, '').replace(/^drehliste$/, 'ideen');
        return VIEWS.some((v) => v.id === h) ? h : null;
    }
    window.addEventListener('hashchange', () => {
        const v = viewFromHash();
        if (v) setView(v, { fromHash: true });
    });

    // ---------- go ----------
    document.title = 'UGC Studio';
    ui.view = viewFromHash() || 'heute';
    renderAll();
    load();
})();
