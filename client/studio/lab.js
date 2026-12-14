// UGC Studio, Script lab: write variants with Claude, edit them, lint live, preview the text timeline, save.
// Needs client/studio/shell.js (window.UgcStudio). Routes: STUDIO_SPEC.md.
(() => {
    if (!window.UgcStudio) return;
    const S = window.UgcStudio;
    const esc = S.esc;

    const SKILLS = ['TIPP cold water', 'paced breathing', '5-4-3-2-1 grounding', 'opposite action', 'STOP',
        'check the facts', 'self-soothe', 'ice cube', 'radical acceptance', 'wise mind'];
    const EDIT_STATUSES = ['idea', 'ready', 'dropped'];
    const FILTERS = ['all', 'idea', 'ready', 'filmed', 'edited', 'posted', 'dropped'];
    const ROLES = ['hook', 'beat', 'pacer', 'cta'];
    const LINT_FIELDS = new Set(['hook', 'caption', 'pinnedComment', 'hashtags', 'timeline']);

    const ICONS = {
        copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
        check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
        trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
        save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
        camera: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        x: '<path d="M6 6l12 12M18 6L6 18"/>',
        pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',
        frame: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 7h16M4 16h16M16 7v9"/>',
        music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
        alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>',
        refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
        trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM12 13v4M8 21h8M16 6h3a2 2 0 0 1-2 4M8 6H5a2 2 0 0 0 2 4"/>',
    };
    const ic = (n, cls = '') => `<svg class="us-lb-ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

    const asList = (x, key) => (Array.isArray(x) ? x : (x && Array.isArray(x[key]) ? x[key] : []));
    const jsonOpts = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const clone = (o) => JSON.parse(JSON.stringify(o));
    const num = (x) => (Number.isFinite(+x) ? +x : 0);
    const fmtSec = (x) => (Math.round(num(x) * 10) / 10).toString();

    async function copyText(text, btn) {
        try { await navigator.clipboard.writeText(text); } catch {
            const ta = document.createElement('textarea');
            ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
        }
        if (!btn) return;
        btn.classList.add('is-done');
        const label = btn.querySelector('.us-lb-copy-label');
        const old = label?.textContent;
        if (label) label.textContent = 'Copied';
        setTimeout(() => { btn.classList.remove('is-done'); if (label) label.textContent = old; }, 1300);
    }

    // ---- state ----
    let root = null;
    const view = { formatId: null, seedPostId: null, filter: 'all', count: 3, axis: '', skill: '', extra: '' };
    let fallbackFormats = [];
    let formatsError = null;
    const cache = new Map();   // formatId -> { status: 'loading'|'ok'|'error', list, error }
    const drafts = new Map();  // variantId -> editable copy
    const dirty = new Set();
    const fresh = new Set();
    const lintTimers = new Map();
    let gen = null;            // { count, started, error }
    let genTimer = null;
    let ticker = null;
    const showSafe = new Set();
    const confirmDelete = new Set();

    const formats = () => {
        const list = asList(S.state?.formats, 'formats');
        return (list.length ? list : fallbackFormats).slice().sort((a, b) => (a.rank || 99) - (b.rank || 99));
    };
    const currentFormat = () => formats().find((f) => f.id === view.formatId) || null;
    const posts = () => asList(S.state?.posts, 'posts');

    async function ensureFormats() {
        if (formats().length) return;
        try { if (S.state?.refresh) await S.state.refresh('formats'); } catch { /* fall through to direct fetch */ }
        if (formats().length) return;
        try { fallbackFormats = (await S.api('/studio/formats')).formats || []; formatsError = null; } catch (e) { formatsError = e.message; }
    }

    async function loadVariants(formatId, { quiet = false } = {}) {
        if (!formatId) return;
        const prev = cache.get(formatId);
        if (prev?.status === 'loading') return;
        cache.set(formatId, { status: 'loading', list: prev?.list || [], quiet: quiet && !!prev });
        if (!quiet || !prev) renderList();
        try {
            const j = await S.api(`/studio/variants?formatId=${encodeURIComponent(formatId)}`);
            const list = asList(j, 'variants').filter((v) => !v.formatId || v.formatId === formatId);
            for (const v of list) if (!dirty.has(v.id)) drafts.set(v.id, clone(v));
            cache.set(formatId, { status: 'ok', list });
        } catch (e) {
            cache.set(formatId, { status: 'error', list: prev?.list || [], error: e.message });
        }
        if (formatId === view.formatId) { renderFilter(); renderList(); }
    }

    const draftOf = (v) => {
        if (!drafts.has(v.id)) drafts.set(v.id, clone(v));
        return drafts.get(v.id);
    };
    const findVariant = (id) => {
        for (const c of cache.values()) { const v = c.list.find((x) => x.id === id); if (v) return v; }
        return null;
    };
    const blockIssues = (d) => (d.lint?.issues || []).filter((i) => i.severity === 'block');
    const canShoot = (d) => d.status === 'ready' && !blockIssues(d).length;
    const captionFull = (d) => {
        const cap = String(d.caption || '');
        const tags = (d.hashtags || []).map((t) => (t.startsWith('#') ? t : `#${t}`)).filter((t) => !cap.toLowerCase().includes(t.toLowerCase()));
        return [cap.trim(), tags.join(' ')].filter(Boolean).join(' ');
    };

    // ---- markup ----
    function shellHtml() {
        return `<div class="us-lb us-lab">
            <header class="us-lb-head">
                <div>
                    <h2 class="us-lb-title">Script lab</h2>
                    <p class="us-lb-hint">Pick a format, let Claude write variants, then fix every pink issue. Only <strong>ready</strong> variants with no pink issue go to Shoot.</p>
                </div>
                <button type="button" class="us-lb-btn is-ghost" data-act="reload">${ic('refresh')}<span>Reload</span></button>
            </header>
            <nav class="us-lab-rail" aria-label="Formats" data-slot="rail"></nav>
            <div data-slot="seed"></div>
            <section class="us-lab-gen" data-slot="gen" aria-label="Write variants"></section>
            <div class="us-lab-filter" data-slot="filter" role="toolbar" aria-label="Filter by status"></div>
            <div class="us-lab-list" data-slot="list" aria-live="polite"></div>
        </div>`;
    }
    const slot = (name) => root?.querySelector(`[data-slot="${name}"]`);

    function renderRail() {
        const el = slot('rail'); if (!el) return;
        const fs = formats();
        if (!fs.length) {
            el.innerHTML = formatsError
                ? `<p class="us-lb-error">${ic('alert')}<span>Formats did not load: ${esc(formatsError)}</span><button type="button" class="us-lb-link" data-act="reload">Retry</button></p>`
                : '<p class="us-lb-empty">No formats yet. The playbook (formats.json) is empty.</p>';
            return;
        }
        el.innerHTML = fs.map((f) => `<button type="button" class="us-lab-fmt${f.id === view.formatId ? ' is-active' : ''}" data-act="format" data-id="${esc(f.id)}" aria-pressed="${f.id === view.formatId}">
            <span class="us-lab-fmt-rank">${esc(f.rank ?? '')}</span>
            <span class="us-lab-fmt-name">${esc(f.name)}</span>
            <span class="us-lab-fmt-meta">${esc(f.status || '')}${f.pacer ? ' · pacer' : ''}</span>
        </button>`).join('');
    }

    function renderSeed() {
        const el = slot('seed'); if (!el) return;
        if (!view.seedPostId) { el.innerHTML = ''; return; }
        const p = posts().find((x) => x.id === view.seedPostId);
        const last = p?.snapshots?.[p.snapshots.length - 1];
        const share = last?.plays ? (last.shares / last.plays * 100).toFixed(1) : null;
        el.innerHTML = `<div class="us-lab-seed">
            ${ic('trophy')}
            <div>
                <p class="us-lab-seed-title">More like this winner</p>
                <p class="us-lab-seed-meta">${p ? `${last ? `${esc(S.k(last.plays))} plays${share ? `, ${share} % shares` : ''}` : 'no stats yet'}${p.url ? ` · <a href="${esc(p.url)}" target="_blank" rel="noopener">open post</a>` : ''}` : `Post ${esc(view.seedPostId)}`}. New variants keep what worked and change one axis.</p>
            </div>
            <button type="button" class="us-lb-icon-btn" data-act="seed-clear" aria-label="Stop using this winner as seed">${ic('x')}</button>
        </div>`;
    }

    function renderGen() {
        const el = slot('gen'); if (!el) return;
        const f = currentFormat();
        if (!f) { el.innerHTML = ''; el.hidden = true; return; }
        el.hidden = false;
        const axes = f.variantAxes || [];
        const busy = !!gen && !gen.error;
        el.innerHTML = `<div class="us-lab-gen-info">
                <p class="us-lab-gen-name">${esc(f.name)}</p>
                <p class="us-lab-gen-line">${esc(f.oneLiner || '')}</p>
                <p class="us-lab-gen-chips">
                    ${f.lengthSec ? `<span class="us-lb-chip">${esc(f.lengthSec[0])}-${esc(f.lengthSec[1])} s</span>` : ''}
                    ${f.kpi ? `<span class="us-lb-chip">good for ${esc(f.kpi)}</span>` : ''}
                    ${f.face ? `<span class="us-lb-chip">${esc(f.face)}</span>` : ''}
                    ${f.effortMin ? `<span class="us-lb-chip">${esc(f.effortMin)} min filming</span>` : ''}
                </p>
            </div>
            <div class="us-lab-gen-form">
                <div class="us-lb-field">
                    <span class="us-lb-label" id="us-lab-count-l">Variants</span>
                    <div class="us-lb-seg" role="radiogroup" aria-labelledby="us-lab-count-l">
                        ${[1, 2, 3, 4, 5, 6].map((n) => `<button type="button" role="radio" aria-checked="${n === view.count}" class="${n === view.count ? 'is-on' : ''}" data-act="count" data-n="${n}">${n}</button>`).join('')}
                    </div>
                </div>
                <label class="us-lb-field"><span class="us-lb-label">Axis to vary</span>
                    <select class="us-lb-input" data-g="axis"><option value="">Any</option>${axes.map((a) => `<option${a === view.axis ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select>
                </label>
                <label class="us-lb-field"><span class="us-lb-label">DBT skill</span>
                    <select class="us-lb-input" data-g="skill"><option value="">Claude picks</option>${SKILLS.map((s) => `<option${s === view.skill ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>
                </label>
                <label class="us-lb-field us-lab-gen-extra"><span class="us-lb-label">Extra note <em>optional</em></span>
                    <input class="us-lb-input" data-g="extra" value="${esc(view.extra)}" placeholder="e.g. winter, cold hands, late at night">
                </label>
                <button type="button" class="us-lb-btn is-primary us-lab-gen-go" data-act="generate"${busy ? ' disabled' : ''}>${ic('pen')}<span>${busy ? 'Writing…' : `Write ${view.count} variant${view.count > 1 ? 's' : ''}`}</span></button>
            </div>
            ${gen?.error ? `<p class="us-lb-error">${ic('alert')}<span>Writing failed: ${esc(gen.error)}</span><button type="button" class="us-lb-link" data-act="generate">Try again</button></p>` : ''}`;
    }

    function renderFilter() {
        const el = slot('filter'); if (!el) return;
        const c = cache.get(view.formatId);
        if (!currentFormat()) { el.innerHTML = ''; return; }
        const list = c?.list || [];
        const count = (s) => (s === 'all' ? list.length : list.filter((v) => draftOf(v).status === s).length);
        el.innerHTML = `<span class="us-lb-label">Variants</span>` + FILTERS.map((s) => {
            const n = count(s);
            if (s !== 'all' && !n && s !== view.filter) return '';
            return `<button type="button" class="us-lab-filter-btn${view.filter === s ? ' is-on' : ''}" data-act="filter" data-s="${s}" aria-pressed="${view.filter === s}">${s}<span class="us-lb-num-tag">${n}</span></button>`;
        }).join('');
    }

    function skeletonCard() {
        return `<article class="us-lab-card is-skeleton" aria-hidden="true">
            <div class="us-lb-sk" style="width:38%;height:14px"></div>
            <div class="us-lb-sk" style="width:92%;height:26px;margin-top:14px"></div>
            <div class="us-lb-sk" style="width:70%;height:26px;margin-top:8px"></div>
            <div class="us-lab-card-body">
                <div class="us-lb-sk us-lab-sk-phone"></div>
                <div class="us-lab-sk-lines">${'<div class="us-lb-sk" style="height:30px"></div>'.repeat(4)}</div>
            </div>
        </article>`;
    }

    function renderList() {
        const el = slot('list'); if (!el) return;
        const f = currentFormat();
        if (!f) { el.innerHTML = formats().length ? '<p class="us-lb-empty">Pick a format above.</p>' : ''; return; }
        const c = cache.get(f.id);
        let html = '';
        if (gen && !gen.error) {
            const secs = Math.round((Date.now() - gen.started) / 1000);
            html += `<p class="us-lab-gen-status"><span class="us-lb-pulse"></span>Writing ${gen.count} variant${gen.count > 1 ? 's' : ''} · <span class="us-lb-tab">${secs} s</span> · usually 20-40 s</p>`;
        }
        if (c?.status === 'error') {
            html += `<p class="us-lb-error">${ic('alert')}<span>Variants did not load: ${esc(c.error)}</span><button type="button" class="us-lb-link" data-act="reload">Retry</button></p>`;
        }
        if (c?.status === 'loading' && !c.quiet && !c.list.length) {
            el.innerHTML = html + `<div class="us-lab-grid">${skeletonCard().repeat(2)}</div>`;
            return;
        }
        const list = (c?.list || []).slice()
            .filter((v) => view.filter === 'all' || draftOf(v).status === view.filter)
            .sort((a, b) => (fresh.has(b.id) - fresh.has(a.id)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        const skeletons = gen && !gen.error ? skeletonCard().repeat(gen.count) : '';
        if (!list.length && !skeletons) {
            html += (c?.list || []).length
                ? `<p class="us-lb-empty">No variant with status <strong>${esc(view.filter)}</strong>. <button type="button" class="us-lb-link" data-act="filter" data-s="all">Show all</button></p>`
                : `<div class="us-lb-empty us-lab-empty-big">${ic('pen')}<p><strong>No variants for ${esc(f.name)} yet.</strong></p><p>Write ${view.count} above. Each one gets a hook, a text timeline, a shot list and a caption.</p></div>`;
            el.innerHTML = html;
            return;
        }
        el.innerHTML = html + `<div class="us-lab-grid">${skeletons}${list.map(cardHtml).join('')}</div>`;
    }

    function lintHtml(d) {
        const issues = d.lint?.issues || [];
        if (!issues.length) return d.lint ? `<p class="us-lab-lint-ok">${ic('check')}<span>Lint clean</span></p>` : '';
        return `<ul class="us-lab-lint">${issues.map((i) => `<li class="is-${i.severity === 'block' ? 'block' : 'warn'}">${ic('alert')}<span><strong>${esc(i.rule)}</strong> ${esc(i.text)}</span></li>`).join('')}</ul>`;
    }

    function timelineHtml(d) {
        const rows = (d.textTimeline || []).map((r, i) => {
            const len = String(r.text || '').length;
            const role = ROLES.includes(r.role) ? r.role : 'beat';
            return `<li class="us-lab-tl-row" data-i="${i}">
                <label class="us-lab-role is-${role}"><span class="us-lb-sr">Role</span><select data-k="role">${ROLES.map((x) => `<option${x === role ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
                <span class="us-lab-tl-time"><input class="us-lb-input us-lab-sec" type="number" min="0" step="0.1" value="${esc(fmtSec(r.from))}" data-k="from" aria-label="From second"><span aria-hidden="true">–</span><input class="us-lb-input us-lab-sec" type="number" min="0" step="0.1" value="${esc(fmtSec(r.to))}" data-k="to" aria-label="To second"></span>
                <input class="us-lb-input us-lab-tl-text" value="${esc(r.text)}" data-k="text" aria-label="On-screen text">
                <span class="us-lab-tl-len${len > 70 ? ' is-over' : ''}" data-len>${len}/70</span>
                <button type="button" class="us-lb-icon-btn is-small" data-act="tl-del" aria-label="Remove line">${ic('x')}</button>
            </li>`;
        }).join('');
        return `<ol class="us-lab-tl">${rows || '<li class="us-lb-empty">No text yet.</li>'}</ol>
            <button type="button" class="us-lb-link us-lab-tl-add" data-act="tl-add">${ic('plus')}<span>Add line</span></button>`;
    }

    const copyBtn = (key, label = 'Copy') => `<button type="button" class="us-lb-copy" data-copy="${key}">${ic('copy')}<span class="us-lb-copy-label">${label}</span></button>`;

    function cardHtml(v) {
        const d = draftOf(v);
        const isDirty = dirty.has(v.id);
        const shots = d.shots || [];
        const shotSec = shots.reduce((a, s) => a + num(s.sec), 0);
        const status = d.status || 'idea';
        const statusOpts = EDIT_STATUSES.includes(status) ? EDIT_STATUSES : [status, ...EDIT_STATUSES];
        const shootOk = canShoot(d);
        const why = status !== 'ready' ? 'Set the status to ready first' : 'Fix the pink issues first';
        const confirming = confirmDelete.has(v.id);
        return `<article class="us-lab-card${fresh.has(v.id) ? ' is-fresh' : ''}${isDirty ? ' is-dirty' : ''}" data-id="${esc(v.id)}">
            <div class="us-lab-card-top">
                <label class="us-lab-status is-${esc(status)}"><span class="us-lb-sr">Status</span>
                    <select data-f="status">${statusOpts.map((s) => `<option${s === status ? ' selected' : ''}>${s}</option>`).join('')}</select>
                </label>
                ${d.axis ? `<span class="us-lb-chip">axis: ${esc(d.axis)}</span>` : ''}
                ${d.skill ? `<span class="us-lb-chip">${esc(d.skill)}</span>` : ''}
                ${d.seedPostId ? `<span class="us-lb-chip is-accent">from winner</span>` : ''}
                ${fresh.has(v.id) ? '<span class="us-lb-chip is-accent">new</span>' : ''}
                <span class="us-lab-dirty" title="Unsaved changes">unsaved</span>
            </div>
            <label class="us-lb-sr" for="us-hook-${esc(v.id)}">Hook</label>
            <textarea id="us-hook-${esc(v.id)}" class="us-lab-hook" rows="1" data-f="hook">${esc(d.hook)}</textarea>
            <div data-lint>${lintHtml(d)}</div>
            <div class="us-lab-card-body">
                <div class="us-lab-preview">
                    <div class="us-lab-phone${showSafe.has(v.id) ? ' show-safe' : ''}" data-phone>
                        <div class="us-lab-phone-text" data-ptext></div>
                        <div class="us-lab-safe" aria-hidden="true"><i class="t"></i><i class="b"></i><i class="r"></i></div>
                        <div class="us-lab-phone-bar"><i data-pbar></i></div>
                        <span class="us-lab-phone-t us-lb-tab" data-pt>0.0 s</span>
                    </div>
                    <button type="button" class="us-lb-toggle" data-act="safe" aria-pressed="${showSafe.has(v.id)}">${ic('frame')}<span>Safe zone</span></button>
                </div>
                <div class="us-lab-tl-wrap">
                    <p class="us-lb-label">Text timeline</p>
                    <div data-tl>${timelineHtml(d)}</div>
                </div>
            </div>
            <details class="us-lab-more">
                <summary>Shot list <span class="us-lb-tab">${shots.length} shots · ${fmtSec(shotSec)} s</span></summary>
                <ol class="us-lab-shots">${shots.map((s, i) => `<li><span class="us-lab-shot-n us-lb-tab">${esc(s.n ?? i + 1)}</span><div>
                    <p class="us-lab-shot-what">${esc(s.what)}</p>
                    <p class="us-lab-shot-meta">${esc(s.framing || '')}${s.framing ? ' · ' : ''}<span class="us-lb-tab">${fmtSec(s.sec)} s</span></p>
                    ${s.tip ? `<p class="us-lab-shot-tip">${esc(s.tip)}</p>` : ''}
                </div></li>`).join('') || '<li class="us-lb-empty">No shots.</li>'}</ol>
            </details>
            <details class="us-lab-more">
                <summary>Sound, caption, pinned comment</summary>
                <div class="us-lab-post">
                    <div>
                        <p class="us-lb-label">${ic('music')} Sound search in TikTok</p>
                        <div class="us-lab-sound">${(d.sound?.search || []).map((t, i) => `<button type="button" class="us-lb-chip is-btn" data-copy="sound:${i}" title="Copy">${esc(t)}</button>`).join('') || '<span class="us-lb-empty">none</span>'}</div>
                        ${d.sound?.note ? `<p class="us-lab-note">${esc(d.sound.note)}</p>` : ''}
                    </div>
                    <div class="us-lb-field"><span class="us-lb-row"><span class="us-lb-label">Caption</span>${copyBtn('caption', 'Copy with tags')}</span>
                        <textarea class="us-lb-input" rows="3" data-f="caption">${esc(d.caption)}</textarea></div>
                    <div class="us-lb-field"><span class="us-lb-row"><span class="us-lb-label">Hashtags</span>${copyBtn('hashtags')}</span>
                        <input class="us-lb-input" data-f="hashtags" value="${esc((d.hashtags || []).join(' '))}"></div>
                    <div class="us-lb-field"><span class="us-lb-row"><span class="us-lb-label">Pinned comment</span>${copyBtn('pinned')}</span>
                        <textarea class="us-lb-input" rows="2" data-f="pinnedComment">${esc(d.pinnedComment)}</textarea></div>
                </div>
            </details>
            <p class="us-lb-error" data-cerr hidden></p>
            <footer class="us-lab-card-foot">
                ${confirming
                    ? `<span class="us-lab-confirm">Delete this variant?<button type="button" class="us-lb-btn is-danger is-small" data-act="del-yes">Delete</button><button type="button" class="us-lb-btn is-ghost is-small" data-act="del-no">Keep</button></span>`
                    : `<button type="button" class="us-lb-icon-btn" data-act="del" aria-label="Delete variant">${ic('trash')}</button>`}
                <span class="us-lab-foot-gap"></span>
                <button type="button" class="us-lb-btn ${isDirty ? 'is-secondary' : 'is-ghost'}" data-act="save"${isDirty ? '' : ' disabled'}>${ic('save')}<span>${isDirty ? 'Save' : 'Saved'}</span></button>
                <button type="button" class="us-lb-btn is-primary" data-act="shoot"${shootOk ? '' : ` disabled title="${why}"`}>${ic('camera')}<span>Shoot this</span></button>
            </footer>
            ${shootOk ? '' : `<p class="us-lab-why">${why}.</p>`}
        </article>`;
    }

    function renderAll() {
        renderRail(); renderSeed(); renderGen(); renderFilter(); renderList();
    }

    // ---- card updates without losing focus ----
    const cardEl = (id) => root?.querySelector(`.us-lab-card[data-id="${CSS.escape(id)}"]`);
    function refreshCardChrome(id) {
        const el = cardEl(id); const v = findVariant(id); if (!el || !v) return;
        const d = draftOf(v);
        el.classList.toggle('is-dirty', dirty.has(id));
        el.querySelector('[data-lint]').innerHTML = lintHtml(d);
        const shoot = el.querySelector('[data-act="shoot"]');
        const ok = canShoot(d);
        const why = d.status !== 'ready' ? 'Set the status to ready first' : 'Fix the pink issues first';
        shoot.disabled = !ok; shoot.title = ok ? '' : why;
        let whyEl = el.querySelector('.us-lab-why');
        if (ok && whyEl) whyEl.remove();
        if (!ok) { if (!whyEl) { whyEl = document.createElement('p'); whyEl.className = 'us-lab-why'; el.append(whyEl); } whyEl.textContent = `${why}.`; }
        const save = el.querySelector('[data-act="save"]');
        save.disabled = !dirty.has(id);
        save.className = `us-lb-btn ${dirty.has(id) ? 'is-secondary' : 'is-ghost'}`;
        save.querySelector('span').textContent = dirty.has(id) ? 'Save' : 'Saved';
        const st = el.querySelector('.us-lab-status');
        st.className = `us-lab-status is-${d.status}`;
    }
    function rerenderCard(id) {
        const el = cardEl(id); const v = findVariant(id); if (!el || !v) return;
        el.outerHTML = cardHtml(v);
    }

    function scheduleLint(id) {
        clearTimeout(lintTimers.get(id));
        lintTimers.set(id, setTimeout(async () => {
            const v = findVariant(id); if (!v) return;
            const d = draftOf(v);
            try {
                const j = await S.api('/studio/lint', jsonOpts('POST', { hook: d.hook, textTimeline: d.textTimeline, caption: captionFull(d), pinnedComment: d.pinnedComment, shots: d.shots }));
                d.lint = { ok: !!j.ok, issues: j.issues || [] };
                refreshCardChrome(id);
            } catch { /* keep the last lint; saving re-lints on the server */ }
        }, 400));
    }

    function markDirty(id, lint) {
        dirty.add(id);
        refreshCardChrome(id);
        if (lint) scheduleLint(id);
    }

    async function save(id) {
        const v = findVariant(id); if (!v) return false;
        const d = draftOf(v);
        const el = cardEl(id);
        const btn = el?.querySelector('[data-act="save"]');
        if (btn) { btn.disabled = true; btn.querySelector('span').textContent = 'Saving…'; }
        try {
            const body = { hook: d.hook, textTimeline: d.textTimeline, shots: d.shots, sound: d.sound, caption: d.caption, pinnedComment: d.pinnedComment, hashtags: d.hashtags, status: d.status, notes: d.notes };
            const j = await S.api(`/studio/variants/${encodeURIComponent(id)}`, jsonOpts('PUT', body));
            const nv = j.variant || { ...v, ...body };
            const c = [...cache.values()].find((x) => x.list.includes(v));
            if (c) c.list[c.list.indexOf(v)] = nv;
            drafts.set(id, clone(nv));
            dirty.delete(id);
            S.state?.refresh?.('variants')?.catch?.(() => {});
            rerenderCard(id); renderFilter();
            return true;
        } catch (e) {
            const err = cardEl(id)?.querySelector('[data-cerr]');
            if (err) { err.hidden = false; err.textContent = `Save failed: ${e.message}`; }
            refreshCardChrome(id);
            return false;
        }
    }

    async function remove(id) {
        const el = cardEl(id);
        try {
            await S.api(`/studio/variants/${encodeURIComponent(id)}`, { method: 'DELETE' });
            for (const c of cache.values()) c.list = c.list.filter((x) => x.id !== id);
            drafts.delete(id); dirty.delete(id); confirmDelete.delete(id);
            S.state?.refresh?.('variants')?.catch?.(() => {});
            el?.remove(); renderFilter();
            if (!root.querySelector('.us-lab-card')) renderList();
        } catch (e) {
            confirmDelete.delete(id); rerenderCard(id);
            const err = cardEl(id)?.querySelector('[data-cerr]');
            if (err) { err.hidden = false; err.textContent = `Delete failed: ${e.message}`; }
        }
    }

    async function generate() {
        const f = currentFormat(); if (!f || (gen && !gen.error)) return;
        gen = { count: view.count, started: Date.now() };
        renderGen(); renderList();
        clearInterval(genTimer);
        genTimer = setInterval(() => {
            const t = root?.querySelector('.us-lab-gen-status .us-lb-tab');
            if (t && gen) t.textContent = `${Math.round((Date.now() - gen.started) / 1000)} s`;
        }, 1000);
        try {
            const body = { formatId: f.id, count: view.count };
            if (view.axis) body.axis = view.axis;
            if (view.skill) body.skill = view.skill;
            if (view.extra.trim()) body.extra = view.extra.trim();
            if (view.seedPostId) body.seedPostId = view.seedPostId;
            const j = await S.api('/studio/variants/generate', jsonOpts('POST', body));
            const made = asList(j, 'variants');
            const c = cache.get(f.id) || { status: 'ok', list: [] };
            const ids = new Set(made.map((v) => v.id));
            c.list = [...made, ...c.list.filter((v) => !ids.has(v.id))];
            if (c.status !== 'ok') c.status = 'ok';
            cache.set(f.id, c);
            made.forEach((v) => { fresh.add(v.id); drafts.set(v.id, clone(v)); });
            gen = null;
            if (view.filter !== 'all' && view.filter !== 'idea') view.filter = 'all';
            S.state?.refresh?.('variants')?.catch?.(() => {});
        } catch (e) {
            gen = { ...gen, error: e.message };
        }
        clearInterval(genTimer);
        renderGen(); renderFilter(); renderList();
    }

    // ---- preview ticker: one interval for every phone on screen ----
    function startTicker() {
        if (ticker) return;
        let lastKey = new Map();
        ticker = setInterval(() => {
            if (!root || !root.isConnected) { clearInterval(ticker); ticker = null; return; }
            if (root.offsetParent === null) return;
            const now = performance.now() / 1000;
            root.querySelectorAll('.us-lab-card[data-id]').forEach((card) => {
                const v = findVariant(card.dataset.id); if (!v) return;
                const tl = draftOf(v).textTimeline || [];
                const dur = Math.max(1, ...tl.map((r) => num(r.to)));
                const t = now % dur;
                const active = tl.map((r, i) => [r, i]).filter(([r]) => num(r.from) <= t && t < num(r.to));
                const key = active.map(([r, i]) => `${i}:${r.role}:${r.text}`).join('|');
                const text = card.querySelector('[data-ptext]');
                if (text && lastKey.get(card) !== key) {
                    lastKey.set(card, key);
                    text.innerHTML = active.map(([r]) => `<span class="is-${esc(r.role)}">${esc(r.text)}</span>`).join('');
                }
                const bar = card.querySelector('[data-pbar]'); if (bar) bar.style.transform = `scaleX(${t / dur})`;
                const lbl = card.querySelector('[data-pt]'); if (lbl) lbl.textContent = `${t.toFixed(1)} / ${fmtSec(dur)} s`;
            });
        }, 100);
    }

    // ---- events ----
    function onClick(e) {
        const copy = e.target.closest('[data-copy]');
        if (copy) {
            const card = copy.closest('.us-lab-card'); const v = card && findVariant(card.dataset.id); if (!v) return;
            const d = draftOf(v); const key = copy.dataset.copy;
            const text = key === 'caption' ? captionFull(d) : key === 'hashtags' ? (d.hashtags || []).join(' ')
                : key === 'pinned' ? d.pinnedComment || '' : key.startsWith('sound:') ? d.sound?.search?.[+key.slice(6)] || '' : '';
            copyText(text, copy);
            return;
        }
        const b = e.target.closest('[data-act]'); if (!b) return;
        const act = b.dataset.act;
        const card = b.closest('.us-lab-card'); const id = card?.dataset.id;
        if (act === 'format') { selectFormat(b.dataset.id); return; }
        if (act === 'count') { view.count = +b.dataset.n; renderGen(); return; }
        if (act === 'generate') { generate(); return; }
        if (act === 'filter') { view.filter = b.dataset.s; renderFilter(); renderList(); return; }
        if (act === 'seed-clear') { view.seedPostId = null; renderSeed(); return; }
        if (act === 'reload') {
            fallbackFormats = []; formatsError = null;
            ensureFormats().then(() => { if (!view.formatId) view.formatId = formats()[0]?.id || null; renderAll(); loadVariants(view.formatId); });
            return;
        }
        if (!id) return;
        const v = findVariant(id); if (!v) return;
        const d = draftOf(v);
        if (act === 'safe') {
            showSafe.has(id) ? showSafe.delete(id) : showSafe.add(id);
            card.querySelector('[data-phone]').classList.toggle('show-safe', showSafe.has(id));
            b.setAttribute('aria-pressed', showSafe.has(id));
        } else if (act === 'tl-add') {
            const tl = d.textTimeline || (d.textTimeline = []);
            const from = tl.length ? Math.max(...tl.map((r) => num(r.to))) : 0;
            tl.push({ from, to: Math.round((from + 2) * 10) / 10, text: '', role: tl.length ? 'beat' : 'hook' });
            card.querySelector('[data-tl]').innerHTML = timelineHtml(d);
            card.querySelector('.us-lab-tl-row:last-child .us-lab-tl-text')?.focus();
            markDirty(id, true);
        } else if (act === 'tl-del') {
            const i = +b.closest('[data-i]').dataset.i;
            d.textTimeline.splice(i, 1);
            card.querySelector('[data-tl]').innerHTML = timelineHtml(d);
            markDirty(id, true);
        } else if (act === 'save') save(id);
        else if (act === 'del') { confirmDelete.add(id); rerenderCard(id); cardEl(id)?.querySelector('[data-act="del-no"]')?.focus(); }
        else if (act === 'del-no') { confirmDelete.delete(id); rerenderCard(id); }
        else if (act === 'del-yes') remove(id);
        else if (act === 'shoot') {
            (async () => {
                if (dirty.has(id) && !(await save(id))) return;
                if (canShoot(draftOf(findVariant(id) || v))) S.go('shoot', { variantId: id });
            })();
        }
    }

    function onInput(e) {
        const g = e.target.dataset.g;
        if (g) { view[g] = e.target.value; return; }
        const card = e.target.closest('.us-lab-card'); if (!card) return;
        const id = card.dataset.id; const v = findVariant(id); if (!v) return;
        const d = draftOf(v);
        const f = e.target.dataset.f; const k = e.target.dataset.k;
        if (k) {
            const i = +e.target.closest('[data-i]').dataset.i;
            const row = d.textTimeline[i]; if (!row) return;
            row[k] = k === 'from' || k === 'to' ? num(e.target.value) : e.target.value;
            if (k === 'text') {
                const len = row.text.length; const lenEl = e.target.closest('[data-i]').querySelector('[data-len]');
                lenEl.textContent = `${len}/70`; lenEl.classList.toggle('is-over', len > 70);
            }
            if (k === 'role') e.target.closest('.us-lab-role').className = `us-lab-role is-${row.role}`;
            markDirty(id, true);
            return;
        }
        if (!f) return;
        if (f === 'hashtags') d.hashtags = e.target.value.split(/[\s,]+/).filter(Boolean);
        else if (f === 'hook') {
            // Keep the hook line of the timeline in step while it still mirrors the hook.
            const row = (d.textTimeline || []).find((r) => r.role === 'hook');
            if (row && row.text === d.hook) {
                row.text = e.target.value;
                const i = d.textTimeline.indexOf(row);
                const inp = card.querySelector(`.us-lab-tl-row[data-i="${i}"] .us-lab-tl-text`);
                if (inp) inp.value = row.text;
            }
            d.hook = e.target.value;
        } else d[f] = e.target.value;
        markDirty(id, LINT_FIELDS.has(f));
    }

    function selectFormat(id) {
        if (!id || id === view.formatId) return;
        view.formatId = id; view.axis = ''; view.filter = 'all';
        renderRail(); renderGen(); renderFilter(); renderList();
        loadVariants(id, { quiet: cache.has(id) });
    }

    function applyCtx(ctx = {}) {
        if (ctx.seedPostId) {
            view.seedPostId = ctx.seedPostId;
            const p = posts().find((x) => x.id === ctx.seedPostId);
            if (p?.formatId && !ctx.formatId) view.formatId = p.formatId;
        }
        if (ctx.formatId) view.formatId = ctx.formatId;
        if (!view.formatId || !currentFormat()) view.formatId = formats()[0]?.id || null;
    }

    S.register('lab', {
        async mount(el, ctx) {
            root = el;
            el.innerHTML = shellHtml();
            el.addEventListener('click', onClick);
            el.addEventListener('input', onInput);
            el.addEventListener('change', onInput);
            await ensureFormats();
            applyCtx(ctx);
            renderAll();
            loadVariants(view.formatId);
            startTicker();
        },
        async onShow(ctx) {
            if (!root) return;
            await ensureFormats();
            const before = view.formatId;
            applyCtx(ctx);
            renderAll();
            loadVariants(view.formatId, { quiet: before === view.formatId && cache.has(view.formatId) });
            startTicker();
        },
    });
})();
