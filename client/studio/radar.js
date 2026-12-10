// UGC Studio · Radar: the old Formats tab (TikTok outlier-finder leaderboard, server GET /formats),
// moved here unchanged in behaviour: faceless/UGC switch, top 5 with filming guides, outlier cards, scan.
(() => {
    const S = window.UgcStudio;
    if (!S) return;
    const { esc, k, md, api, icon } = S;

    const VOICE_LABEL = { silent: 'no talking', borrowed: 'borrowed voice', talking: 'talks', unknown: 'voice?' };
    const VOICE_HINT = { silent: 'No speech in the video: text, music, face or hands only.', borrowed: 'Speech comes from someone else\'s sound (lip-sync, film audio). No speaking needed.', talking: 'Speech on the creator\'s own sound: talking to camera.' };
    const HINTS = {
        faceless: 'Every Monday small TikTok creators are scanned for posts far above their own normal views. Only formats we can build and that have room for the app get in. Test #1 first.',
        ugc: 'People on camera promoting or using an app, found by keyword search ("this app helped my anxiety"). Only formats you can film alone with your phone get in. Test #1 first.',
    };
    let list = 'ugc';
    let pollTimer = null;
    let els = null;

    const markup = () => `
        <section class="fm-panel us-radar-block">
            <div class="fm-head">
                <div>
                    <div class="fm-switch" role="tablist" aria-label="Leaderboard">
                        <button type="button" class="fm-switch-btn${list === 'faceless' ? ' is-active' : ''}" data-list="faceless" role="tab" aria-selected="${list === 'faceless'}">Faceless</button>
                        <button type="button" class="fm-switch-btn${list === 'ugc' ? ' is-active' : ''}" data-list="ugc" role="tab" aria-selected="${list === 'ugc'}">UGC: me on camera</button>
                    </div>
                    <h3 class="us-sec-title">Format leaderboard</h3>
                    <p class="section-hint" data-r="hint">${esc(HINTS[list])}</p>
                </div>
                <div class="fm-actions">
                    <button type="button" class="us-btn us-btn-secondary" data-r="scan">${icon('radar')}<span>Scan now (~90 credits)</span></button>
                    <p class="fm-status" data-r="status" aria-live="polite"></p>
                </div>
            </div>
            <ol class="fm-top5" data-r="top5" aria-label="Top 5 formats">${[1, 2, 3].map(() => '<li class="fm-row"><span class="us-skel" style="width:28px;height:28px"></span><div><span class="us-skel" style="width:60%;height:14px"></span><span class="us-skel" style="width:40%;height:10px;margin-top:8px"></span></div></li>').join('')}</ol>
            <p class="fm-note" data-r="dropped" hidden></p>
            <p class="fm-note" data-r="caveat" hidden></p>
        </section>
        <section class="fm-panel us-radar-block">
            <h3 class="us-sec-title" data-r="runTitle">Latest scan</h3>
            <div class="fm-outliers" data-r="outliers"></div>
        </section>`;

    function renderTop5(data) {
        if (!data.top5?.length) {
            els.top5.innerHTML = '<li class="fm-empty">No ranking yet. Run a scan, then the Monday task fills TOP5.md.</li>';
        } else {
            els.top5.innerHTML = data.top5.map((r) => {
                const [tag, ...rest] = String(r.status || 'open').split(':');
                const plan = rest.join(':').replace(/^\s*our version\s*=\s*/i, '').trim();
                const go = /to test|testing/i.test(tag);
                return `<li class="fm-row${r.rank === 1 ? ' is-first' : ''}">
                    <span class="fm-rank">${r.rank}</span>
                    <div>
                        <p class="fm-format">${esc(r.format)}</p>
                        <p class="fm-meta">${list === 'ugc' ? 'Proof' : 'Fit'} ${esc(r.fit)}/5, share ${esc(r.shareRate)} %, ${esc(r.ratio)}${/followers/.test(r.ratio) ? '' : ' median'}${r.url ? `, <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.creator)}</a>` : ''}</p>
                        ${plan ? `<p class="fm-plan"><strong>Our version:</strong> ${esc(plan)}</p>` : ''}
                        ${data.guides?.[r.rank] ? `<details class="fm-guide"><summary>How to film it</summary><div class="fm-guide-body">${md(data.guides[r.rank])}</div></details>` : ''}
                    </div>
                    <div class="fm-side">
                        ${r.score ? `<span class="fm-score">${r.score}<small>/15</small></span>` : ''}
                        <span class="fm-tag${go ? ' is-go' : ''}">${esc(tag.trim())}</span>
                    </div>
                </li>`;
            }).join('');
            if (data.guides?.rules) els.top5.insertAdjacentHTML('afterbegin', `<li class="fm-rules"><details class="fm-guide"><summary>Rules for every UGC video</summary><div class="fm-guide-body">${md(data.guides.rules)}</div></details></li>`);
        }
        els.dropped.hidden = !data.dropped;
        els.dropped.textContent = data.dropped ? `Dropped: ${data.dropped}` : '';
        els.caveat.hidden = !data.caveat;
        els.caveat.textContent = data.caveat ? `Note: ${data.caveat}` : '';
    }

    function renderOutliers(data) {
        const outs = data.outliers || [];
        els.runTitle.textContent = data.lastRun ? `Latest scan ${data.lastRun}: ${outs.length} outliers, ${data.poolSize} creators in the pool` : 'No scan yet';
        if (!outs.length) {
            els.outliers.innerHTML = `<p class="fm-empty">${data.lastRun ? 'No post beat its creator by 5x this time.' : 'Press "Scan now" or wait for Monday.'}</p>`;
            return;
        }
        els.outliers.innerHTML = outs.map((o) => `<a class="fm-out" href="${esc(o.url)}" target="_blank" rel="noopener">
            <span class="fm-out-top"><span class="fm-out-ratio">${o.ratio}x ${o.median == null ? 'followers' : 'median'}</span><span class="fm-out-badges">${o.voice ? `<span class="fm-voice is-${esc(o.voice)}" title="${esc(VOICE_HINT[o.voice] || '')}">${esc(VOICE_LABEL[o.voice] || o.voice)}</span>` : ''}${o.isNew ? '<span class="fm-out-new">NEW</span>' : ''}</span></span>
            <p class="fm-out-desc">${esc(o.desc || '(no caption)')}</p>
            <p class="fm-out-stats">@${esc(o.handle)}, ${k(o.plays)} plays, ${k(o.followers)} followers, share ${o.shareRate} %, ${o.photo ? `photo ${o.slides}` : 'video'}, ${esc(o.created)}</p>
        </a>`).join('');
    }

    function renderScan(scan) {
        els.scan.disabled = !!scan.running;
        els.status.classList.toggle('is-error', !!scan.error);
        if (scan.running) els.status.textContent = 'Scanning, about 1 to 2 minutes…';
        else if (scan.error) els.status.textContent = `Scan failed: ${scan.error}`;
        else if (scan.log) els.status.textContent = scan.log.split('\n').pop();
        else els.status.textContent = '';
    }

    async function load() {
        try {
            const data = await api(`/formats?list=${list}`);
            renderTop5(data);
            renderOutliers(data);
            renderScan(data.scan || {});
            clearTimeout(pollTimer); pollTimer = null;
            if (data.scan?.running) pollTimer = setTimeout(load, 4000);
        } catch (err) {
            els.top5.innerHTML = `<li class="fm-empty">Could not load: ${esc(err.message)}. Is the server on port 3001 running?</li>`;
        }
    }

    S.register('radar', {
        mount(el) {
            el.classList.add('us-radar');
            el.innerHTML = markup();
            els = {};
            el.querySelectorAll('[data-r]').forEach((n) => { els[n.dataset.r] = n; });
            els.scan.addEventListener('click', async () => {
                if (!confirm('Run the outlier scan now? It uses about 90 ScrapeCreators credits.')) return;
                els.scan.disabled = true;
                try { await api(`/formats/scan?list=${list}`, { method: 'POST' }); } catch (err) { els.status.textContent = err.message; }
                load();
            });
            el.querySelectorAll('.fm-switch-btn').forEach((btn) => btn.addEventListener('click', () => {
                list = btn.dataset.list;
                el.querySelectorAll('.fm-switch-btn').forEach((b) => { b.classList.toggle('is-active', b === btn); b.setAttribute('aria-selected', String(b === btn)); });
                els.hint.textContent = HINTS[list];
                load();
            }));
            // First load happens in onShow, which the shell calls right after mount.
        },
        onShow() { if (els && !pollTimer) load(); },
    });
})();
