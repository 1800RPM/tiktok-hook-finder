// UGC Studio · Costs. Data: GET /studio/costs (server/src/projects/dbt/nano_banana.ts costOverview).
// Image spend (Nano Banana 3, 1K) today / month / all time, per day, per slideshow, recent calls,
// plus Claude tokens since the server started. All numbers are estimates; Google billing is the truth.
(() => {
    const S = window.UgcStudio;
    if (!S) return;
    const { esc, k, icon } = S;
    const usd = (x, d = 2) => `$${(Number(x) || 0).toFixed(d)}`;
    let el = null;

    const nameOf = (itemId) => {
        const all = [...(S.state.top5s?.items || []), ...(S.state.top5?.items || [])];
        const it = all.find((x) => x.id === itemId);
        return it ? it.name : itemId;
    };
    const time = (iso) => {
        const d = new Date(iso); if (isNaN(d)) return esc(iso || '');
        const today = new Date().toISOString().slice(0, 10) === iso.slice(0, 10);
        return today ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : `${iso.slice(5, 10)} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    };

    // "3 h 12 min" / "14 min" since an ISO time.
    const age = (iso) => {
        const ms = Date.now() - Date.parse(iso); if (!isFinite(ms)) return '–';
        const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60);
        return h ? `${h} h ${m % 60} min` : `${m} min`;
    };
    const stateWord = (s) => (/RUNNING/.test(s || '') ? 'running' : /PENDING|QUEUED/.test(s || '') || !s ? 'pending' : String(s).replace(/^(JOB|BATCH)_STATE_/, '').toLowerCase());

    function pendingBlock(list) {
        if (!list.length) return '';
        return `<section class="us-co-block" aria-labelledby="us-co-pending">
            <div class="us-co-bh"><h3 id="us-co-pending">Pending batches</h3><span class="us-co-sub">half price, ready within 24 h, billed when done</span></div>
            ${table([['Slideshow'], ['Images', 1], ['Estimate', 1], ['State'], ['Age', 1]], list.map((b) => `<tr>
                <td>${esc(nameOf(b.itemId))}</td><td class="is-num us-num">${b.images ?? 0}</td><td class="is-num us-num">~${usd(b.estimateUsd, 3)}</td>
                <td><span class="us-co-state is-${esc(stateWord(b.state))}">${esc(stateWord(b.state))}</span></td><td class="is-num us-num">${esc(age(b.createdAt))}</td></tr>`))}
        </section>`;
    }

    function stat(label, value, sub) {
        return `<div class="us-co-stat"><span class="us-co-label">${label}</span><strong class="us-num">${value}</strong>${sub ? `<span class="us-co-sub us-num">${sub}</span>` : ''}</div>`;
    }

    // Bars per day, inline SVG. Width follows the number of days; labels for first, last and the max.
    function chart(byDay) {
        if (!byDay.length) return '';
        const W = 640, H = 168, top = 22, bottom = 22, left = 4, right = 4;
        const max = Math.max(...byDay.map((d) => d.usd), 0.0001);
        const slot = (W - left - right) / byDay.length, bw = Math.max(3, Math.min(28, slot * 0.66));
        const h = (v) => Math.max(v > 0 ? 2 : 0, ((H - top - bottom) * v) / max);
        const maxI = byDay.findIndex((d) => d.usd === max);
        const bars = byDay.map((d, i) => {
            const x = left + slot * i + (slot - bw) / 2, bh = h(d.usd), y = H - bottom - bh;
            return `<g><rect class="us-co-bar${d.failed ? ' has-fail' : ''}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2"><title>${esc(d.day)}: ${usd(d.usd, 3)} · ${d.images} image${d.images === 1 ? '' : 's'}${d.failed ? ` · ${d.failed} failed` : ''}</title></rect>
                ${i === maxI ? `<text class="us-co-val" x="${(x + bw / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle">${usd(d.usd)}</text>` : ''}</g>`;
        }).join('');
        const lab = (i, anchor) => `<text class="us-co-axis" x="${(left + slot * i + (anchor === 'start' ? (slot - bw) / 2 : anchor === 'end' ? (slot + bw) / 2 : slot / 2)).toFixed(1)}" y="${H - 5}" text-anchor="${anchor}">${esc(byDay[i].day.slice(5))}</text>`;
        return `<figure class="us-co-chart">
            <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Image spend per day, last ${byDay.length} days with spend. Highest ${usd(max)} on ${esc(byDay[maxI].day)}.">
                <line class="us-co-base" x1="0" x2="${W}" y1="${H - bottom}" y2="${H - bottom}"/>
                ${bars}
                ${lab(0, byDay.length === 1 ? 'middle' : 'start')}${byDay.length > 1 ? lab(byDay.length - 1, 'end') : ''}
            </svg>
        </figure>`;
    }

    const table = (head, rows, cls = '') => `<div class="us-co-tablewrap"><table class="us-co-table ${cls}">
        <thead><tr>${head.map(([h, num]) => `<th scope="col"${num ? ' class="is-num"' : ''}>${h}</th>`).join('')}</tr></thead>
        <tbody>${rows.join('')}</tbody></table></div>`;

    function claudeBlock(cl) {
        const rows = cl?.rows || [];
        const since = cl?.since ? `since ${time(cl.since)}` : 'since the server started';
        return `<section class="us-co-block" aria-labelledby="us-co-claude">
            <div class="us-co-bh"><h3 id="us-co-claude">Claude tokens</h3><span class="us-co-sub">${since}</span></div>
            ${rows.length ? table([['What'], ['Model'], ['Calls', 1], ['Input', 1], ['Output', 1]], rows.map((r) => `<tr>
                <td>${esc(r.label || '–')}</td><td class="us-co-model">${esc(r.model || '')}</td>
                <td class="is-num us-num">${esc(r.calls ?? 0)}</td><td class="is-num us-num" title="${esc(r.input ?? 0)}">${k(r.input || 0)}</td><td class="is-num us-num" title="${esc(r.output ?? 0)}">${k(r.output || 0)}</td>
            </tr>`)) : '<p class="us-muted">No Claude calls since the server started.</p>'}
        </section>`;
    }

    function view() {
        const c = S.state.costs, err = S.state.errors.costs, loading = S.state.loading.costs;
        const head = `<header class="us-co-head"><h2>Costs</h2><p>Nano Banana 3 slide images at 1K, plus Claude tokens.</p></header>`;
        if (!c) {
            if (err && !loading) {
                return `${head}<div class="us-empty is-error">${icon('x', 'us-empty-ico')}<h3>Could not load the costs</h3><p>${esc(err.message)}. Is the API on port 3001 running?</p>
                    <button type="button" class="us-btn us-btn-secondary" data-co-reload>${icon('refresh')}<span>Check again</span></button></div>`;
            }
            return `${head}<div class="us-co-stats" aria-busy="true">${[1, 2, 3].map(() => '<div class="us-co-stat"><span class="us-skel" style="width:60px;height:12px"></span><span class="us-skel" style="width:90px;height:34px"></span></div>').join('')}</div>`;
        }
        const t = c.today || {}, m = c.month || {}, a = c.all || {}, plan = c.plan || {}, pr = c.pricing || {};
        const per = Number(pr.perImage1K) || 0.0336;
        const planUsd = plan.monthlyUsd ?? (3 * 6 * 30 * per);
        const planBatchUsd = plan.monthlyBatchUsd ?? planUsd / 2;
        const pending = c.pendingBatches || [];
        const proj = Number(m.projectedUsd) || 0;
        const pctPlan = planUsd ? Math.round((proj / planUsd) * 100) : 0;
        const imgs = (x) => `${x.images || 0} image${x.images === 1 ? '' : 's'}${x.failed ? ` · ${x.failed} failed` : ''}`;
        const note = `<p class="us-co-note">${icon('coin')}<span>Estimates; Google billing is the truth. About ${usd(per, 4)} per 1K image plus text tokens (${esc(c.model || 'Nano Banana 3')}).</span></p>`;
        const planLine = `<p class="us-co-plan"><span>Plan: ${plan.postsPerDay ?? 3} slideshows × ${plan.imagesPerPost ?? 6} images a day ≈ <strong class="us-num">${usd(planUsd)}</strong>/month now, or ≈ <strong class="us-num">${usd(planBatchUsd)}</strong>/month with batch.</span>
            ${proj ? `<span class="us-co-plan-vs us-num${pctPlan > 100 ? ' is-over' : ''}">This month heads for ${usd(proj)}, ${pctPlan} % of plan.</span>` : ''}
            <span class="us-co-meter" aria-hidden="true"><span style="width:${Math.min(100, pctPlan)}%"></span></span></p>`;

        const nothing = !(a.images || a.failed) && !(c.recent || []).length && !pending.length;
        if (nothing) {
            return `${head}<div class="us-empty">${icon('image', 'us-empty-ico')}<h3>No images generated yet</h3>
                <p>Open a slideshow in Top 5 → Slideshows and use “Generate image” on a slide. Each image costs about ${usd(per)} and shows up here right away.</p>
                <button type="button" class="us-btn us-btn-secondary" data-co-slides>${icon('sparkle')}<span>Open the slideshows</span></button></div>
                ${planLine}${claudeBlock(c.claude)}${note}`;
        }

        const stats = `<div class="us-co-stats">
            ${stat('Today', usd(t.usd), imgs(t))}
            ${stat('This month', usd(m.usd), `projected ${usd(proj)} · ${imgs(m)}`)}
            ${stat('All time', usd(a.usd), imgs(a))}
        </div>`;
        const byDay = c.byDay || [];
        const days = `<section class="us-co-block" aria-labelledby="us-co-days"><div class="us-co-bh"><h3 id="us-co-days">Per day</h3><span class="us-co-sub us-num">last ${byDay.length} day${byDay.length === 1 ? '' : 's'} with calls</span></div>${chart(byDay)}</section>`;
        const items = (c.byItem || []);
        const byItem = `<section class="us-co-block" aria-labelledby="us-co-items"><div class="us-co-bh"><h3 id="us-co-items">Per slideshow</h3></div>
            ${items.length ? table([['Slideshow'], ['Images', 1], ['Failed', 1], ['Cost', 1]], items.map((r) => `<tr>
                <td>${esc(nameOf(r.itemId))}</td><td class="is-num us-num">${r.images || 0}</td><td class="is-num us-num${r.failed ? ' is-bad' : ''}">${r.failed || 0}</td><td class="is-num us-num">${usd(r.usd, 3)}</td></tr>`)) : '<p class="us-muted">Nothing yet.</p>'}
        </section>`;
        const rec = (c.recent || []);
        const recent = `<section class="us-co-block" aria-labelledby="us-co-recent"><div class="us-co-bh"><h3 id="us-co-recent">Recent calls</h3><span class="us-co-sub us-num">last ${rec.length}</span></div>
            ${table([['Time'], ['Slideshow'], ['Slide', 1], ['Cost', 1], ['Result']], rec.map((r) => `<tr>
                <td class="us-num">${time(r.at)}</td><td>${esc(nameOf(r.itemId))}${r.batch ? ' <span class="us-co-tag" title="Gemini Batch API, half price">batch</span>' : ''}</td><td class="is-num us-num">${r.slide ?? '–'}</td><td class="is-num us-num">${usd(r.costUsd, 3)}</td>
                <td>${r.ok ? `<span class="us-co-ok">${icon('check')}ok</span>` : `<span class="us-co-bad" title="${esc(r.error || '')}">${icon('x')}error</span>`}</td></tr>`))}
        </section>`;
        return `${head}${stats}${planLine}${pendingBlock(pending)}<div class="us-co-grid">${days}${byItem}</div>${recent}${claudeBlock(c.claude)}${note}`;
    }

    function render() { if (el) el.innerHTML = view(); }

    S.register('costs', {
        mount(node) {
            el = node; el.classList.add('us-costs');
            el.addEventListener('click', (e) => {
                if (e.target.closest('[data-co-reload]')) { S.refreshCosts(); render(); }
                if (e.target.closest('[data-co-slides]')) S.go('top5', { kind: 'slideshow' });
            });
            S.state.subscribe((kd) => { if (kd === 'costs' || kd === 'top5s') render(); });
            render();
        },
        onShow() { render(); S.refreshCosts(); },
    });
})();
