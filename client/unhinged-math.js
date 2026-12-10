// "Unhinged BPD Math Pt N" slides (2026-12-03), the second Unhinged format. The cover is the Unhinged
// Tips cover (client/unhinged-tips.js) with a strange Pinterest face from HOOK_SET; then seven white
// square slides, each one equation in the @somethingaboutlife21 layout: two meme photos side by side
// with "+", "=" and the result photo centred below, a heavy black label under each photo and the
// trick label in green so "moment + trick = result" reads at a glance. Same look as the test renders
// of output/wojak/render_unhinged.mjs.
//
// Photos come from the library folder MEME_SET. The file names carry the Pinterest search they came
// from ("crying_cat_meme_04"), which decides which photo fits which spot: sad or dramatic faces for
// the moment, silly or dancing ones for the trick, sleeping or happy ones for the result. Photos with
// other names fit anywhere.
(() => {
    'use strict';
    const W = 1080, H = 1080;
    const MEME_SET = 'Unhinged Math/Memes';
    const HOOK_SET = 'Unhinged Math/Slide 1 Images';
    const FONT = '"Helvetica Neue", Arial, sans-serif';
    const GREEN = '#2f7a3a', INK = '#111111';
    const ROLE_HINTS = {
        a: /^(crying_cat|dramatic_cat|cursed_cat|cat_staring|unhinged_animals|unhinged_frog)/i,
        b: /^(silly_cat|cat_dancing|unhinged_cat|goofy_animal|derpy_dog)/i,
        c: /^(cat_sleeping|silly_cat|cat_dancing|goofy_animal)/i,
    };
    // Box and label spots. On a square post TikTok's right column (profile picture at about 41% of
    // the slide's height, then like, comment, share) covers the slide from about x 940 and hid the
    // green trick label (user, 2026-12-03). A layout pushed left of the icons looked off-centre, so
    // the equation is centred on the slide with 150px free on both sides: nothing passes x 930.
    const CX = 540, LABEL_PX = 44;
    const SPOTS = {
        a: { box: [150, 20, 355, 330], label: [140, 364, 375] },
        b: { box: [575, 20, 355, 330], label: [565, 364, 375] },
        c: { box: [355, 604, 370, 320], label: [150, 944, 780] },
    };

    const loadImg = (src) => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('Image failed to load')); i.src = src; });
    const libCache = new Map();
    function libraryImage(set, name) {
        const key = `${set}|${name}`;
        if (!libCache.has(key)) libCache.set(key, ssFetchImageAsDataUrl(set, name).then(loadImg).catch((e) => { libCache.delete(key); throw e; }));
        return libCache.get(key);
    }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    // Synchronous on purpose: three async draws on one context would interleave their clips.
    function drawPhoto(ctx, img, [x, y, w, h]) {
        ctx.save();
        roundRect(ctx, x, y, w, h, 14); ctx.clip();
        ctx.fillStyle = '#e8e8e8'; ctx.fillRect(x, y, w, h);
        if (img) {
            const scale = Math.max(w / img.width, h / img.height);
            const dw = img.width * scale, dh = img.height * scale;
            ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
        }
        ctx.restore();
    }
    function wrap(ctx, text, maxWidth) {
        const lines = [];
        let line = '';
        for (const word of String(text || '').split(/\s+/).filter(Boolean)) {
            const test = line ? `${line} ${word}` : word;
            if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test;
        }
        if (line) lines.push(line);
        return lines;
    }
    // A label that would need a 4th line shrinks until it fits in 3 (down to 34px), so it never
    // runs into the "=" or off the slide.
    function label(ctx, text, [x, top, width], color, maxLines = 3) {
        let px = LABEL_PX, lines;
        for (;; px -= 2) {
            ctx.font = `800 ${px}px ${FONT}`;
            // The approved HTML renders had letter-spacing -0.01em; without it labels wrap a line earlier.
            ctx.letterSpacing = `${-px / 100}px`;
            lines = wrap(ctx, text, width);
            if (lines.length <= maxLines || px <= 34) break;
        }
        ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        lines.forEach((l, i) => ctx.fillText(l, x + width / 2, top + i * px * 1.08));
    }
    function op(ctx, sign, x, y) {
        ctx.font = `800 72px ${FONT}`;
        ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(sign, x, y);
    }

    async function render(slide) {
        const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
        const photos = slide.photos || {};
        const imgs = await Promise.all(['a', 'b', 'c'].map((k) => (photos[k]?.set && photos[k]?.name ? libraryImage(photos[k].set, photos[k].name).catch(() => null) : null)));
        ['a', 'b', 'c'].forEach((k, i) => drawPhoto(ctx, imgs[i], SPOTS[k].box));
        label(ctx, slide.problem, SPOTS.a.label, INK);
        label(ctx, slide.trick, SPOTS.b.label, GREEN);
        label(ctx, slide.result, SPOTS.c.label, INK, 2);
        op(ctx, '+', CX, 390);
        op(ctx, '=', CX, 566);
        return canvas;
    }

    // Splits a folder list into the three spots by file name; a spot without a match draws from all.
    function poolsFor(names) {
        const pools = {};
        for (const k of ['a', 'b', 'c']) {
            const fit = names.filter((n) => ROLE_HINTS[k].test(n));
            pools[k] = fit.length ? fit : names;
        }
        return pools;
    }

    // photos: one { a, b, c } per equation, each { set, name }. cover: { set, name } from HOOK_SET.
    function buildSlides(data, photos, cover) {
        const part = data.part || 1;
        return [
            { role: 'cover', headline: `Unhinged BPD Math\nPt${part}`, small: '', ...(cover ? { photo: cover } : {}) },
            ...data.equations.map((e, i) => ({ role: 'equation', problem: e.problem, trick: e.trick, result: e.result, app: !!e.app, headline: '', small: '', photos: photos[i] })),
        ];
    }

    window.unhingedMath = { render, buildSlides, poolsFor, MEME_SET, HOOK_SET };
})();
