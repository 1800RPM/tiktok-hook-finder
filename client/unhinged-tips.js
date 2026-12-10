// "Unhinged BPD Tips Pt N" slides, the @softfocus.help look (2026-11-07): near-square slides, an emoji
// cover on light grey, then one blurry re-shared cat meme photo per tip with the tip in TikTok's own
// text (white, dark outline), and a "That is all for now" outro.
//
// Photos come from the library folder MEME_SET, filled by hand with full-frame cat meme photos. Until
// it holds enough, a slide is built from a cat out of the meme sticker library laid over a blurred
// room photo; the degrade pass makes both look like a meme saved and re-posted a few times.
(() => {
    'use strict';
    const W = 1080, H = 1080;
    // TikTok's safe zone on a square post runs from 10% to 80% of the width (SS_SAFE_ZONE).
    const SAFE_L = W * 0.1, SAFE_R = W * 0.8;
    // Default box: pulled in a little from the safe zone lines, with slightly smaller text.
    const HOME_X = (SAFE_L + SAFE_R) / 2, TEXT_W = Math.round(SAFE_R - SAFE_L - 76), TEXT_SCALE = 0.88;
    const MEME_SET = 'Unhinged Tips/Cat memes';
    const HOOK_SET = 'Unhinged Tips/Slide 1 Images';
    const BG_SET = 'Cat Explainer Videos/Assets/Background Images';
    const COVER_EMOJI = 'assets/unhinged/flushed.png';
    const FONT = '"TikTok Native", "TikTok Sans", "Segoe UI Emoji", "Apple Color Emoji", sans-serif';

    const OUTRO_TEXT = 'That is all for now 😳';
    const outroSmall = (part) => `Follow for pt${part + 1}, I have so many more`;

    const loadImg = (src) => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('Image failed to load')); i.src = src; });
    const libCache = new Map();
    async function libraryImage(set, name) {
        const key = `${set}|${name}`;
        if (!libCache.has(key)) libCache.set(key, ssFetchImageAsDataUrl(set, name).then(loadImg).catch((e) => { libCache.delete(key); throw e; }));
        return libCache.get(key);
    }

    // Big cats from the meme library for the stand-in photos: no small stickers.
    let catPoolPromise = null;
    function catPool() {
        catPoolPromise ??= fetch('assets/meme-slides/library.json').then((r) => r.json())
            // No cats holding knives or other weapons: next to a bpd tip they read as a threat.
            .then((lib) => (lib.cats || []).filter((c) => c.labels?.role !== 'sticker' && (c.height || 0) >= 600
                && !/knife|weapon|gun|blade|sword/i.test(`${c.name} ${JSON.stringify(c.labels || {})}`)).map((c) => ({ id: c.id, name: c.name, src: c.src })))
            .catch((e) => { catPoolPromise = null; throw e; });
        return catPoolPromise;
    }

    function drawCover(ctx, img, w, h, focusY = 0.5) {
        const scale = Math.max(w / img.width, h / img.height);
        const dw = img.width * scale, dh = img.height * scale;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) * focusY, dw, dh);
    }

    // The photo layer of a tip or outro slide, before the degrade pass.
    async function photoLayer(slide) {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#2a2a2a'; ctx.fillRect(0, 0, W, H);
        const photo = slide.photo || {};
        if (photo.set && photo.name) {
            drawCover(ctx, await libraryImage(photo.set, photo.name), W, H, 0.4);
            return c;
        }
        if (photo.bg?.set) {
            const bg = await libraryImage(photo.bg.set, photo.bg.name);
            ctx.save(); ctx.filter = 'blur(8px) brightness(0.92) saturate(1.1)';
            const scale = Math.max((W + 60) / bg.width, (H + 60) / bg.height);
            ctx.drawImage(bg, (W - bg.width * scale) / 2, (H - bg.height * scale) / 2, bg.width * scale, bg.height * scale);
            ctx.restore();
        }
        if (photo.cat) {
            const cat = await loadImg(photo.cat);
            // The cat fills most of the frame, cropped at the bottom like a close phone photo.
            const scale = Math.max(900 / cat.width, 1150 / cat.height) * (photo.zoom || 1);
            const dw = cat.width * scale, dh = cat.height * scale;
            ctx.drawImage(cat, (W - dw) / 2 + (photo.dx || 0), -60 + (photo.dy || 0), dw, dh);
        }
        return c;
    }

    // Saved and re-posted a few times: small, low JPEG, scaled back up.
    async function degrade(canvas, size) {
        const small = document.createElement('canvas'); small.width = size; small.height = Math.round(size * H / W);
        small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
        const blob = await new Promise((resolve) => small.toBlob(resolve, 'image/jpeg', 0.4));
        const img = await createImageBitmap(blob);
        const out = document.createElement('canvas'); out.width = W; out.height = H;
        const ctx = out.getContext('2d'); ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, W, H);
        return out;
    }

    function wrap(ctx, text, maxWidth) {
        const lines = [];
        for (const para of String(text || '').split('\n')) {
            let line = '';
            for (const word of para.split(/\s+/).filter(Boolean)) {
                const test = line ? `${line} ${word}` : word;
                if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test;
            }
            lines.push(line);
        }
        return lines;
    }
    // TikTok's own text: white, a dark outline about a sixth of the size, a soft shadow.
    function tiktokText(ctx, lines, size, centerY, centerX = W / 2) {
        const lh = size * 1.26;
        ctx.font = `600 ${size}px ${FONT}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        const top = centerY - ((lines.length - 1) * lh) / 2;
        lines.forEach((line, i) => {
            const y = top + i * lh;
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
            ctx.lineWidth = size * 0.17; ctx.strokeStyle = 'rgba(0,0,0,0.78)';
            ctx.strokeText(line, centerX, y);
            ctx.restore();
            ctx.fillStyle = '#ffffff';
            ctx.fillText(line, centerX, y);
        });
        return { top: top - lh / 2, bottom: top + (lines.length - 1) * lh + lh / 2 };
    }

    // The photo part of a slide (before the text) is cached, so dragging the text re-draws only
    // the text. Keyed by what the photo part depends on.
    const baseCache = new Map();
    async function base(slide) {
        const key = JSON.stringify([slide.role, slide.photo || null]);
        if (!baseCache.has(key)) {
            if (baseCache.size > 40) baseCache.delete(baseCache.keys().next().value);
            baseCache.set(key, renderBase(slide).catch((e) => { baseCache.delete(key); throw e; }));
        }
        return baseCache.get(key);
    }
    async function renderBase(slide) {
        let canvas;
        if (slide.role === 'cover') {
            canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ecebef'; ctx.fillRect(0, 0, W, H);
            // The hand-picked hook image fills the frame; the built-in emoji is the fallback.
            if (slide.photo?.set && slide.photo?.name) drawCover(ctx, await libraryImage(slide.photo.set, slide.photo.name), W, H, 0.5);
            else ctx.drawImage(await loadImg(COVER_EMOJI), 190, 190, 700, 700);
            canvas = await degrade(canvas, 560);
        } else {
            canvas = await degrade(await photoLayer(slide), 330);
        }
        return canvas;
    }

    // Where each slide's text block sat in its last render, for the stage's hit test.
    const textBoxes = new WeakMap();
    async function render(slide) {
        // Unhinged BPD Math shares this cover; its equation slides have their own renderer.
        if (slide.role === 'equation') return window.unhingedMath.render(slide);
        // "BPD tips but make it unhinged" (white 9:16 slides) has its own renderer too.
        if (String(slide.role).startsWith('clean_')) return window.unhingedClean.render(slide);
        await document.fonts?.load?.(`600 56px "TikTok Native"`).catch(() => {});
        const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(await base(slide), 0, 0);
        // The corner handle in the Batch stage sets the wrap width and the text scale.
        // Default: stretched across TikTok's safe zone on a square post (10% to 80% of the width),
        // so the block is centred in that zone (HOME_X), not on the slide.
        const tw = Math.max(240, Math.min(1060, slide.textSize?.width || TEXT_W));
        const k = Math.max(0.4, Math.min(2.5, slide.textSize?.scale || TEXT_SCALE));
        // A text block dragged in the Batch stage moves as one: headline and small line together.
        const off = slide.offsets?.text || { dx: 0, dy: 0 };
        const cx = HOME_X + (off.dx || 0);
        const size = Math.round((slide.role === 'cover' ? 60 : 56) * k);
        const smallSize = Math.round(34 * k);
        ctx.font = `600 ${size}px ${FONT}`;
        const lines = wrap(ctx, slide.headline, tw);
        const width = Math.max(...lines.map((l) => ctx.measureText(l).width), 0);
        ctx.font = `600 ${smallSize}px ${FONT}`;
        const small = slide.small ? wrap(ctx, slide.small, tw * 0.96) : [];
        const smallWidth = Math.max(...small.map((l) => ctx.measureText(l).width), 0);
        // The whole block (headline plus small line) is centred on the slide; an offset of 0 means
        // dead centre, which the stage's guides snap to.
        const headH = lines.length * size * 1.26, gap = 52 * k - (small.length * smallSize * 1.26) / 2;
        const total = headH + (small.length ? gap + small.length * smallSize * 1.26 : 0);
        const top = H / 2 - total / 2 + (off.dy || 0);
        const block = tiktokText(ctx, lines, size, top + headH / 2, cx);
        let bottom = block.bottom;
        if (small.length) bottom = tiktokText(ctx, small, smallSize, block.bottom + 52 * k, cx).bottom;
        const half = Math.max(width, smallWidth) / 2 + 20;
        // The box spans the wrap width, so the handle sits where the text would wrap.
        textBoxes.set(slide, { x0: cx - half, x1: cx + half, y0: block.top - 10, y1: bottom + 10, wrapRight: cx + tw / 2 });
        return canvas;
    }

    // photos: one per tip plus one for the outro, each { set, name } or { cat, bg }.
    // cover: { set, name } from HOOK_SET, or nothing for the built-in emoji.
    function buildSlides(data, photos, cover) {
        const part = data.part || 1;
        return [
            { role: 'cover', headline: `Unhinged BPD Tips\nPt${part}`, small: '', ...(cover ? { photo: cover } : {}) },
            ...data.tips.map((t, i) => ({ role: 'tip', headline: t.text, small: t.small || '', weird: !!t.weird, app: !!t.app, photo: photos[i] })),
            { role: 'outro', headline: OUTRO_TEXT, small: outroSmall(part), photo: photos[data.tips.length] },
        ];
    }

    // 'text' when (x, y) in slide pixels is on the slide's text block, else null.
    function textAt(slide, x, y) {
        const b = textBoxes.get(slide);
        return b && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 ? 'text' : null;
    }

    const textBox = (slide) => textBoxes.get(slide) || null;

    window.unhingedTips = { render, textAt, textBox, buildSlides, catPool, MEME_SET, HOOK_SET, BG_SET, TEXT_W, TEXT_SCALE, HOME_X };
})();
