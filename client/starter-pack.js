// Starter-pack slides: a flat colour, the cut-out woman in the middle as a die-cut sticker, six
// object stickers around her, three quotes and a Pantone chip, like the teen "which one are you"
// starter packs. Slide 1 is the cover with every woman of the post together. Layout is fixed
// slots with a seeded wobble, so a re-render is identical and "Shuffle layout" changes the seed.
// Used by the Batch tab; the objects are Microsoft Fluent 3D emoji (MIT).
(() => {
    const W = 1080, H = 1920;
    const SERIF = 'Georgia, "Times New Roman", serif';
    const SANS = 'Arial, Helvetica, sans-serif';
    const OBJECT_DIR = 'assets/starter-pack/objects';
    const APP_SCREEN = 'assets/starter-pack/app_screen.png';
    const WOMEN_SET = 'Starter Pack/Women';
    // Flat backgrounds from the original packs. One per slide, shuffled per post.
    const PALETTE = ['#f7a531', '#12538a', '#f79a8b', '#12355b', '#a9a3d0', '#a3a6a3', '#ebcb6e', '#f29bb8', '#8e9f7e', '#c96f4a', '#6c8fb3', '#d9a3b8'];
    const COVER_OBJECTS = ['sparkles', 'two_hearts', 'ribbon', 'cherry_blossom', 'glowing_star', 'butterfly', 'bouquet', 'gem_stone'];

    const images = new Map();   // url -> Promise<ImageBitmap|HTMLImageElement>
    function loadUrl(url) {
        if (!images.has(url)) {
            images.set(url, new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => { images.delete(url); reject(new Error(`Image did not load: ${url}`)); };
                img.src = url;
            }));
        }
        return images.get(url);
    }
    // The woman, cut out by the server. Fetched as a blob so the canvas stays exportable.
    function loadWoman(ref) {
        const url = `${API_BASE}/starter-pack/cutout?set=${encodeURIComponent(ref.set)}&name=${encodeURIComponent(ref.name)}`;
        if (!images.has(url)) {
            images.set(url, fetch(url, { headers: { ...getApiAuthHeaders() } }).then(async (res) => {
                if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Cut-out failed (${res.status}).`);
                return createImageBitmap(await res.blob());
            }).catch((error) => { images.delete(url); throw error; }));
        }
        return images.get(url);
    }
    let objectList = null;
    const objects = () => (objectList ??= fetch('assets/starter-pack/objects.json').then((r) => r.json()).catch(() => { objectList = null; return []; }));

    function rng(seed) {
        let a = seed >>> 0;
        return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    const luminance = (hex) => {
        const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    // White text like the originals; dark ink on the few light colours where white would vanish.
    const inkFor = (bg) => (luminance(bg) > 0.45 ? '#1f1b1d' : '#ffffff');
    // The Pantone square: the background a shade darker on light colours, lighter on dark ones.
    function chipColor(bg) {
        const n = parseInt(bg.slice(1), 16), rgb = [n >> 16, (n >> 8) & 255, n & 255];
        const f = luminance(bg) > 0.3 ? 0.82 : 1.25;
        return `rgb(${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * f)))).join(',')})`;
    }

    // A sticker: the image inside an uneven white border with a soft shadow, as if cut out with
    // scissors and laid on the page.
    // Kept per image and size, so dragging a sticker re-renders the slide fast.
    const stickerCache = new WeakMap();
    function sticker(img, w, h, border) {
        const key = `${Math.round(w)}x${Math.round(h)}x${border}`;
        let sizes = stickerCache.get(img);
        if (!sizes) stickerCache.set(img, (sizes = new Map()));
        if (!sizes.has(key)) sizes.set(key, makeSticker(img, w, h, border));
        return sizes.get(key);
    }
    function makeSticker(img, w, h, border) {
        const pad = border + 40;
        const cw = Math.ceil(w + pad * 2), ch = Math.ceil(h + pad * 2);
        const silhouette = document.createElement('canvas');
        silhouette.width = cw; silhouette.height = ch;
        const s = silhouette.getContext('2d');
        s.drawImage(img, pad, pad, w, h);
        s.globalCompositeOperation = 'source-in';
        s.fillStyle = '#ffffff'; s.fillRect(0, 0, cw, ch);
        const blob = document.createElement('canvas');
        blob.width = cw; blob.height = ch;
        const b = blob.getContext('2d');
        if (border > 0) {
            for (const r of [border, border * 0.66, border * 0.33]) {
                for (let k = 0; k < 24; k++) {
                    const a = (k / 24) * Math.PI * 2;
                    b.drawImage(silhouette, Math.cos(a) * r, Math.sin(a) * r);
                }
            }
        }
        b.drawImage(silhouette, 0, 0);
        const out = document.createElement('canvas');
        out.width = cw; out.height = ch;
        const o = out.getContext('2d');
        o.shadowColor = 'rgba(15, 15, 30, 0.32)'; o.shadowBlur = 26; o.shadowOffsetY = 12;
        o.drawImage(blob, 0, 0);
        o.shadowColor = 'transparent';
        o.drawImage(img, pad, pad, w, h);
        return out;
    }
    function fit(img, maxW, maxH) {
        const r = Math.min(maxW / img.width, maxH / img.height);
        return [img.width * r, img.height * r];
    }
    // Every sticker goes through here. Each one gets a key by drawing order, the slide's
    // `offsets` move it (dragged in the Batch stage), and its spot is kept for hit tests.
    function place(ctx, canvas, cx, cy, rot) {
        const run = ctx.starterRun;
        const key = run ? `s${run.count++}` : '';
        const off = (run && run.slide.offsets?.[key]) || { dx: 0, dy: 0 };
        cx += off.dx; cy += off.dy;
        ctx.save();
        ctx.translate(cx, cy); ctx.rotate(rot * Math.PI / 180);
        ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
        ctx.restore();
        if (run) run.items.push({ key, canvas, cx, cy, rot });
    }
    const placed = new WeakMap();   // slide -> stickers of its last render
    // The topmost sticker under a point (canvas pixels), judged by its own opaque pixels.
    function stickerAt(slide, x, y) {
        const items = placed.get(slide) || [];
        for (let i = items.length - 1; i >= 0; i--) {
            const { key, canvas, cx, cy, rot } = items[i];
            const a = -rot * Math.PI / 180, dx = x - cx, dy = y - cy;
            const lx = Math.round(dx * Math.cos(a) - dy * Math.sin(a) + canvas.width / 2);
            const ly = Math.round(dx * Math.sin(a) + dy * Math.cos(a) + canvas.height / 2);
            if (lx < 0 || ly < 0 || lx >= canvas.width || ly >= canvas.height) continue;
            if (canvas.getContext('2d').getImageData(lx, ly, 1, 1).data[3] > 40) return key;
        }
        return null;
    }
    async function drawObject(ctx, name, cx, cy, size, rot) {
        const img = await loadUrl(`${OBJECT_DIR}/${name}.png`).catch(() => null);
        if (!img) return;
        const [w, h] = fit(img, size, size);
        place(ctx, sticker(img, w, h, 10), cx, cy, rot);
    }
    async function drawWoman(ctx, ref, cx, cy, maxW, maxH, rot) {
        const img = await loadWoman(ref);
        const [w, h] = fit(img, maxW, maxH);
        place(ctx, sticker(img, w, h, 16), cx, cy, rot);
    }
    function wrap(ctx, text, maxW) {
        const lines = [];
        for (const part of String(text).split('\n')) {
            let line = '';
            for (const word of part.split(/\s+/).filter(Boolean)) {
                const next = line ? `${line} ${word}` : word;
                if (ctx.measureText(next).width <= maxW || !line) line = next;
                else { lines.push(line); line = word; }
            }
            lines.push(line);
        }
        return lines;
    }
    function lineCount(value, size, maxW) {
        const measure = document.createElement('canvas').getContext('2d');
        measure.font = `bold ${size}px ${SERIF}`;
        return wrap(measure, value, maxW).length;
    }
    // Centred serif text; returns the y under the last line.
    function text(ctx, value, cx, y, size, maxW, ink, lineHeight = 1.13) {
        ctx.font = `bold ${size}px ${SERIF}`;
        ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        for (const line of wrap(ctx, value, maxW)) { ctx.fillText(line, cx, y); y += size * lineHeight; }
        return y;
    }
    function pantone(ctx, color, code, name, cx, cy, rot) {
        const card = document.createElement('canvas');
        card.width = 300; card.height = 380;
        const c = card.getContext('2d');
        c.shadowColor = 'rgba(0, 0, 0, 0.28)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
        c.fillStyle = '#ffffff'; c.fillRect(25, 22, 250, 330);
        c.shadowColor = 'transparent';
        c.fillStyle = color; c.fillRect(39, 36, 222, 222);
        c.fillStyle = '#141414'; c.textAlign = 'left'; c.textBaseline = 'top';
        c.font = `bold 30px ${SANS}`; c.fillText('PANTONE®', 41, 270);
        c.font = `bold 17px ${SANS}`; c.fillText(code, 42, 306);
        let size = 17;
        do { c.font = `${size}px ${SANS}`; size -= 1; } while (c.measureText(name).width > 215 && size > 11);
        c.fillText(name, 42, 326);
        place(ctx, card, cx, cy, rot);
    }
    const phones = new Map();   // screen + height -> phone canvas, so its sticker stays cached
    async function drawApp(ctx, cx, cy, h, rot, screen = APP_SCREEN) {
        const img = await loadUrl(screen);
        // Her phone as one more sticker: black bezel and island around the screen, then the same
        // white die-cut edge as the woman, so it reads as an object and not a pasted screenshot.
        const bezel = Math.round(h * 0.03);
        const [sw, sh] = fit(img, h, h - bezel * 2);
        const w = sw + bezel * 2, hh = sh + bezel * 2, r = w * 0.16;
        const key = `${screen}|${h}`;
        if (phones.has(key)) return place(ctx, sticker(phones.get(key), w, hh, 16), cx, cy, rot);
        const phone = document.createElement('canvas');
        phones.set(key, phone);
        phone.width = w; phone.height = hh;
        const p = phone.getContext('2d');
        p.fillStyle = '#16141a'; p.beginPath(); p.roundRect(0, 0, w, hh, r); p.fill();
        p.save(); p.beginPath(); p.roundRect(bezel, bezel, sw, sh, r - bezel); p.clip();
        p.drawImage(img, bezel, bezel, sw, sh); p.restore();
        p.fillStyle = '#16141a'; p.beginPath(); p.roundRect(w / 2 - w * 0.15, bezel + sh * 0.012, w * 0.3, sh * 0.03, sh * 0.015); p.fill();
        place(ctx, sticker(phone, w, hh, 16), cx, cy, rot);
    }

    // The type slide's slots, from the hand-tuned prototype. Text stays inside x 60-940 and
    // y 175-1500 (TikTok covers the right rail and the bottom caption area).
    const TYPE_OBJECT_SLOTS = [[170, 430, 170], [905, 430, 170], [165, 760, 165], [930, 760, 160], [880, 1110, 175], [545, 1345, 150]];
    // The app quote on its own paper note: a taped white card with a highlighter swipe behind each
    // line, so it stands out from the other quotes but stays in the cut-and-paste look.
    function appNote(ctx, value, cx, cy, maxW, rot, accent, mark = 'dbt-mind') {
        const size = 42, line = size * 1.22, padX = 34, padY = 30;
        const measure = document.createElement('canvas').getContext('2d');
        measure.font = `bold ${size}px ${SERIF}`;
        const lines = wrap(measure, `“${value}”`, maxW - padX * 2);
        const w = maxW, h = lines.length * line + padY * 2;
        const card = document.createElement('canvas');
        card.width = w + 60; card.height = h + 80;
        const c = card.getContext('2d');
        c.shadowColor = 'rgba(0, 0, 0, 0.25)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
        c.fillStyle = '#fffdf7'; c.beginPath(); c.roundRect(30, 40, w, h, 10); c.fill();
        c.shadowColor = 'transparent';
        c.font = `bold ${size}px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'top';
        lines.forEach((text, i) => {
            const tw = c.measureText(text).width, y = 40 + padY + i * line;
            c.fillStyle = '#1f1b1d'; c.fillText(text, 30 + w / 2, y);
            // Only the app name gets a hand-drawn marker stroke, also when it wraps.
            const prev = lines[i - 1] || '';
            const m = text.match(new RegExp(`${mark}(?:\\s+app)?`, 'i')) || (new RegExp(`${mark}$`, 'i').test(prev) && text.match(/^app\b/i));
            if (!m) return;
            const left = 30 + w / 2 - tw / 2 + c.measureText(text.slice(0, m.index)).width;
            const len = c.measureText(m[0]).width, base = y + size * 1.02;
            c.strokeStyle = accent || '#e0563b'; c.lineWidth = 7; c.lineCap = 'round';
            c.beginPath(); c.moveTo(left - 2, base + 2);
            c.quadraticCurveTo(left + len / 2, base - 5, left + len + 4, base);
            c.stroke();
        });
        // A strip of tape across the top edge.
        c.fillStyle = 'rgba(236, 226, 200, 0.82)';
        c.save(); c.translate(30 + w / 2, 42); c.rotate(-0.06); c.fillRect(-70, -18, 140, 36); c.restore();
        place(ctx, card, cx, cy, rot);
    }
    // The closing app type: the screenshot is the main sticker next to her, three objects
    // instead of six, and the app quote highlighted on its note at the bottom.
    async function renderAppType(ctx, slide, rand) {
        const ink = inkFor(slide.bg);
        const jitter = (n) => (rand() - 0.5) * 2 * n;
        ctx.font = `bold 66px ${SERIF}`;
        const shift = (wrap(ctx, slide.headline, 840).length - 1) * 70;
        const quotes = slide.quotes || [];
        // With the app in her name, the second quote (how she uses a feature) goes on the note.
        const mark = slide.appMark || 'dbt-mind';
        const found = quotes.findIndex((q) => new RegExp(mark, 'i').test(q));
        const appAt = found >= 0 ? found : Math.min(1, quotes.length - 1);
        const others = quotes.filter((_, i) => i !== appAt);
        const objSlots = [[120, 640 + shift, 125], [955, 600 + shift, 120], [960, 1150, 125]];
        for (const [i, name] of (slide.objects || []).slice(0, 3).entries()) await drawObject(ctx, name, objSlots[i][0] + jitter(12), objSlots[i][1] + jitter(12), objSlots[i][2], jitter(14));
        pantone(ctx, chipColor(slide.bg), slide.pantone.code, slide.pantone.name, 185 + jitter(8), 1345, jitter(4));
        await drawApp(ctx, 760 + jitter(8), 960 + shift / 2, 540, 5 + jitter(2), slide.appScreen || APP_SCREEN);
        if (slide.woman) await drawWoman(ctx, slide.woman, 330 + jitter(10), 900 + shift / 2, 400, 600, jitter(3));
        text(ctx, slide.headline, 540, 175, 66, 840, ink);
        if (others[0]) text(ctx, `“${others[0]}”`, 300, 370 + shift, 40, 400, ink);
        if (others[1]) text(ctx, `“${others[1]}”`, 790, 370 + shift, 40, 300, ink);
        if (quotes[appAt]) appNote(ctx, quotes[appAt], 690 + jitter(8), 1375, 480, -2 + jitter(1.5), slide.bg, mark);
    }
    async function renderType(ctx, slide, rand) {
        if (slide.app) return renderAppType(ctx, slide, rand);
        const ink = inkFor(slide.bg);
        const jitter = (n) => (rand() - 0.5) * 2 * n;
        ctx.font = `bold 66px ${SERIF}`;
        const titleLines = wrap(ctx, slide.headline, 840).length;
        const shift = (titleLines - 1) * 70;
        const slots = TYPE_OBJECT_SLOTS.map(([x, y, s], i) => [x + jitter(18), y + (i < 2 ? shift : 0) + jitter(18), s]);
        const objs = slide.app ? slide.objects.slice(0, 6).filter((_, i) => i !== 4) : slide.objects.slice(0, 6);
        const objSlots = slide.app ? slots.filter((_, i) => i !== 4) : slots;
        for (const [i, name] of objs.entries()) await drawObject(ctx, name, objSlots[i][0], objSlots[i][1], objSlots[i][2], jitter(14));
        if (slide.app) await drawApp(ctx, 860 + jitter(10), 1060, 470, 5 + jitter(3));
        const q = slide.quotes || [];
        // A long left quote gets a smaller size, and the Pantone chip moves down below it.
        const leftSize = q[1] && lineCount(`“${q[1]}”`, 40, 270) > 4 ? 35 : 40;
        const leftBottom = q[1] ? 930 + lineCount(`“${q[1]}”`, leftSize, 280) * leftSize * 1.13 : 930;
        pantone(ctx, chipColor(slide.bg), slide.pantone.code, slide.pantone.name, 210 + jitter(10), Math.max(1320, leftBottom + 215), jitter(4));
        // She starts under the top quote, so a three-line name never pushes a quote onto her head.
        const top = Math.max(580, 370 + shift + (q[0] ? lineCount(`“${q[0]}”`, 40, 440) * 45 : 0) + 25);
        const maxH = Math.min(600, 1330 - top);
        if (slide.woman) await drawWoman(ctx, slide.woman, 540 + jitter(12), top + maxH / 2, 500, maxH, jitter(3));
        text(ctx, slide.headline, 540, 175, 66, 840, ink);
        if (q[0]) text(ctx, `“${q[0]}”`, 540, 370 + shift, 40, 440, ink);
        if (q[1]) text(ctx, `“${q[1]}”`, 175, 930, leftSize, leftSize === 40 ? 270 : 280, ink);
        if (q[2]) text(ctx, `“${q[2]}”`, 800, 1380, 40, 300, ink);
    }
    // The cover: every woman of the post in one overlapping group, like the teen pack's slide 1.
    const COVER_SLOTS = [[250, 940, -6], [830, 940, 5], [540, 880, 0], [240, 1300, 4], [830, 1310, -4], [540, 1330, 0]];
    async function renderHook(ctx, slide, rand) {
        const ink = inkFor(slide.bg);
        const jitter = (n) => (rand() - 0.5) * 2 * n;
        const women = (slide.women || []).slice(0, 6);
        // Back row first, so the front row overlaps it.
        const order = [0, 1, 2, 3, 4, 5].slice(0, women.length);
        const size = women.length <= 3 ? 560 : 440;
        const slots = women.length <= 3 ? [[300, 1000, -5], [780, 1000, 5], [540, 1150, 0]] : COVER_SLOTS;
        // A three-line title or a two-line subtitle gets a smaller size, and the two cover
        // stickers sit below the words instead of on them.
        const titleSize = lineCount(slide.headline, 88, 900) > 2 ? 76 : 88;
        const subSize = slide.sub && lineCount(slide.sub, 50, 840) > 1 ? 42 : 50;
        const titleBottom = 230 + lineCount(slide.headline, titleSize, 900) * titleSize * 1.08;
        const textBottom = slide.sub ? titleBottom + 12 + lineCount(slide.sub, subSize, 840) * subSize * 1.13 : titleBottom;
        const objY = Math.max(570, textBottom + 95);
        for (const [k, name] of (slide.objects || []).slice(0, 2).entries()) await drawObject(ctx, name, k ? 170 : 905, objY + (k ? 30 : 0), 160, jitter(14));
        for (const i of order) await drawWoman(ctx, women[i], slots[i][0] + jitter(14), slots[i][1] + jitter(14), size * 0.9, size, slots[i][2] + jitter(2));
        const y = text(ctx, slide.headline, 540, 230, titleSize, 900, ink, 1.08);
        if (slide.sub) text(ctx, slide.sub, 540, y + 12, subSize, 840, ink);
    }

    // TikTok shows these posts cropped to about 4:5, with its search bar over the top and the
    // caption over the bottom ("Original" in its editor does not stop it), and the title at y 175
    // was cut off. The whole collage is drawn at 72% into the band that stays visible (its top
    // at y 410, about 21%, its lowest text near 73%, above the caption), the background still
    // fills the frame. The layout below keeps its 1080x1920 design coordinates; toDesign maps
    // canvas pixels back.
    const FIT = { s: 0.72, x: 540 * (1 - 0.72), y: 410 - 175 * 0.72 };
    const toDesign = (x, y) => ({ x: (x - FIT.x) / FIT.s, y: (y - FIT.y) / FIT.s });

    async function render(slide) {
        const canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        ctx.starterRun = { slide, count: 0, items: [] };
        ctx.fillStyle = slide.bg; ctx.fillRect(0, 0, W, H);
        ctx.setTransform(FIT.s, 0, 0, FIT.s, FIT.x, FIT.y);
        const rand = rng(slide.seed || 1);
        if (slide.role === 'hook') await renderHook(ctx, slide, rand); else await renderType(ctx, slide, rand);
        placed.set(slide, ctx.starterRun.items);
        return canvas;
    }

    const pantoneCode = (rand) => `${10 + Math.floor(rand() * 9)}-${String(1000 + Math.floor(rand() * 8999))} TCX`;
    // Turns the generator's copy into slides, with the women already chosen (one per type, the
    // cover shows them all).
    // `app` swaps the app for another account: its screenshot on the phone and the word the
    // note's marker underlines (the Endumi account: app_screen_endo.png and "endumi").
    function buildSlides(data, women, app = null) {
        const colors = [...PALETTE].sort(() => Math.random() - 0.5);
        const seed = () => Math.floor(Math.random() * 1e9);
        const rand = rng(seed());
        const cover = { role: 'hook', headline: data.hook.title, sub: data.hook.subtitle, bg: colors[0], seed: seed(), women: women.slice(0, 6), objects: [...COVER_OBJECTS].sort(() => Math.random() - 0.5).slice(0, 2) };
        const types = data.types.map((t, i) => ({
            role: t.app ? 'app' : 'type', app: Boolean(t.app), headline: t.name, quotes: [...t.quotes], objects: [...t.objects],
            pantone: { name: t.pantone, code: pantoneCode(rand) }, bg: colors[(i + 1) % colors.length], seed: seed(), woman: women[i % women.length],
            ...(t.app && app ? { appScreen: app.screen, appMark: app.mark } : {}),
        }));
        return [cover, ...types];
    }

    window.starterPack = { render, stickerAt, toDesign, buildSlides, objects, PALETTE, WOMEN_SET, inkFor };
})();
