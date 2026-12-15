// UGC Studio shell: owns #panel-formats (tab label "Studio"), the slim top bar with the Tools menu
// and the shared window.UgcStudio API. Sections register themselves:
//   UgcStudio.register('lab', { mount(el, ctx) {}, onShow(ctx) {} })
// Contract: research/tiktok/outlier_finder/studio/STUDIO_SPEC.md
(() => {
    const root = document.getElementById('us-root');
    if (!root) return;

    // ---------- helpers (shared with every section) ----------
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const k = (x) => (x >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : x >= 1e3 ? Math.round(x / 1e3) + 'k' : String(Math.round(x || 0)));
    const apiKey = () => (localStorage.getItem('TIKTOK_API_KEY') || localStorage.getItem('TIKTOK_API_PASSWORD') || window.__API_KEY__ || window.__API_PASSWORD__ || '').trim();
    const api = (route, opts = {}) => {
        const headers = { ...(opts.headers || {}), ...getApiAuthHeaders() };
        let body = opts.body;
        if (body && typeof body === 'object' && !(body instanceof Blob) && !(body instanceof FormData) && !(body instanceof ArrayBuffer)) {
            body = JSON.stringify(body);
            headers['Content-Type'] = headers['Content-Type'] || 'application/json';
        } else if (typeof body === 'string' && /^\s*[[{]/.test(body) && !headers['Content-Type']) {
            headers['Content-Type'] = 'application/json';
        }
        return fetch(`${API_BASE}${route}`, { ...opts, body, headers })
            .then(async (r) => {
                const j = await r.json().catch(() => ({}));
                if (!r.ok) { const e = new Error(j.error || `HTTP ${r.status}`); e.status = r.status; throw e; }
                return j;
            });
    };
    const mediaUrl = (rel) => (rel ? `${API_BASE}/studio/media?path=${encodeURIComponent(rel)}&key=${encodeURIComponent(apiKey())}` : '');

    // Tiny markdown: paragraphs, numbered/bullet lists, **bold**, `code` (ported from the old formats.js).
    function md(text) {
        const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
        const out = []; let listTag = null;
        const close = () => { if (listTag) { out.push(`</${listTag}>`); listTag = null; } };
        for (const line of String(text ?? '').split('\n')) {
            const num = line.match(/^\s*\d+\.\s+(.*)$/), bul = line.match(/^\s*-\s+(.*)$/);
            if (num || bul) {
                const tag = num ? 'ol' : 'ul';
                if (listTag !== tag) { close(); out.push(`<${tag}>`); listTag = tag; }
                out.push(`<li>${inline((num || bul)[1])}</li>`);
            } else if (line.trim()) { close(); out.push(`<p>${inline(line)}</p>`); }
            else close();
        }
        close();
        return out.join('');
    }

    // One icon set, 24 grid, stroke 1.75 everywhere.
    const ICONS = {
        playbook: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M13 4h5.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H13z"/>',
        lab: '<path d="M14.5 4.5l5 5L9 20H4v-5z"/><path d="M12.5 6.5l5 5"/>',
        shoot: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
        edit: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 7.5L20 16M8 16.5L20 8"/>',
        tracker: '<path d="M4 19h16"/><path d="M5 15l4-4 3 3 6-7"/><path d="M15 7h3v3"/>',
        radar: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/>',
        refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20v-4h-4"/>',
        copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
        check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
        play: '<path d="M8 5.5v13l10.5-6.5z"/>',
        pause: '<path d="M8 5v14M16 5v14"/>',
        external: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        arrow: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
        layers: '<path d="M12 4l8.5 4.5L12 13 3.5 8.5z"/><path d="M3.5 12.5L12 17l8.5-4.5"/>',
        x: '<path d="M6 6l12 12M18 6L6 18"/>',
        trash: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6 7l1 13h10l1-13"/>',
        frame: '<rect x="6.5" y="3" width="11" height="18" rx="2.5"/><path d="M6.5 6.5h11M6.5 16.5h11"/>',
        back: '<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>',
        tools: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
        chevron: '<path d="M9 6l6 6-6 6"/>',
        coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.5 0-2.6.8-2.6 2 0 2.8 5.3 1.4 5.3 4.1 0 1.2-1.2 2-2.7 2-1.2 0-2.2-.5-2.7-1.3M12 6.5V8M12 16v1.5"/>',
        download: '<path d="M12 4v11"/><path d="M7 10.5l5 5 5-5"/><path d="M5 19.5h14"/>',
        image: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><circle cx="9.5" cy="9.5" r="1.75"/><path d="M20 15.5l-4.5-4.5L6 20"/>',
        sparkle: '<path d="M12 4v4M12 16v4M4 12h4M16 12h4"/><path d="M7 7l1.8 1.8M15.2 15.2L17 17M17 7l-1.8 1.8M8.8 15.2L7 17"/>',
    };
    const icon = (name, cls = '') => `<svg class="us-ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

    async function copyText(text, btn) {
        try { await navigator.clipboard.writeText(String(text ?? '')); }
        catch {
            const ta = document.createElement('textarea'); ta.value = String(text ?? ''); document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); } catch { /* ignore */ } ta.remove();
        }
        if (btn) { btn.classList.add('is-done'); setTimeout(() => btn.classList.remove('is-done'), 1200); }
    }

    // ---------- sections + state ----------
    // 'top5' is the home view; everything else sits behind the Tools menu.
    const HOME = 'top5';
    const SECTIONS = [
        { id: 'top5', label: 'Top 5 to film', icon: 'sparkle' },
        { id: 'lab', label: 'Script lab', icon: 'lab', hint: 'Write and review script versions' },
        { id: 'shoot', label: 'Shoot', icon: 'shoot', hint: 'Shot list and prompter on the phone' },
        { id: 'edit', label: 'Edit', icon: 'edit', hint: 'Cut list and text timing' },
        { id: 'tracker', label: 'Tracker', icon: 'tracker', hint: 'Log posts, see what hits' },
        { id: 'hooks', label: 'Hooks', icon: 'sparkle', hint: 'Turn a winning hook into BPD versions' },
        { id: 'radar', label: 'Radar', icon: 'radar', hint: 'New formats from the outlier finder' },
        { id: 'playbook', label: 'Playbook', icon: 'playbook', hint: 'All formats, the old ranked view' },
        { id: 'costs', label: 'Costs', icon: 'coin', hint: 'Image spend and Claude tokens' },
    ];
    const TOOLS = SECTIONS.filter((s) => s.id !== HOME);
    // top5s = the slideshow top 5 (STUDIO_SPEC v3).
    const ROUTES = { top5: '/studio/top5', top5s: '/studio/top5?kind=slideshow', formats: '/studio/formats', variants: '/studio/variants', posts: '/studio/posts', costs: '/studio/costs' };
    const registry = {};          // id -> { mount, onShow, mounted, el }
    const listeners = new Set();
    let current = null;
    let currentParams = {};
    let started = false;

    const state = {
        top5: null, top5s: null, costs: null, formats: null, formatsUpdatedAt: null, variants: null, posts: null, summary: null,
        loading: {}, errors: {},
        async refresh(kind) {
            const kinds = kind ? [kind] : Object.keys(ROUTES);
            await Promise.all(kinds.map(async (kd) => {
                if (!ROUTES[kd]) return;
                state.loading[kd] = true; state.errors[kd] = null;
                try {
                    const j = await api(ROUTES[kd]);
                    if (kd === 'top5' || kd === 'top5s') state[kd] = { updatedAt: j.updatedAt || null, source: j.source || '', items: Array.isArray(j.items) ? j.items : [] };
                    if (kd === 'formats') { state.formats = j.formats || []; state.formatsUpdatedAt = j.updatedAt || null; }
                    if (kd === 'variants') state.variants = j.variants || [];
                    if (kd === 'costs') state.costs = j;
                    if (kd === 'posts') { state.posts = j.posts || []; state.summary = j.summary || null; }
                } catch (err) {
                    state.errors[kd] = err;
                    // costs: keep the last good numbers (null until the first load works).
                    if (kd !== 'costs' && state[kd] == null) state[kd] = kd === 'top5' || kd === 'top5s' ? { updatedAt: null, source: '', items: [] } : [];
                } finally { state.loading[kd] = false; }
                emit(kd);
            }));
            return state;
        },
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        formatById(id) { return (state.formats || []).find((f) => f.id === id) || null; },
    };
    function emit(kind) {
        renderChrome();
        listeners.forEach((fn) => { try { fn(kind, state); } catch (err) { console.error('[studio] listener', err); } });
        window.dispatchEvent(new CustomEvent('ugcstudio:state', { detail: { kind } }));
    }

    // Post needs a refresh: under 14 days old and the newest snapshot is older than 20 h.
    function needsRefresh(p) {
        const age = Date.now() - new Date(p.postedAt).getTime();
        if (!(age < 14 * 864e5)) return false;
        const last = (p.snapshots || []).at(-1);
        return !last || Date.now() - new Date(last.at).getTime() > 20 * 36e5;
    }
    const countStatus = (s) => (state.variants || []).filter((v) => v.status === s).length;

    // ---------- markup ----------
    // Slim bar: "UGC Studio" (or "<- Top 5" inside a tool) on the left, one Tools menu on the right.
    root.innerHTML = `
        <div class="us-bar">
            <div class="us-bar-left">
                <button type="button" class="us-back" id="us-back" hidden>${icon('back')}<span>Top 5</span></button>
                <span class="us-bar-where" id="us-where">UGC Studio</span>
            </div>
            <div class="us-bar-right">
            <button type="button" class="us-cost-pill" id="us-cost-pill" title="Open Costs">${icon('coin')}<span class="us-num" id="us-cost-pill-txt">Images: $0.00 this month</span></button>
            <div class="us-tools" id="us-tools">
                <button type="button" class="us-tools-btn" id="us-tools-btn" aria-haspopup="menu" aria-expanded="false" aria-controls="us-tools-menu">${icon('tools')}<span>Tools</span></button>
                <div class="us-tools-menu" id="us-tools-menu" role="menu" aria-label="Studio tools" hidden>
                    ${TOOLS.map((s) => `<button type="button" role="menuitem" class="us-tools-item" data-section="${s.id}">${icon(s.icon)}<span class="us-tools-txt"><span class="us-tools-name">${s.label}</span><span class="us-tools-hint">${s.hint}</span></span><span class="us-badge" data-badge="${s.id}" hidden></span></button>`).join('')}
                </div>
            </div>
            </div>
        </div>
        <div class="us-sections">
            ${SECTIONS.map((s) => `<section class="us-section" data-us-section="${s.id}" aria-label="${s.label}" hidden></section>`).join('')}
        </div>`;
    const $back = root.querySelector('#us-back');
    const $where = root.querySelector('#us-where');
    const $toolsBtn = root.querySelector('#us-tools-btn');
    const $menu = root.querySelector('#us-tools-menu');
    const $pill = root.querySelector('#us-cost-pill');
    const $pillTxt = root.querySelector('#us-cost-pill-txt');
    const usd = (x, d = 2) => `$${(Number(x) || 0).toFixed(d)}`;
    const sectionEl = (id) => root.querySelector(`[data-us-section="${id}"]`);

    function renderChrome() {
        const c = state.costs, cErr = state.errors.costs;
        $pillTxt.textContent = c ? `Images: ${usd(c.month?.usd)} this month` : cErr ? 'Images: $ –' : 'Images: $0.00 this month';
        $pill.title = !c && cErr ? `Costs could not load: ${cErr.message}` : 'Open Costs';
        const vReady = !!state.variants;
        const badges = {
            lab: vReady ? countStatus('idea') : 0,
            shoot: vReady ? countStatus('ready') : 0,
            edit: vReady ? countStatus('filmed') : 0,
            tracker: (state.posts || []).filter(needsRefresh).length,
        };
        root.querySelectorAll('[data-badge]').forEach((b) => {
            const n = badges[b.dataset.badge] || 0;
            b.hidden = !n; b.textContent = n;
            b.title = { lab: 'ideas to review', shoot: 'ready to shoot', edit: 'clips to edit', tracker: 'posts need a refresh' }[b.dataset.badge] || '';
        });
    }

    // ---------- tools menu ----------
    function openMenu(open) {
        $menu.hidden = !open;
        $toolsBtn.setAttribute('aria-expanded', String(open));
        $toolsBtn.classList.toggle('is-open', open);
        if (open) ($menu.querySelector(`[data-section="${current}"]`) || $menu.querySelector('.us-tools-item'))?.focus();
    }
    $toolsBtn.addEventListener('click', () => openMenu($menu.hidden));
    $menu.addEventListener('click', (e) => {
        const b = e.target.closest('.us-tools-item'); if (!b) return;
        openMenu(false); go(b.dataset.section);
    });
    $menu.addEventListener('keydown', (e) => {
        const items = [...$menu.querySelectorAll('.us-tools-item')];
        const i = items.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
        else if (e.key === 'Escape') { openMenu(false); $toolsBtn.focus(); }
        else if (e.key === 'Tab') openMenu(false);
    });
    document.addEventListener('click', (e) => { if (!$menu.hidden && !e.target.closest('#us-tools')) openMenu(false); });
    $back.addEventListener('click', () => go(HOME));
    $pill.addEventListener('click', () => { openMenu(false); go('costs'); });

    // ---------- navigation ----------
    function ctxFor(id, params) {
        // Params are also spread onto ctx, so sections can read ctx.formatId as well as ctx.params.formatId.
        return { ...(params || {}), section: id, params: params || {}, studio: window.UgcStudio, state, el: sectionEl(id) };
    }
    function mountIfNeeded(id) {
        const reg = registry[id], el = sectionEl(id);
        if (!reg) {
            if (!el.dataset.placeholder) {
                el.dataset.placeholder = '1';
                const label = SECTIONS.find((s) => s.id === id)?.label || id;
                el.innerHTML = `<div class="us-empty">${icon(SECTIONS.find((s) => s.id === id)?.icon || 'layers', 'us-empty-ico')}<h3>${esc(label)} is not loaded yet</h3><p>Its script did not register. Reload the page once the file exists.</p></div>`;
            }
            return null;
        }
        if (!reg.mounted) {
            el.innerHTML = ''; delete el.dataset.placeholder;
            reg.mounted = true;
            try { reg.mount?.(el, ctxFor(id, currentParams)); } catch (err) { console.error(`[studio] mount ${id}`, err); el.innerHTML = `<div class="us-empty is-error"><h3>${esc(id)} failed to load</h3><p>${esc(err.message)}</p></div>`; }
        }
        return reg;
    }
    function go(section, params = {}, opts = {}) {
        if (!SECTIONS.some((s) => s.id === section)) section = HOME;
        current = section; currentParams = params || {};
        const tool = TOOLS.find((s) => s.id === section);
        $back.hidden = !tool;
        $where.textContent = tool ? tool.label : 'UGC Studio';
        $where.classList.toggle('is-tool', !!tool);
        $menu.querySelectorAll('.us-tools-item').forEach((b) => b.classList.toggle('is-active', b.dataset.section === section));
        $toolsBtn.classList.toggle('is-in-tool', !!tool);
        $pill.classList.toggle('is-on', section === 'costs');
        SECTIONS.forEach((s) => { sectionEl(s.id).hidden = s.id !== section; });
        const reg = mountIfNeeded(section);
        try { reg?.onShow?.(ctxFor(section, currentParams)); } catch (err) { console.error(`[studio] onShow ${section}`, err); }
        if (!opts.noHash) {
            const q = new URLSearchParams(Object.entries(currentParams).filter(([, v]) => v != null && v !== '')).toString();
            history.replaceState(null, '', `#studio/${section}${q ? `?${q}` : ''}`);
        }
        if (opts.scroll !== false && started) {
            const top = root.getBoundingClientRect().top;
            if (top < 0) root.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }
    }
    function register(section, def) {
        registry[section] = { ...def, mounted: false };
        if (started && current === section) {
            const el = sectionEl(section); delete el.dataset.placeholder;
            go(section, currentParams, { noHash: true, scroll: false });
        }
    }

    function parseHash() {
        const m = location.hash.match(/^#studio\/([a-z]+)(?:\?(.*))?$/);
        return m ? { section: m[1], params: Object.fromEntries(new URLSearchParams(m[2] || '')) } : null;
    }

    function start() {
        if (started) return;
        started = true;
        renderChrome();
        const h = parseHash();
        go(h?.section || HOME, h?.params || {}, { noHash: !h });
        state.refresh();
    }

    // Lazy load the first time the tab is shown (same trigger as the old formats.js).
    document.querySelectorAll('.service-btn[data-service="formats"]').forEach((btn) => btn.addEventListener('click', start));
    // Standalone host (/ugc.html): no service tabs, start as soon as the DOM is ready.
    if (root.hasAttribute('data-autostart')) {
        if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', start);
        else setTimeout(start, 0);
    }
    // Deep link: #studio/lab?formatId=x opens the tab directly.
    if (parseHash()) {
        window.addEventListener('DOMContentLoaded', () => document.querySelector('.service-btn[data-service="formats"]')?.click());
        if (document.readyState !== 'loading') setTimeout(() => document.querySelector('.service-btn[data-service="formats"]')?.click(), 0);
    }

    window.UgcStudio = {
        api, esc, k, md, mediaUrl, usd, refreshCosts: () => state.refresh('costs'), register, go, state,
        icon, copyText, needsRefresh,
        get current() { return current; },
        get params() { return currentParams; },
        sections: SECTIONS.map((s) => s.id),
    };
})();
