// UGC Studio, Shoot mode: phone-first filming helper. Pre-flight checklist, shot cards with a
// 3-2-1 + countdown timer, a full-screen breathing pacer (Wake Lock), and an "open on phone" QR code.
// Needs client/studio/shell.js (window.UgcStudio).
(() => {
    if (!window.UgcStudio) return;
    const S = window.UgcStudio;
    const esc = S.esc;

    const ICONS = {
        phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
        check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
        x: '<path d="M6 6l12 12M18 6L6 18"/>',
        left: '<path d="M15 6l-6 6 6 6"/>',
        right: '<path d="M9 6l6 6-6 6"/>',
        redo: '<path d="M4 11a8 8 0 1 1 2.3 5.7M4 4v7h7"/>',
        wind: '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7"/>',
        film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
        alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>',
        copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
    };
    const ic = (n, cls = '') => `<svg class="us-lb-ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
    const asList = (x, key) => (Array.isArray(x) ? x : (x && Array.isArray(x[key]) ? x[key] : []));
    const num = (x) => (Number.isFinite(+x) ? +x : 0);

    const PREFLIGHT = [
        ['lamp', 'Lamp on', 'Soft light from the front, no window behind you.'],
        ['lens', 'Lens wiped', 'A smeared lens makes everything look like a filter.'],
        ['cam', 'Front camera 1080p, 30 fps', 'Settings > Camera > Record video.'],
        ['beauty', 'No beauty filter', 'Raw skin reads as real. Filters read as ad.'],
        ['height', 'Phone at chest height', 'Slightly below the eyes, never from above.'],
        ['dnd', 'Do Not Disturb on', 'One notification ruins a take.'],
    ];

    // ================= QR encoder (byte mode, ECC level L, versions 1-10) =================
    const QR = (() => {
        const ECC_PER_BLOCK = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18];
        const NUM_BLOCKS = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4];
        const rawModules = (ver) => {
            let r = (16 * ver + 128) * ver + 64;
            if (ver >= 2) { const na = Math.floor(ver / 7) + 2; r -= (25 * na - 10) * na - 55; if (ver >= 7) r -= 36; }
            return r;
        };
        const dataCodewords = (ver) => Math.floor(rawModules(ver) / 8) - ECC_PER_BLOCK[ver - 1] * NUM_BLOCKS[ver - 1];
        const gfMul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z & 0xff; };
        const rsDivisor = (deg) => {
            const r = new Array(deg - 1).fill(0); r.push(1);
            let root = 1;
            for (let i = 0; i < deg; i++) {
                for (let j = 0; j < r.length; j++) { r[j] = gfMul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
                root = gfMul(root, 0x02);
            }
            return r;
        };
        const rsRemainder = (data, div) => {
            const r = div.map(() => 0);
            for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= gfMul(c, f); }); }
            return r;
        };
        const bit = (x, i) => ((x >>> i) & 1) !== 0;
        const MASKS = [
            (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
            (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
            (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
        ];

        function encode(text) {
            const bytes = Array.from(new TextEncoder().encode(text));
            let ver = 1;
            for (; ver <= 10; ver++) if (4 + (ver < 10 ? 8 : 16) + bytes.length * 8 <= dataCodewords(ver) * 8) break;
            if (ver > 10) throw new Error('Text too long for a version 10 QR code');
            const cap = dataCodewords(ver) * 8;
            const bits = [];
            const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
            push(4, 4); push(bytes.length, ver < 10 ? 8 : 16); bytes.forEach((b) => push(b, 8));
            push(0, Math.min(4, cap - bits.length));
            push(0, (8 - (bits.length % 8)) % 8);
            const data = [];
            for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
            for (let pad = 0xec; data.length < cap / 8; pad ^= 0xec ^ 0x11) data.push(pad);

            // ECC + interleave
            const nb = NUM_BLOCKS[ver - 1], eccLen = ECC_PER_BLOCK[ver - 1];
            const raw = Math.floor(rawModules(ver) / 8);
            const numShort = nb - (raw % nb), shortLen = Math.floor(raw / nb);
            const div = rsDivisor(eccLen);
            const blocks = [];
            for (let i = 0, k = 0; i < nb; i++) {
                const dat = data.slice(k, k + shortLen - eccLen + (i < numShort ? 0 : 1)); k += dat.length;
                const ecc = rsRemainder(dat, div);
                if (i < numShort) dat.push(0);
                blocks.push(dat.concat(ecc));
            }
            const all = [];
            for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - eccLen || j >= numShort) all.push(b[i]); });

            // Function patterns
            const size = ver * 4 + 17;
            const mod = Array.from({ length: size }, () => new Array(size).fill(false));
            const fn = Array.from({ length: size }, () => new Array(size).fill(false));
            const set = (x, y, d) => { mod[y][x] = d; fn[y][x] = true; };
            for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
            const finder = (cx, cy) => {
                for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
                    const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
                    if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
                }
            };
            finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
            if (ver > 1) {
                const na = Math.floor(ver / 7) + 2;
                const step = Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2;
                const pos = [6];
                for (let p = size - 7; pos.length < na; p -= step) pos.splice(1, 0, p);
                pos.forEach((a, i) => pos.forEach((b, j) => {
                    if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) return;
                    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
                }));
            }
            const drawFormat = (mask) => {
                const dataBits = (1 << 3) | mask; // ECC L = 01
                let rem = dataBits;
                for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
                const b = ((dataBits << 10) | rem) ^ 0x5412;
                for (let i = 0; i <= 5; i++) set(8, i, bit(b, i));
                set(8, 7, bit(b, 6)); set(8, 8, bit(b, 7)); set(7, 8, bit(b, 8));
                for (let i = 9; i < 15; i++) set(14 - i, 8, bit(b, i));
                for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(b, i));
                for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(b, i));
                set(8, size - 8, true);
            };
            drawFormat(0);
            if (ver >= 7) {
                let rem = ver;
                for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
                const b = (ver << 12) | rem;
                for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, bit(b, i)); set(c, a, bit(b, i)); }
            }
            // Data, zigzag
            let i = 0;
            for (let right = size - 1; right >= 1; right -= 2) {
                if (right === 6) right = 5;
                for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
                    const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
                    if (!fn[y][x] && i < all.length * 8) { mod[y][x] = bit(all[i >>> 3], 7 - (i & 7)); i++; }
                }
            }
            const applyMask = (m) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && MASKS[m](x, y)) mod[y][x] = !mod[y][x]; };
            const penalty = () => {
                let p = 0;
                const line = (get) => {
                    for (let a = 0; a < size; a++) {
                        let run = 1;
                        for (let b = 1; b <= size; b++) {
                            if (b < size && get(a, b) === get(a, b - 1)) run++;
                            else { if (run >= 5) p += 3 + run - 5; run = 1; }
                        }
                        const row = Array.from({ length: size }, (_, b) => (get(a, b) ? 1 : 0)).join('');
                        p += 40 * ((row.match(/(?=10111010000|00001011101)/g) || []).length);
                    }
                };
                line((a, b) => mod[a][b]); line((a, b) => mod[b][a]);
                for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) {
                    const c = mod[y][x];
                    if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) p += 3;
                }
                const dark = mod.reduce((a, r) => a + r.filter(Boolean).length, 0);
                p += Math.max(0, Math.ceil(Math.abs(dark * 20 - size * size * 10) / (size * size)) - 1) * 10;
                return p;
            };
            let best = 0, bestP = Infinity;
            for (let m = 0; m < 8; m++) {
                applyMask(m); drawFormat(m);
                const p = penalty(); if (p < bestP) { bestP = p; best = m; }
                applyMask(m);
            }
            applyMask(best); drawFormat(best);
            return { size, ver, modules: mod };
        }

        function svg(text, label) {
            const { size, modules } = encode(text);
            const q = 4, full = size + q * 2;
            let d = '';
            for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (modules[y][x]) d += `M${x + q} ${y + q}h1v1h-1z`;
            return `<svg class="us-sh-qr-svg" viewBox="0 0 ${full} ${full}" shape-rendering="crispEdges" role="img" aria-label="${esc(label || 'QR code')}"><rect width="${full}" height="${full}" fill="#fff"/><path d="${d}" fill="#0a0a0f"/></svg>`;
        }
        return { encode, svg };
    })();

    // ================= Wake Lock =================
    const wake = { lock: null, want: false };
    async function keepAwake(on) {
        wake.want = on;
        try {
            if (on && !wake.lock && 'wakeLock' in navigator) {
                wake.lock = await navigator.wakeLock.request('screen');
                wake.lock.addEventListener('release', () => { wake.lock = null; });
            } else if (!on && wake.lock) { await wake.lock.release(); wake.lock = null; }
        } catch { wake.lock = null; }
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wake.want) keepAwake(true); });

    // ================= state =================
    let root = null;
    let variants = [];
    let loadState = 'idle';
    let loadError = null;
    let variantId = null;
    let step = 0;               // 0 = preflight, 1..n = shots, n+1 = wrap
    let showQr = false;
    let timer = null;           // { phase: 'lead'|'run'|'cut', started, sec }
    let timerRaf = null;
    let pacer = null;           // { started, inSec, outSec, rounds }
    let pacerRaf = null;
    let markError = null;

    const formats = () => asList(S.state?.formats, 'formats');
    const variant = () => variants.find((v) => v.id === variantId) || null;
    const formatOf = (v) => formats().find((f) => f.id === v?.formatId) || null;
    const checks = () => { try { return JSON.parse(sessionStorage.getItem(`us-preflight-${variantId}`) || '{}'); } catch { return {}; } };
    const setChecks = (c) => sessionStorage.setItem(`us-preflight-${variantId}`, JSON.stringify(c));

    async function loadVariants() {
        if (loadState === 'loading') return;
        loadState = 'loading'; render();
        try {
            variants = asList(await S.api('/studio/variants'), 'variants');
            loadState = 'ok'; loadError = null;
        } catch (e) { loadState = 'error'; loadError = e.message; }
        if (!variantId || !variant()) variantId = (variants.find((v) => v.status === 'ready') || {}).id || variantId;
        render();
    }

    function phoneUrl() {
        const saved = localStorage.getItem('us-lan-host');
        const u = new URL(location.href);
        if (saved && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)) {
            const [h, p] = saved.split(':');
            u.hostname = h; if (p) u.port = p;
        }
        if (variantId && !u.href.includes(variantId)) u.searchParams.set('studioShoot', variantId);
        return u.href;
    }

    // ---- markup ----
    function pickerHtml() {
        const ready = variants.filter((v) => v.status === 'ready' || v.id === variantId);
        if (ready.length < 2) return '';
        return `<label class="us-sh-pick"><span class="us-lb-sr">Variant</span>
            <select data-act="pick" class="us-lb-input">${ready.map((v) => `<option value="${esc(v.id)}"${v.id === variantId ? ' selected' : ''}>${esc((v.hook || v.id).slice(0, 60))}</option>`).join('')}</select>
        </label>`;
    }

    function qrHtml() {
        if (!showQr) return '';
        const url = phoneUrl();
        const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(location.href).hostname);
        let code = '';
        try { code = QR.svg(url, 'QR code that opens this page on the phone'); } catch (e) { code = `<p class="us-lb-error">${esc(e.message)}</p>`; }
        return `<section class="us-sh-qr" aria-label="Open on phone">
            <div class="us-sh-qr-code">${code}</div>
            <div class="us-sh-qr-text">
                <p class="us-sh-qr-title">Open on phone</p>
                <p class="us-sh-qr-url">${esc(url)}</p>
                ${local ? `<p class="us-sh-hint">${ic('alert')}<span>The phone cannot reach <strong>localhost</strong>. Type this PC's LAN IP (Windows: <code>ipconfig</code>, IPv4) and keep the phone on the same Wi-Fi. The phone asks for the API key once.</span></p>
                <label class="us-lb-field"><span class="us-lb-label">PC address</span><input class="us-lb-input" data-act="lan" value="${esc(localStorage.getItem('us-lan-host') || '')}" placeholder="192.168.0.23:3000" inputmode="url"></label>` : ''}
            </div>
        </section>`;
    }

    function preflightHtml(v) {
        const c = checks();
        const done = PREFLIGHT.filter(([k]) => c[k]).length;
        return `<section class="us-sh-stage" aria-label="Pre-flight">
            <p class="us-sh-kicker">Before you film <span class="us-lb-tab">${done}/${PREFLIGHT.length}</span></p>
            <ul class="us-sh-checks">${PREFLIGHT.map(([k, t, h]) => `<li><button type="button" class="us-sh-check${c[k] ? ' is-on' : ''}" data-act="check" data-k="${k}" aria-pressed="${!!c[k]}">
                <span class="us-sh-box">${ic('check')}</span><span><strong>${esc(t)}</strong><small>${esc(h)}</small></span></button></li>`).join('')}</ul>
            <button type="button" class="us-sh-big" data-act="next">${done === PREFLIGHT.length ? 'Start shot 1' : `Start anyway (${PREFLIGHT.length - done} open)`}${ic('right')}</button>
            ${v.shots?.length ? '' : '<p class="us-lb-empty">This variant has no shot list. Add one in the Script lab.</p>'}
        </section>`;
    }

    function textsForShot(v, idx) {
        const shots = v.shots || [];
        const start = shots.slice(0, idx).reduce((a, s) => a + num(s.sec), 0);
        const end = start + num(shots[idx]?.sec);
        return (v.textTimeline || []).filter((r) => num(r.from) < end && num(r.to) > start);
    }

    function shotHtml(v) {
        const shots = v.shots || [];
        const s = shots[step - 1];
        const texts = textsForShot(v, step - 1);
        const last = step === shots.length;
        return `<section class="us-sh-stage" aria-label="Shot ${step}">
            <div class="us-sh-progress" aria-hidden="true">${shots.map((_, i) => `<i class="${i < step - 1 ? 'is-done' : i === step - 1 ? 'is-now' : ''}"></i>`).join('')}</div>
            <p class="us-sh-kicker"><span class="us-lb-tab">Shot ${step} of ${shots.length}</span><span class="us-lb-tab">${num(s.sec)} s</span></p>
            <h3 class="us-sh-what">${esc(s.what)}</h3>
            ${s.framing ? `<p class="us-sh-framing">${ic('film')}<span>${esc(s.framing)}</span></p>` : ''}
            ${s.tip ? `<p class="us-sh-tip">${esc(s.tip)}</p>` : ''}
            ${texts.length ? `<div class="us-sh-texts"><p class="us-lb-label">Text over this shot (added later)</p>${texts.map((r) => `<p>“${esc(r.text)}”</p>`).join('')}</div>` : ''}
            <button type="button" class="us-sh-timer" data-act="timer" data-timer aria-live="assertive">${timerInner(s)}</button>
            <div class="us-sh-nav">
                <button type="button" class="us-lb-btn is-ghost" data-act="prev">${ic('left')}<span>${step === 1 ? 'Checklist' : 'Back'}</span></button>
                <button type="button" class="us-sh-big" data-act="next">${last ? 'All shots done' : 'Next shot'}${ic('right')}</button>
            </div>
        </section>`;
    }

    function timerInner(s) {
        const sec = num(s?.sec) || 3;
        if (!timer) return `<span class="us-sh-timer-n us-lb-tab">${sec}</span><span class="us-sh-timer-l">Tap to start · 3-2-1 lead-in</span>`;
        return '<span class="us-sh-timer-n us-lb-tab"></span><span class="us-sh-timer-l"></span>';
    }

    function wrapHtml(v) {
        return `<section class="us-sh-stage" aria-label="Done">
            <p class="us-sh-kicker"><span>All ${v.shots?.length || 0} shots filmed</span></p>
            <h3 class="us-sh-what">Check the takes on the phone, then hand over to Edit.</h3>
            <p class="us-sh-tip">AirDrop or cable the main clip (and the app screen recording if the format uses it) to this PC.</p>
            ${markError ? `<p class="us-lb-error">${ic('alert')}<span>${esc(markError)}</span></p>` : ''}
            <div class="us-sh-nav">
                <button type="button" class="us-lb-btn is-ghost" data-act="prev">${ic('left')}<span>Back</span></button>
                <button type="button" class="us-sh-big is-record" data-act="filmed">Mark filmed${ic('right')}</button>
            </div>
        </section>`;
    }

    function render() {
        if (!root) return;
        const v = variant();
        const f = formatOf(v);
        let body;
        if (loadState === 'loading' && !variants.length) {
            body = '<div class="us-sh-stage"><div class="us-lb-sk" style="height:22px;width:40%"></div><div class="us-lb-sk" style="height:64px;margin-top:16px"></div><div class="us-lb-sk" style="height:64px;margin-top:10px"></div><div class="us-lb-sk" style="height:64px;margin-top:10px"></div></div>';
        } else if (loadState === 'error') {
            body = `<p class="us-lb-error">${ic('alert')}<span>Variants did not load: ${esc(loadError)}</span><button type="button" class="us-lb-link" data-act="reload">Retry</button></p>`;
        } else if (!v) {
            body = `<div class="us-lb-empty us-lab-empty-big">${ic('film')}<p><strong>Nothing ready to film.</strong></p><p>Set a variant to <em>ready</em> in the Script lab first.</p><button type="button" class="us-lb-btn is-secondary" data-act="lab">Open Script lab</button></div>`;
        } else {
            const n = v.shots?.length || 0;
            if (step > n + 1) step = n + 1;
            body = step === 0 ? preflightHtml(v) : step <= n ? shotHtml(v) : wrapHtml(v);
        }
        root.innerHTML = `<div class="us-lb us-sh">
            <header class="us-sh-head">
                <div class="us-sh-head-main">
                    <h2 class="us-lb-title">Shoot</h2>
                    ${v ? `<p class="us-sh-hook">${esc(v.hook)}</p>` : ''}
                </div>
                <div class="us-sh-tools">
                    ${f?.pacer ? `<button type="button" class="us-lb-btn is-secondary" data-act="pacer">${ic('wind')}<span>Pacer</span></button>` : ''}
                    <button type="button" class="us-lb-btn is-ghost" data-act="qr" aria-pressed="${showQr}">${ic('phone')}<span>Open on phone</span></button>
                </div>
            </header>
            ${pickerHtml()}
            ${qrHtml()}
            ${body}
            ${pacer ? pacerHtml() : ''}
        </div>`;
        if (timer) paintTimer();
        if (pacer) paintPacer();
    }

    // ---- shot timer ----
    function startTimer() {
        const s = (variant()?.shots || [])[step - 1]; if (!s) return;
        timer = { phase: 'lead', started: performance.now(), sec: num(s.sec) || 3 };
        keepAwake(true);
        render();
        loopTimer();
    }
    function stopTimer() { timer = null; cancelAnimationFrame(timerRaf); }
    function loopTimer() {
        cancelAnimationFrame(timerRaf);
        const tick = () => { if (!timer) return; paintTimer(); if (timer && timer.phase !== 'cut') timerRaf = requestAnimationFrame(tick); };
        timerRaf = requestAnimationFrame(tick);
    }
    function paintTimer() {
        const el = root?.querySelector('[data-timer]'); if (!el || !timer) return;
        const t = (performance.now() - timer.started) / 1000;
        const n = el.querySelector('.us-sh-timer-n'), l = el.querySelector('.us-sh-timer-l');
        if (timer.phase === 'lead') {
            if (t >= 3) { timer.phase = 'run'; timer.started = performance.now(); navigator.vibrate?.(60); return paintTimer(); }
            el.className = 'us-sh-timer is-lead';
            n.textContent = String(3 - Math.floor(t)); l.textContent = 'Get ready';
            el.style.setProperty('--p', '0');
        } else if (timer.phase === 'run') {
            if (t >= timer.sec) { timer.phase = 'cut'; navigator.vibrate?.([80, 60, 80]); return paintTimer(); }
            el.className = 'us-sh-timer is-run';
            n.textContent = Math.ceil(timer.sec - t).toString(); l.textContent = 'Recording time · tap to stop';
            el.style.setProperty('--p', (t / timer.sec).toFixed(3));
        } else {
            el.className = 'us-sh-timer is-cut';
            n.textContent = 'Cut'; l.textContent = 'Tap to time it again';
            el.style.setProperty('--p', '1');
        }
    }

    // ---- breathing pacer ----
    function pacerHtml() {
        return `<div class="us-sh-pacer" role="dialog" aria-modal="true" aria-label="Breathing pacer">
            <button type="button" class="us-sh-pacer-close" data-act="pacer-close" aria-label="Close pacer">${ic('x')}</button>
            <div class="us-sh-pacer-stage"><div class="us-sh-pacer-orb" data-orb></div><p class="us-sh-pacer-word" data-pword>in</p></div>
            <p class="us-sh-pacer-meta us-lb-tab" data-pmeta></p>
            <button type="button" class="us-lb-btn is-ghost" data-act="pacer-restart">Restart</button>
        </div>`;
    }
    function openPacer() {
        const p = formatOf(variant())?.pacer; if (!p) return;
        pacer = { started: performance.now(), inSec: num(p.inSec) || 4, outSec: num(p.outSec) || 6, rounds: num(p.rounds) || 5 };
        keepAwake(true);
        render();
        root.querySelector('.us-sh-pacer')?.requestFullscreen?.().catch(() => {});
        loopPacer();
    }
    function closePacer() {
        pacer = null; cancelAnimationFrame(pacerRaf);
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        if (!timer) keepAwake(false);
        render();
    }
    function loopPacer() {
        cancelAnimationFrame(pacerRaf);
        const tick = () => { if (!pacer || !root?.isConnected) return; paintPacer(); pacerRaf = requestAnimationFrame(tick); };
        pacerRaf = requestAnimationFrame(tick);
    }
    function paintPacer() {
        const orb = root?.querySelector('[data-orb]'); if (!orb || !pacer) return;
        const { inSec, outSec, rounds } = pacer;
        const cycle = inSec + outSec;
        const t = (performance.now() - pacer.started) / 1000;
        const word = root.querySelector('[data-pword]'), meta = root.querySelector('[data-pmeta]');
        if (t >= cycle * rounds) {
            orb.style.transform = 'scale(0.45)'; word.textContent = 'done';
            meta.textContent = `${rounds} of ${rounds} rounds`;
            return;
        }
        const round = Math.floor(t / cycle) + 1, c = t % cycle;
        const ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2;
        const inhale = c < inSec;
        const k = inhale ? ease(c / inSec) : 1 - ease((c - inSec) / outSec);
        orb.style.transform = `scale(${(0.45 + 0.55 * k).toFixed(4)})`;
        word.textContent = inhale ? 'in' : 'out';
        const left = inhale ? inSec - c : cycle - c;
        meta.textContent = `round ${round} of ${rounds} · ${Math.ceil(left)} s`;
    }

    // ---- events ----
    async function markFilmed() {
        const v = variant(); if (!v) return;
        markError = null;
        const btn = root.querySelector('[data-act="filmed"]'); if (btn) btn.disabled = true;
        try {
            await S.api(`/studio/variants/${encodeURIComponent(v.id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'filmed' }) });
            v.status = 'filmed';
            S.state?.refresh?.('variants')?.catch?.(() => {});
            keepAwake(false);
            S.go('edit', { variantId: v.id });
        } catch (e) { markError = `Could not mark filmed: ${e.message}`; render(); }
    }

    function onClick(e) {
        const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'SELECT' || b.tagName === 'INPUT') return;
        const act = b.dataset.act;
        if (act === 'check') { const c = checks(); c[b.dataset.k] = !c[b.dataset.k]; setChecks(c); render(); }
        else if (act === 'next') { stopTimer(); step++; render(); root.scrollIntoView?.({ block: 'start', behavior: 'smooth' }); }
        else if (act === 'prev') { stopTimer(); step = Math.max(0, step - 1); render(); }
        else if (act === 'timer') {
            if (timer && timer.phase !== 'cut') { stopTimer(); render(); } else startTimer();
        }
        else if (act === 'qr') { showQr = !showQr; render(); }
        else if (act === 'pacer') openPacer();
        else if (act === 'pacer-close') closePacer();
        else if (act === 'pacer-restart') { if (pacer) pacer.started = performance.now(); }
        else if (act === 'filmed') markFilmed();
        else if (act === 'reload') loadVariants();
        else if (act === 'lab') S.go('lab', {});
    }
    function onChange(e) {
        const act = e.target.dataset.act;
        if (act === 'pick') { variantId = e.target.value; step = 0; stopTimer(); render(); }
        if (act === 'lan') {
            localStorage.setItem('us-lan-host', e.target.value.trim());
            const box = root.querySelector('.us-sh-qr-code'), url = root.querySelector('.us-sh-qr-url');
            if (box) box.innerHTML = QR.svg(phoneUrl(), 'QR code that opens this page on the phone');
            if (url) url.textContent = phoneUrl();
        }
    }
    function onKey(e) {
        if (!pacer && e.key !== 'Escape') return;
        if (e.key === 'Escape' && pacer) closePacer();
    }

    function applyCtx(ctx = {}) {
        const id = ctx.variantId || new URL(location.href).searchParams.get('studioShoot');
        if (id && id !== variantId) { variantId = id; step = 0; stopTimer(); }
    }

    S.register('shoot', {
        mount(el, ctx) {
            root = el;
            el.addEventListener('click', onClick);
            el.addEventListener('input', onChange);
            el.addEventListener('change', onChange);
            document.addEventListener('keydown', onKey);
            applyCtx(ctx);
            loadVariants();
        },
        onShow(ctx) {
            if (!root) return;
            applyCtx(ctx);
            loadVariants();
        },
    });
    window.UgcStudioQR = QR; // handy for checks in the console
})();
