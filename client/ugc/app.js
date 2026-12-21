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
        send: '<path d="M20.5 3.5L10 14M20.5 3.5l-6.5 17-3-7-7.5-3z"/>',
        tools: '<path d="M4 7.5h16M4 12h16M4 16.5h16"/><circle cx="9" cy="7.5" r="1.8" fill="var(--bg-primary)"/><circle cx="15" cy="12" r="1.8" fill="var(--bg-primary)"/><circle cx="7.5" cy="16.5" r="1.8" fill="var(--bg-primary)"/>',
    };
    const ic = (n, w = 1.6) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

    // ---------- state ----------
    const state = { status: 'loading', data: null, fullQueue: [], evidence: [], formats: new Map(), error: null };
    const ui = {
        view: 'heute',             // heute | vorlagen | scripts | drehliste | gepostet
        busy: new Set(),           // keys with a request in flight
        errs: new Map(),           // key -> inline error text
        done: new Map(),           // key -> success text (kurz sichtbar)
        checked: new Map(),        // variant id -> Set(shot index)
        urlErr: new Map(),         // variant id -> url validation message
        order: new Map(),          // priority -> [ids] (lokale Überspringen-Rotation)
        pendingDelete: new Map(),  // variant id -> {timer, variant}
        hookSaved: new Set(),      // variant ids mit frisch gespeichertem Hook (Hint-Text)
        refreshBusy: false,
        animating: false,
        scriptSel: null,           // Scripts: id des gewählten Scripts (Master-Detail)
        scriptPane: null,          // Scripts: 'detail' | 'intake' | 'agent'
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
        { id: 'drehliste', tip: 'Drehliste', icon: 'cam' },
        { id: 'gepostet', tip: 'Gepostet', icon: 'send' },
    ];

    // ---------- data accessors ----------
    const dataOk = () => state.status === 'ok' && state.data;
    const proofCounts = () => state.data?.proofs?.counts || { new: 0, kept: 0, used: 0, discarded: 0 };
    const newProofs = () => state.fullQueue.filter((e) => qstate(e) === 'new');
    const allScripts = () => (state.data?.scripts?.items || []).filter((v) => !ui.pendingDelete.has(String(v.id)));
    const ideaScripts = () => allScripts().filter((v) => v.status === 'idea');
    const shootList = () => (state.data?.shoot?.items || []).filter((v) => !ui.pendingDelete.has(String(v.id)));
    const postables = () => state.data?.post?.items || [];
    const posts = () => state.data?.verdict?.posts || [];
    const proofOf = (referenceId) => state.fullQueue.find((e) => String(e.id) === String(referenceId))
        || (state.data?.proofs?.queue || []).find((e) => String(e.id) === String(referenceId))
        || state.evidence.find((e) => String(e.id) === String(referenceId));
    const formatName = (id) => String(id) === 'eigene-idee' ? 'Eigene Idee' : (state.formats.get(String(id || '')) || String(id || '').replace(/-/g, ' '));
    const isOwnIdea = (v) => String(v?.formatId) === 'eigene-idee' || (!v?.referenceId && !v?.seedPostId);

    // Heute: die eine nächste Aktion. Reihenfolge aus der Spec.
    function priority() {
        if (!dataOk()) return 'none';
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
            const [pipe, q, ev] = await Promise.all([
                api('/studio/pipeline'),
                api('/studio/evidence/queue?limit=50'),
                api('/studio/evidence'),
            ]);
            state.data = pipe;
            state.fullQueue = Array.isArray(q.queue) ? q.queue : [];
            state.evidence = Array.isArray(ev.evidence) ? ev.evidence : [];
            state.status = 'ok';
            state.error = null;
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

    function renderAll() {
        if (isEditing()) { pendingRender = true; return; }
        pendingRender = false;
        const flush = ui.view === 'scripts' && state.status === 'ok';
        root.innerHTML = `<div class="shell">
            ${tabsbarHtml()}
            ${flush ? `<main class="main is-flush">${mainHtml()}</main>`
                : `<main class="main"><div class="main-inner">${mainHtml()}</div></main>`}
        </div>`;
        if (ui.view === 'vorlagen') renderRvMedia();
        autosizeHooks();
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
            drehliste: shootList().length,
            gepostet: postables().length,
        };
        const items = VIEWS.map((v, i) => `
            <button type="button"${ui.view === v.id ? ' class="is-active" aria-current="page"' : ''} data-nav="${v.id}" title="${esc(v.tip)} (${i + 1})">
                ${esc(v.tip)}${dataOk() && badge[v.id] ? `<span class="n num">${badge[v.id]}</span>` : ''}
            </button>`).join('');
        const w = dataOk() ? (state.data.week || {}) : null;
        const status = w
            ? `<div class="status"><span><b class="num">${num(w.posted7d)} von 3</b> diese Woche</span><span>Posttage Di · Do · Sa</span></div>`
            : '<div class="status"></div>';
        return `<header class="tabsbar">
            <div class="mark" aria-hidden="true">UG</div>
            <nav class="tabs" aria-label="Bereiche">${items}<a href="#tools">Studio-Tools</a></nav>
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
        const view = { heute: heuteHtml, vorlagen: vorlagenHtml, scripts: scriptsHtml, drehliste: drehlisteHtml, gepostet: gepostetHtml }[ui.view];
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

        const sub = {
            post: `Ein Video ist gedreht. <strong>Poste es auf TikTok und trag den Link ein</strong>, dann übernehmen die Zahlen.`,
            shoot: `${ready.length === 1 ? 'Ein Script liegt' : `<strong>${ready.length} Scripts liegen</strong>`} drehfertig in deiner Drehliste. <strong>Dreh jetzt</strong>, ca. 20 min vor der Kamera.`,
            scripts: `Deine Drehliste ist noch leer. <strong>Gib ein Script frei</strong>, dann ist dein erster Dreh der Woche startklar, ca. 20 min vor der Kamera.`,
            proofs: `Keine offenen Scripts. <strong>Entscheide Vorlagen</strong>: ${c.new} warten, ca. ${minutes} min.`,
            done: `Alles entschieden, nichts offen. Lass den Scout neue Vorlagen suchen.`,
        }[prio];

        const flow = `<ol class="flow" aria-label="So funktioniert UGC Studio">
            ${flowStep(1, 'Vorlage wählen', `${c.new} offen`, prio === 'proofs')}
            ${flowSep()}
            ${flowStep(2, 'Script freigeben', `${idea.length} warten`, prio === 'scripts')}
            ${flowSep()}
            ${flowStep(3, 'Drehen', ready.length ? `${ready.length} drehfertig · ~20 min` : '~20 min', prio === 'shoot')}
            ${flowSep()}
            ${flowStep(4, 'Posten &amp; messen', `${num(w.posted7d)}/3 diese Woche`, prio === 'post')}
        </ol>`;

        let stack, bar = '', after = '', legend = '';
        if (prio === 'scripts') {
            const items = ordered('scripts', idea);
            bar = stackBar('Als Nächstes', `<strong>${items.length}</strong> im Stapel`);
            stack = stackHtml(items.length, scriptTaskHtml(items[0]));
            if (c.new) after = afterHtml(`Danach: <b>${c.new} Vorlagen entscheiden</b> · ~${minutes} min`);
            legend = `<div class="legend">
                <span><kbd>A</kbd> freigeben</span><span><kbd>E</kbd> bearbeiten</span>
                <span><kbd>&#8594;</kbd> überspringen</span><span><kbd>1</kbd>–<kbd>5</kbd> Ansicht</span>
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
        return headHtml('Heute', dateLabel(), sub, flow) + bar + stack + after + legend;
    }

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
                    <span class="chip">${esc(formatName(v.formatId))}</span>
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
                        <span class="sub">Landet danach mit Teleprompter in deiner Drehliste</span>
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
            <div class="rv-adapt"><span class="k">Unser Video</span><p>${esc(e.adaptation || 'Noch keine Adaption notiert.')}</p></div>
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
        const cloned = items.filter((v) => !isOwnIdea(v));
        const sel = items.find((v) => String(v.id) === String(ui.scriptSel)) || items[0] || null;
        if (sel) ui.scriptSel = String(sel.id);
        const pane = ['intake', 'agent', 'clip'].includes(ui.scriptPane) ? ui.scriptPane : (sel ? 'detail' : 'intake');
        const queue = `<aside class="queue">
            <div class="queue-head">
                <h1>Scripts · <span class="num">${items.length}</span></h1>
                <p><strong>Freigeben</strong> schiebt in die Drehliste · <strong>Verwerfen</strong> löscht (5 s Rückgängig)</p>
            </div>
            <div class="queue-list">
                ${own.length ? `<div class="qgroup">Eigene Ideen<span class="n">${own.length}</span></div>${own.map((v) => qrowHtml(v, pane, sel)).join('')}` : ''}
                ${cloned.length ? `<div class="qgroup">Nach Vorlage<span class="n">${cloned.length}</span></div>${cloned.map((v) => qrowHtml(v, pane, sel)).join('')}` : ''}
                ${!items.length ? `<div class="qgroup">Keine offenen Scripts</div>` : ''}
            </div>
            <div class="queue-foot">
                <button type="button" class="btn${pane === 'intake' ? ' is-on' : ''}" data-act="pane-intake">+ Eigene Idee einwerfen</button>
                <button type="button" class="btn${pane === 'agent' ? ' is-on' : ''}" data-act="pane-agent">Idee-Agent starten</button>
                <button type="button" class="btn${pane === 'clip' ? ' is-on' : ''}" data-act="pane-clip">Gedrehter Clip → Hook</button>
                <span class="hint">Agent zeigt nur Ideen mit 8+ vom Zielviewer-Richter · bis ~4 min</span>
            </div>
        </aside>`;
        const detail = pane === 'intake' ? intakePaneHtml()
            : pane === 'agent' ? agentPaneHtml()
            : pane === 'clip' ? clipPaneHtml()
            : sel ? detailPaneHtml(sel)
            : intakePaneHtml();
        return `<div class="md">${queue}<main class="detail">${detail}</main></div>`;
    }

    function qrowHtml(v, pane, sel) {
        const on = pane === 'detail' && sel && String(sel.id) === String(v.id);
        const own = isOwnIdea(v);
        const proof = proofOf(v.referenceId);
        const cover = proof ? mediaUrl(coverPathOf(proof)) : '';
        const sc = v.judge?.score;
        const scCls = !sc ? 'none' : sc >= 8 ? 'hi' : sc >= 7 ? 'mid' : 'lo';
        const issues = (v.lint?.issues || []).length;
        const meta = own
            ? [v.skill, issues ? `${issues} Hinweis${issues === 1 ? '' : 'e'}` : ''].filter(Boolean).join(' · ') || 'Eigene Idee'
            : [`@${v.referenceHandle || proof?.handle || '?'}`, v.referencePlays ? k(v.referencePlays) : plays(proof) ? k(plays(proof)) : '', v.skill || ''].filter(Boolean).join(' · ');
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
        const shot = v.shots?.[0]?.what || '';
        const lintOk = v.lint && v.lint.ok && !(v.lint.issues || []).length;
        const lintIssues = v.lint?.issues || [];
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
                ${own ? '<span class="tag own">Eigene Idee</span>' : '<span class="tag clone">Nach Vorlage</span>'}
                ${v.voicePlan === 'talking' ? '<span class="tag clone">Talking-Head · du sprichst</span>' : ''}
                ${v.pov === 'user' ? '<span class="tag clone">User-POV</span>' : ''}
                ${v.family ? `<span class="tag clone">${esc(famLabel(v.family))}</span>` : ''}
                <span>${esc([own ? '' : `Struktur-Klon von @${v.referenceHandle || proof?.handle || '?'}`, v.skill ? `DBT-Skill: ${v.skill}` : '', formatName(v.formatId) !== 'Eigene Idee' && own ? '' : ''].filter(Boolean).join(' · ') || (own ? 'ohne Vorlage' : ''))}</span>
            </div>
            <span class="hook-eyebrow" id="hook-label-${esc(v.id)}">Hook · On-Screen-Text im Video (hier direkt editierbar)</span>
            <textarea class="hook d-hook" data-hook="${esc(v.id)}" rows="1" spellcheck="false" aria-labelledby="hook-label-${esc(v.id)}">${esc(v.hook || '')}</textarea>
            <p class="d-sub">${esc(hookSecs)} · App nur in Caption + angepinntem Kommentar (&ldquo;i built dbt-mind&rdquo;)</p>
            ${shot ? `<div class="sect">
                <span class="k">Dein Dreh · 1 Take, stumm</span>
                <p>${esc(shot)}</p>
            </div>` : ''}
            ${v.judge?.verdict || sc ? `<div class="sect">
                <span class="k">Richter · Zielviewer Gen-Z, 24, BPD</span>
                <div class="judge-head">
                    ${sc ? `<span class="big ${scCls} num">${sc}/10</span>` : ''}
                    ${lintOk ? '<span class="ok">Ehrlichkeits-Check bestanden</span>'
                        : lintIssues.length ? `<span class="warnt">${lintIssues.length} Hinweis${lintIssues.length === 1 ? '' : 'e'}: ${esc(lintIssues[0].text || lintIssues[0].rule || '')}</span>` : ''}
                </div>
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
        <div class="d-acts"><div class="in">
            <button type="button" class="btn primary" data-act="approve" data-id="${esc(v.id)}"${ui.busy.has(key) ? ' disabled' : ''}>
                ${ui.busy.has(key) ? '<span class="spinner"></span>' : ''}Freigeben</button>
            <span class="spacer"></span>
            <button type="button" class="btn quiet danger" data-act="discard-variant" data-id="${esc(v.id)}">Verwerfen</button>
            ${statusHtml(key, 'Wird freigegeben … ~2 s')}
        </div></div>`;
    }

    function intakePaneHtml() {
        return `<div class="d-inner">
            <div class="d-src"><span class="tag own">Eigene Idee</span><span>ohne Vorlage · neues Script</span></div>
            <h1 class="hook" style="margin-bottom:6px">Eigene Idee einwerfen</h1>
            <p class="d-sub">Szene + DBT-Skill genügt. Hook optional, sonst schreibt ihn der Generator in Comment-Speak.</p>
            <div class="sect">
                <form class="own-idea" data-ownidea>
                    <textarea name="idea" rows="3" required placeholder="Wo bist du, was sieht man, welcher DBT-Skill? (stumm, 5–8 s, App nur in der Caption)"></textarea>
                    <input name="hook" type="text" autocomplete="off" placeholder="Hook (optional)">
                    <div class="row-actions">
                        <button type="submit" class="btn primary"${ui.busy.has('own-idea') ? ' disabled' : ''}>${ui.busy.has('own-idea') ? '<span class="spinner"></span>' : ''}Script erzeugen</button>
                        <span class="own-idea-sub">Lint + Richter laufen automatisch · ~60 s</span>
                    </div>
                    ${statusHtml('own-idea', 'Script wird geschrieben und vom Richter bewertet … ~60 s')}
                </form>
            </div>
        </div>`;
    }

    const FAM_LABELS = { 'product-talking-head': 'Talking-Head', 'hook-demo': 'Hook + Demo', 'long-text': 'Long Text' };
    function famLabel(f) { return FAM_LABELS[f] || f; }

    function agentPaneHtml() {
        const cards = (ui.agentIdeas || []).map((idea, i) => {
            const key = `adopt:${i}`;
            return `<article class="agent-idea">
                <div class="row-line">
                    <span class="chip kind num">${esc(String(idea.score || '?'))}/10</span>
                    ${idea.family ? `<span class="chip own">${esc(famLabel(idea.family))}</span>` : ''}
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
            const j = await api('/studio/idea-agent', { method: 'POST', body: { count: 6 } });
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
            await api('/studio/own-idea', { method: 'POST', body: { idea: `${idea.scene} DBT-Skill: ${idea.skill || ''}. ${idea.fix ? `Hinweis: ${idea.fix}` : ''}`.trim(), hook: idea.hook || '', ...(idea.family ? { family: idea.family } : {}), ...(idea.pov ? { pov: idea.pov } : {}) } });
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

    function clipPaneHtml() {
        const c = ui.clip || null;
        const ch = c?.clipHooks || null;
        const busy = ui.busy.has('clip');
        const video = c ? mediaUrl(`studio/uploads/${c.id}/main.mp4`) : '';
        const cards = (ch?.hooks || []).map((h, i) => {
            const key = `clip-pick:${i}`;
            return `<article class="agent-idea">
                <div class="row-line">
                    <span class="chip kind num">${esc(String(h.score || '?'))}/10</span>
                    ${h.mechanic ? `<span class="chip">${esc(h.mechanic)}</span>` : ''}
                </div>
                <p class="agent-hook">&ldquo;${esc(h.hook)}&rdquo;</p>
                ${h.verdict ? `<p class="agent-note">${esc(h.verdict)}</p>` : ''}
                ${h.fix ? `<p class="agent-note">Fix: ${esc(h.fix)}</p>` : ''}
                <div class="row-actions">
                    <button type="button" class="btn primary small" data-act="clip-pick" data-i="${i}"${ui.busy.has(key) || c?.status === 'filmed' ? ' disabled' : ''}>
                        ${ui.busy.has(key) ? '<span class="spinner"></span>' : ''}Diesen Hook nehmen</button>
                </div>
            </article>`;
        }).join('');
        const render = ui.clipRender || null;
        const picked = c?.status === 'filmed' || c?.status === 'edited';
        const renderBox = picked ? `<div class="sect clip-done">
                <p class="agent-hook">&ldquo;${esc(c.hook)}&rdquo;</p>
                <p class="d-sub">Caption: ${esc([c.caption, ...(c.hashtags || [])].join(' '))}<br>Pinned Comment: ${esc(c.pinnedComment || '')}</p>
                <div class="row-actions">
                    ${render?.status === 'done' && render.file
                        ? `<a class="btn primary" href="${esc(mediaUrl(render.file))}&download=1">Video herunterladen</a>`
                        : `<button type="button" class="btn primary" data-act="clip-render"${ui.busy.has('clip-render') ? ' disabled' : ''}>
                            ${ui.busy.has('clip-render') ? `<span class="spinner"></span>Rendert … ${Math.round((render?.progress || 0) * 100)} %` : 'Hook einbrennen'}</button>`}
                    <span class="own-idea-sub">Text oben über deinem Kopf, Ton bleibt · ~20 s</span>
                </div>
                ${statusHtml('clip-render', 'Video wird gerendert …')}
                <p class="own-idea-sub">Danach posten und den Link unter Gepostet eintragen.</p>
            </div>` : '';
        return `<div class="d-inner">
            <div class="d-src"><span class="tag own">Eigener Clip</span><span>schon gedreht · Studio schreibt den Hook</span></div>
            <h1 class="hook" style="margin-bottom:6px">Clip hochladen, Hook bekommen</h1>
            <p class="d-sub">Der Richter liest die Bilder, schreibt 8 Hooks und zeigt dir die 5 besten. Lass oben Platz über deinem Kopf.</p>
            <div class="sect">
                <form class="own-idea" data-clipform>
                    <input name="clip" type="file" accept="video/*" required>
                    <input name="note" type="text" autocomplete="off" placeholder="Was passiert? z. B. Brokkoli statt Kühlpack, TIPP (optional)">
                    <div class="row-actions">
                        <button type="submit" class="btn primary"${busy ? ' disabled' : ''}>${busy ? '<span class="spinner"></span>' : ''}Hooks finden</button>
                        <span class="own-idea-sub">Upload + Bildanalyse + Richter · ~30 s</span>
                    </div>
                    ${statusHtml('clip', ui.clipStep || 'Clip wird hochgeladen …')}
                </form>
            </div>
            ${video ? `<div class="sect clip-preview"><video src="${esc(video)}" controls playsinline muted preload="metadata"></video>${ch?.description ? `<p class="agent-scene">${esc(ch.description)}</p>` : ''}</div>` : ''}
            ${renderBox}
            ${cards && !picked ? `<div class="sect"><div class="agent-list">${cards}</div>${statusHtml('clip-pick', '')}</div>` : ''}
        </div>`;
    }

    async function submitClip(form) {
        const file = form.querySelector('[name="clip"]').files[0];
        const note = form.querySelector('[name="note"]').value.trim();
        if (!file || ui.busy.has('clip')) return;
        ui.busy.add('clip'); ui.errs.delete('clip'); ui.done.delete('clip'); ui.clipRender = null;
        ui.clipStep = 'Clip wird hochgeladen …'; renderAll();
        try {
            const { variant } = await api('/studio/clips', { method: 'POST', body: { note } });
            ui.clip = variant;
            await api(`/studio/upload/${encodeURIComponent(variant.id)}?slot=main`, { method: 'POST', body: file, headers: { 'Content-Type': file.type || 'video/mp4' } });
            ui.clipStep = 'Bilder werden gelesen, Hooks geschrieben und bewertet … ~20 s'; renderAll();
            const j = await api(`/studio/clips/${encodeURIComponent(variant.id)}/hooks`, { method: 'POST', body: { note } });
            ui.clip = j.variant;
            ui.busy.delete('clip');
            const n = j.variant?.clipHooks?.hooks?.length || 0;
            ui.done.set('clip', n ? `${n} Hooks, bester ${j.variant.clipHooks.hooks[0].score}/10` : 'Kein Hook hat den Lint geschafft – mit Notiz nochmal versuchen');
        } catch (e) {
            ui.busy.delete('clip');
            ui.errs.set('clip', e.message || 'Fehlgeschlagen');
        }
        renderAll();
    }

    async function pickClipHook(i) {
        const c = ui.clip;
        const key = `clip-pick:${i}`;
        if (!c || ui.busy.has(key)) return;
        ui.busy.add(key); renderAll();
        try {
            const j = await api(`/studio/clips/${encodeURIComponent(c.id)}/pick`, { method: 'POST', body: { index: i } });
            ui.clip = j.variant;
            ui.busy.delete(key);
            await load({ quiet: true });
        } catch (e) {
            ui.busy.delete(key);
            ui.errs.set('clip-pick', e.message || 'Fehlgeschlagen');
        }
        renderAll();
    }

    async function renderClip() {
        const c = ui.clip;
        if (!c || ui.busy.has('clip-render')) return;
        ui.busy.add('clip-render'); ui.errs.delete('clip-render'); ui.clipRender = { progress: 0 }; renderAll();
        try {
            await api(`/studio/render/${encodeURIComponent(c.id)}`, { method: 'POST', body: { burnText: true, appClip: 'none', keepAudio: true, textPos: 'high' } });
            for (let t = 0; t < 180; t++) {
                await new Promise((r) => setTimeout(r, 1500));
                const st = await api(`/studio/render/${encodeURIComponent(c.id)}`);
                ui.clipRender = st; renderAll();
                if (st.status === 'done') break;
                if (st.status === 'error') throw new Error(st.error || 'Render fehlgeschlagen');
            }
            ui.busy.delete('clip-render');
            ui.done.set('clip-render', 'Fertig – herunterladen und posten');
            await load({ quiet: true });
        } catch (e) {
            ui.busy.delete('clip-render');
            ui.errs.set('clip-render', e.message || 'Fehlgeschlagen');
        }
        renderAll();
    }

    async function submitOwnIdea(form) {
        const idea = form.querySelector('[name="idea"]').value.trim();
        const hook = form.querySelector('[name="hook"]').value.trim();
        if (!idea || ui.busy.has('own-idea')) return;
        ui.busy.add('own-idea'); ui.errs.delete('own-idea'); renderAll();
        try {
            await api('/studio/own-idea', { method: 'POST', body: hook ? { idea, hook } : { idea } });
            ui.busy.delete('own-idea');
            ui.done.set('own-idea', 'Script liegt jetzt unter Scripts – prüfen und freigeben');
            await load({ quiet: true });
        } catch (e) {
            ui.busy.delete('own-idea');
            ui.errs.set('own-idea', e.message || 'Fehlgeschlagen');
        }
        renderAll();
    }

    // ---------- view: Drehliste ----------
    function drehlisteHtml() {
        const items = shootList();
        const head = headHtml('Drehliste', '', 'Hook groß, Beats drunter, Shots als Checkliste. <strong>Gedreht</strong> schiebt das Video zu Gepostet.');
        if (!items.length) {
            return head + `<div class="empty plain"><p><strong>Nichts zu drehen.</strong> Gib ein Script frei (mit sauberem Ehrlichkeits-Check), dann landet es hier.</p></div>`;
        }
        return head + items.map(tpCardHtml).join('');
    }

    function tpCardHtml(v) {
        if (!v) return '';
        const key = `variant:${v.id}`;
        const done = ui.checked.get(String(v.id)) || new Set();
        const proof = proofOf(v.referenceId);
        const origCover = proof ? mediaUrl(coverPathOf(proof)) : '';
        const orig = proof ? `
            <div class="tp-orig">
                <a class="orig-thumb ${gradOf(proof.handle)}" href="${esc(proof.url || '')}" target="_blank" rel="noopener" title="Original auf TikTok ansehen">
                    ${origCover ? `<img src="${esc(origCover)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="initials" aria-hidden="true">${esc(initialsOf(proof.handle))}</span>`}
                </a>
                <div class="orig-body">
                    <span class="hook-eyebrow">Original-Vorlage · daran messen</span>
                    ${proof.hookText ? `<p class="orig-hook">&ldquo;${esc(proof.hookText)}&rdquo;</p>` : ''}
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
        const beats = (v.textTimeline || []).map((b) => `
            <li class="${b.role === 'hook' ? 'is-hook' : b.role === 'cta' ? 'is-cta' : ''}">
                <span class="t num">${num(b.from)}–${num(b.to)} s</span>
                <span class="x">${esc(b.text || '')}</span>
            </li>`).join('');
        const shots = (v.shots || []).map((s, i) => `<li>
            <label class="check">
                <input type="checkbox" data-shot="${esc(v.id)}" data-i="${i}"${done.has(i) ? ' checked' : ''}>
                <span class="box">${ic('check', 3)}</span>
                <span class="text">${esc(s.what || '')}${s.framing ? ` <em>(${esc(s.framing)})</em>` : ''}</span>
                ${s.sec ? `<span class="sec num">${esc(String(s.sec))} s</span>` : ''}
            </label>
        </li>`).join('');
        return `<article class="tp" data-id="${esc(v.id)}">
            <div class="task-kind">
                <span class="chip kind">Drehfertig</span>
                ${isOwnIdea(v) ? `<span class="chip own">Eigene Idee</span>` : `<span class="chip">${esc(formatName(v.formatId))}</span>`}
                ${v.voicePlan === 'talking' ? '<span class="chip kind">Talking-Head · du sprichst</span>' : ''}
                ${v.pov === 'user' ? '<span class="chip">User-POV</span>' : ''}
                ${v.family ? `<span class="chip">${esc(famLabel(v.family))}</span>` : ''}
                ${v.referenceHandle ? `<span class="chip">adaptiert @${esc(v.referenceHandle)}</span>` : ''}
            </div>
            <p class="tp-hook">${esc(v.hook || '')}</p>
            ${orig}
            ${beats ? `<p class="tp-sec">Text-Beats</p><ul class="beats">${beats}</ul>` : ''}
            ${shots ? `<p class="tp-sec">Shots</p><ul class="shots">${shots}</ul>` : ''}
            <div class="tp-foot">
                <button type="button" class="btn primary" data-act="filmed" data-id="${esc(v.id)}"${ui.busy.has(key) ? ' disabled' : ''}>
                    ${ui.busy.has(key) ? '<span class="spinner"></span>' : ''}Gedreht</button>
                <span class="tp-note">Musik fügst du beim Posten in TikTok hinzu.</span>
            </div>
            ${statusHtml(key, 'Wird gespeichert …')}
        </article>`;
    }

    // ---------- view: Gepostet ----------
    function gepostetHtml() {
        const open = postables();
        const done = posts();
        const head = headHtml('Gepostet', '', 'Trag den TikTok-Link ein, sobald ein Video live ist. Danach entscheiden nur noch die Zahlen.');
        const openSect = `
            <div class="sect-bar"><span class="label">Wartet auf Link</span><span class="count num">${open.length}</span></div>
            ${open.length ? open.map(postFormCardHtml).join('')
                : '<div class="empty plain"><p><strong>Nichts offen.</strong> Markiere einen Dreh als Gedreht, dann wartet er hier auf seinen Link.</p></div>'}`;
        const refresh = `<button type="button" class="btn small" data-act="refresh-all"${ui.refreshBusy ? ' disabled' : ''}>
            ${ui.refreshBusy ? '<span class="spinner"></span>Aktualisiert …' : `${ic('refresh', 1.8)}Zahlen aktualisieren`}</button>`;
        const doneSect = `
            <div class="sect-bar"><span class="label">Live · ${done.length}</span>${refresh}</div>
            ${ui.errs.has('refresh') ? `<div class="status is-error" role="alert" style="margin:-2px 0 10px">${ic('alert', 1.8)}<span>${esc(ui.errs.get('refresh'))}</span></div>` : ''}
            ${done.length ? done.map(postedCardHtml).join('')
                : '<div class="empty plain"><p><strong>Noch nichts live.</strong> Der erste gepostete Link landet hier mit seinen Zahlen.</p></div>'}`;
        return head + openSect + doneSect;
    }

    function postFormCardHtml(v) {
        if (!v) return '';
        const key = `variant:${v.id}`;
        const urlErr = ui.urlErr.get(String(v.id));
        return `<article class="post-card" data-id="${esc(v.id)}">
            <div class="task-kind">
                <span class="chip kind">${v.status === 'edited' ? 'Geschnitten' : 'Gedreht'}</span>
                <span class="chip">${esc(formatName(v.formatId))}</span>
            </div>
            <p class="post-hook">${esc(v.hook || '')}</p>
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

    function postedCardHtml(p) {
        const verdict = String(p.verdict || 'pending').toLowerCase();
        const cls = ['worked', 'flat', 'failed'].includes(verdict) ? ` is-${verdict}` : '';
        const last = p.snapshots?.[p.snapshots.length - 1];
        const pl = num(p.plays ?? last?.plays);
        const share = last?.plays ? (num(last.shares) / num(last.plays) * 100).toFixed(1) : null;
        const when = (p.postedAt || p.createdAt || '').slice(0, 10);
        return `<article class="post-card">
            <p class="post-hook">${esc(p.hook || p.caption || p.url || 'Gepostetes Video')}</p>
            <div class="task-kind">
                ${p.formatId ? `<span class="chip">${esc(formatName(p.formatId))}</span>` : ''}
                ${when ? `<span class="chip num">${esc(when)}</span>` : ''}
            </div>
            <div class="verdict-row">
                <span class="verdict${cls}">${esc(verdict)}</span>
                <span class="post-nums num">${k(pl)}<small>Aufrufe</small></span>
                ${share != null ? `<span class="post-nums num">${share} %<small>Share-Rate</small></span>` : ''}
                ${p.url ? `<a class="post-link" href="${esc(p.url)}" target="_blank" rel="noopener">Öffnen ${ic('ext')}</a>` : ''}
            </div>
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
        renderAll();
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
        ui.errs.delete(key);
        ui.busy.add(key);
        renderAll();
        try {
            await api(`/studio/variants/${encodeURIComponent(id)}`, { method: 'PUT', body: { status: 'ready' } });
            ui.busy.delete(key);
            ui.done.set(key, 'Freigegeben · liegt jetzt in deiner Drehliste');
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
        api(`/studio/variants/${encodeURIComponent(id)}`, { method: 'PUT', body: { status: 'filmed' } })
            .then(() => {
                ui.busy.delete(key);
                const s = state.data?.shoot?.items || [];
                const i = s.findIndex((x) => String(x.id) === String(id));
                if (i >= 0) {
                    const [v] = s.splice(i, 1);
                    v.status = 'filmed';
                    (state.data.post.items ||= []).unshift(v);
                }
                ui.checked.delete(String(id));
                renderAll();
                load({ quiet: true });
            })
            .catch((e) => {
                ui.busy.delete(key);
                ui.errs.set(key, `Speichern fehlgeschlagen: ${e.message}`);
                renderAll();
            });
    }

    function submitPosted(id, url) {
        const key = `variant:${id}`;
        if (ui.busy.has(key)) return;
        const v = postables().find((x) => String(x.id) === String(id));
        let host = '';
        try { host = new URL(url).hostname; } catch { /* keine URL */ }
        if (!/(^|\.)tiktok\.com$/.test(host)) {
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
        else if (a === 'sel-script') { ui.scriptSel = String(id); ui.scriptPane = 'detail'; renderAll(); }
        else if (a === 'pane-intake') { ui.scriptPane = 'intake'; renderAll(); }
        else if (a === 'pane-agent') { ui.scriptPane = 'agent'; renderAll(); }
        else if (a === 'pane-clip') { ui.scriptPane = 'clip'; renderAll(); }
        else if (a === 'clip-pick') pickClipHook(Number(b.dataset.i));
        else if (a === 'clip-render') renderClip();
        else if (a === 'discard-variant') discardVariant(id);
        else if (a === 'filmed') filmedVariant(id);
        else if (a === 'refresh-all') refreshAll();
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
        const clipForm = e.target.closest('[data-clipform]');
        if (clipForm) { e.preventDefault(); submitClip(clipForm); return; }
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
            const set = ui.checked.get(String(shotId)) || new Set();
            const i = +e.target.dataset.i;
            e.target.checked ? set.add(i) : set.delete(i);
            ui.checked.set(String(shotId), set);
        }
    });

    root.addEventListener('input', (e) => {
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
        if (n >= 1 && n <= 5 && !(ui.view === 'vorlagen' && rv.reasonOpen)) {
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
        const h = location.hash.replace(/^#/, '');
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
