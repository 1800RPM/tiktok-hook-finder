// UGC Studio · Hooks (Tools menu). Server: server/src/projects/dbt/hook_lab.ts, data: research/tiktok/hook_lab/.
// Paste a winning slideshow hook (or a TikTok link), get BPD versions that keep its template, ranked by our scorer,
// with proof from real posts of the same template. Below: the template library ranked by in-account percentile.
(() => {
    const S = window.UgcStudio;
    if (!S) return;
    const { esc, api, icon, copyText } = S;
    let el = null;
    let data = null;          // GET /studio/hooks/state
    let shownId = null;       // result on screen
    let goal = localStorage.getItem('us-hooks-goal') || 'shares';
    let account = localStorage.getItem('us-hooks-account') || 'tess';
    let watching = new Set(); // job keys we started
    let pollTimer = null;
    let error = '';

    const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)}`);
    const BAND = { above: ['Above usual', 'is-good'], usual: ['About usual', ''], below: ['Below usual', 'is-bad'] };
    const goalKey = () => (goal === 'saves' ? 'medPctSaves' : goal === 'views' ? 'medPctViews' : 'medPctShares');
    const line = (h, b) => `${h}${b ? `\n(${String(b).replace(/^\(|\)$/g, '')})` : ''}`;

    // Skeleton with [slots] shown as accent chips.
    const skeleton = (s) => esc(s || '').replace(/\[([^\]]+)\]/g, '<span class="us-hk-slot">$1</span>');

    function seg(name, value, opts) {
        return `<div class="us-seg us-hk-seg" role="radiogroup" aria-label="${name}">${opts.map(([v, l]) => `<button type="button" class="us-seg-btn${value === v ? ' is-on' : ''}" role="radio" aria-checked="${value === v}" data-${name}="${v}">${l}</button>`).join('')}</div>`;
    }

    function form() {
        const busy = Object.keys(data?.running || {}).length > 0;
        return `<form class="us-hk-form" data-h="form">
            <div class="us-field us-hk-wide"><label for="us-hk-hook">Hook from a winning slideshow</label>
                <textarea id="us-hk-hook" class="us-input us-hk-text" rows="2" placeholder="rules we made after we almost broke up" data-h="hook"></textarea></div>
            <div class="us-field"><label for="us-hk-bracket">Bracket line (optional)</label>
                <input id="us-hk-bracket" class="us-input" placeholder="(these saved us)" data-h="bracket"></div>
            <div class="us-field"><label for="us-hk-url">Or a TikTok link (reads slide 1, 1 credit)</label>
                <input id="us-hk-url" class="us-input" inputmode="url" placeholder="https://www.tiktok.com/@…/photo/…" data-h="url"></div>
            <div class="us-hk-row">
                <div><span class="us-rc-label">Goal</span>${seg('goal', goal, [['shares', 'Shares'], ['saves', 'Saves'], ['views', 'Views']])}</div>
                <div><span class="us-rc-label">Account</span>${seg('account', account, [['tess', 'Tess'], ['faceless', 'Faceless']])}</div>
                <button type="submit" class="us-btn us-btn-primary us-hk-go"${busy ? ' disabled' : ''}>${icon('sparkle')}<span>${busy ? 'Writing versions…' : 'Adapt for BPD · ~$0.05'}</span></button>
            </div>
            <p class="us-hk-status" data-h="status" aria-live="polite">${esc(statusText())}</p>
        </form>`;
    }

    function statusText() {
        const run = Object.values(data?.running || {});
        if (run.length) return `${run[0].label}… about 60 s`;
        if (error) return error;
        return '';
    }

    function versionRow(v, i) {
        const [bl, bc] = BAND[v.band] || ['–', ''];
        return `<li class="us-hk-v${v.original ? ' is-original' : ''}">
            <span class="us-hk-rank us-num">${v.original ? 'orig' : i + 1}</span>
            <div class="us-hk-vbody">
                <p class="us-hk-hook">${esc(v.hook)}</p>
                ${v.bracket ? `<p class="us-hk-bracket">(${esc(String(v.bracket).replace(/^\(|\)$/g, ''))})</p>` : ''}
                <ul class="us-chips us-hk-meta">
                    <li class="us-chip is-small ${bc}">${bl}${v.score != null ? ` · ${Math.round(v.score)}` : ''}</li>
                    ${v.original ? '' : `<li class="us-chip is-small">keeps ${Math.round((v.kept ?? 0) * 100)}% of the template</li>`}
                    ${v.placement && !v.original ? `<li class="us-chip is-small${v.placement === 'faithful' ? ' is-accent' : ''}">${v.placement === 'faithful' ? 'faithful copy' : 'freer'}</li>` : ''}
                    ${v.judgeRank ? `<li class="us-chip is-small">judge #${v.judgeRank}</li>` : ''}
                    ${(v.flags || []).map((f) => `<li class="us-chip is-small is-bad">${esc(f)}</li>`).join('')}
                </ul>
                ${v.note ? `<p class="us-hk-note">${esc(v.note)}</p>` : ''}
            </div>
            ${v.original ? '' : `<button type="button" class="us-btn us-btn-ghost us-btn-sm" data-copy="${esc(line(v.hook, v.bracket))}" aria-label="Copy hook ${i + 1}">${icon('copy')}<span>Copy</span></button>`}
        </li>`;
    }

    function result(r) {
        if (!r) return '';
        const t = r.templateStats;
        const a = r.analysis || {};
        const ev = r.evidence || {};
        return `<section class="us-hk-result" aria-labelledby="us-hk-res-h">
            <div class="us-hk-anatomy">
                <h3 id="us-hk-res-h">“${esc(r.input.hook)}”${r.input.bracket ? ` <span class="us-hk-bracket">(${esc(String(r.input.bracket).replace(/^\(|\)$/g, ''))})</span>` : ''}</h3>
                <p class="us-hk-skel">${skeleton(a.skeleton)}</p>
                <p class="us-hk-why"><strong>Why it works:</strong> ${esc(a.mechanism || '')}${a.trigger ? ` · ${esc(a.trigger)}` : ''}</p>
                ${t ? `<p class="us-hk-proof">Template <strong>${esc(t.slug)}</strong>: ${t.lowEvidence ? `only ${t.n} real posts, not enough proof yet` : `${t.n} real posts in ${t.accounts} accounts, median share percentile ${pct(t.medPctShares)}, saves ${pct(t.medPctSaves)} inside their own account (50 = usual)`}</p>` : '<p class="us-hk-proof">No matching template in our data: ranked by the scorer only.</p>'}
            </div>
            <ol class="us-hk-list" aria-label="BPD versions, best first">${(r.versions || []).map(versionRow).join('')}${r.original ? versionRow(r.original, 0) : ''}</ol>
            ${r.reason ? `<p class="us-hk-note">Judge: ${esc(r.reason)}</p>` : ''}
            ${(ev.winners || []).length ? `<details class="us-hk-ev"><summary>Proof: ${ev.winners.length} real posts of this template${(ev.flops || []).length ? ` and ${ev.flops.length} flops` : ''}</summary>
                <ul>${ev.winners.map((w) => `<li><span class="us-num">${pct(w.pctShares)}</span> ${esc(line(w.hook, w.bracket))} <span class="us-hk-acc">@${esc(w.account)}</span></li>`).join('')}</ul>
                ${(ev.flops || []).length ? `<p class="us-hk-sub">Flopped (percentile inside the account):</p><ul>${ev.flops.map((w) => `<li><span class="us-num">${pct(w.pctShares)}</span> ${esc(line(w.hook, w.bracket))} <span class="us-hk-acc">@${esc(w.account)}</span></li>`).join('')}</ul>` : ''}
            </details>` : ''}
            <p class="us-hk-cost us-num">${esc(r.goal)} · ${esc(r.account || 'no account')} · $${(r.costUsd || 0).toFixed(3)} · ${esc(new Date(r.at).toLocaleString())}</p>
        </section>`;
    }

    function history() {
        const list = data?.results || [];
        if (list.length < 2) return '';
        return `<details class="us-hk-hist"><summary>Earlier hooks (${list.length})</summary><ul>${list.map((r) => `<li><button type="button" class="us-hk-histbtn${r.id === shownId ? ' is-on' : ''}" data-show="${esc(r.id)}">${esc(r.input.hook)} <span class="us-hk-acc">${esc(r.goal)} · ${esc(r.account || '')}</span></button></li>`).join('')}</ul></details>`;
    }

    function library() {
        const t = (data?.templates || []).filter((x) => x.slug !== 'other');
        if (!t.length) return `<p class="us-hk-note">The template library is not built yet (research/tiktok/hook_lab/templates.json).</p>`;
        const kk = goalKey();
        const sorted = [...t].sort((a, b) => (b.lowEvidence ? -1 : b[kk] ?? -1) - (a.lowEvidence ? -1 : a[kk] ?? -1));
        return `<section class="us-hk-lib" aria-labelledby="us-hk-lib-h">
            <div class="us-sy-head"><h3 id="us-hk-lib-h">Template library</h3><p>${data.bank.rows} real hooks, ranked by how the template does inside each account for ${esc(goal)} (50 = the account's usual post). Tap a template to adapt its best hook.</p></div>
            <ol class="us-hk-tpls">${sorted.map((x) => {
                const best = (x.examples || [])[0];
                return `<li class="us-hk-tpl${x.lowEvidence ? ' is-weak' : ''}">
                    <span class="us-hk-pct us-num" title="median percentile inside the account">${x.lowEvidence ? '–' : pct(x[kk])}</span>
                    <div><p class="us-hk-skel">${skeleton(x.skeleton)}</p>
                        <p class="us-hk-sub">${esc(x.mechanism || '')} · ${x.n} posts · ${x.accounts} accounts${x.lowEvidence ? ' · little proof' : ''}</p>
                        ${best ? `<p class="us-hk-ex">“${esc(best.hook)}${best.bracket ? ` (${esc(String(best.bracket).replace(/^\(|\)$/g, ''))})` : ''}”</p>` : ''}
                        ${(x.ours || []).length ? `<p class="us-hk-sub">ours: ${esc((x.ours[0].hook || x.ours[0]))}</p>` : ''}</div>
                    ${best ? `<button type="button" class="us-btn us-btn-ghost us-btn-sm" data-use="${esc(best.hook)}" data-use-b="${esc(best.bracket || '')}">Use</button>` : ''}
                </li>`;
            }).join('')}</ol>
        </section>`;
    }

    function render() {
        if (!el) return;
        const shown = (data?.results || []).find((r) => r.id === shownId) || (data?.results || [])[0] || null;
        if (shown) shownId = shown.id;
        const keep = el.querySelector('[data-h="form"]') ? { hook: el.querySelector('[data-h="hook"]').value, bracket: el.querySelector('[data-h="bracket"]').value, url: el.querySelector('[data-h="url"]').value } : null;
        el.innerHTML = `<div class="us-hk">
            <header class="us-sy-head"><h3>Hooks</h3><p>Paste a hook that worked for someone else. You get BPD versions that keep its template, ranked by our scorer and by how that template does in ${data?.bank?.rows || 'our'} real posts.</p></header>
            ${form()}
            ${shown ? result(shown) : '<div class="us-empty"><h3>No hooks yet</h3><p>Try one from the template library below.</p></div>'}
            ${history()}
            ${library()}
        </div>`;
        if (keep) for (const [k2, v] of Object.entries(keep)) el.querySelector(`[data-h="${k2}"]`).value = v;
    }

    async function load() {
        try { data = await api('/studio/hooks/state'); if (!watching.size) error = ''; } catch (e) { error = e.message; data = data || { templates: [], results: [], running: {}, finished: {}, bank: { rows: 0 } }; }
        // A job we started finished: show its result (or its error).
        for (const k2 of [...watching]) {
            if (data.running?.[k2]) continue;
            const f = data.finished?.[k2];
            if (f) { watching.delete(k2); if (f.ok) { shownId = f.resultId; error = ''; } else error = f.error || 'Failed'; }
        }
        render();
        clearTimeout(pollTimer);
        if (Object.keys(data.running || {}).length || watching.size) pollTimer = setTimeout(load, 4000);
    }

    async function submit() {
        const hook = el.querySelector('[data-h="hook"]').value.trim();
        const bracket = el.querySelector('[data-h="bracket"]').value.trim();
        const url = el.querySelector('[data-h="url"]').value.trim();
        if (!hook && !url) { error = 'Paste a hook or a TikTok link first.'; render(); return; }
        error = '';
        try {
            const r = await api('/studio/hooks/adapt', { method: 'POST', body: { hook, bracket, url, goal, account } });
            if (r.key) watching.add(r.key);
        } catch (e) { error = e.message; }
        load();
    }

    function onClick(e) {
        const t = e.target;
        const g = t.closest('[data-goal]'); if (g) { goal = g.dataset.goal; localStorage.setItem('us-hooks-goal', goal); render(); return; }
        const a = t.closest('[data-account]'); if (a) { account = a.dataset.account; localStorage.setItem('us-hooks-account', account); render(); return; }
        const c = t.closest('[data-copy]'); if (c) { copyText(c.dataset.copy, c); return; }
        const s = t.closest('[data-show]'); if (s) { shownId = s.dataset.show; render(); el.querySelector('.us-hk-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
        const u = t.closest('[data-use]');
        if (u) {
            el.querySelector('[data-h="hook"]').value = u.dataset.use;
            el.querySelector('[data-h="bracket"]').value = u.dataset.useB || '';
            el.querySelector('[data-h="url"]').value = '';
            el.querySelector('[data-h="form"]').scrollIntoView({ behavior: 'smooth', block: 'start' });
            el.querySelector('[data-h="hook"]').focus({ preventScroll: true });
        }
    }

    S.register('hooks', {
        mount(node) {
            el = node;
            el.addEventListener('click', onClick);
            el.addEventListener('submit', (e) => { if (e.target.closest('[data-h="form"]')) { e.preventDefault(); submit(); } });
            render();
            load();
        },
        onShow() { load(); },
    });
})();
