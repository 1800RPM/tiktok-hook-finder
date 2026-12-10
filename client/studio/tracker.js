// UGC Studio · Tracker: posted videos, stats snapshots, verdicts, per-format scoreboard.
(() => {
    const S = window.UgcStudio;
    if (!S) return;
    const { esc, k, icon } = S;

    let el = null;
    let busy = new Set();     // post ids being refreshed
    let msg = { text: '', error: false };

    const last = (p) => (p.snapshots || []).at(-1) || null;
    const pct = (a, b) => (b ? (a / b) * 100 : null);
    const fmtPct = (x) => (x == null ? '–' : `${x >= 10 ? x.toFixed(0) : x.toFixed(1)} %`);
    const fmtName = (id) => S.state.formatById(id)?.name || id || '–';
    const variantOf = (id) => (S.state.variants || []).find((v) => v.id === id) || null;
    function age(iso) {
        const h = (Date.now() - new Date(iso).getTime()) / 36e5;
        if (!isFinite(h)) return '–';
        return h < 1 ? '<1 h' : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} d`;
    }
    function median(xs) {
        const a = xs.filter((x) => x != null && isFinite(x)).sort((x, y) => x - y);
        if (!a.length) return null;
        const m = Math.floor(a.length / 2);
        return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
    }

    function spark(p) {
        const pts = (p.snapshots || []).map((s) => +s.plays || 0);
        if (pts.length < 2) return `<svg class="us-spark" viewBox="0 0 80 24" aria-hidden="true"><circle cx="78" cy="12" r="2"/></svg>`;
        const max = Math.max(...pts), min = Math.min(...pts), span = max - min || 1;
        const xy = pts.map((v, i) => [(i / (pts.length - 1)) * 76 + 2, 21 - ((v - min) / span) * 18]);
        const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
        const [lx, ly] = xy.at(-1);
        return `<svg class="us-spark" viewBox="0 0 80 24" role="img" aria-label="Plays over ${pts.length} snapshots"><path d="${d}"/><circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="2"/></svg>`;
    }

    function verdictBadge(p) {
        const v = p.verdict;
        if (!v) {
            const young = Date.now() - new Date(p.postedAt).getTime() < 48 * 36e5;
            return `<span class="us-verdict is-wait" title="Verdict after 48 h">${young ? 'Waiting' : '–'}</span>`;
        }
        return `<span class="us-verdict is-${esc(v)}">${{ hit: 'Hit', ok: 'OK', flop: 'Flop' }[v] || esc(v)}</span>`;
    }

    // ---------- pieces ----------
    function form() {
        const vs = (S.state.variants || []).filter((v) => v.status === 'edited' || v.status === 'posted');
        const fs = S.state.formats || [];
        return `<form class="us-addpost" novalidate>
            <div class="us-field us-field-url"><label for="us-post-url">TikTok URL</label>
                <input id="us-post-url" name="url" type="url" inputmode="url" placeholder="https://www.tiktok.com/@you/video/…" autocomplete="off" required></div>
            <div class="us-field"><label for="us-post-variant">Variant</label>
                <select id="us-post-variant" name="variantId"><option value="">No variant</option>${vs.map((v) => `<option value="${esc(v.id)}" data-format="${esc(v.formatId)}">${esc(`${v.status === 'posted' ? '(posted) ' : ''}${v.hook}`.slice(0, 70))}</option>`).join('')}</select></div>
            <div class="us-field"><label for="us-post-format">Format</label>
                <select id="us-post-format" name="formatId" required><option value="">Pick a format</option>${fs.map((f) => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('')}</select></div>
            <button type="submit" class="us-btn us-btn-primary">${icon('plus')}<span>Add post</span></button>
            <p class="us-form-msg${msg.error ? ' is-error' : ''}" role="status" aria-live="polite">${esc(msg.text)}</p>
        </form>`;
    }

    function scoreboard(posts) {
        const by = S.state.summary?.byFormat || {};
        const ids = [...new Set([...Object.keys(by), ...posts.map((p) => p.formatId)])];
        if (!ids.length) return '';
        const rows = ids.map((id) => {
            const f = S.state.formatById(id);
            const mine = posts.filter((p) => p.formatId === id);
            const s = by[id] || {
                posts: mine.length,
                hits: mine.filter((p) => p.verdict === 'hit').length,
                medianPlays: median(mine.map((p) => last(p)?.plays)),
                medianSharePct: median(mine.map((p) => { const l = last(p); return l ? pct(l.shares, l.plays) : null; })),
            };
            const t = f?.targets || {};
            const playsOk = t.plays && s.medianPlays != null ? s.medianPlays >= t.plays : null;
            const shareOk = t.sharePct && s.medianSharePct != null ? s.medianSharePct >= t.sharePct : null;
            return { id, f, s, t, playsOk, shareOk };
        }).sort((a, b) => (b.s.hits || 0) - (a.s.hits || 0) || (b.s.posts || 0) - (a.s.posts || 0));
        const mark = (ok) => (ok == null ? '' : ok ? ' is-good' : ' is-off');
        return `<div class="us-score">
            <h4 class="us-h4">Scoreboard by format</h4>
            <ol class="us-score-list">${rows.map((r) => `<li class="us-score-row">
                <div class="us-score-name"><span>${esc(r.f?.name || r.id)}</span>${r.f ? `<span class="us-chip is-small${r.f.lane === '80' ? ' is-accent' : ''}">${r.f.lane === '80' ? '80' : '20'}</span>` : ''}</div>
                <dl class="us-score-stats us-num">
                    <div><dt>Posts</dt><dd>${r.s.posts ?? 0}</dd></div>
                    <div><dt>Hits</dt><dd class="${r.s.hits ? 'is-hit' : ''}">${r.s.hits ?? 0}</dd></div>
                    <div><dt>Median plays</dt><dd class="${mark(r.playsOk).trim()}">${r.s.medianPlays == null ? '–' : k(r.s.medianPlays)}${r.t.plays ? `<small>/ ${k(r.t.plays)}</small>` : ''}</dd></div>
                    <div><dt>Median share</dt><dd class="${mark(r.shareOk).trim()}">${fmtPct(r.s.medianSharePct)}${r.t.sharePct ? `<small>/ ${r.t.sharePct} %</small>` : ''}</dd></div>
                </dl>
            </li>`).join('')}</ol>
        </div>`;
    }

    function table(posts) {
        const sorted = [...posts].sort((a, b) => new Date(b.postedAt) - new Date(a.postedAt));
        return `<div class="us-posts" role="table" aria-label="Posts">
            <div class="us-prow us-prow-head" role="row">
                <span role="columnheader">Post</span><span role="columnheader">Age</span><span role="columnheader">Plays</span>
                <span role="columnheader">Share</span><span role="columnheader">Save</span><span role="columnheader">Com./1k</span>
                <span role="columnheader">Verdict</span><span role="columnheader"><span class="us-sr">Actions</span></span>
            </div>
            ${sorted.map((p) => {
                const l = last(p) || {};
                const v = variantOf(p.variantId);
                const stale = S.needsRefresh(p);
                return `<div class="us-prow${busy.has(p.id) ? ' is-busy' : ''}" role="row" data-post="${esc(p.id)}">
                    <div class="us-pcell-post" role="cell">
                        <p class="us-p-format">${esc(fmtName(p.formatId))}</p>
                        <p class="us-p-hook">${v ? esc(v.hook) : `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48))}</a>`}</p>
                    </div>
                    <span role="cell" class="us-num" data-label="Age"><span>${age(p.postedAt)}${stale ? '<span class="us-dot" title="Needs a refresh"></span>' : ''}</span></span>
                    <span role="cell" class="us-pcell-plays us-num" data-label="Plays"><span class="us-plays-v"><strong>${l.plays != null ? k(l.plays) : '–'}</strong>${spark(p)}</span></span>
                    <span role="cell" class="us-num" data-label="Share">${fmtPct(pct(l.shares, l.plays))}</span>
                    <span role="cell" class="us-num" data-label="Save">${fmtPct(pct(l.saves, l.plays))}</span>
                    <span role="cell" class="us-num" data-label="Com./1k">${l.plays ? ((l.comments / l.plays) * 1000).toFixed(1) : '–'}</span>
                    <span role="cell" data-label="Verdict">${verdictBadge(p)}</span>
                    <span role="cell" class="us-pcell-act">
                        <button type="button" class="us-icon-btn" data-refresh="${esc(p.id)}" aria-label="Refresh stats (1 credit)" title="Refresh stats (1 credit)"${busy.has(p.id) ? ' disabled' : ''}>${icon('refresh', busy.has(p.id) ? 'us-spin' : '')}</button>
                        <a class="us-icon-btn" href="${esc(p.url)}" target="_blank" rel="noopener" aria-label="Open on TikTok" title="Open on TikTok">${icon('external')}</a>
                        <button type="button" class="us-btn us-btn-ghost us-btn-sm" data-more="${esc(p.id)}">${icon('sparkle')}<span>Make 3 more</span></button>
                    </span>
                </div>`;
            }).join('')}
        </div>`;
    }

    const empty = () => `<div class="us-empty">
        ${icon('tracker', 'us-empty-ico')}
        <h3>No posts tracked yet</h3>
        <p>The loop: film a variant, post it, paste the TikTok link above. Stats are fetched on add and on every refresh (1 credit each). After 48 h each post gets a verdict against its format's targets. Hits get "Make 3 more", flops tell you which axis to change.</p>
        <ol class="us-loop"><li>Post</li><li>Paste link</li><li>Refresh at 24 h / 48 h</li><li>Make 3 more of the hits</li></ol>
    </div>`;

    function render() {
        if (!el) return;
        const st = S.state;
        const posts = st.posts;
        const stale = (posts || []).filter(S.needsRefresh).length;
        const head = `<div class="us-sec-head">
            <div><h3 class="us-sec-title">Tracker</h3><p class="us-sec-hint">${posts ? `${posts.length} posts${stale ? `, ${stale} need a refresh` : ''}` : 'Loading posts…'}</p></div>
            ${posts?.length ? `<button type="button" class="us-btn us-btn-secondary" data-refresh-all>${icon('refresh')}<span>Refresh all (${posts.length} credits)</span></button>` : ''}
        </div>`;
        if (posts == null) {
            el.innerHTML = head + form() + `<div class="us-posts">${[1, 2, 3].map(() => '<div class="us-prow is-skel"><span class="us-skel" style="height:14px;width:70%"></span><span class="us-skel" style="height:14px;width:40%"></span></div>').join('')}</div>`;
            return;
        }
        const err = st.errors.posts;
        el.innerHTML = head + form()
            + (err && !posts.length ? `<div class="us-empty is-error"><h3>Could not load posts</h3><p>${esc(err.message)}</p><button type="button" class="us-btn us-btn-secondary" data-reload>${icon('refresh')}<span>Try again</span></button></div>`
                : posts.length ? scoreboard(posts) + table(posts) : empty());
    }

    // ---------- actions ----------
    async function refreshOne(id) {
        busy.add(id); render();
        try {
            const { post } = await S.api(`/studio/posts/${encodeURIComponent(id)}/refresh`, { method: 'POST' });
            const list = S.state.posts || [];
            const i = list.findIndex((p) => p.id === id);
            if (post && i >= 0) list[i] = post;
            msg = { text: '', error: false };
        } catch (err) { msg = { text: `Refresh failed: ${err.message}`, error: true }; }
        busy.delete(id);
        await S.state.refresh('posts');
    }

    async function onSubmit(e) {
        e.preventDefault();
        const f = e.target;
        const url = f.url.value.trim(), formatId = f.formatId.value, variantId = f.variantId.value || undefined;
        if (!/^https?:\/\/(www\.|vm\.|vt\.|m\.)?tiktok\.com\//i.test(url)) { msg = { text: 'Paste a tiktok.com link.', error: true }; render(); el.querySelector('#us-post-url')?.focus(); return; }
        if (!formatId) { msg = { text: 'Pick the format this post uses.', error: true }; render(); el.querySelector('#us-post-format')?.focus(); return; }
        const btn = f.querySelector('button[type="submit"]'); btn.disabled = true;
        msg = { text: 'Adding and fetching the first stats…', error: false };
        f.querySelector('.us-form-msg').textContent = msg.text;
        try {
            await S.api('/studio/posts', { method: 'POST', body: { url, variantId, formatId } });
            msg = { text: 'Post added.', error: false };
            await Promise.all([S.state.refresh('posts'), S.state.refresh('variants')]);
        } catch (err) { msg = { text: `Could not add: ${err.message}`, error: true }; render(); }
    }

    function onClick(e) {
        const r = e.target.closest('[data-refresh]');
        if (r) { refreshOne(r.dataset.refresh); return; }
        const m = e.target.closest('[data-more]');
        if (m) {
            const p = (S.state.posts || []).find((x) => x.id === m.dataset.more);
            if (p) S.go('lab', { formatId: p.formatId, seedPostId: p.id });
            return;
        }
        if (e.target.closest('[data-reload]')) { S.state.refresh('posts'); return; }
        if (e.target.closest('[data-refresh-all]')) {
            const n = (S.state.posts || []).length;
            if (!confirm(`Refresh all ${n} posts? This uses ${n} ScrapeCreators credits.`)) return;
            const b = e.target.closest('[data-refresh-all]'); b.disabled = true; b.querySelector('.us-ico').classList.add('us-spin');
            S.api('/studio/posts/refresh-all', { method: 'POST' })
                .then((j) => { msg = { text: `Refreshed. ${j.credits ?? n} credits used.`, error: false }; })
                .catch((err) => { msg = { text: `Refresh all failed: ${err.message}`, error: true }; })
                .finally(() => S.state.refresh('posts'));
        }
    }

    function onChange(e) {
        if (e.target.id === 'us-post-variant') {
            const fid = e.target.selectedOptions[0]?.dataset.format;
            if (fid) el.querySelector('#us-post-format').value = fid;
        }
    }

    S.register('tracker', {
        mount(node) {
            el = node; el.classList.add('us-tracker');
            el.addEventListener('click', onClick);
            el.addEventListener('submit', onSubmit);
            el.addEventListener('change', onChange);
            // Re-render on data changes, but never while the user is typing in the add form.
            S.state.subscribe(() => {
                if (el.contains(document.activeElement) && document.activeElement.matches('input, select')) return;
                render();
            });
            render();
        },
        onShow() { render(); },
    });
})();
