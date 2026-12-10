// UGC Studio · Playbook: ranked format library from GET /studio/formats.
// #1 is a large "test this next" hero; the rest sit in a ranked list that expands inline.
(() => {
    const S = window.UgcStudio;
    if (!S) return;
    const { esc, k, icon, mediaUrl } = S;

    const FACE = { face: 'Face on camera', hands: 'Hands only', none: 'No person' };
    const VOICE = { silent: 'Silent', borrowed: 'Borrowed sound' };
    const KPI = { shares: 'Built for shares', saves: 'Built for saves', comments: 'Built for comments', views: 'Built for views' };
    const ROLE = { hook: 'Hook', beat: 'Beat', pacer: 'Pacer', cta: 'CTA' };

    // Media paths in formats.json are relative to outlier_finder/; bare file names live in studio/media/.
    const rel = (p) => (!p ? '' : /^(studio|references|runs)\//.test(p) ? p : `studio/media/${p}`);
    const posterOf = (f) => rel(f.poster || `studio/media/${f.id}.jpg`);
    const len = (f) => (Array.isArray(f.lengthSec) ? `${f.lengthSec[0]}–${f.lengthSec[1]} s` : '');

    let el = null;
    const previews = new Set();

    // ---------- small renderers ----------
    const chips = (f) => `<ul class="us-chips">
        <li class="us-chip${f.lane === '80' ? ' is-accent' : ''}">${f.lane === '80' ? '80 lane · proven' : '20 lane · experiment'}</li>
        <li class="us-chip">${esc(FACE[f.face] || f.face)}</li>
        <li class="us-chip">${esc(VOICE[f.voice] || f.voice)}</li>
        ${len(f) ? `<li class="us-chip us-num">${len(f)}</li>` : ''}
        ${f.effortMin ? `<li class="us-chip us-num">${f.effortMin} min to film</li>` : ''}
        ${f.kpi ? `<li class="us-chip">${esc(KPI[f.kpi] || f.kpi)}</li>` : ''}
    </ul>`;

    const why = (f) => (f.mechanism ? `<p class="us-why"><span class="us-why-label">Why it works</span>${esc(f.mechanism)}</p>` : '');

    const proofStrip = (f) => {
        const list = f.proof || [];
        if (!list.length) return '';
        return `<ul class="us-proof" aria-label="Proof">${list.map((p) => {
            const stats = [p.plays ? `${k(p.plays)} plays` : '', p.sharePct != null ? `${p.sharePct} % share` : '', p.savePct != null ? `${p.savePct} % save` : ''].filter(Boolean).join(' · ');
            const inner = `<span class="us-proof-img">${p.cover ? `<img src="${esc(mediaUrl(rel(p.cover)))}" alt="Cover of ${esc(p.label)}" loading="lazy" onerror="this.remove()">` : ''}${icon('play', 'us-proof-play')}</span>
                <span class="us-proof-txt"><span class="us-proof-label">${esc(p.label)}</span><span class="us-proof-stats us-num">${esc(stats || p.handle || '')}</span></span>`;
            return `<li>${p.url ? `<a class="us-proof-item" href="${esc(p.url)}" target="_blank" rel="noopener" title="${esc(p.note || '')}">${inner}</a>` : `<div class="us-proof-item" title="${esc(p.note || '')}">${inner}</div>`}</li>`;
        }).join('')}</ul>`;
    };

    const shotBar = (f) => {
        const shots = f.shots || [];
        if (!shots.length) return '';
        const total = shots.reduce((a, s) => a + (+s.sec || 0), 0) || 1;
        return `<div class="us-block">
            <h4 class="us-h4">Shot list <span class="us-num us-muted">${total} s</span></h4>
            <div class="us-shotbar" role="list">${shots.map((s) => `<div class="us-shot-seg" role="listitem" style="flex-grow:${Math.max(+s.sec || 0.5, 0.5)}" title="${esc(`${s.n}. ${s.what} · ${s.sec} s`)}"><span class="us-num">${s.n}</span><span class="us-shot-sec us-num">${s.sec}s</span></div>`).join('')}</div>
            <ol class="us-shots">${shots.map((s) => `<li><span class="us-shot-n us-num">${s.n}</span><div><p class="us-shot-what">${esc(s.what)} <span class="us-muted us-num">${s.sec} s</span></p><p class="us-shot-meta">${esc(s.framing)}${s.tip ? ` · <em>${esc(s.tip)}</em>` : ''}</p></div></li>`).join('')}</ol>
        </div>`;
    };

    const copyRow = (label, text) => (text ? `<div class="us-copy-row"><div><p class="us-copy-label">${label}</p><p class="us-copy-text">${esc(text)}</p></div><button type="button" class="us-icon-btn" data-copy="${esc(text)}" aria-label="Copy ${label.toLowerCase()}">${icon('copy')}${icon('check', 'us-ico-done')}</button></div>` : '');

    const phone = (f) => `<div class="us-phone-wrap">
        <div class="us-phone" data-phone="${esc(f.id)}" style="--poster:url('${esc(mediaUrl(posterOf(f)))}')">
            <div class="us-phone-poster"></div>
            ${f.pacer ? '<div class="us-pacer" aria-hidden="true"><span class="us-pacer-ring"></span><span class="us-pacer-word">in</span></div>' : ''}
            <p class="us-phone-text" aria-live="off"></p>
            <div class="us-safe" aria-hidden="true"><span class="us-safe-top"></span><span class="us-safe-bottom"></span><span class="us-safe-right"></span></div>
            <div class="us-phone-progress"><span></span></div>
        </div>
        <div class="us-phone-ctrl">
            <button type="button" class="us-icon-btn us-phone-play" aria-label="Play text preview">${icon('play', 'us-ico-play')}${icon('pause', 'us-ico-pause')}</button>
            <span class="us-phone-time us-num">0.0 s</span>
            <label class="us-toggle"><input type="checkbox" class="us-safe-toggle"><span>Safe zones</span></label>
        </div>
    </div>`;

    function detail(f) {
        const ref = f.reference || {};
        return `<div class="us-detail">
            <div class="us-detail-media">
                ${phone(f)}
                ${ref.video ? `<figure class="us-ref"><video controls preload="none" playsinline poster="${esc(mediaUrl(posterOf(f)))}" src="${esc(mediaUrl(ref.video))}"></video><figcaption>Reference video</figcaption></figure>` : ''}
            </div>
            <div class="us-detail-body">
                ${ref.frames ? `<figure class="us-frames"><img src="${esc(mediaUrl(ref.frames))}" alt="Frame strip of the reference video for ${esc(f.name)}" loading="lazy" onerror="this.closest('figure').remove()"><figcaption>Reference frames</figcaption></figure>` : ''}
                ${shotBar(f)}
                ${f.appPlacement ? `<p class="us-note"><strong>App placement</strong> ${esc(f.appPlacement)}</p>` : ''}
                ${(f.hookBank || []).length ? `<div class="us-block"><h4 class="us-h4">Hook bank</h4><ul class="us-hooks">${f.hookBank.map((h) => `<li><span>${esc(h)}</span><button type="button" class="us-icon-btn" data-copy="${esc(h)}" aria-label="Copy hook">${icon('copy')}${icon('check', 'us-ico-done')}</button></li>`).join('')}</ul></div>` : ''}
                ${f.sound ? `<div class="us-block"><h4 class="us-h4">Sound <span class="us-chip is-small">${esc(f.sound.type || '')}</span></h4>
                    ${(f.sound.search || []).length ? `<ul class="us-chips">${f.sound.search.map((s) => `<li><button type="button" class="us-chip is-btn" data-copy="${esc(s)}" title="Copy search term">${esc(s)}</button></li>`).join('')}</ul>` : ''}
                    ${f.sound.note ? `<p class="us-muted us-small">${esc(f.sound.note)}</p>` : ''}</div>` : ''}
                <div class="us-block">${copyRow('Caption', f.captionTemplate)}${copyRow('Pinned comment', f.pinnedComment)}</div>
                ${(f.variantAxes || []).length ? `<p class="us-note"><strong>Vary between posts</strong> ${f.variantAxes.map(esc).join(' · ')}</p>` : ''}
                ${(f.dont || []).length ? `<div class="us-block us-dont"><h4 class="us-h4">Don't</h4><ul>${f.dont.map((d) => `<li>${icon('x')}<span>${esc(d)}</span></li>`).join('')}</ul></div>` : ''}
            </div>
        </div>`;
    }

    function hero(f) {
        return `<article class="us-hero" data-format="${esc(f.id)}">
            <div class="us-hero-head">
                <div class="us-hero-rank"><span class="us-num">#${f.rank}</span><span>Test this next</span></div>
                <div class="us-hero-title">
                    <h3>${esc(f.name)}</h3>
                    <p class="us-lede">${esc(f.oneLiner)}</p>
                </div>
                <button type="button" class="us-btn us-btn-primary" data-write="${esc(f.id)}">${icon('lab')}<span>Write variants</span></button>
            </div>
            ${why(f)}
            ${chips(f)}
            ${proofStrip(f)}
            ${detail(f)}
        </article>`;
    }

    function row(f) {
        return `<li class="us-frow" data-format="${esc(f.id)}">
            <div class="us-frow-main">
                <span class="us-frow-rank us-num">${f.rank}</span>
                <div class="us-frow-body">
                    <div class="us-frow-title"><h3>${esc(f.name)}</h3>${f.status && f.status !== 'proven' ? `<span class="us-flag">${esc(f.status)}</span>` : ''}</div>
                    <p class="us-frow-line">${esc(f.oneLiner)}</p>
                    ${why(f)}
                    ${chips(f)}
                </div>
                <div class="us-frow-side">
                    ${proofStrip(f)}
                    <div class="us-frow-actions">
                        <button type="button" class="us-btn us-btn-ghost" data-expand aria-expanded="false">${icon('frame')}<span>Open playbook</span></button>
                        <button type="button" class="us-btn us-btn-secondary" data-write="${esc(f.id)}">${icon('lab')}<span>Write variants</span></button>
                    </div>
                </div>
            </div>
            <div class="us-frow-detail" hidden></div>
        </li>`;
    }

    const skeleton = () => `<div class="us-hero is-skel"><span class="us-skel" style="width:38%;height:28px"></span><span class="us-skel" style="width:70%;height:14px"></span><span class="us-skel" style="width:90%;height:44px"></span><div class="us-skel-row"><span class="us-skel" style="width:180px;aspect-ratio:9/16"></span><span class="us-skel" style="flex:1;height:220px"></span></div></div>
        <ul class="us-flist">${[1, 2, 3].map(() => '<li class="us-frow is-skel"><span class="us-skel" style="width:60%;height:18px"></span><span class="us-skel" style="width:85%;height:12px"></span></li>').join('')}</ul>`;

    function render() {
        if (!el) return;
        stopAll(); previews.clear();
        const st = S.state;
        const err = st.errors.formats;
        if (st.formats == null || (st.loading.formats && !st.formats.length)) { el.innerHTML = skeleton(); return; }
        const list = [...st.formats].filter((f) => f.status !== 'parked').sort((a, b) => (a.rank || 99) - (b.rank || 99));
        const parked = st.formats.filter((f) => f.status === 'parked');
        if (!list.length) {
            const missing = !err || err.status === 404;
            el.innerHTML = `<div class="us-empty${missing ? '' : ' is-error'}">${icon('playbook', 'us-empty-ico')}
                <h3>${missing ? 'Playbook not built yet' : 'Could not load the playbook'}</h3>
                <p>${missing ? 'formats.json is missing in research/tiktok/outlier_finder/studio/. The data builder writes it from the UGC research files.' : `${esc(err.message)}. Is the API on port 3001 running?`}</p>
                <button type="button" class="us-btn us-btn-secondary" data-reload>${icon('refresh')}<span>Try again</span></button>
            </div>`;
            return;
        }
        const [first, ...rest] = list;
        el.innerHTML = `
            <div class="us-sec-head"><div><h3 class="us-sec-title">Format playbook</h3><p class="us-sec-hint">${list.length} formats ranked by what to test first${st.formatsUpdatedAt ? `, updated ${esc(String(st.formatsUpdatedAt).slice(0, 10))}` : ''}.</p></div></div>
            ${hero(first)}
            ${rest.length ? `<ol class="us-flist" aria-label="More formats">${rest.map(row).join('')}</ol>` : ''}
            ${parked.length ? `<p class="us-note us-parked"><strong>Parked</strong> ${parked.map((f) => esc(f.name)).join(' · ')}</p>` : ''}`;
        const heroPhone = el.querySelector('.us-hero .us-phone-wrap');
        if (heroPhone) attachPreview(heroPhone, first);
    }

    // ---------- phone text-timeline preview ----------
    function attachPreview(wrap, f) {
        const phoneEl = wrap.querySelector('.us-phone');
        const textEl = phoneEl.querySelector('.us-phone-text');
        const bar = phoneEl.querySelector('.us-phone-progress span');
        const timeEl = wrap.querySelector('.us-phone-time');
        const btn = wrap.querySelector('.us-phone-play');
        const pacerEl = phoneEl.querySelector('.us-pacer');
        const cues = (f.textTimeline || []).slice().sort((a, b) => a.from - b.from);
        const dur = Math.max(...cues.map((c) => +c.to || 0), Array.isArray(f.lengthSec) ? f.lengthSec[0] : 0, 3);
        const p = { playing: false, t: 0, raf: 0, last: 0, cue: null, f };

        function paint(t) {
            const cue = cues.find((c) => t >= c.from && t < c.to) || null;
            if (cue !== p.cue) {
                p.cue = cue;
                textEl.classList.remove('is-in');
                textEl.dataset.role = cue?.role || '';
                if (pacerEl) pacerEl.classList.toggle('is-on', cue?.role === 'pacer' || (!cues.some((c) => c.role === 'pacer') && t > (cues[0]?.to || 0)));
                textEl.textContent = cue?.text || '';
                if (cue) { void textEl.offsetWidth; textEl.classList.add('is-in'); }
            }
            bar.style.transform = `scaleX(${Math.min(t / dur, 1)})`;
            timeEl.textContent = `${t.toFixed(1)} s`;
            if (pacerEl && f.pacer) {
                const cyc = (+f.pacer.inSec || 4) + (+f.pacer.outSec || 4);
                const ph = t % cyc, inhale = ph < f.pacer.inSec;
                const prog = inhale ? ph / f.pacer.inSec : 1 - (ph - f.pacer.inSec) / f.pacer.outSec;
                const ease = 0.5 - Math.cos(Math.PI * prog) / 2;
                pacerEl.style.setProperty('--s', (0.55 + 0.45 * ease).toFixed(3));
                pacerEl.querySelector('.us-pacer-word').textContent = inhale ? 'in' : 'out';
            }
        }
        function tick(now) {
            if (!p.playing) return;
            if (!wrap.isConnected || wrap.offsetParent === null) { p.stop(); return; } // section or tab hidden
            p.t += (now - p.last) / 1000; p.last = now;
            if (p.t >= dur) p.t = 0;
            paint(p.t);
            p.raf = requestAnimationFrame(tick);
        }
        p.play = () => { stopAll(); p.playing = true; p.last = performance.now(); wrap.classList.add('is-playing'); btn.setAttribute('aria-label', 'Pause text preview'); p.raf = requestAnimationFrame(tick); };
        p.stop = () => { p.playing = false; cancelAnimationFrame(p.raf); wrap.classList.remove('is-playing'); btn.setAttribute('aria-label', 'Play text preview'); };
        btn.addEventListener('click', () => (p.playing ? p.stop() : p.play()));
        wrap.querySelector('.us-safe-toggle').addEventListener('change', (e) => phoneEl.classList.toggle('show-safe', e.target.checked));
        phoneEl.addEventListener('click', () => (p.playing ? p.stop() : p.play()));
        paint(cues[0] ? cues[0].from + 0.01 : 0);
        previews.add(p);
    }
    function stopAll() { previews.forEach((p) => p.playing && p.stop()); }

    // ---------- events ----------
    function onClick(e) {
        const w = e.target.closest('[data-write]');
        if (w) { S.go('lab', { formatId: w.dataset.write }); return; }
        const c = e.target.closest('[data-copy]');
        if (c) { S.copyText(c.dataset.copy, c); return; }
        if (e.target.closest('[data-reload]')) { S.state.refresh('formats'); return; }
        const x = e.target.closest('[data-expand]');
        if (x) {
            const li = x.closest('.us-frow'), box = li.querySelector('.us-frow-detail');
            const open = box.hidden;
            if (open && !box.dataset.built) {
                const f = S.state.formatById(li.dataset.format);
                box.innerHTML = detail(f); box.dataset.built = '1';
                attachPreview(box.querySelector('.us-phone-wrap'), f);
            }
            box.hidden = !open; li.classList.toggle('is-open', open);
            x.setAttribute('aria-expanded', String(open));
            x.querySelector('span').textContent = open ? 'Close playbook' : 'Open playbook';
            if (!open) stopAll();
        }
    }

    S.register('playbook', {
        mount(node) {
            el = node; el.classList.add('us-playbook');
            el.addEventListener('click', onClick);
            S.state.subscribe((kind) => { if (kind === 'formats') render(); });
            render();
        },
        onShow() { if (S.state.formats && !el.children.length) render(); },
    });
    // Stop animation when another section or tab takes over.
    window.addEventListener('hashchange', stopAll);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); });
})();
