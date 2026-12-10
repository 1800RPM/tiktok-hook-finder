// UGC Studio · Top 5 to film (home view). Data: GET /studio/top5 → { updatedAt, source, items: Top5Item[] }.
// List of 5 big rows → click → recipe: watch, need, film, text, sound, caption, before posting.
// Schema: research/tiktok/outlier_finder/studio/STUDIO_SPEC.md, sections "v2" and "v3" (slideshows via ?kind=slideshow).
(() => {
    const S = window.UgcStudio;
    if (!S) return;
    const { esc, k, icon, mediaUrl } = S;

    let el = null;
    let openId = null;     // item id of the open recipe, null = list
    let pick = {};         // item id -> index of the text option shown in the mock frame (slideshows: in slide 1)

    // Videos | Slideshows. Saved in localStorage and in the hash (#studio/top5?kind=slideshow).
    const KIND_KEY = 'us-top5-kind';
    const savedKind = () => { try { return localStorage.getItem(KIND_KEY) === 'slideshow' ? 'slideshow' : 'video'; } catch { return 'video'; } };
    let kind = savedKind();
    const isSS = () => kind === 'slideshow';
    const dataKey = () => (isSS() ? 'top5s' : 'top5');
    const params = (extra = {}) => ({ ...(isSS() ? { kind: 'slideshow' } : {}), ...extra });
    function setKindFrom(p) {
        kind = p.kind === 'slideshow' ? 'slideshow' : p.kind === 'video' ? 'video' : savedKind();
        try { localStorage.setItem(KIND_KEY, kind); } catch { /* quota */ }
    }

    const items = () => [...(S.state[dataKey()]?.items || [])].sort((a, b) => (a.rank || 99) - (b.rank || 99));
    const byId = (id) => items().find((it) => it.id === id) || null;
    const n = (x) => (x == null || x === '' ? null : Number(x));
    const pct = (x) => (n(x) == null ? null : `${String(Math.round(n(x) * 10) / 10)} %`);
    // Media paths: /studio/media resolves from outlier_finder/, top5.json writes "media/x.jpg" (under studio/).
    const rel = (p) => (!p ? '' : /^(studio|references|runs)\//.test(p) ? p : /^media\//.test(p) ? `studio/${p}` : `studio/media/${p}`);
    const media = (p) => (p ? mediaUrl(rel(p)) : '');
    const tag = (h) => (String(h).startsWith('#') ? String(h) : `#${h}`);

    // ---------- persisted ticks (film steps + before-posting checks), per item ----------
    const KEY = (id) => `us-top5-ticks:${id}`;
    const loadTicks = (id) => { try { return JSON.parse(localStorage.getItem(KEY(id))) || {}; } catch { return {}; } };
    const saveTicks = (id, t) => { try { localStorage.setItem(KEY(id), JSON.stringify(t)); } catch { /* quota */ } };

    // Cover with a calm fallback when the image is missing or broken.
    const cover = (rel, alt, cls = '') => `<span class="us-cover ${cls}${rel ? '' : ' is-empty'}">
        ${rel ? `<img src="${esc(media(rel))}" alt="${esc(alt)}" loading="lazy" onerror="this.parentNode.classList.add('is-empty');this.remove()">` : ''}
        ${icon('play', 'us-cover-play')}
    </span>`;

    // ---------- list view ----------
    function row(it) {
        const o = it.original || {}, r = it.recipe || {};
        const ss = isSS(), nSlides = ss ? (n(r.lengthSec) ?? ((r.slides || []).length || null)) : null;
        const facts = [
            n(o.plays) != null ? `<span><strong class="us-num">${k(o.plays)}</strong> plays</span>` : '',
            ss ? (nSlides != null ? `<span><strong class="us-num">${nSlides}</strong> slides</span>` : '')
                : (n(r.filmMinutes) != null ? `<span><strong class="us-num">${r.filmMinutes}</strong> min to film</span>` : ''),
            ss ? (n(r.filmMinutes) != null ? `<span><strong class="us-num">${r.filmMinutes}</strong> min to make</span>` : '')
                : (n(r.lengthSec) != null ? `<span><strong class="us-num">${r.lengthSec} s</strong> long</span>` : ''),
        ].filter(Boolean).join('');
        const parts = (it.score?.parts || []).map((p) => `${p.label} ${p.points}`).join(' · ');
        return `<li><button type="button" class="us-t5-row" data-open="${esc(it.id)}">
            <span class="us-t5-rank us-num" aria-label="Rank ${esc(it.rank)}">${esc(it.rank)}</span>
            ${cover(o.cover, `Cover of the original ${it.name} ${ss ? 'slideshow' : 'video'}`, 'us-t5-cover')}
            <span class="us-t5-body">
                <span class="us-t5-name">${esc(it.name)}</span>
                ${it.why ? `<span class="us-t5-why">${esc(it.why)}</span>` : ''}
                ${facts ? `<span class="us-t5-facts">${facts}</span>` : ''}
            </span>
            ${it.score?.total != null ? `<span class="us-t5-score" title="${esc(parts)}"><strong class="us-num">${esc(it.score.total)}</strong><span>score</span></span>` : '<span></span>'}
            ${icon('chevron', 'us-t5-go')}
        </button></li>`;
    }

    const switcher = () => `<div class="us-seg" role="radiogroup" aria-label="Show videos or slideshows">
        ${[['video', 'Videos'], ['slideshow', 'Slideshows']].map(([v, l]) => `<button type="button" class="us-seg-btn${kind === v ? ' is-on' : ''}" role="radio" aria-checked="${kind === v}" data-kind="${v}">${l}</button>`).join('')}
    </div>`;
    const head = () => `<header class="us-t5-head"><h2>${isSS() ? 'Top 5 slideshows' : 'Top 5 to film'}</h2><p>Pick one, follow the recipe, post it.</p>${switcher()}</header>`;

    function listView() {
        const st = S.state, dk = dataKey(), err = st.errors[dk], list = items();
        const head_ = head();
        if (st[dk] == null || (st.loading[dk] && !list.length)) {
            return `${head_}<ol class="us-t5-list" aria-busy="true">${[1, 2, 3, 4, 5].map(() => `<li><div class="us-t5-row is-skel"><span class="us-skel" style="width:22px;height:28px"></span><span class="us-skel us-t5-cover"></span><span class="us-t5-body"><span class="us-skel" style="width:45%;height:20px"></span><span class="us-skel" style="width:80%;height:13px"></span><span class="us-skel" style="width:55%;height:13px"></span></span></div></li>`).join('')}</ol>`;
        }
        if (!list.length) {
            const calm = !err || err.status === 404;
            return `${head_}<div class="us-empty${calm ? '' : ' is-error'}">${icon(calm ? 'sparkle' : 'x', 'us-empty-ico')}
                <h3>${calm ? (isSS() ? 'Top 5 slideshows are being researched' : 'Top 5 is being researched') : `Could not load the Top 5${isSS() ? ' slideshows' : ''}`}</h3>
                <p>${calm ? (isSS() ? 'The slideshow list fills in when its research run is done. Meanwhile the videos are one tap away above, and the Slide Creator tabs work as usual.' : 'The list fills in when the research run is done. Meanwhile the Tools menu (top right) still has the Playbook and the Script lab.') : `${esc(err.message)}. Is the API on port 3001 running?`}</p>
                <button type="button" class="us-btn us-btn-secondary" data-reload>${icon('refresh')}<span>Check again</span></button>
            </div>`;
        }
        const t = st[dk] || {};
        const meta = [t.updatedAt ? `Updated ${esc(String(t.updatedAt).slice(0, 10))}` : '', t.source ? `from ${esc(t.source)}` : ''].filter(Boolean).join(' ');
        return `${head_}<ol class="us-t5-list">${list.slice(0, 5).map(row).join('')}</ol>${meta ? `<p class="us-t5-meta us-num">${meta}</p>` : ''}`;
    }

    // ---------- recipe view ----------
    const sec = (num, title, body, cls = '') => `<section class="us-rc-sec ${cls}" aria-labelledby="us-rc-h${num}">
        <h3 class="us-rc-h" id="us-rc-h${num}"><span class="us-rc-n us-num" aria-hidden="true">${num}</span>${title}</h3>
        ${body}
    </section>`;

    const copyBlock = (label, text) => `<div class="us-rc-copy">
        <div class="us-rc-copy-top"><span class="us-rc-label">${label}</span>
            <button type="button" class="us-btn us-btn-ghost us-btn-sm us-rc-copy-btn" data-copy="${esc(text)}">${icon('copy')}${icon('check', 'us-ico-done')}<span class="us-copy-word">Copy</span><span class="us-copied-word">Copied</span></button></div>
        <p class="us-rc-copy-text">${esc(text)}</p>
    </div>`;

    function checklist(list, kind, ticks, numbered) {
        const done = ticks[kind] || [];
        return `<ol class="us-rc-checks${numbered ? ' is-numbered' : ''}" data-kind="${kind}">${list.map((s, i) => {
            const text = typeof s === 'string' ? s : s.text;
            const secs = typeof s === 'object' && s.sec != null ? `<span class="us-rc-sec-len us-num">${s.sec} s</span>` : '';
            const on = done.includes(i);
            return `<li><label class="us-rc-check${on ? ' is-done' : ''}">
                <input type="checkbox" data-tick="${kind}" data-i="${i}"${on ? ' checked' : ''}>
                <span class="us-rc-box" aria-hidden="true">${icon('check')}</span>
                ${numbered ? `<span class="us-rc-step-n us-num" aria-hidden="true">${i + 1}</span>` : ''}
                <span class="us-rc-check-text">${esc(text)}</span>${secs}
            </label></li>`;
        }).join('')}</ol>`;
    }
    const progress = (list, kind, ticks) => {
        const d = (ticks[kind] || []).filter((i) => i < list.length).length;
        return `<p class="us-rc-progress us-num" data-progress="${kind}">${d} of ${list.length} done${d ? ` <button type="button" class="us-link" data-reset="${kind}">Reset</button>` : ''}</p>`;
    };

    // ---------- slideshow: hook picker + row of 9:16 slide cards ----------
    // Slide 1 shows its own text until a hook option is picked; the pick is swapped into the card.
    const slideText = (it, s, i, opts) => (i === 0 && pick[it.id] != null && opts[pick[it.id]] != null ? opts[pick[it.id]] : (s.text || ''));
    const allSlideTexts = (it, slides, opts) => slides.map((s, i) => `${s.n ?? i + 1}. ${slideText(it, s, i, opts)}`).join('\n\n');

    // ---------- slide images (Nano Banana 3, 1K, ~$0.034 each; server logs every call to costs.jsonl) ----------
    const IMG_USD = 0.034;
    const IMG_STYLE = 'Vertical 9:16 phone photo, candid, natural light, no text, no logos, no watermark, room left in the middle for overlay text';
    const imgs = {};      // item id -> { [slideNo]: file } (latest per slide), undefined = not loaded yet
    const busy = {};      // item id -> Set of slideNo being generated
    const errs = {};      // item id -> { [slideNo]: message }
    const batch = {};     // item id -> { total, done, cancel }  (the "Now" one-by-one run)
    const slideNo = (s, i) => Number(s.n ?? i + 1); // 1-based: the server reads slide numbers from "slide-N-" file names
    const money = (x) => (S.usd ? S.usd(x) : `$${(Number(x) || 0).toFixed(2)}`);
    const est = (count) => `~${money(count * IMG_USD)}`;
    const estBatch = (count) => `~${money(count * IMG_USD / 2)}`; // Gemini Batch API bills at half price
    const imgPrompt = (s) => `${String(s.image || s.text || '').trim()}\n\n${IMG_STYLE}`;

    // ---------- Gemini Batch jobs (POST /studio/images/batch, GET /studio/images/batches?itemId=) ----------
    const jobs = {};      // item id -> BatchJob[] (newest first), undefined = not loaded yet
    const jobSeen = {};   // item id -> { [jobId]: done } at the last fetch, to spot jobs that just finished
    const jobAt = {};     // item id -> ms of the last fetch
    const jobBusy = {};   // item id -> 'fetch' | 'submit' | jobId being cancelled
    const jobNote = {};   // item id -> { text, bad } result line after a job finished
    const how = {};       // item id -> { err? } while the "Now or Batch?" panel is open
    let timer = null;
    const pendingJobs = (id) => (jobs[id] || []).filter((j) => !j.done);
    const inBatch = (id) => new Set(pendingJobs(id).flatMap((j) => (j.slides || []).map((s) => Number(s.slide))));
    const hhmm = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
    const stateWord = (s) => (/RUNNING/.test(s || '') ? ['running', 'Google is making the images'] : ['pending', 'waiting in Google’s queue']);

    async function loadImages(itemId, force = false) {
        if (imgs[itemId] !== undefined && !force) return;
        if (imgs[itemId] === undefined) imgs[itemId] = {};
        try {
            const j = await S.api(`/studio/images?itemId=${encodeURIComponent(itemId)}`);
            const map = {};
            for (const im of j.images || []) if (im && im.file && im.slide != null) map[im.slide] = im.file; // list is sorted oldest -> newest
            imgs[itemId] = map;
        } catch { if (!force) imgs[itemId] = {}; }
        if (openId === itemId) refreshSlides();
    }

    function resultNote(j) {
        if (j.error && !(j.results || []).some((r) => r.file)) return { text: /CANCEL/.test(j.state || '') ? 'Batch cancelled. Nothing was billed for unfinished images.' : `Batch failed: ${j.error}`, bad: !/CANCEL/.test(j.state || '') };
        const ok = (j.results || []).filter((r) => r.file).length, bad = (j.results || []).filter((r) => r.error).length;
        return { text: `${ok} image${ok === 1 ? '' : 's'} ready · ${S.usd ? S.usd(j.costUsd, 3) : `$${(Number(j.costUsd) || 0).toFixed(3)}`}${bad ? ` · ${bad} failed` : ''}`, bad: !ok };
    }

    async function fetchJobs(itemId) {
        if (jobBusy[itemId]) return;
        jobBusy[itemId] = 'fetch';
        if (openId === itemId) refreshSlides();
        try {
            const j = await S.api(`/studio/images/batches?itemId=${encodeURIComponent(itemId)}`);
            const list = Array.isArray(j.batches) ? j.batches : [];
            const seen = jobSeen[itemId], finished = seen ? list.filter((b) => b.done && seen[b.id] === false) : [];
            jobs[itemId] = list;
            jobSeen[itemId] = Object.fromEntries(list.map((b) => [b.id, !!b.done]));
            if (finished.length) {
                jobNote[itemId] = resultNote(finished[0]);
                loadImages(itemId, true);
                S.refreshCosts?.();
            }
        } catch (err) {
            if (jobs[itemId] === undefined) jobs[itemId] = [];
            jobNote[itemId] = { text: `Could not check the batch: ${err.message || 'request failed'}`, bad: true };
        } finally {
            jobAt[itemId] = Date.now();
            delete jobBusy[itemId];
            if (openId === itemId) refreshSlides();
            syncTimer();
        }
    }

    // Auto check every 60 s while a slideshow recipe with a pending batch is open.
    function syncTimer() {
        const want = !!(el && openId && isSS() && pendingJobs(openId).length);
        if (want && !timer) {
            timer = setInterval(() => {
                if (!el || !openId || !isSS() || !pendingJobs(openId).length) { syncTimer(); return; }
                if (el.offsetParent === null || document.hidden) return; // Studio section not on screen
                fetchJobs(openId);
            }, 60_000);
        } else if (!want && timer) { clearInterval(timer); timer = null; }
    }

    async function submitBatch(it) {
        const slides = it.recipe?.slides || [];
        const t = batchTargets(it, slides);
        if (t.redo || !t.list.length || jobBusy[it.id]) return;
        jobBusy[it.id] = 'submit';
        how[it.id] = {};
        refreshSlides();
        try {
            const body = { itemId: it.id, aspectRatio: '9:16', slides: t.list.map((i) => ({ slide: slideNo(slides[i], i), prompt: imgPrompt(slides[i]) })) };
            const j = await S.api('/studio/images/batch', { method: 'POST', body });
            if (!j.batch) throw new Error('No batch job came back');
            jobs[it.id] = [j.batch, ...(jobs[it.id] || []).filter((b) => b.id !== j.batch.id)];
            (jobSeen[it.id] ||= {})[j.batch.id] = false;
            delete how[it.id]; delete jobNote[it.id];
            S.refreshCosts?.();
        } catch (err) {
            how[it.id] = { err: err.message || 'Could not start the batch' };
        } finally {
            delete jobBusy[it.id];
            refreshSlides();
            syncTimer();
        }
    }

    async function cancelJob(it, id) {
        if (jobBusy[it.id]) return;
        jobBusy[it.id] = id;
        refreshSlides();
        try {
            const j = await S.api(`/studio/images/batches/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
            const nb = j.batch || { id, done: true, state: 'JOB_STATE_CANCELLED' };
            jobs[it.id] = (jobs[it.id] || []).map((b) => (b.id === id ? { ...b, ...nb } : b));
            (jobSeen[it.id] ||= {})[id] = true;
            jobNote[it.id] = { text: 'Batch cancelled. Its slides can be generated again.', bad: false };
            S.refreshCosts?.();
        } catch (err) {
            jobNote[it.id] = { text: `Could not cancel: ${err.message || 'request failed'}`, bad: true };
        } finally {
            delete jobBusy[it.id];
            refreshSlides();
            syncTimer();
        }
    }

    async function generateOne(it, i) {
        const s = (it.recipe?.slides || [])[i]; if (!s || s.app) return false;
        const no = slideNo(s, i);
        (busy[it.id] ||= new Set()).add(no);
        if (errs[it.id]) delete errs[it.id][no];
        refreshSlides();
        let ok = false;
        try {
            const j = await S.api('/studio/images/generate', { method: 'POST', body: { prompt: imgPrompt(s), aspectRatio: '9:16', itemId: it.id, slide: no } });
            if (!j.file) throw new Error('No image came back');
            (imgs[it.id] ||= {})[no] = j.file; ok = true;
        } catch (err) {
            (errs[it.id] ||= {})[no] = err.message || 'Generation failed';
        } finally {
            busy[it.id]?.delete(no);
            refreshSlides();
            S.refreshCosts?.();
        }
        return ok;
    }

    // "Now": the one-by-one run (asked first in the inline how-panel).
    async function generateAll(it) {
        const slides = it.recipe?.slides || [];
        const targets = batchTargets(it, slides);
        if (!targets.list.length || batch[it.id]) return;
        delete how[it.id]; delete jobNote[it.id];
        const n_ = targets.list.length;
        const b = batch[it.id] = { total: n_, done: 0, cancel: false };
        refreshSlides();
        for (const i of targets.list) {
            if (b.cancel) break;
            await generateOne(it, i);
            b.done++;
            refreshSlides();
        }
        delete batch[it.id];
        refreshSlides();
    }

    // Non-app slides without an image (and not in a pending batch); if every one has an image, all of them (regenerate).
    function batchTargets(it, slides) {
        const have = imgs[it.id] || {}, queued = inBatch(it.id);
        const all = slides.map((s, i) => (s.app || queued.has(slideNo(s, i)) ? -1 : i)).filter((i) => i >= 0);
        const missing = all.filter((i) => !have[slideNo(slides[i], i)]);
        return missing.length ? { list: missing, redo: false, partial: missing.length < all.length || queued.size > 0 } : { list: all, redo: true, partial: false };
    }

    // One banner per batch job of this slideshow that is not done yet.
    function jobBanner(it, j) {
        const [word, hint] = stateWord(j.state), nImg = (j.slides || []).length, busy_ = jobBusy[it.id];
        const est_ = j.estimateUsd != null ? `~${money(j.estimateUsd)}` : estBatch(nImg);
        const checked = jobAt[it.id] ? `Checked ${hhmm(new Date(jobAt[it.id]).toISOString())}, again every minute.` : 'Checks every minute while this page is open.';
        return `<div class="us-ss-job" role="status" aria-live="polite">
            <span class="us-ss-job-pulse" aria-hidden="true"></span>
            <div class="us-ss-job-body">
                <p class="us-ss-job-line us-num">Batch running · ${nImg} image${nImg === 1 ? '' : 's'} · ${est_} · started ${esc(hhmm(j.createdAt))}</p>
                <p class="us-ss-job-sub"><span class="us-ss-job-state is-${word}">${word}</span> ${esc(hint)}. ${checked}${j.error ? ` <span class="us-ss-job-warn">Last check failed: ${esc(j.error)}</span>` : ''}</p>
            </div>
            <div class="us-ss-job-acts">
                <button type="button" class="us-btn us-btn-ghost us-btn-sm" data-job-check${busy_ ? ' disabled' : ''}>${icon('refresh')}<span>${busy_ === 'fetch' ? 'Checking…' : 'Check now'}</span></button>
                <button type="button" class="us-btn us-btn-ghost us-btn-sm us-ss-job-cancel" data-job-cancel="${esc(j.id)}"${busy_ ? ' disabled' : ''}>${icon('x')}<span>${busy_ === j.id ? 'Cancelling…' : 'Cancel'}</span></button>
            </div>
        </div>`;
    }

    // Inline "Now or Batch?" panel in place of a confirm dialog.
    function howPanel(it, t) {
        const nn = t.list.length, h = how[it.id] || {}, sub = jobBusy[it.id] === 'submit';
        const canBatch = !t.redo;
        return `<div class="us-ss-how" role="group" aria-labelledby="us-ss-how-q">
            <p class="us-ss-how-q" id="us-ss-how-q">${t.redo ? 'Regenerate' : 'Generate'} <span class="us-num">${nn}</span> image${nn === 1 ? '' : 's'}. How?</p>
            <div class="us-ss-how-opts">
                <button type="button" class="us-ss-how-opt" data-how="now"${sub ? ' disabled' : ''}>
                    <span class="us-ss-how-t">Now</span><strong class="us-num">${est(nn)}</strong>
                    <span class="us-ss-how-s">Ready in about a minute, one by one.</span>
                </button>
                ${canBatch ? `<button type="button" class="us-ss-how-opt is-batch" data-how="batch"${sub ? ' disabled' : ''}>
                    <span class="us-ss-how-t">Batch <span class="us-chip is-accent is-small">half price</span></span><strong class="us-num">${estBatch(nn)}</strong>
                    <span class="us-ss-how-s">${sub ? 'Starting the batch…' : 'Ready within 24 h. Usually a few hours.'}</span>
                </button>` : ''}
            </div>
            ${h.err ? `<p class="us-ss-err" role="alert">${icon('x')}<span>${esc(h.err)}</span></p>` : ''}
            <p class="us-ss-batch-note">Every image is billed, also failed ones.${canBatch ? '' : ' Batch only covers slides without an image.'} <button type="button" class="us-link" data-how-close${sub ? ' disabled' : ''}>Not now</button></p>
        </div>`;
    }

    function batchBar(it, slides) {
        const t = batchTargets(it, slides), b = batch[it.id];
        const note = jobNote[it.id];
        const noteHtml = note ? `<p class="us-ss-job-note${note.bad ? ' is-bad' : ''}" role="status">${icon(note.bad ? 'x' : 'check')}<span class="us-num">${esc(note.text)}</span><button type="button" class="us-link" data-job-note-x>Hide</button></p>` : '';
        const banners = pendingJobs(it.id).map((j) => jobBanner(it, j)).join('');
        return `${banners}${noteHtml}${barCore(it, t, b)}`;
    }

    function barCore(it, t, b) {
        if (!t.list.length) return '';
        if (how[it.id] && !b) return howPanel(it, t);
        if (b) {
            return `<div class="us-ss-batch is-running" role="status" aria-live="polite">
                <span class="us-ss-batch-txt us-num">${b.cancel ? 'Stopping after this image' : `Image ${Math.min(b.done + 1, b.total)} of ${b.total}`}</span>
                <span class="us-ss-batch-bar" aria-hidden="true"><span style="width:${Math.round((b.done / b.total) * 100)}%"></span></span>
                <button type="button" class="us-btn us-btn-ghost us-btn-sm" data-gen-cancel${b.cancel ? ' disabled' : ''}>${icon('x')}<span>Cancel</span></button>
            </div>`;
        }
        const nn = t.list.length;
        const label = t.redo ? `Regenerate all ${nn} images` : t.partial ? `Generate ${nn} missing image${nn === 1 ? '' : 's'}` : `Generate all ${nn} images`;
        return `<div class="us-ss-batch">
            <button type="button" class="us-btn us-btn-secondary us-btn-sm" data-gen-all>${icon('image')}<span>${label} · <span class="us-num">${est(nn)}</span></span></button>
            <span class="us-ss-batch-note">Nano Banana 3 at 1K. App slides use your real screenshot.</span>
        </div>`;
    }

    function slideCard(it, s, i, opts) {
        const t = slideText(it, s, i, opts), no = slideNo(s, i);
        const file = !s.app ? (imgs[it.id] || {})[no] : null;
        const isBusy = !!busy[it.id]?.has(no), err = errs[it.id]?.[no];
        const queued = !s.app && inBatch(it.id).has(no);
        const tools = s.app
            ? `<p class="us-ss-note">${icon('frame')}<span>Use your app screenshot</span></p>`
            : queued ? `<p class="us-ss-note is-queued">${icon('layers')}<span>In the batch, ready within 24 h</span></p>`
            : `<div class="us-ss-actions">
                <button type="button" class="us-btn us-btn-ghost us-btn-sm us-ss-gen" data-gen="${i}"${isBusy || batch[it.id] ? ' disabled' : ''}>${icon(file ? 'refresh' : 'image')}<span>${isBusy ? 'Generating…' : file ? 'Regenerate' : `Generate image · <span class="us-num">~$0.03</span>`}</span></button>
                ${file ? `<a class="us-icon-btn us-ss-dl" href="${esc(mediaUrl(file))}&download=1" download aria-label="Download slide ${esc(no)} image" title="Download">${icon('download')}</a>` : ''}
            </div>`;
        return `<button type="button" class="us-ss-card${s.app ? ' is-app' : ''}${file ? ' has-photo' : ''}${isBusy ? ' is-busy' : ''}" data-slide="${i}" data-copy="${esc(t)}" aria-label="Slide ${esc(no)}${s.app ? ', app slide' : ''}: copy text">
                <span class="us-ss-frame">
                    ${file ? `<img class="us-ss-photo" src="${esc(mediaUrl(file))}" alt="" loading="lazy" onerror="this.closest('.us-ss-card').classList.remove('has-photo');this.remove()"><span class="us-ss-scrim" aria-hidden="true"></span>` : ''}
                    ${isBusy ? '<span class="us-ss-busy us-skel" aria-hidden="true"></span>' : ''}
                    <span class="us-ss-n us-num">${esc(no)}</span>
                    ${s.app ? '<span class="us-chip is-accent is-small us-ss-app">app</span>' : ''}
                    ${queued ? '<span class="us-chip is-small us-ss-app us-ss-queued">in batch</span>' : ''}
                    <span class="us-ss-text">${esc(t)}</span>
                    <span class="us-ss-copied">${icon('check')}<span>Copied</span></span>
                </span>
                ${s.image ? `<span class="us-ss-img">${esc(s.image)}</span>` : ''}
            </button>
            ${tools}
            ${err ? `<p class="us-ss-err" role="alert">${icon('x')}<span>${esc(err)}</span></p>` : ''}`;
    }

    // Re-draw the cards + batch bar in place (keeps scroll position of the row).
    function refreshSlides() {
        if (!el || !openId || !isSS()) return;
        const it = byId(openId); if (!it) return;
        const slides = it.recipe?.slides || [], opts = it.recipe?.textOnScreen?.options || [];
        el.querySelectorAll('.us-ss-row > li[data-li]').forEach((li) => {
            const i = +li.dataset.li; if (slides[i]) li.innerHTML = slideCard(it, slides[i], i, opts);
        });
        const bb = el.querySelector('[data-batch-slot]');
        if (bb) bb.innerHTML = batchBar(it, slides);
    }

    function slidesSec(it, slides, opts) {
        const sel = pick[it.id];
        const hooks = opts.length ? `<div class="us-rc-opts us-ss-hooks">
            <p class="us-rc-label">Pick a slide-1 hook</p>
            ${opts.map((t, i) => `<button type="button" class="us-rc-opt${i === sel ? ' is-picked' : ''}" data-opt="${i}" data-copy="${esc(t)}" aria-pressed="${i === sel}">
                <span class="us-rc-opt-text">${esc(t)}</span>
                <span class="us-rc-opt-act">${icon('copy')}${icon('check', 'us-ico-done')}<span class="us-copy-word">Copy</span><span class="us-copied-word">Copied</span></span>
            </button>`).join('')}
        </div>` : '';
        const cards = slides.length ? `<div class="us-ss-top">
                <p class="us-rc-hint">Tap a slide to copy its text.</p>
                <button type="button" class="us-btn us-btn-ghost us-btn-sm" data-copy-all>${icon('copy')}${icon('check', 'us-ico-done')}<span class="us-copy-word">Copy all slide texts</span><span class="us-copied-word">Copied</span></button>
            </div>
            <div data-batch-slot>${batchBar(it, slides)}</div>
            <ol class="us-ss-row">${slides.map((s, i) => `<li data-li="${i}">${slideCard(it, s, i, opts)}</li>`).join('')}</ol>` : '<p class="us-muted">No slides yet.</p>';
        return sec(4, 'The slides', `${hooks}${cards}`, 'us-ss');
    }

    function recipeView(it) {
        const o = it.original || {}, r = it.recipe || {}, tos = r.textOnScreen || {}, snd = r.sound || {};
        const ticks = loadTicks(it.id);
        const opts = tos.options || [];
        const sel = Math.min(pick[it.id] ?? 0, Math.max(opts.length - 1, 0));
        const stats = [n(o.plays) != null ? `<li><strong class="us-num">${k(o.plays)}</strong><span>plays</span></li>` : '',
            pct(o.sharePct) ? `<li><strong class="us-num">${pct(o.sharePct)}</strong><span>shared</span></li>` : '',
            pct(o.savePct) ? `<li><strong class="us-num">${pct(o.savePct)}</strong><span>saved</span></li>` : ''].join('');

        const watch = sec(1, 'Watch the original', `
            <a class="us-rc-orig" href="${esc(o.url || '#')}" target="_blank" rel="noopener" aria-label="Open the original by ${esc(o.handle || '')} in a new tab">
                ${cover(o.cover, `Cover of the original by ${o.handle || 'the creator'}`, 'us-rc-orig-cover')}
                <span class="us-rc-orig-open">${icon('external')}<span>Open on TikTok</span></span>
            </a>
            <p class="us-rc-by">${esc(o.handle ? `@${String(o.handle).replace(/^@/, '')}` : '')}${o.app ? ` <span class="us-muted">· ${esc(o.app)}</span>` : ''}</p>
            ${stats ? `<ul class="us-rc-stats">${stats}</ul>` : ''}
            ${o.whatHappens ? `<p class="us-rc-text">${esc(o.whatHappens)}</p>` : ''}
            ${(it.moreExamples || []).length ? `<div class="us-rc-more"><p class="us-rc-label">More examples</p><ul>${it.moreExamples.map((m) => `<li><a href="${esc(m.url || '#')}" target="_blank" rel="noopener" title="${esc(`@${String(m.handle || '').replace(/^@/, '')}${m.plays ? ` · ${k(m.plays)} plays` : ''}`)}">${cover(m.cover, `Example by ${m.handle || 'a creator'}`, 'us-rc-more-cover')}<span class="us-num">${m.plays ? k(m.plays) : esc(m.handle || '')}</span></a></li>`).join('')}</ul></div>` : ''}
        `, 'us-rc-watch');

        const ss = isSS(), slides = Array.isArray(r.slides) ? r.slides : [];
        const nSlides = n(r.lengthSec) ?? (slides.length || null);
        const need = sec(2, 'What you need', `
            <ul class="us-rc-facts">
                ${n(r.filmMinutes) != null ? `<li><strong class="us-num">${r.filmMinutes} min</strong><span>${ss ? 'to make' : 'to film'}</span></li>` : ''}
                ${ss ? (nSlides != null ? `<li><strong class="us-num">${nSlides}</strong><span>slides</span></li>` : '')
                    : (n(r.lengthSec) != null ? `<li><strong class="us-num">${r.lengthSec} s</strong><span>final length</span></li>` : '')}
            </ul>
            ${(r.youNeed || []).length ? `<ul class="us-rc-need">${r.youNeed.map((x) => `<li>${icon('check')}<span>${esc(x)}</span></li>`).join('')}</ul>` : ''}`);

        const steps = r.steps || [];
        const film = sec(3, ss ? 'Make it' : 'Film it', `${steps.length ? `${progress(steps, 'steps', ticks)}${checklist(steps, 'steps', ticks, true)}` : '<p class="us-muted">No steps yet.</p>'}`);

        const text = ss ? slidesSec(it, slides, opts) : sec(4, 'Text on screen', `
            <div class="us-rc-textgrid">
                <div class="us-rc-opts">
                    <p class="us-rc-hint">Tap one to copy it. It shows in the preview.</p>
                    ${opts.map((t, i) => `<button type="button" class="us-rc-opt${i === sel ? ' is-picked' : ''}" data-opt="${i}" data-copy="${esc(t)}" aria-pressed="${i === sel}">
                        <span class="us-rc-opt-text">${esc(t)}</span>
                        <span class="us-rc-opt-act">${icon('copy')}${icon('check', 'us-ico-done')}<span class="us-copy-word">Copy</span><span class="us-copied-word">Copied</span></span>
                    </button>`).join('')}
                    ${tos.when ? `<p class="us-rc-kv"><span class="us-rc-label">When</span>${esc(tos.when)}</p>` : ''}
                    ${tos.style ? `<p class="us-rc-kv"><span class="us-rc-label">Style</span>${esc(tos.style)}</p>` : ''}
                </div>
                <figure class="us-mock">
                    <div class="us-mock-frame">
                        <div class="us-mock-bg"${o.cover ? ` style="background-image:url('${esc(media(o.cover))}')"` : ''}></div>
                        <span class="us-mock-safe" aria-hidden="true"></span>
                        <p class="us-mock-text">${esc(opts[sel] || '')}</p>
                    </div>
                    <figcaption>Preview. The original is blurred so its own text does not clash. Dashed line = safe zone.</figcaption>
                </figure>
            </div>`);

        const sound = sec(5, 'Sound', `
            ${(snd.search || []).length ? `<p class="us-rc-hint">Search these in TikTok's sound library. Tap to copy.</p><ul class="us-chips us-rc-sounds">${snd.search.map((s) => `<li><button type="button" class="us-chip is-btn" data-copy="${esc(s)}">${icon('copy')}${icon('check', 'us-ico-done')}<span>${esc(s)}</span></button></li>`).join('')}</ul>` : ''}
            ${snd.why ? `<p class="us-rc-text">${esc(snd.why)}</p>` : ''}`);

        const capText = [r.caption || '', (r.hashtags || []).map(tag).join(' ')].filter(Boolean).join('\n\n');
        const caption = sec(6, 'Caption &amp; pinned comment', `
            ${capText ? copyBlock('Caption + hashtags', capText) : ''}
            ${r.pinnedComment ? copyBlock('Pinned comment', r.pinnedComment) : ''}`);

        const before = r.beforePosting || [];
        const post = sec(7, 'Before posting', before.length ? `${progress(before, 'before', ticks)}${checklist(before, 'before', ticks, false)}` : '<p class="us-muted">Nothing to check.</p>');

        return `<div class="us-rc" data-item="${esc(it.id)}">
            <button type="button" class="us-back us-rc-back" data-home>${icon('back')}<span>${isSS() ? 'Top 5 slideshows' : 'Top 5'}</span></button>
            <header class="us-rc-head">
                <span class="us-rc-rank us-num">#${esc(it.rank)}</span>
                <div><h2>${esc(it.name)}</h2>${it.why ? `<p>${esc(it.why)}</p>` : ''}</div>
            </header>
            <div class="us-rc-grid">
                <aside class="us-rc-aside">${watch}</aside>
                <div class="us-rc-main">
                    ${need}${film}${text}${sound}${caption}${post}
                    <div class="us-rc-done">
                        <button type="button" class="us-btn us-btn-primary" data-posted>${icon('check')}<span>I posted it</span></button>
                        ${it.formatId ? `<button type="button" class="us-btn us-btn-ghost" data-lab="${esc(it.formatId)}">${icon('lab')}<span>Write more versions</span></button>` : ''}
                    </div>
                </div>
            </div>
        </div>`;
    }

    function render() {
        if (!el) return;
        const it = openId ? byId(openId) : null;
        el.innerHTML = it ? recipeView(it) : listView();
        if (it && isSS()) {
            loadImages(it.id);
            // First open, or a pending job and the last check is older than 20 s.
            if (jobs[it.id] === undefined || (pendingJobs(it.id).length && Date.now() - (jobAt[it.id] || 0) > 20_000)) fetchJobs(it.id);
        }
        syncTimer();
    }

    // ---------- events ----------
    function onClick(e) {
        const t = e.target;
        const open = t.closest('[data-open]');
        if (open) { S.go('top5', params({ id: open.dataset.open })); return; }
        if (t.closest('[data-home]')) { S.go('top5', params()); return; }
        const kb = t.closest('[data-kind]');
        if (kb && kb.closest('.us-seg')) {
            if (kb.dataset.kind !== kind) {
                // onShow picks the new kind up from the params / localStorage and re-renders.
                const nk = kb.dataset.kind;
                try { localStorage.setItem(KIND_KEY, nk); } catch { /* quota */ }
                S.go('top5', nk === 'slideshow' ? { kind: 'slideshow' } : {});
            }
            return;
        }
        if (t.closest('[data-reload]')) { S.state.refresh(dataKey()); return; }
        const gen = t.closest('[data-gen]');
        if (gen) { const it = byId(openId); if (it && !gen.disabled) generateOne(it, +gen.dataset.gen); return; }
        if (t.closest('[data-gen-all]')) { const it = byId(openId); if (it && !batch[it.id]) { how[it.id] = {}; refreshSlides(); el.querySelector('[data-how="now"]')?.focus(); } return; }
        const hw = t.closest('[data-how]');
        if (hw) { const it = byId(openId); if (it && !hw.disabled) { if (hw.dataset.how === 'batch') submitBatch(it); else generateAll(it); } return; }
        if (t.closest('[data-how-close]')) { delete how[openId]; refreshSlides(); el.querySelector('[data-gen-all]')?.focus(); return; }
        if (t.closest('[data-job-check]')) { if (openId) fetchJobs(openId); return; }
        const jc = t.closest('[data-job-cancel]');
        if (jc) { const it = byId(openId); if (it && !jc.disabled) cancelJob(it, jc.dataset.jobCancel); return; }
        if (t.closest('[data-job-note-x]')) { delete jobNote[openId]; refreshSlides(); return; }
        if (t.closest('[data-gen-cancel]')) { const b = batch[openId]; if (b) { b.cancel = true; refreshSlides(); } return; }
        if (t.closest('.us-ss-dl')) return;
        const all = t.closest('[data-copy-all]');
        if (all) { const it = byId(openId); if (it) S.copyText(allSlideTexts(it, it.recipe?.slides || [], it.recipe?.textOnScreen?.options || []), all); return; }
        if (t.closest('[data-posted]')) { S.go('tracker', {}); return; }
        const lab = t.closest('[data-lab]');
        if (lab) { S.go('lab', { formatId: lab.dataset.lab }); return; }
        const reset = t.closest('[data-reset]');
        if (reset) {
            const tk = loadTicks(openId); delete tk[reset.dataset.reset]; saveTicks(openId, tk);
            const kind = reset.dataset.reset;
            el.querySelectorAll(`[data-tick="${kind}"]`).forEach((c) => { c.checked = false; c.closest('.us-rc-check').classList.remove('is-done'); });
            updateProgress(kind); return;
        }
        const opt = t.closest('[data-opt]');
        if (opt) {
            pick[openId] = +opt.dataset.opt;
            el.querySelectorAll('[data-opt]').forEach((b) => { const on = b === opt; b.classList.toggle('is-picked', on); b.setAttribute('aria-pressed', String(on)); });
            const txt = opt.querySelector('.us-rc-opt-text').textContent;
            const mt = el.querySelector('.us-mock-text'); if (mt) mt.textContent = txt;
            const c1 = el.querySelector('[data-slide="0"]');
            if (c1) { c1.dataset.copy = txt; c1.querySelector('.us-ss-text').textContent = txt; c1.classList.remove('is-swapped'); void c1.offsetWidth; c1.classList.add('is-swapped'); }
        }
        const c = t.closest('[data-copy]');
        if (c) S.copyText(c.dataset.copy, c);
    }
    function updateProgress(kind) {
        const p = el.querySelector(`[data-progress="${kind}"]`); if (!p) return;
        const boxes = el.querySelectorAll(`[data-tick="${kind}"]`);
        const d = [...boxes].filter((b) => b.checked).length;
        p.innerHTML = `${d} of ${boxes.length} done${d ? ' <button type="button" class="us-link" data-reset="' + kind + '">Reset</button>' : ''}`;
    }
    function onChange(e) {
        const c = e.target.closest('[data-tick]'); if (!c || !openId) return;
        const kind = c.dataset.tick, i = +c.dataset.i;
        const tk = loadTicks(openId);
        const set = new Set(tk[kind] || []);
        if (c.checked) set.add(i); else set.delete(i);
        tk[kind] = [...set].sort((a, b) => a - b); saveTicks(openId, tk);
        c.closest('.us-rc-check').classList.toggle('is-done', c.checked);
        updateProgress(kind);
    }

    S.register('top5', {
        mount(node, ctx) {
            el = node; el.classList.add('us-top5');
            el.addEventListener('click', onClick);
            el.addEventListener('change', onChange);
            S.state.subscribe((kd) => { if (kd === dataKey()) render(); });
            setKindFrom(ctx.params);
            openId = ctx.params.id || null;
            render();
        },
        onShow(ctx) {
            const next = ctx.params.id || null, prevKind = kind;
            setKindFrom(ctx.params);
            const changed = next !== openId || kind !== prevKind;
            openId = next;
            if (changed || !el.children.length) {
                render();
                const root = el.closest('.us-root');
                if (changed && root && root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start' });
            }
        },
    });
})();
