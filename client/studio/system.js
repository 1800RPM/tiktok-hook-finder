// Studio slideshow system (research/tiktok/ugc_image_framework/STUDIO_SYSTEM_SPEC.md). Rendered by top5.js in the
// Slideshows view: ideas (5-10 cards "Fits X · our score · Clone now"), ready-to-post clones with calendar,
// results per account, account settings. Server: GET/POST /studio/system/* (studio_system.ts).
(() => {
    const S = window.UgcStudio;
    if (!S) return;
    const { esc, k, icon, mediaUrl, api } = S;
    const media = (p) => (p ? mediaUrl(p) : '');
    const BAND = { above: 'Above your usual', usual: 'About your usual', below: 'Below your usual' };
    const STATUS = { ready: 'Ready', review: 'Needs review', scheduled: 'Scheduled', processing: 'Sending', in_inbox: 'In TikTok inbox', live: 'Live', failed: 'Failed', draft: 'In TikTok inbox' };

    let root = null, st = null, err = null, loading = false;
    const pending = {};         // key -> text while this browser waits for a short request
    let busy = {};              // pending + jobs the server reports as running (recomputed in draw)
    const watching = {};        // job key -> { since, done(result) } for background jobs started here
    let pollTimer = null;
    let view = 'ideas';         // ideas | library | review | ready | results | accounts
    let lib = null, libErr = null, libShown = 24;
    const libF = { scope: 'niche', topic: '', hook: '', sort: 'fit' };
    let openClone = null;       // clone id shown in detail
    let openReview = null;      // clone id shown side by side with its original
    let pubAccounts = null;     // AdaptlyPost accounts for the picker

    const accById = (id) => (st?.accounts || []).find((a) => a.id === id) || { id, name: id, color: '#888' };
    const chip = (id) => { const a = accById(id); return `<span class="us-sy-acc" style="--acc:${esc(a.color || '#888')}">${esc(a.name)}</span>`; };
    const goalOf = (i) => ((i.lift?.saves || 0) > (i.lift?.shares || 0) ? 'saves' : 'shares');

    async function load() {
        loading = true; draw();
        try { st = await api('/studio/system/state'); if (!Object.keys(watching).length) err = null; } catch (e) { err = e.message; }
        loading = false; draw();
        if (Object.keys(st?.running || {}).length && !pollTimer) pollTimer = setTimeout(() => load().then(poll), 4000);
    }
    async function run(key, label, fn) {
        if (busy[key]) return;
        pending[key] = label; err = null; draw();
        try { await fn(); } catch (e) { err = e.message || 'Failed'; }
        delete pending[key];
        await load();
    }
    // Long jobs (scout, clone, results) run on the server in the background: start, then poll /state every 4 s.
    function job(key, label, route, body, done) {
        if (busy[key]) return;
        watching[key] = { since: new Date().toISOString(), done };
        run(key, label, () => api(route, { method: 'POST', body: body || {} })).then(poll);
    }
    function poll() {
        clearTimeout(pollTimer); pollTimer = null;
        if (!st) return;
        for (const [key, w] of Object.entries(watching)) {
            if (st.running?.[key]) continue;
            const f = st.finished?.[key];
            if (!f || f.at < w.since) continue;
            delete watching[key];
            if (f.ok) Promise.resolve(w.done?.(f.result)).then(draw); else { err = f.error; draw(); }
        }
        if (Object.keys(st.running || {}).length || Object.keys(watching).length) pollTimer = setTimeout(() => load().then(poll), 4000);
    }

    // ---------- pieces ----------
    function topBar() {
        const s = st.spend || {}, set = st.settings || {};
        const alerts = Object.entries(st.health || {}).filter(([, h]) => h.alert);
        const nRev = reviewIds().length;
        const tabs = [['ideas', `Ideas · ${st.ideas.length}`], ['library', `Library${lib ? ` · ${lib.posts.length}` : ''}`], ['review', `Needs review · ${nRev}`], ['ready', `Ready to post · ${st.clones.filter((c) => !c.rejected && !isLive(c.id)).length}`], ['results', 'Results'], ['accounts', 'Accounts']];
        return `<div class="us-sy-top">
            <div class="us-seg" role="tablist" aria-label="Slideshow system">${tabs.map(([v, l]) => `<button type="button" class="us-seg-btn${view === v ? ' is-on' : ''}" role="tab" aria-selected="${view === v}" data-sy-view="${v}">${esc(l)}</button>`).join('')}</div>
            <p class="us-sy-spend us-num" title="Monthly cap, set under Accounts">$${(s.usd || 0).toFixed(2)} of $${set.monthlyUsd} · ${s.credits || 0} of ${set.monthlyCredits} credits this month</p>
        </div>
        ${alerts.map(([id, h]) => `<p class="us-ss-err" role="alert">${icon('x')}<span><strong>${esc(accById(id).name)}:</strong> ${esc(h.alert)}</span></p>`).join('')}
        ${err ? `<p class="us-ss-err" role="alert">${icon('x')}<span>${esc(err)}</span></p>` : ''}`;
    }
    const isLive = (id) => (st.queue || []).some((q) => q.itemId === id && q.status === 'live');

    function ideasView() {
        const scan = st.jobs?.scout ? `Last scan ${new Date(st.jobs.scout).toLocaleDateString()}` : 'No scan yet';
        const cards = st.ideas.map((i) => {
            const g = goalOf(i), rel = i.fit?.relative?.[g], lift = i.lift?.[g];
            const b = busy[`clone-${i.id}`];
            return `<li class="us-sy-card">
                <a class="us-sy-cover" href="${esc(i.url)}" target="_blank" rel="noopener" aria-label="Open the original on TikTok">${i.cover ? `<img src="${esc(media(i.cover))}" alt="" loading="lazy">` : ''}<span class="us-sy-stat us-num">${k(i.plays)} plays${lift ? ` · ${lift.toFixed(1)}× ${g}` : ''}</span></a>
                <div class="us-sy-body">
                    <p class="us-sy-fit">This fits ${chip(i.fit?.account)}</p>
                    <p class="us-sy-score is-${esc(rel?.band || 'usual')}">Our score: <strong>${esc(BAND[rel?.band] || 'not rated')}</strong>${rel ? ` <span class="us-num">(${g} ${rel.score})</span>` : ''}</p>
                    <p class="us-sy-hook">“${esc(i.fit?.ourHook || '')}”</p>
                    <p class="us-sy-why">${esc(i.fit?.originalFormat || '')} · from @${esc(i.handle)}</p>
                    ${i.fit?.cloneMode === 'clone' && i.fit.modeWhy ? `<p class="us-sy-mode"><strong>Copy 1:1</strong> <span>${esc(i.fit.modeWhy)}</span></p>` : ''}
                    ${i.boost?.why?.length ? `<p class="us-sy-boost${i.boost.pts < 0 ? ' is-down' : ''}">${icon(i.boost.pts < 0 ? 'x' : 'sparkle')}<span>${esc(i.boost.why.join(' · '))}</span></p>` : ''}
                    <div class="us-sy-actions">
                        <button type="button" class="us-btn us-btn-primary" data-sy-clone="${esc(i.id)}"${b ? ' disabled' : ''}>${icon(b ? 'refresh' : 'sparkle')}<span>${b ? esc(b) : 'Clone now · <span class="us-num">~$0.50</span>'}</span></button>
                        <select class="us-input us-sy-pick" data-sy-acc="${esc(i.id)}" aria-label="Account for this clone">${st.accounts.map((a) => `<option value="${esc(a.id)}"${a.id === i.fit?.account ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
                        <button type="button" class="us-btn" data-sy-skip="${esc(i.id)}">Skip</button>
                    </div>
                </div>
            </li>`;
        }).join('');
        const sb = busy.scout, lb = busy.link;
        return `<header class="us-sy-head"><h3>Slideshows worth cloning</h3><p>Posts that beat their own account's usual by 3× or more. ${esc(scan)}; the server laptop scans every ${st.settings.scoutEveryDays} days.</p></header>
            <div class="us-sy-find">
                <button type="button" class="us-btn" data-sy-scout${sb ? ' disabled' : ''}>${icon('refresh')}<span>${sb ? esc(sb) : 'Find new now · <span class="us-num">free + ~15 credits</span>'}</span></button>
                <form class="us-sy-link" data-sy-link><input class="us-input" type="url" name="url" placeholder="Or paste a TikTok slideshow link" required${lb ? ' disabled' : ''}><button class="us-btn" type="submit"${lb ? ' disabled' : ''}>${lb ? esc(lb) : 'Check it'}</button></form>
            </div>
            ${cards ? `<ul class="us-sy-grid">${cards}</ul>` : `<div class="us-empty"><h3>No ideas yet</h3><p>Press “Find new now” or paste a link.</p></div>`}`;
    }

    function readyView() {
        if (openReview) return reviewDetail(openReview);
        if (openClone) return cloneDetail(openClone);
        const q = Object.fromEntries((st.queue || []).map((x) => [x.itemId, x]));
        const rows = st.clones.filter((c) => !c.rejected).reverse().map((c) => {
            const e = q[c.id] || {};
            const when = e.scheduledAt ? new Date(e.scheduledAt).toLocaleString([], { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
            return `<li><button type="button" class="us-sy-row" data-sy-open="${esc(c.id)}">
                <span class="us-sy-thumb">${c.cover ? `<img src="${esc(media(c.cover))}" alt="" loading="lazy">` : ''}</span>
                <span class="us-sy-rbody"><span class="us-sy-hook">${esc(c.hook || '')}</span>
                <span class="us-sy-why">${chip(c.account)} · ${esc(STATUS[e.status] || 'Ready')}${when ? ` · ${esc(when)}` : ''}${c.missing ? ` · <span class="us-sy-warn">${c.missing} slide${c.missing > 1 ? 's' : ''} missing</span>` : ''}${c.qa?.bad ? ` · <span class="us-sy-bad">check ${c.qa.bad} slide${c.qa.bad > 1 ? 's' : ''}</span>` : ''}${c.match && !c.match.pass ? ` · <span class="us-sy-bad">match ${c.match.overall}/10</span>` : ''}${c.lane ? ` · ${esc(c.lane)}` : ''}</span></span>
                ${icon('chevron', 'us-t5-go')}
            </button></li>`;
        }).join('');
        return `<header class="us-sy-head"><h3>Ready to post</h3><p>Clones with finished slides. Schedule sends them to the account's TikTok inbox at its next free slot.</p></header>
            ${calendar()}
            ${rows ? `<ul class="us-sy-list">${rows}</ul>` : `<div class="us-empty"><h3>Nothing cloned yet</h3><p>Clone an idea first.</p></div>`}`;
    }

    // Next 7 days, per account: booked slots and how many ideas sit in each lane (80/20 proven vs experiment).
    function calendar() {
        const tz = st.settings.timezone;
        const days = Array.from({ length: 7 }, (_, i) => new Date(Date.now() + i * 86400000).toLocaleDateString('en-CA', { timeZone: tz }));
        const booked = (st.queue || []).filter((x) => x.scheduledAt);
        const lanes = st.clones.reduce((m, c) => { m[c.lane || 'experiment'] = (m[c.lane || 'experiment'] || 0) + 1; return m; }, {});
        const total = (lanes.proven || 0) + (lanes.experiment || 0);
        return `<div class="us-sy-cal" role="table" aria-label="Next 7 days">
            <div class="us-sy-cal-row is-head" role="row"><span role="columnheader"></span>${days.map((d) => `<span role="columnheader">${esc(new Date(d + 'T12:00').toLocaleDateString([], { weekday: 'short', day: 'numeric' }))}</span>`).join('')}</div>
            ${st.accounts.map((a) => `<div class="us-sy-cal-row" role="row"><span role="rowheader">${chip(a.id)}</span>${days.map((d) => {
                const n = booked.filter((x) => x.account === a.id && new Date(x.scheduledAt).toLocaleDateString('en-CA', { timeZone: tz }) === d).length;
                const want = a.postsPerDay || 0;
                return `<span role="cell" class="us-sy-cal-cell${n >= want && want ? ' is-full' : n ? ' is-part' : ''}"><span class="us-num">${n}/${want}</span></span>`;
            }).join('')}</div>`).join('')}
            <p class="us-sy-why">Times in ${esc(tz)} (US peak). Mix: ${total ? Math.round(((lanes.proven || 0) / total) * 100) : 0}% proven, aim for 80%.</p>
        </div>`;
    }

    // Slide check: Sonnet compares each slide with the original; bad slides were already re-made once.
    const QA_LABEL = { leftover_text: 'original text left', brand_or_mascot: 'brand or mascot left', change_missing: 'change missing', face_drift: 'face looks off', faint_text: 'text hard to read', wrong_text: 'wrong text', artifact: 'AI error' };
    const qaOf = (it, n) => (it.finished?.qa?.slides || []).find((x) => x.n === n);
    const qaClass = (it, n) => { const v = qaOf(it, n)?.verdict; return v === 'bad' ? 'is-qa-bad' : v === 'warn' ? 'is-qa-warn' : ''; };
    function slideCheck(id, it) {
        const qa = it.finished?.qa, running = busy[`qa-${id}`];
        const btn = (label) => `<button type="button" class="us-btn" data-sy-qa="${esc(id)}"${running ? ' disabled' : ''}>${icon('refresh')}<span>${running ? esc(running) : label}</span></button>`;
        if (!qa) return `<section class="us-sy-qa"><h4>Slide check</h4><p class="us-sy-why">Not checked yet. Compares every slide with the original and re-makes bad ones once.</p>${btn('Check slides · <span class="us-num">~$0.05</span>')}</section>`;
        const flagged = qa.slides.filter((x) => x.verdict !== 'ok' || x.remade);
        const head = qa.bad ? `<span class="us-sy-bad">${qa.bad} slide${qa.bad > 1 ? 's' : ''} to fix by hand</span>` : qa.warn ? `<span class="us-sy-warn">${qa.warn} small issue${qa.warn > 1 ? 's' : ''}</span>` : '<span class="us-sy-good">All slides pass</span>';
        return `<section class="us-sy-qa"><h4>Slide check <span class="us-sy-why">${head}</span></h4>
            ${flagged.length ? `<ul class="us-sy-qalist">${flagged.map((x) => `<li class="is-${esc(x.verdict)}"><span class="us-num">${x.n}</span><span>${x.issues.length ? x.issues.map((i) => `<strong>${esc(QA_LABEL[i.kind] || i.kind)}:</strong> ${esc(i.note)}`).join('<br>') : 'Passes now.'}${x.remade ? `<em> Re-made once${x.before?.length ? ` (was: ${esc(x.before.map((i) => QA_LABEL[i.kind] || i.kind).join(', '))})` : ''}.</em>` : ''}${x.remakeError ? ` <span class="us-sy-warn">${esc(x.remakeError)}</span>` : ''}</span></li>`).join('')}</ul>` : ''}
            ${matchLine(it.finished?.match)}
            <p class="us-sy-why us-num">Checked ${esc(new Date(qa.at).toLocaleString())} · $${Number((qa.costUsd || 0) + (it.finished?.match?.costUsd || 0)).toFixed(2)}</p>
            ${btn('Check again · <span class="us-num">~$0.05</span>')}</section>`;
    }

    // Check 3: how closely the whole clone copies the original, 0-10 (pass at 6, see FRAMEWORK P10).
    function matchLine(m) {
        if (!m?.similarity) return '';
        const sm = m.similarity, low = m.lowSlides || [];
        return `<p class="us-sy-match ${m.pass ? 'is-pass' : 'is-fail'}"><strong class="us-num">Match ${sm.overall}/10</strong>
            <span>${m.pass ? 'Looks like the original' : low.length && sm.overall >= 6 ? `Slide${low.length > 1 ? 's' : ''} ${low.join(', ')} drift from the original` : 'Not recognisable as the original'} · <span class="us-num">layout ${sm.layout} · text ${sm.text} · subject ${sm.subject} · look ${sm.look}</span>${sm.why ? ` · ${esc(sm.why)}` : ''}</span></p>`;
    }

    // 5 Hook Lab versions of the copied post's hook; picking one re-draws slide 1.
    function hookPicker(id, it) {
        const h = it.hooks || {}, getting = busy[`hooks-${id}`], putting = busy[`hook-${id}`];
        const now = it.recipe?.slides?.[0]?.text || '';
        const same = (t) => t.replace(/\s+/g, ' ').trim() === now.replace(/\s+/g, ' ').trim();
        const txt = (o) => `${o.hook}${o.bracket ? `\n(${o.bracket})` : ''}`;
        if (!h.options?.length) return `<section class="us-sy-hooks"><h4>Hook</h4>
            ${h.error ? `<p class="us-sy-warn">${esc(h.error)}</p>` : '<p class="us-sy-why">No hook options for this clone yet.</p>'}
            <button type="button" class="us-btn" data-sy-hooks="${esc(id)}"${getting ? ' disabled' : ''}>${icon('sparkle')}<span>${getting ? esc(getting) : 'Write 5 hooks · <span class="us-num">~$0.08</span>'}</span></button></section>`;
        const row = (t, i, meta) => `<li><button type="button" class="us-sy-hook${same(t) ? ' is-on' : ''}" data-sy-hook="${esc(id)}" data-i="${i}"${putting ? ' disabled' : ''} aria-pressed="${same(t)}">
            <span class="us-sy-hook-t">${esc(t).replace(/\n/g, '<br>')}</span><span class="us-sy-hook-m">${meta}</span></button></li>`;
        const meta = (o) => [o.band ? `<span class="us-sy-score is-${esc(o.band)}">${esc(BAND[o.band] || o.band)}</span>` : '', o.placement === 'faithful' ? 'faithful copy' : 'freer', o.flags?.length ? `<span class="us-sy-warn">${esc(o.flags[0])}</span>` : ''].filter(Boolean).join(' · ');
        return `<section class="us-sy-hooks"><h4>Hook <span class="us-sy-why">${putting ? esc(putting) : 'tap one to put it on slide 1'}</span></h4>
            ${h.original?.hook ? `<p class="us-sy-why">Original: “${esc(h.original.hook)}${h.original.bracket ? ` (${esc(h.original.bracket)})` : ''}”</p>` : ''}
            <ol class="us-sy-hooklist">${h.options.map((o, i) => row(txt(o), i, meta(o))).join('')}${h.current ? row(h.current, -1, 'the clone\'s own hook') : ''}</ol></section>`;
    }

    function cloneDetail(id) {
        const c = st.clones.find((x) => x.id === id);
        const it = (S.state.top5s?.items || []).find((x) => x.id === id);
        if (!c || !it) return `<button type="button" class="us-link" data-sy-back>${icon('back')} Back</button><p>Loading…</p>`;
        const e = (st.queue || []).find((x) => x.itemId === id) || {};
        const slides = (it.finished?.slides || []).slice().sort((a, b) => a.n - b.n);
        const caption = `${it.recipe?.caption || ''} ${(it.recipe?.hashtags || []).join(' ')}`.trim();
        const sounds = it.recipe?.sounds || [];
        const g = it.gate || {}, rel = g.relative?.[it.goal];
        const sch = busy[`sch-${id}`], rm = busy[`rm-${id}`], more = busy[`more-${id}`];
        const acc = accById(c.account);
        return `<button type="button" class="us-link" data-sy-back>${icon('back')} All clones</button>
            <header class="us-sy-head"><h3>${esc(it.recipe?.slides?.[0]?.text || it.name)}</h3>
                <p>${chip(c.account)} · Our score: <strong class="us-sy-score is-${esc(g.band || 'usual')}">${esc(BAND[g.band] || '–')}</strong>${rel ? ` <span class="us-num">(${esc(it.goal)} ${rel.score})</span>` : ''} · ${esc(STATUS[e.status] || 'Ready')}${e.scheduledAt ? ` ${esc(new Date(e.scheduledAt).toLocaleString())}` : ''}${e.error ? ` · <span class="us-sy-warn">${esc(e.error)}</span>` : ''}</p></header>
            <ol class="us-sy-strip">${slides.map((s) => `<li class="${qaClass(it, s.n)}">${s.file ? `<a href="${esc(media(s.file))}" target="_blank" rel="noopener"><img src="${esc(media(s.file))}&amp;t=${esc(it.finished.at)}" alt="Slide ${s.n}" loading="lazy"></a>` : `<span class="us-sy-miss">${esc(s.error || 'No image')}</span>`}<span class="us-num">${s.n}</span></li>`).join('')}</ol>
            ${slideCheck(id, it)}
            ${hookPicker(id, it)}
            <div class="us-sy-two">
                <section><h4>Caption</h4><p class="us-sy-cap">${esc(caption)}</p><button type="button" class="us-btn" data-sy-copy="${esc(caption)}">${icon('copy')}<span>Copy</span></button></section>
                <section><h4>Sound</h4>${sounds.length ? `<ol class="us-sy-sounds">${sounds.map((x, i) => `<li>${i === 0 ? '<strong>' : ''}${esc(x.title)} – ${esc(x.artist)}${i === 0 ? '</strong> (goes in the caption)' : ''}</li>`).join('')}</ol>` : '<p>No sound picked.</p>'}
                    <p class="us-sy-why">TikTok's API cannot attach a sound to photo posts. Before you publish the draft: Add sound → search the first title.</p></section>
            </div>
            <div class="us-sy-actions">
                ${e.status === 'review' ? `<button type="button" class="us-btn us-btn-primary" data-sy-review="${esc(id)}">${icon('image')}<span>Review side by side</span></button>`
                    : e.status && e.status !== 'ready' ? `<button type="button" class="us-btn" data-sy-unsch="${esc(id)}">Remove from queue</button>`
                    : `<button type="button" class="us-btn us-btn-primary" data-sy-sch="${esc(id)}"${sch || c.missing || !acc.adaptlyAccountId ? ' disabled' : ''}>${icon('arrow')}<span>${sch ? esc(sch) : acc.adaptlyAccountId ? 'Schedule · next free slot' : `Link ${esc(acc.name)} under Accounts first`}</span></button>`}
                ${c.missing ? `<button type="button" class="us-btn" data-sy-remake="${esc(id)}"${rm ? ' disabled' : ''}>${icon('refresh')}<span>${rm ? esc(rm) : `Re-make ${c.missing} missing`}</span></button>` : ''}
                <button type="button" class="us-btn" data-sy-more="${esc(id)}"${more ? ' disabled' : ''}>${icon('plus')}<span>${more ? esc(more) : 'Make another like this · <span class="us-num">~$0.50</span>'}</span></button>
                ${e.status !== 'review' && c.orig?.length ? `<button type="button" class="us-link" data-sy-review="${esc(id)}">Compare with original</button>` : ''}
            </div>
            <details class="us-sy-more"><summary>More details</summary><p>The full recipe: analysis, hook options, scorer, compare, posted link.</p><button type="button" class="us-btn" data-sy-recipe="${esc(id)}">Open full recipe</button></details>`;
    }

    // ---------- needs review: original and ours side by side, every check with its reasons, one decision ----------
    const qOf = (id) => (st.queue || []).find((x) => x.itemId === id) || {};
    const reviewIds = () => st.clones.filter((c) => !c.rejected && qOf(c.id).status === 'review').map((c) => c.id);
    const CONTENT_DIMS = [['mechanism', 'why it works'], ['specific', 'specific'], ['truth', 'true to BPD'], ['payoff', 'payoff'], ['voice', 'voice'], ['appFit', 'app fit']];
    const VERDICT = { ok: 'Slide check passes', warn: 'Small issue', bad: 'Bad slide' };

    function reviewView() {
        if (openReview) return reviewDetail(openReview);
        const row = (c) => {
            const e = qOf(c.id);
            return `<li><button type="button" class="us-sy-row" data-sy-review="${esc(c.id)}">
                <span class="us-sy-thumb">${c.orig?.[0] ? `<img src="${esc(media(c.orig[0]))}" alt="" loading="lazy">` : ''}</span>
                <span class="us-sy-thumb">${c.cover ? `<img src="${esc(media(c.cover))}" alt="" loading="lazy">` : ''}</span>
                <span class="us-sy-rbody"><span class="us-sy-hook">${esc(c.hook || '')}</span>
                <span class="us-sy-why">${chip(c.account)}${e.reviewWhy ? ` · <span class="us-sy-bad">${esc(e.reviewWhy)}</span>` : ' · passed all checks'}</span></span>
                ${icon('chevron', 'us-t5-go')}
            </button></li>`;
        };
        const rev = reviewIds().map((id) => st.clones.find((c) => c.id === id)).reverse();
        const ready = st.clones.filter((c) => !c.rejected && qOf(c.id).status === 'ready').reverse();
        return `<header class="us-sy-head"><h3>Needs review</h3><p>Clones the machine was not sure about: a bad slide or a weak match with the original. Look at each next to the original, then approve, re-make or reject.</p></header>
            ${rev.length ? `<ul class="us-sy-list">${rev.map(row).join('')}</ul>` : `<div class="us-empty"><h3>Nothing to review</h3><p>Every finished clone passed its checks.</p></div>`}
            ${ready.length ? `<details class="us-sy-more"><summary>Passed all checks · ${ready.length}</summary><p>Already ready. Open one to compare it with the original anyway.</p><ul class="us-sy-list">${ready.map(row).join('')}</ul></details>` : ''}`;
    }

    function reviewDetail(id) {
        const c = st.clones.find((x) => x.id === id);
        const it = (S.state.top5s?.items || []).find((x) => x.id === id);
        const back = `<button type="button" class="us-link" data-sy-back>${icon('back')} ${view === 'review' ? 'Needs review' : 'All clones'}</button>`;
        if (!c || !it) return `${back}<p class="us-sy-why">Loading…</p>`;
        const e = qOf(id), fin = it.finished || {}, qa = fin.qa, m = fin.match, sm = m?.similarity, ct = it.content;
        const g = it.gate || {}, rel = g.relative?.[it.goal];
        const recipe = it.recipe?.slides || [];
        const ours = (fin.slides || []).slice().sort((a, b) => a.n - b.n);
        const canAct = !e.status || ['ready', 'review'].includes(e.status);
        const ap = busy[`ap-${id}`], rj = busy[`rj-${id}`], fx = busy[`qa-${id}`];
        const bad = qa?.slides?.filter((x) => x.verdict === 'bad').length || 0;

        const tile = (label, value, ok, sub) => `<li class="us-sy-rv-tile ${ok == null ? '' : ok ? 'is-pass' : 'is-fail'}"><span class="us-sy-why">${label}</span><strong class="us-num">${value}</strong><span class="us-sy-why">${sub}</span></li>`;
        const sum = `<ul class="us-sy-rv-sum" aria-label="Check results">
            ${tile('Copy check', ct ? `${ct.overall}/10` : '–', ct ? !!ct.pass : null, ct ? (ct.pass ? 'passes' : 'fails') : 'not run')}
            ${tile('Slide check', qa ? (qa.bad ? `${qa.bad} bad` : qa.warn ? `${qa.warn} warn` : 'all ok') : '–', qa ? !qa.bad : null, qa ? `${qa.slides.length} slides checked` : 'not run')}
            ${tile('Match', sm ? `${sm.overall}/10` : '–', m ? !!m.pass : null, m ? (m.pass ? 'looks like the original' : m.lowSlides?.length ? `slide ${m.lowSlides.join(', ')} below 5` : 'below 6') : 'not run')}
            ${tile('Our score', esc(BAND[g.band] || '–'), g.band ? g.band !== 'below' : null, rel ? `${esc(it.goal)} ${rel.score}` : 'no gate')}
        </ul>`;

        const pairs = ours.map((s) => {
            const r = recipe.find((x) => x.n === s.n) || {};
            const src = c.orig?.[(r.src || s.n) - 1];
            const q = qaOf(it, s.n), ms = sm?.slides?.find((x) => x.n === s.n), fix = (ct?.fixes || []).find((x) => x.n === s.n);
            const isApp = r.app || r.kind === 'app';
            const where = isApp ? 'app slide' : r.textInImage ? 'written in the picture' : 'text overlay';
            return `<li class="us-sy-rv-pair${q?.verdict === 'bad' ? ' is-bad' : q?.verdict === 'warn' ? ' is-warn' : ''}">
                <div class="us-sy-rv-imgs">
                    <figure>${src ? `<a href="${esc(media(src))}" target="_blank" rel="noopener"><img src="${esc(media(src))}" alt="Original slide ${r.src || s.n}" loading="lazy"></a>` : '<span class="us-sy-miss">Original missing</span>'}<figcaption>Original ${r.src || s.n}</figcaption></figure>
                    <figure>${s.file ? `<a href="${esc(media(s.file))}" target="_blank" rel="noopener"><img src="${esc(media(s.file))}&amp;t=${esc(fin.at || '')}" alt="Our slide ${s.n}" loading="lazy"></a>` : `<span class="us-sy-miss">${esc(s.error || 'No image')}</span>`}<figcaption>Ours ${s.n}</figcaption></figure>
                </div>
                <div class="us-sy-rv-notes">
                    <p class="us-sy-rv-n"><span class="us-num">Slide ${s.n}</span> <span class="us-sy-why">${where}</span></p>
                    ${r.text ? `<p class="us-sy-rv-text">${esc(r.text)}</p>` : '<p class="us-sy-why">No text on this slide.</p>'}
                    ${r.origText ? `<p class="us-sy-why">Original said: “${esc(r.origText.replace(/\s*\n\s*/g, ' / '))}”</p>` : ''}
                    <ul class="us-sy-qalist">
                        ${q ? `<li class="is-${esc(q.verdict)}"><span><strong>${esc(VERDICT[q.verdict] || q.verdict)}</strong>${q.issues.length ? `<br>${q.issues.map((i) => `<strong>${esc(QA_LABEL[i.kind] || i.kind)}:</strong> ${esc(i.note)}`).join('<br>')}` : ''}${q.remade ? `<em> Re-made once${q.before?.length ? ` (was: ${esc(q.before.map((i) => QA_LABEL[i.kind] || i.kind).join(', '))})` : ''}.</em>` : ''}${q.remakeError ? ` <span class="us-sy-warn">${esc(q.remakeError)}</span>` : ''}</span></li>` : ''}
                        ${ms ? `<li class="${ms.score < 5 ? 'is-bad' : ms.score < 7 ? 'is-warn' : 'is-ok'}"><span><strong class="us-num">Match ${ms.score}/10</strong> ${esc(ms.why)}</span></li>` : ''}
                        ${fix ? `<li class="is-warn"><span><strong>Copy fix <span class="us-num">(${fix.score}/10)</span>:</strong> ${esc(fix.fix)}</span></li>` : ''}
                    </ul>
                    ${canAct ? (() => { const rb = busy[`slide-${id}-${s.n}`]; return `<form class="us-sy-remake" data-sy-remake="${esc(id)}" data-n="${s.n}">
                        <label class="us-sy-why" for="rm-${s.n}">What to fix (optional)</label>
                        <textarea class="us-input" id="rm-${s.n}" name="note" rows="2" placeholder="e.g. the photo strip shows Tess, no other face">${esc((q?.issues || []).map((i) => i.note).join(' '))}</textarea>
                        <button type="submit" class="us-btn"${rb ? ' disabled' : ''}>${icon('refresh')}<span>${rb ? esc(rb) : 'Re-make slide · <span class="us-num">$0.06</span>'}</span></button>
                    </form>`; })() : ''}
                </div>
            </li>`;
        }).join('');

        const dims = ct?.scores ? `<p class="us-sy-rv-dims">${CONTENT_DIMS.map(([k2, l]) => `<span class="${ct.scores[k2] < 6 ? 'us-sy-bad' : ''}">${esc(l)} <strong class="us-num">${ct.scores[k2] ?? '–'}</strong></span>`).join('')}</p>` : '';
        const content = ct ? `<section class="us-sy-res"><h4>Copy check <span class="us-sy-why us-num">${ct.overall}/10 · ${ct.pass ? '<span class="us-sy-good">passes</span>' : '<span class="us-sy-bad">fails</span>'}</span></h4>
            ${dims}<p class="us-sy-rv-p">${esc(ct.why || '')}</p>
            ${ct.vague?.length ? `<p class="us-sy-warn">Vague: ${esc(ct.vague.join(' · '))}</p>` : ''}
            ${ct.before ? `<p class="us-sy-why">First draft scored <span class="us-num">${ct.before.overall}/10</span> and was rewritten once: ${esc(ct.before.why || '')}</p>` : ''}</section>` : '';
        const match = sm ? `<section class="us-sy-res"><h4>Match with the original <span class="us-sy-why us-num">${sm.overall}/10 · ${m.pass ? '<span class="us-sy-good">passes (6+)</span>' : '<span class="us-sy-bad">fails (needs 6+, no slide below 5)</span>'}</span></h4>
            <p class="us-sy-rv-dims">${['layout', 'text', 'subject', 'look', 'glance'].map((k2) => `<span class="${sm[k2] < 6 ? 'us-sy-bad' : ''}">${k2} <strong class="us-num">${sm[k2]}</strong></span>`).join('')}</p>
            <p class="us-sy-rv-p">${esc(sm.why || '')}</p></section>` : '';
        const caption = `${it.recipe?.caption || ''} ${(it.recipe?.hashtags || []).join(' ')}`.trim();

        return `${back}
            <header class="us-sy-head"><h3>${esc(recipe[0]?.text || it.name)}</h3>
                <p>${chip(c.account)} · ${esc(STATUS[e.status] || (e.status ? e.status : 'Not in the queue'))}${e.approvedAt ? ` · approved ${esc(new Date(e.approvedAt).toLocaleDateString())}` : ''}</p></header>
            ${e.reviewWhy ? `<p class="us-sy-rv-wait" role="status">${icon('x')}<span><strong>Why it waits:</strong> ${esc(e.reviewWhy)}</span></p>` : ''}
            ${sum}
            <ol class="us-sy-rv-pairs">${pairs}</ol>
            ${content}${match}
            <section class="us-sy-res"><h4>Caption</h4><p class="us-sy-cap">${esc(caption || 'No caption in the recipe.')}</p></section>
            ${canAct ? `<div class="us-sy-rv-bar">
                <button type="button" class="us-btn us-btn-primary" data-sy-approve="${esc(id)}"${ap || e.status === 'ready' || c.missing ? ' disabled' : ''}>${icon('check')}<span>${ap ? esc(ap) : e.status === 'ready' ? 'Approved' : c.missing ? `${c.missing} slide${c.missing > 1 ? 's' : ''} missing` : 'Approve'}</span></button>
                ${bad || !qa ? `<button type="button" class="us-btn" data-sy-qa="${esc(id)}"${fx ? ' disabled' : ''}>${icon('refresh')}<span>${fx ? esc(fx) : qa ? `Re-make ${bad} bad slide${bad > 1 ? 's' : ''} · <span class="us-num">~$${(0.05 + bad * 0.06).toFixed(2)}</span>` : 'Check slides · <span class="us-num">~$0.05</span>'}</span></button>` : ''}
                <button type="button" class="us-btn us-sy-rv-reject" data-sy-reject="${esc(id)}"${rj ? ' disabled' : ''}>${icon('x')}<span>${rj ? esc(rj) : 'Reject'}</span></button>
            </div>` : `<p class="us-sy-why">${esc(STATUS[e.status] || e.status)}: approve and reject only work before scheduling.</p>`}`;
    }

    function resultsView() {
        return `<header class="us-sy-head"><h3>Results</h3><p>The server laptop checks each account daily, links live posts to their clone and measures them at day 7. At 30 measured posts the scorer can be retrained on your own accounts.</p></header>
            ${st.accounts.map((a) => {
                const r = st.results?.[a.id] || { linked: 0, matured: 0, posts: [] }, h = st.health?.[a.id] || {};
                return `<section class="us-sy-res">
                    <h4>${chip(a.id)} ${a.handle ? `@${esc(a.handle.replace(/^@/, ''))}` : '<span class="us-sy-warn">no TikTok handle set</span>'}</h4>
                    <p class="us-sy-why us-num">${h.usualViews != null ? `Usual views ${k(h.usualViews)} · ${h.week} posts this week · ` : ''}${r.linked} linked · ${r.matured} of 30 measured</p>
                    ${h.alert ? `<p class="us-sy-warn">${esc(h.alert)}</p>` : ''}
                    ${r.posts.length ? `<ul class="us-sy-list">${r.posts.map((p) => `<li class="us-sy-rrow"><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.hook || p.url)}</a><span class="us-num">${p.stats ? `${k(p.stats.plays)} plays · ${k(p.stats.shares)} shares${p.stats.saves != null ? ` · ${k(p.stats.saves)} saves` : ''}` : 'waiting'}</span><span class="us-sy-score is-${esc(p.band || 'usual')}">${esc(BAND[p.band] || '')}</span>${p.itemId ? `<button type="button" class="us-link" data-sy-more="${esc(p.itemId)}">More like this</button>` : ''}</li>`).join('')}</ul>` : '<p class="us-sy-why">No live posts found yet.</p>'}
                </section>`;
            }).join('')}
            <button type="button" class="us-btn" data-sy-results${busy.results ? ' disabled' : ''}>${icon('refresh')}<span>${busy.results ? esc(busy.results) : 'Check accounts now · <span class="us-num">free</span>'}</span></button>`;
    }

    function accountsView() {
        const set = st.settings;
        const opts = (sel) => (pubAccounts || []).map((p) => `<option value="${esc(p.id)}"${p.id === sel ? ' selected' : ''}>@${esc(p.name)}${p.needsReconnect ? ' (reconnect)' : ''}</option>`).join('');
        return `<header class="us-sy-head"><h3>Accounts</h3><p>Each account gets its own clones, rhythm and results.</p></header>
            <form data-sy-accounts class="us-sy-form">
            ${st.accounts.map((a) => `<fieldset class="us-sy-res" data-acc="${esc(a.id)}"><legend>${chip(a.id)} ${a.character ? 'character: Tess' : 'no person'}</legend>
                <label>TikTok handle <input class="us-input" name="handle" value="${esc(a.handle || '')}" placeholder="@handle"></label>
                <label>AdaptlyPost account <select class="us-input" name="adaptlyAccountId"><option value="">${pubAccounts ? 'Not linked' : 'Loading…'}</option>${opts(a.adaptlyAccountId)}</select></label>
                <label>Posts per day <input class="us-input us-num" name="postsPerDay" type="number" min="0" max="5" value="${esc(a.postsPerDay)}"></label>
                <label>Times (${esc(set.timezone)}) <input class="us-input" name="slots" value="${esc((a.slots || []).join(', '))}" placeholder="10:00, 19:00"></label>
            </fieldset>`).join('')}
            <fieldset class="us-sy-res"><legend>Budget per month</legend>
                <label>API spend ($) <input class="us-input us-num" name="monthlyUsd" type="number" min="0" value="${esc(set.monthlyUsd)}"></label>
                <label>ScrapeCreators credits <input class="us-input us-num" name="monthlyCredits" type="number" min="0" value="${esc(set.monthlyCredits)}"></label>
            </fieldset>
            <button type="submit" class="us-btn us-btn-primary"${busy.save ? ' disabled' : ''}>${busy.save ? esc(busy.save) : 'Save'}</button>
            </form>
            <section class="us-sy-res"><h4>App screenshot for the app slide</h4>
                <div class="us-sy-screens">${(st.appScreens || []).map((p) => `<img src="${esc(media(p))}" alt="App screenshot">`).join('') || '<p class="us-sy-why">None yet. Clones leave the app slide empty until one is uploaded.</p>'}</div>
                <label class="us-btn">${icon('image')}<span>${busy.screen ? esc(busy.screen) : 'Upload screenshot'}</span><input type="file" accept="image/*" data-sy-screen hidden></label>
            </section>`;
    }

    // ---------- library: outlier carousels from creators in our niche (studio_library.ts) ----------
    async function loadLib() {
        try { lib = await api('/studio/system/library'); libErr = null; } catch (e) { libErr = e.message; }
        draw();
    }
    const TOPIC = { bpd_mental_health: 'Mental health', anxiety_overthinking: 'Anxiety', healing_self_love: 'Healing', relationships_love: 'Love', friendship: 'Friendship', dating: 'Dating', family: 'Family', self_improvement: 'Self-improvement', psychology_facts: 'Psychology', faith: 'Faith', lifestyle: 'Lifestyle', other: 'Other' };
    const HOOK = { list: 'List', story: 'Story', pov: 'POV', confession: 'Confession', send_to: 'Send to someone', advice: 'Advice', question: 'Question', meme: 'Meme', quote: 'Quote', other: 'Other' };
    const LOOK = { photo_tips: 'photo + tips', meme: 'meme', doodle: 'doodle', handwriting: 'handwriting', screenshot: 'screenshot', text_page: 'text page', collage: 'collage', photo_story: 'photo story', other: 'other look' };
    const liftTxt = (x) => (x >= 100 ? '100×+' : `${x >= 10 ? Math.round(x) : x.toFixed(1)}×`);
    function libraryView() {
        if (!lib) return libErr ? `<p class="us-ss-err" role="alert">${icon('x')}<span>${esc(libErr)}</span></p>` : '<p class="us-sy-why">Loading the library…</p>';
        const all = lib.posts.filter((p) => p.tags);
        let list = all.filter((p) => (libF.scope === 'all' || (p.tags.v === 2 ? p.tags.direction : p.tags.niche && p.tags.fit >= 3)) && (!libF.topic || p.tags.topic === libF.topic) && (!libF.hook || p.tags.hookType === libF.hook));
        if (libF.sort === 'lift') list = [...list].sort((a, b) => b.lift - a.lift);
        else if (libF.sort === 'plays') list = [...list].sort((a, b) => b.plays - a.plays);
        else if (libF.sort === 'new') list = [...list].sort((a, b) => b.created - a.created);
        const count = (key, v) => all.filter((p) => p.tags[key] === v).length;
        const opt = (map, key, cur) => Object.entries(map).filter(([v]) => count(key, v)).map(([v, l]) => `<option value="${v}"${cur === v ? ' selected' : ''}>${esc(l)} · ${count(key, v)}</option>`).join('');
        const lr = busy.library, last = lib.runs?.[0];
        const cards = list.slice(0, libShown).map((p) => {
            const t = p.tags, b = busy[`lib-${p.id}`];
            const state = p.ideaStatus === 'new' ? `<p class="us-lib-state is-good">${icon('sparkle')}<span>In Ideas: copy 1:1</span></p>`
                : p.ideaStatus ? `<p class="us-lib-state">${icon('x')}<span>Checked: ${esc(p.ideaWhy || 'skipped')}</span></p>` : '';
            return `<li class="us-sy-card">
                <a class="us-sy-cover" href="${esc(p.url)}" target="_blank" rel="noopener" aria-label="Open on TikTok">${p.cover ? `<img src="${esc(media(p.cover))}" alt="" loading="lazy">` : ''}<span class="us-sy-stat us-num">${k(p.plays)} plays · ${liftTxt(p.lift)} usual</span></a>
                <div class="us-sy-body">
                    <p class="us-lib-hook">${esc(t.hook || p.desc.slice(0, 90) || '(no text)')}</p>
                    <p class="us-lib-tags"><span>${esc(TOPIC[t.topic] || t.topic)}</span><span>${esc(HOOK[t.hookType] || t.hookType)}</span>${t.appRole !== 'none' ? `<span>app: ${esc(t.appRole === 'item' ? 'one item' : 'main subject')}</span>` : ''}${t.driver && t.driver !== 'neither' ? `<span>${t.driver === 'both' ? 'shares + saves' : t.driver === 'share' ? 'shares' : 'saves'}</span>` : ''}${t.v === 2 && !t.creator ? '<span>brand</span>' : ''}${t.look ? `<span>${esc(LOOK[t.look] || t.look)}</span>` : ''}<span class="us-num">fit ${t.fit}/5</span></p>
                    <p class="us-sy-why">${esc(t.why)} · @${esc(p.handle)}</p>
                    ${state}
                    <div class="us-sy-actions">${p.ideaStatus ? '' : `<button type="button" class="us-btn us-btn-primary" data-lib-check="${esc(p.id)}"${b ? ' disabled' : ''}>${icon(b ? 'refresh' : 'sparkle')}<span>${b ? esc(b) : 'Check for cloning · <span class="us-num">1 credit</span>'}</span></button>`}</div>
                </div>
            </li>`;
        }).join('');
        return `<header class="us-sy-head"><h3>Slideshow library</h3><p>Carousels that beat their creator's usual views by 3× or more, from ${lib.accounts} accounts we follow. The server laptop reads 20 accounts every 30 minutes for free (${lib.today} of 80 today); the list grows as the weekly scout adds accounts.${last ? ` Last run: ${last.accounts} accounts, ${last.found} new.` : ''}</p></header>
            <div class="us-lib-bar">
                <div class="us-seg" role="group" aria-label="Which posts">${[['niche', 'Fits us'], ['all', 'All']].map(([v, l]) => `<button type="button" class="us-seg-btn${libF.scope === v ? ' is-on' : ''}" aria-pressed="${libF.scope === v}" data-lib-scope="${v}">${l}</button>`).join('')}</div>
                <select class="us-input" data-lib-f="topic" aria-label="Topic"><option value="">All topics</option>${opt(TOPIC, 'topic', libF.topic)}</select>
                <select class="us-input" data-lib-f="hook" aria-label="Hook type"><option value="">All hook types</option>${opt(HOOK, 'hookType', libF.hook)}</select>
                <select class="us-input" data-lib-f="sort" aria-label="Sort">${[['fit', 'Best fit'], ['lift', 'Most above usual'], ['plays', 'Most plays'], ['new', 'Newest']].map(([v, l]) => `<option value="${v}"${libF.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
                <button type="button" class="us-btn" data-lib-run${lr ? ' disabled' : ''}>${icon('refresh')}<span>${lr ? esc(lr) : 'Read 20 more · <span class="us-num">free</span>'}</span></button>
            </div>
            <div class="us-lib-random">${st.accounts.map((a) => { const rb = busy[`random-${a.id}`]; return `<button type="button" class="us-btn us-btn-primary" data-lib-random="${esc(a.id)}"${rb ? ' disabled' : ''}>${icon(rb ? 'refresh' : 'sparkle')}<span>${rb ? esc(rb) : `Clone random for ${esc(a.name)}`}</span></button>`; }).join('')}
                <p class="us-sy-why">Picks an unchecked “fits us” post, checks it (1 credit each, up to 4 tries) and clones it for that account.</p></div>
            <p class="us-sy-why us-num">${list.length} of ${all.length} posts</p>
            ${cards ? `<ul class="us-sy-grid">${cards}</ul>${list.length > libShown ? `<button type="button" class="us-btn us-lib-more" data-lib-more>Show 24 more</button>` : ''}` : `<div class="us-empty"><h3>Nothing here yet</h3><p>${all.length ? 'No post matches these filters.' : 'Press “Read 20 more” to start the library.'}</p></div>`}`;
    }

    function draw() {
        if (!root) return;
        busy = { ...Object.fromEntries(Object.entries(st?.running || {}).map(([key, v]) => [key, v.label])), ...pending };
        if (!st) { root.innerHTML = err ? `<p class="us-ss-err" role="alert">${icon('x')}<span>${esc(err)}</span></p>` : '<p class="us-sy-why">Loading the slideshow system…</p>'; return; }
        const body = view === 'library' ? libraryView() : view === 'review' ? reviewView() : view === 'ready' ? readyView() : view === 'results' ? resultsView() : view === 'accounts' ? accountsView() : ideasView();
        root.innerHTML = topBar() + body;
    }

    // ---------- events ----------
    function onClick(e) {
        const t = e.target, d = (sel) => t.closest(sel);
        let b;
        if ((b = d('[data-sy-view]'))) { view = b.dataset.syView; openClone = null; openReview = null; if (view === 'accounts' && !pubAccounts) loadPub(); if (view === 'library') loadLib(); draw(); return; }
        if ((b = d('[data-lib-scope]'))) { libF.scope = b.dataset.libScope; libShown = 24; draw(); return; }
        if (d('[data-lib-more]')) { libShown += 24; draw(); return; }
        if (d('[data-lib-run]')) { job('library', 'Reading 20 accounts… about 2 min', '/studio/system/library/run', {}, loadLib); return; }
        if ((b = d('[data-lib-random]'))) { const acc = b.dataset.libRandom; job(`random-${acc}`, 'Picking a post, checking and cloning… about 4 min', '/studio/system/library/clone-random', { account: acc }, async (r) => { await S.state.refresh('top5s'); await load(); await loadLib(); view = 'ready'; openClone = r?.itemId || null; }); return; }
        if ((b = d('[data-lib-check]'))) { const id = b.dataset.libCheck; job(`lib-${id}`, 'Checking the post… about 30 s', `/studio/system/library/${id}/check`, {}, async () => { await load(); await loadLib(); }); return; }
        if ((b = d('[data-sy-clone]'))) {
            const id = b.dataset.syClone, acc = root.querySelector(`[data-sy-acc="${id}"]`)?.value;
            job(`clone-${id}`, 'Making and checking slides… about 3 min', `/studio/system/ideas/${id}/clone`, { account: acc }, async (r) => { await S.state.refresh('top5s'); await load(); view = 'ready'; openClone = r?.itemId || null; });
            return;
        }
        if ((b = d('[data-sy-skip]'))) { const id = b.dataset.sySkip; run(`skip-${id}`, '…', () => api(`/studio/system/ideas/${id}/dismiss`, { method: 'POST', body: {} })); return; }
        if (d('[data-sy-scout]')) { job('scout', 'Scanning accounts… about 3 min', '/studio/system/scout', {}, load); return; }
        if (d('[data-sy-results]')) { job('results', 'Checking accounts…', '/studio/system/results', {}, load); return; }
        if ((b = d('[data-sy-open]'))) { openClone = b.dataset.syOpen; draw(); return; }
        if (d('[data-sy-back]')) { if (openReview) openReview = null; else openClone = null; draw(); window.scrollTo?.(0, 0); return; }
        if ((b = d('[data-sy-review]'))) { openReview = b.dataset.syReview; draw(); window.scrollTo?.(0, 0); return; }
        if ((b = d('[data-sy-approve]'))) { const id = b.dataset.syApprove; run(`ap-${id}`, 'Approving…', async () => { await api(`/studio/system/queue/${id}/approve`, { method: 'POST', body: {} }); if (view === 'review') openReview = null; }); return; }
        if ((b = d('[data-sy-reject]'))) { const id = b.dataset.syReject; if (confirm('Reject this clone? It leaves the queue; the slides stay saved.')) run(`rj-${id}`, 'Rejecting…', async () => { await api(`/studio/system/queue/${id}/reject`, { method: 'POST', body: {} }); openReview = null; if (openClone === id) openClone = null; }); return; }
        if ((b = d('[data-sy-sch]'))) { const id = b.dataset.sySch; run(`sch-${id}`, 'Uploading slides…', () => api(`/studio/system/queue/${id}/schedule`, { method: 'POST', body: {} })); return; }
        if ((b = d('[data-sy-unsch]'))) { const id = b.dataset.syUnsch; if (confirm('Remove from the queue? A draft already sent to TikTok stays in the inbox.')) run(`unsch-${id}`, '…', () => api(`/studio/system/queue/${id}/unschedule`, { method: 'POST', body: {} })); return; }
        if ((b = d('[data-sy-remake]'))) { const id = b.dataset.syRemake; job(`rm-${id}`, 'Making images…', `/studio/system/queue/${id}/remake`, {}, async () => { await S.state.refresh('top5s'); await load(); }); return; }
        if ((b = d('[data-sy-more]'))) { const id = b.dataset.syMore; job(`more-${id}`, 'Making a new version… about 2 min', `/studio/system/clones/${id}/more`, {}, async (r) => { await S.state.refresh('top5s'); await load(); view = 'ready'; openClone = r?.itemId || null; }); return; }
        if ((b = d('[data-sy-qa]'))) { const id = b.dataset.syQa; job(`qa-${id}`, 'Checking slides… about 1 min', `/studio/system/clones/${id}/qa`, {}, async () => { await S.state.refresh('top5s'); await load(); }); return; }
        if ((b = d('[data-sy-hooks]'))) { const id = b.dataset.syHooks; job(`hooks-${id}`, 'Writing 5 hooks… about 1 min', `/studio/system/clones/${id}/hooks`, {}, async () => { await S.state.refresh('top5s'); await load(); }); return; }
        if ((b = d('[data-sy-hook]'))) { const id = b.dataset.syHook; job(`hook-${id}`, 'Putting the hook on slide 1…', `/studio/system/clones/${id}/hook`, { i: Number(b.dataset.i) }, async () => { await S.state.refresh('top5s'); await load(); }); return; }
        if ((b = d('[data-sy-copy]'))) { navigator.clipboard?.writeText(b.dataset.syCopy); b.querySelector('span').textContent = 'Copied'; return; }
        if ((b = d('[data-sy-recipe]'))) { S.go('top5', { kind: 'slideshow', id: b.dataset.syRecipe }); }
    }
    async function loadPub() {
        try { pubAccounts = (await api('/studio/system/publish-accounts')).accounts || []; } catch (e) { pubAccounts = []; err = `AdaptlyPost: ${e.message}`; }
        draw();
    }
    function onSubmit(e) {
        const f = e.target;
        if (f.matches('[data-sy-remake]')) {
            e.preventDefault();
            const id = f.dataset.syRemake, n = f.dataset.n, note = f.querySelector('textarea').value.trim();
            job(`slide-${id}-${n}`, 'Making the slide again… about 1 min', `/studio/system/clones/${id}/slide/${n}/remake`, { note }, async () => { await S.state.refresh('top5s'); await load(); });
            return;
        }
        if (f.matches('[data-sy-link]')) {
            e.preventDefault();
            const url = f.querySelector('input').value.trim();
            job('link', 'Checking the link… about 30 s', '/studio/system/scout/link', { url }, load);
            return;
        }
        if (f.matches('[data-sy-accounts]')) {
            e.preventDefault();
            const accounts = [...f.querySelectorAll('fieldset[data-acc]')].map((fs) => {
                const v = (n) => fs.querySelector(`[name="${n}"]`).value.trim();
                return { id: fs.dataset.acc, handle: v('handle').replace(/^@/, ''), adaptlyAccountId: v('adaptlyAccountId'), postsPerDay: Number(v('postsPerDay')), slots: v('slots').split(/[,\s]+/).filter(Boolean) };
            });
            const num = (n) => Number(f.querySelector(`[name="${n}"]`).value);
            run('save', 'Saving…', () => api('/studio/system/accounts', { method: 'PUT', body: { accounts, settings: { monthlyUsd: num('monthlyUsd'), monthlyCredits: num('monthlyCredits') } } }));
        }
    }
    function onChange(e) {
        const sel = e.target.closest('[data-lib-f]');
        if (sel) { libF[sel.dataset.libF] = sel.value; libShown = 24; draw(); return; }
        const inp = e.target.closest('[data-sy-screen]');
        if (!inp?.files?.[0]) return;
        const file = inp.files[0];
        run('screen', 'Uploading…', async () => api('/studio/system/app-screen', { method: 'POST', body: await file.arrayBuffer(), headers: { 'Content-Type': 'application/octet-stream' } }));
    }

    window.UsSystem = {
        // top5.js calls this after each render of the slideshow list; the node is new each time.
        attach(node) {
            root = node;
            root.addEventListener('click', onClick);
            root.addEventListener('submit', onSubmit);
            root.addEventListener('change', onChange);
            if (st) draw(); else if (!loading) load(); else draw();
        },
        reload: load,
    };
})();
