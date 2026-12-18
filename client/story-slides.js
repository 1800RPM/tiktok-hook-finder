// "Couple story" slides (2026-11-10): the look of the user's one viral post (@dbtmind0, 133k plays).
// Full-bleed 9:16 phone photos of the user and their partner with the story typed over them in
// TikTok's own text (white, dark outline, centred), the app on the last slide.
//
// Photos come from the library folder SET, which the user fills by hand. There are few of them,
// so the Batch tab always takes the least recently used ones and every slide gets a slightly
// different crop (zoom and focus), which keeps two posts with the same photo from looking alike.
(() => {
    'use strict';
    const W = 1080, H = 1920;
    // Couple photos: the user's hand-filled folder (since 2026-11-10; before that the parent folder with
    // their own few photos). The photos of the phone with the app stay in the parent folder.
    const SET = 'Posts/Story Telling/Images/Couple Images';
    const APP_SET = 'Posts/Story Telling/Images';
    const FONT = '"TikTok Native", "TikTok Sans", "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    const DEFAULT_WIDTH = 760;

    // (These tags are for the old photos in APP_SET; only the 'app' ones are still used. Photos in the
    // new folder have no tags and count as 'any'.)
    // What each photo shows, so a slide can ask for "her alone" or "him at his desk". Tagged by
    // hand on 2026-11-10. A photo that is not listed counts as 'any' and can sit behind any story
    // slide; name a new file "app_..." to make it an app photo. 'skip' is never used (sideways,
    // too small, or a third person in the frame).
    const TAGS = {
        '199332d6-894a-402c-b0e9-10f7fcfc3638.jpg': 'couple',
        '475e8f6c-4be1-4700-8bd0-3e35cfd1adfa.jpg': 'dog',
        'ChatGPT Image May 21, 2026, 07_37_34 PM.png': 'desk',
        'ChatGPT Image May 22, 2026, 02_47_53 PM.png': 'couple',
        'Screenshot 2026-04-16 162816.png': 'skip',
        'WhatsApp Image 2026-04-02 at 22.06.06 (1).jpeg': 'dog',
        'WhatsApp Image 2026-04-02 at 22.06.06 (2).jpeg': 'couple',
        'WhatsApp Image 2026-04-02 at 22.06.06 (3).jpeg': 'couple',
        'WhatsApp Image 2026-04-02 at 22.06.06 (4).jpeg': 'couple',
        'WhatsApp Image 2026-04-02 at 22.06.06 (5).jpeg': 'couple',
        'WhatsApp Image 2026-04-02 at 22.06.06 (6).jpeg': 'her',
        'WhatsApp Image 2026-04-02 at 22.06.06.jpeg': 'couple',
        'WhatsApp Image 2026-04-03 at 08.25.29.jpeg': 'couple',
        'WhatsApp Image 2026-04-03 at 08.26.16.jpeg': 'couple',
        'WhatsApp Image 2026-04-03 at 08.28.32.jpeg': 'couple',
        'WhatsApp Image 2026-04-03 at 08.31.00.jpeg': 'couple',
        'WhatsApp Image 2026-05-21 at 16.01.51.jpeg': 'her',
        'WhatsApp Image 2026-05-21 at 16.02.01 (1).jpeg': 'her',
        'WhatsApp Image 2026-05-21 at 16.02.01 (2).jpeg': 'her',
        'WhatsApp Image 2026-05-21 at 16.02.01 (4).jpeg': 'skip',
        'WhatsApp Image 2026-05-21 at 16.02.01 (5).jpeg': 'skip',
        'WhatsApp Image 2026-05-21 at 16.02.01 (6).jpeg': 'her',
        'WhatsApp Image 2026-05-21 at 16.02.01.jpeg': 'dog',
        'WhatsApp Image 2026-05-21 at 16.02.41.jpeg': 'skip',
        'WhatsApp Image 2026-05-21 at 16.03.47.jpeg': 'couple',
        'WhatsApp Image 2026-05-21 at 19.34.07.jpeg': 'desk',
        'app_image_1.png': 'app',
        'app_image_2.png': 'app',
        'bd282fb0-0af4-4ff9-be4f-cd80d0b9b8a8.jpg': 'her',
        'c863775e-d50f-4dfb-9e24-067e0dab7bf3.jpg': 'couple',
        'custom-image-1776351481162.png': 'desk',
        // A reference picture of another woman the user saved here on 2026-11-10: never a slide photo.
        'ref_image.jpg': 'skip',
    };
    const tagOf = (name) => TAGS[name] || (/^app[_ -]/i.test(name) ? 'app' : 'any');
    // The photos a slide that asks for `kind` may take, best match first. 'desk' and 'app' photos
    // only go where they are asked for.
    function candidates(names, kind) {
        const usable = names.filter((n) => tagOf(n) !== 'skip');
        if (kind === 'app') return [usable.filter((n) => tagOf(n) === 'app')];
        const story = usable.filter((n) => !['app', 'desk'].includes(tagOf(n)));
        return [usable.filter((n) => tagOf(n) === kind), story.filter((n) => tagOf(n) === 'any'), story.filter((n) => tagOf(n) === 'couple'), story];
    }

    const loadImg = (src) => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('Image failed to load')); i.src = src; });
    const libCache = new Map();
    async function libraryImage(set, name) {
        const key = `${set}|${name}`;
        if (!libCache.has(key)) libCache.set(key, ssFetchImageAsDataUrl(set, name).then(loadImg).catch((e) => { libCache.delete(key); throw e; }));
        return libCache.get(key);
    }

    // Slides are 9:16. The old look of the weird hacks (2026-12-16) is 2:3, the shape of the old
    // account's posts (1080x1620); no other height is accepted.
    const OLD_H = 1620;
    const heightOf = (slide) => (slide?.h === OLD_H ? OLD_H : H);

    // The photo fills the frame; zoom and focus (0 to 1 on each axis) pick the crop.
    function drawCover(ctx, img, photo, h = H) {
        // A landscape photo is already cropped hard to fill 9:16, so it gets no extra zoom.
        const scale = Math.max(W / img.width, h / img.height) * (img.width > img.height ? 1 : photo.zoom || 1);
        const dw = img.width * scale, dh = img.height * scale;
        ctx.drawImage(img, (W - dw) * (photo.fx ?? 0.5), (h - dh) * (photo.fy ?? 0.5), dw, dh);
    }
    // A new crop for a photo: a little zoom and a focus near the middle, faces stay in.
    const freshCrop = () => ({ zoom: Math.round((1 + Math.random() * 0.14) * 100) / 100, fx: Math.round((0.38 + Math.random() * 0.24) * 100) / 100, fy: Math.round((0.35 + Math.random() * 0.3) * 100) / 100 });

    const baseCache = new Map();
    async function base(slide) {
        const h = heightOf(slide);
        const key = JSON.stringify([slide.photo || null, Number(slide.dim) || 0, h]);
        if (!baseCache.has(key)) {
            if (baseCache.size > 40) baseCache.delete(baseCache.keys().next().value);
            baseCache.set(key, (async () => {
                const c = document.createElement('canvas'); c.width = W; c.height = h;
                const ctx = c.getContext('2d');
                ctx.fillStyle = '#1b1d22'; ctx.fillRect(0, 0, W, h);
                if (slide.photo?.set && slide.photo?.name) drawCover(ctx, await libraryImage(slide.photo.set, slide.photo.name), slide.photo, h);
                // A dark layer over the photo (0 to 0.9), set in the Batch tab, so white text reads on bright photos.
                const dim = Math.max(0, Math.min(0.9, Number(slide.dim) || 0));
                if (dim) { ctx.fillStyle = `rgba(0,0,0,${dim})`; ctx.fillRect(0, 0, W, h); }
                return c;
            })().catch((e) => { baseCache.delete(key); throw e; }));
        }
        return baseCache.get(key);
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
    function tiktokText(ctx, lines, size, top, centerX) {
        const lh = size * 1.24;
        ctx.font = `600 ${size}px ${FONT}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        lines.forEach((line, i) => {
            const y = top + lh / 2 + i * lh;
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
            ctx.lineWidth = size * 0.17; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
            ctx.strokeText(line, centerX, y);
            ctx.restore();
            ctx.fillStyle = '#ffffff';
            ctx.fillText(line, centerX, y);
        });
    }

    // The mirror hook (2026-12-16), after a carousel cover the user picked as the look to try: a mirror
    // selfie with the hook as keywords in three places instead of one sentence. Two big words in a
    // serif italic at the top (the second line much larger, the lines nearly touching), a small
    // connector over the symptom in a plain sans lower left (set flush right, next to her hip), and
    // one short line at the bottom. Cream and white, no outline: only a soft shadow, so it reads on
    // a bright wall. The headline is four blocks with an empty line between them, in that order.
    const SERIF = '"Explain Serif", "Playfair Display", Georgia, serif';
    const SANS = '"TikTok Sans", "TikTok Native", "Segoe UI", sans-serif';
    // Where each block sits on a 2:3 slide, as a share of its width and height: the middle of the
    // big words, the right edge and middle of the symptom block, the middle of the last line. The
    // last line stays above TikTok's caption, which covers the bottom tenth of a 2:3 photo.
    const MIRROR_HOME = { big: { x: 0.5, y: 0.2 }, mid: { x: 0.44, y: 0.675 }, teaser: { x: 0.5, y: 0.815 } };
    // The top of the photo stays in the frame (the wall over her head is where the big words go).
    const MIRROR_CROP = { zoom: 1, fx: 0.5, fy: 0.06 };
    // A light dark layer over the selfie: most of them are bright daylight rooms, and the look this
    // is after is a lamp-lit evening, on which cream text needs no outline.
    const MIRROR_DIM = 0.12;
    function mirrorParts(text) {
        const blocks = String(text || '').split(/\n\s*\n/).map((b) => b.split('\n').map((l) => l.trim()).filter(Boolean)).filter((b) => b.length);
        return { big: blocks[0] || [], link: (blocks[1] || []).join(' '), mid: blocks[2] || [], teaser: blocks.slice(3).flat().join(' ') };
    }
    // Two shadows under the letters: a wide faint one that lifts them off a bright wall, and a tight
    // one that keeps their edges on white bedding or white trousers. `strength` is for the small text.
    function softText(ctx, text, x, y, size, color, strength = 1) {
        ctx.save();
        ctx.fillStyle = color;
        ctx.shadowColor = `rgba(0,0,0,${0.34 * strength})`; ctx.shadowBlur = Math.max(14, size * 0.22); ctx.shadowOffsetY = Math.max(1, size * 0.02);
        ctx.fillText(text, x, y);
        ctx.shadowColor = `rgba(0,0,0,${0.4 * strength})`; ctx.shadowBlur = Math.max(4, size * 0.05); ctx.shadowOffsetY = 1;
        ctx.fillText(text, x, y);
        ctx.restore();
    }
    // A soft dark patch with no edge, drawn under the small text: it lands on white trousers and
    // bedding as often as on a wall. (Drawn as the shadow of a box that itself lies outside the
    // canvas, which blurs the same in every browser.)
    function scrim(ctx, x0, y0, x1, y1, alpha) {
        ctx.save();
        ctx.shadowColor = `rgba(0,0,0,${alpha})`; ctx.shadowBlur = 70; ctx.shadowOffsetX = 4000;
        ctx.fillStyle = '#000';
        ctx.fillRect(x0 - 4000, y0, x1 - x0, y1 - y0);
        ctx.restore();
    }
    // Returns the box of each block, for the stage's hit test (each block is dragged on its own).
    function drawMirrorHook(ctx, slide, h) {
        const k = Math.max(0.4, Math.min(2.5, slide.textSize?.scale || 1));
        const parts = mirrorParts(slide.headline);
        // (On a 9:16 slide TikTok's caption and buttons cover more of the bottom, so the last line sits higher.)
        const homeY = (key) => (key === 'teaser' && h > 1700 ? 0.765 : key === 'mid' && h > 1700 ? 0.64 : MIRROR_HOME[key].y);
        const at = (key) => ({ x: MIRROR_HOME[key].x * W + (slide.offsets?.[key]?.dx || 0), y: homeY(key) * h + (slide.offsets?.[key]?.dy || 0) });
        const serif = (px) => `italic 600 ${px}px ${SERIF}`, sans = (px) => `500 ${px}px ${SANS}`;
        const widthOf = (font, text) => { ctx.font = font; return ctx.measureText(text).width; };
        // The largest size up to `px` at which every line is at most `max` wide.
        const fit = (font, lines, px, max) => Math.floor(px * Math.min(1, ...lines.map((l) => max / Math.max(1, widthOf(font(px), l)))));
        const boxes = {};
        ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';

        if (parts.big.length) {
            const last = parts.big[parts.big.length - 1], firsts = parts.big.slice(0, -1);
            const s2 = fit(serif, [last], 196 * k, 660), s1 = firsts.length ? fit(serif, firsts, s2 * 0.6, 660) : 0;
            const w2 = widthOf(serif(s2), last), w1 = Math.max(0, ...firsts.map((l) => widthOf(serif(s1), l)));
            // The small line starts a little right of the big one; when it is the wider one, both are centred.
            const indent = w2 * 0.06, staggered = w1 + indent <= w2;
            const width = staggered ? w2 : Math.max(w1, w2);
            // Baselines from the top of the block: capitals are about 0.71 of the size high.
            const firstBase = (firsts.length ? s1 : s2) * 0.71;
            const lastBase = firsts.length ? firstBase + (firsts.length - 1) * s1 * 1.02 + s2 * 0.9 : firstBase;
            const height = lastBase + s2 * 0.24, p = at('big');
            const left = p.x - width / 2, top = p.y - height / 2;
            firsts.forEach((line, i) => {
                const x = staggered ? left + indent : left + (width - widthOf(serif(s1), line)) / 2;
                ctx.font = serif(s1); softText(ctx, line, x, top + firstBase + i * s1 * 1.02, s1, '#f8f1e2');
            });
            ctx.font = serif(s2); softText(ctx, last, staggered ? left : left + (width - w2) / 2, top + lastBase, s2, '#f8f1e2');
            boxes.big = { x0: left - 16, x1: left + width + 16, y0: top - 12, y1: top + height + 12 };
        }

        if (parts.mid.length || parts.link) {
            const sM = parts.mid.length ? fit(sans, parts.mid, 66 * k, 560) : 0, sL = Math.round(39 * k);
            const wM = Math.max(0, ...parts.mid.map((l) => widthOf(sans(sM), l)));
            // A long connector wraps, so it never runs wider than the block it introduces.
            ctx.font = sans(sL);
            const linkLines = parts.link ? wrap(ctx, parts.link, Math.max(wM, 340)) : [];
            const wL = Math.max(0, ...linkLines.map((l) => ctx.measureText(l).width));
            const width = Math.max(wM, wL);
            const linkH = linkLines.length ? sL * 0.72 + (linkLines.length - 1) * sL * 1.2 : 0;
            const midH = parts.mid.length ? (linkLines.length ? sM * 1.04 : sM * 0.72) + (parts.mid.length - 1) * sM * 1.02 : 0;
            const height = linkH + midH + sM * 0.22, p = at('mid');
            // Flush right at the block's home; a wide block is pushed in from the left edge instead of running off it.
            const right = Math.min(W - 48, Math.max(p.x, 56 + width)), top = p.y - height / 2;
            scrim(ctx, right - width, top + 10, right, top + height - 10, 0.3);
            ctx.textAlign = 'right';
            linkLines.forEach((line, i) => { ctx.font = sans(sL); softText(ctx, line, right, top + sL * 0.72 + i * sL * 1.2, sL, '#ffffff', 1.5); });
            parts.mid.forEach((line, i) => { ctx.font = sans(sM); softText(ctx, line, right, top + linkH + (linkLines.length ? sM * 1.04 : sM * 0.72) + i * sM * 1.02, sM, '#ffffff', 1.3); });
            ctx.textAlign = 'left';
            boxes.mid = { x0: right - width - 16, x1: right + 16, y0: top - 12, y1: top + height + 12 };
        }

        if (parts.teaser) {
            const sT = Math.round(46 * k), p = at('teaser');
            ctx.font = sans(sT);
            const lines = wrap(ctx, parts.teaser, 780);
            const width = Math.max(...lines.map((l) => ctx.measureText(l).width)), height = lines.length * sT * 1.25;
            scrim(ctx, p.x - width / 2 + 20, p.y - height / 2 + 8, p.x + width / 2 - 20, p.y + height / 2 - 8, 0.26);
            ctx.textAlign = 'center';
            lines.forEach((line, i) => softText(ctx, line, p.x, p.y - height / 2 + sT * 0.9 + i * sT * 1.25, sT, '#ffffff', 1.5));
            ctx.textAlign = 'left';
            boxes.teaser = { x0: p.x - width / 2 - 16, x1: p.x + width / 2 + 16, y0: p.y - height / 2 - 10, y1: p.y + height / 2 + 10 };
        }
        return boxes;
    }
    const isMirrorHook = (slide) => slide?.hookStyle === 'mirror' && slide.role === 'hook';

    // Where each slide's text block sat in its last render, for the Batch stage's hit test.
    const textBoxes = new WeakMap();

    // Mood chart proof (2026-12-18, server/src/projects/dbt/mood_proof.ts; designed in
    // research/tiktok/format_proof4_2026-12). Slides: mirror-selfie hook, the app's Mood Progress
    // chart on cream (a fixed picture rendered from the design, MOOD_CARD), four tips in the small
    // Vent Now text over a photo, and a checklist card to screenshot. Everything sits inside TikTok's
    // safe zone: below y 150, above y 1470, and left of x 930 (the button rail), so text is centred
    // on x 495 in a 720 px column instead of on the slide's middle.
    const MOOD_CARD = 'assets/mood/mood_card.png';
    // The PNG is the card at its own size (1012 px wide) with 70 px left and 50 px top for its shadow;
    // on the slide it is scaled to 0.86, its left edge at x 60 and its top at y 170.
    const MOOD_CARD_AT = { x: 60 - 70 * 0.86, y: 170 - 50 * 0.86, scale: 0.86 };
    const MOOD_CX = 495, MOOD_COL = 720;
    let moodCardImg = null;
    const moodCard = () => (moodCardImg ||= loadImg(MOOD_CARD).catch((e) => { moodCardImg = null; throw e; }));
    const blocksOf = (text) => String(text || '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
    let grainTile = null;
    function cream(ctx, h) {
        ctx.fillStyle = '#f7ece5'; ctx.fillRect(0, 0, W, h);
        ctx.save(); ctx.globalAlpha = 0.85;
        for (const [x, y, r, c] of [[86, 77, 830, '#f9cdb6'], [1080, 883, 860, '#f6dccb'], [216, 1920, 820, '#f9cdb6']]) {
            const g = ctx.createRadialGradient(x, y, 0, x, y, r);
            g.addColorStop(0, c); g.addColorStop(1, 'rgba(247,236,229,0)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, W, h);
        }
        ctx.restore();
        // A fine grain, so the cream reads like a photo of paper and not like a flat fill.
        if (!grainTile) {
            const t = document.createElement('canvas'); t.width = t.height = 160;
            const tc = t.getContext('2d'), img = tc.createImageData(160, 160);
            for (let i = 0; i < img.data.length; i += 4) { const v = 70 + Math.random() * 60; img.data[i] = v; img.data[i + 1] = v * 0.75; img.data[i + 2] = v * 0.65; img.data[i + 3] = Math.random() * 26; }
            tc.putImageData(img, 0, 0); grainTile = t;
        }
        ctx.fillStyle = ctx.createPattern(grainTile, 'repeat'); ctx.fillRect(0, 0, W, h);
    }
    // Paragraphs typed in TikTok's editor: centred, line height 1.21, a gap between paragraphs.
    // sizes/gaps: per paragraph. Returns the lines with their y, and the block's height.
    function layoutParas(ctx, paras, sizes, gaps, width) {
        let y = 0; const out = [];
        paras.forEach((p, i) => {
            const size = sizes[i];
            if (i) y += gaps[i];
            ctx.font = `600 ${size}px ${FONT}`;
            for (const line of wrap(ctx, p, width)) { out.push({ line, size, y: y + size * 0.605 }); y += size * 1.21; }
        });
        return { lines: out, height: y };
    }
    function drawParas(ctx, laid, top, cx, color, shadow) {
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (const l of laid.lines) {
            ctx.font = `600 ${l.size}px ${FONT}`;
            if (shadow) {
                ctx.save(); ctx.fillStyle = color;
                ctx.shadowColor = 'rgba(0,0,0,0.42)'; ctx.shadowBlur = 26; ctx.fillText(l.line, cx, top + l.y);
                ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1; ctx.fillText(l.line, cx, top + l.y);
                ctx.restore();
            } else { ctx.fillStyle = color; ctx.fillText(l.line, cx, top + l.y); }
        }
    }
    const moodBox = (slide, cx, top, laid, ctx) => {
        const width = Math.max(0, ...laid.lines.map((l) => { ctx.font = `600 ${l.size}px ${FONT}`; return ctx.measureText(l.line).width; }));
        textBoxes.set(slide, { x0: cx - width / 2 - 20, x1: cx + width / 2 + 20, y0: top - 10, y1: top + laid.height + 10, wrapRight: cx + MOOD_COL / 2 });
    };
    // A tip: head, when (smaller), the move, why (smaller), a little above the middle.
    function moodTip(ctx, slide, h) {
        const k = Math.max(0.4, Math.min(2.5, slide.textSize?.scale || 1)), off = slide.offsets?.text || {};
        const paras = blocksOf(slide.headline), last = paras.length - 1;
        const sizes = paras.map((_, i) => Math.round((i === 1 ? 37 : i === last && i > 1 ? 36 : 45) * k));
        const gaps = paras.map((_, i) => (i === 1 ? sizes[i] * 0.6 : i === last && i > 1 ? sizes[i] * 1.5 : sizes[i] * 1.21));
        const width = Math.max(240, Math.min(900, slide.textSize?.width || MOOD_COL));
        const laid = layoutParas(ctx, paras, sizes, gaps, width);
        const cx = MOOD_CX + (off.dx || 0), top = h * 0.46 - laid.height / 2 + (off.dy || 0);
        drawParas(ctx, laid, top, cx, '#ffffff', true);
        moodBox(slide, cx, top, laid, ctx);
    }
    // The hook: the big serif lines at the top (the last one largest), one line under the photo.
    function moodHook(ctx, slide) {
        const off = slide.offsets?.text || {}, k = Math.max(0.4, Math.min(2.5, slide.textSize?.scale || 1));
        const [bigBlock, ...rest] = blocksOf(slide.headline);
        const big = String(bigBlock || '').split('\n').map((l) => l.trim()).filter(Boolean);
        const serif = (px) => `italic 600 ${px}px ${SERIF}`;
        const fitPx = (lines, px) => { let s = px; for (const l of lines) { ctx.font = serif(s); const w = ctx.measureText(l).width; if (w > 770) s = Math.floor(s * 770 / w); } return s; };
        const lastLine = big.length > 1 ? big[big.length - 1] : null, firsts = lastLine ? big.slice(0, -1) : big;
        const s1 = fitPx(firsts, 84 * k), s2 = lastLine ? fitPx([lastLine], 168 * k) : 0;
        const cx = MOOD_CX + (off.dx || 0);
        let y = 178 + (off.dy || 0);
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        firsts.forEach((l) => { ctx.font = serif(s1); softText(ctx, l, cx, y + s1 * 0.8, s1, '#f8f1e2'); y += s1 * 1.02; });
        if (lastLine) { ctx.font = serif(s2); softText(ctx, lastLine, cx, y + s2 * 0.78, s2, '#f8f1e2'); y += s2 * 0.98; }
        textBoxes.set(slide, { x0: cx - 400, x1: cx + 400, y0: 168 + (off.dy || 0), y1: y + 10, wrapRight: cx + 400 });
        const teaser = rest.join('\n');
        if (teaser) {
            const sT = Math.round(46 * k);
            ctx.font = `500 ${sT}px ${SANS}`;
            const lines = wrap(ctx, teaser, 780), height = lines.length * sT * 1.25, top = 1290;
            const width = Math.max(...lines.map((l) => ctx.measureText(l).width));
            scrim(ctx, MOOD_CX - width / 2 + 20, top + 8, MOOD_CX + width / 2 - 20, top + height - 8, 0.28);
            lines.forEach((l, i) => { ctx.font = `500 ${sT}px ${SANS}`; softText(ctx, l, MOOD_CX, top + sT * 0.9 + i * sT * 1.25, sT, '#ffffff', 1.5); });
        }
    }
    // The chart: the card from the app and the text typed under it.
    async function moodChart(ctx, slide, h) {
        cream(ctx, h);
        const img = await moodCard(), a = MOOD_CARD_AT;
        ctx.drawImage(img, a.x, a.y, img.width * a.scale, img.height * a.scale);
        const k = Math.max(0.4, Math.min(2.5, slide.textSize?.scale || 1)), off = slide.offsets?.text || {};
        const paras = blocksOf(slide.headline);
        const sizes = paras.map(() => Math.round(43 * k)), gaps = sizes.map((s) => s * 1.21);
        const laid = layoutParas(ctx, paras, sizes, gaps, Math.max(240, Math.min(900, slide.textSize?.width || MOOD_COL)));
        const cx = MOOD_CX + (off.dx || 0), top = 1130 + (off.dy || 0);
        drawParas(ctx, laid, top, cx, '#1d1b1a', false);
        moodBox(slide, cx, top, laid, ctx);
    }
    // The checklist: title, then one "when | what" line per item, an optional foot line as a third block.
    function moodPlan(ctx, slide, h) {
        cream(ctx, h);
        const [title = '', itemBlock = '', foot = 'screenshot this for your next bad day'] = blocksOf(slide.headline);
        const items = itemBlock.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((x) => x[0]);
        const off = slide.offsets?.text || {};
        const X = 84 + (off.dx || 0), Y = 230 + (off.dy || 0), CW = 790, PADX = 54, textX = X + PADX + 66, textW = CW - PADX * 2 - 66;
        const font = (px) => `600 ${px}px ${FONT}`;
        // Measure first: the card is as tall as its items.
        let y = 64 + 60 * 1.1 + 40;
        const rows = items.map(([when, what = '']) => {
            ctx.font = font(38);
            const lines = wrap(ctx, what, textW);
            const row = { when, lines, top: y };
            y += 26 + 30 * 1.2 + 8 + lines.length * 38 * 1.25 + 26;
            return row;
        });
        const CH = y + 30 + 32 * 1.2 + 54;
        ctx.save();
        ctx.translate(X + CW / 2, Y + CH / 2); ctx.rotate(-1.2 * Math.PI / 180); ctx.translate(-CW / 2, -CH / 2);
        ctx.save();
        ctx.shadowColor = 'rgba(150,86,70,0.32)'; ctx.shadowBlur = 70; ctx.shadowOffsetY = 34;
        ctx.fillStyle = '#fffdf9'; ctx.beginPath(); ctx.roundRect(0, 0, CW, CH, 44); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(170,120,100,0.1)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(0, 0, CW, CH, 44); ctx.stroke();
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#1d1b1a';
        ctx.font = font(60); ctx.fillText(title, PADX + 4, 64 + 60 * 0.8);
        const tx = textX - X;
        for (const r of rows) {
            ctx.save(); ctx.setLineDash([8, 8]); ctx.strokeStyle = '#ecdcd3'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(PADX, r.top); ctx.lineTo(CW - PADX, r.top); ctx.stroke(); ctx.restore();
            let ty = r.top + 26;
            ctx.strokeStyle = '#dc6440'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(PADX + 20, ty + 22, 18, 0, Math.PI * 2); ctx.stroke();
            ctx.font = font(30); ctx.fillStyle = '#c25a3a'; ctx.fillText(r.when.toLowerCase(), tx, ty + 30 * 0.85); ty += 30 * 1.2 + 8;
            ctx.font = font(38); ctx.fillStyle = '#1d1b1a';
            r.lines.forEach((l, i) => ctx.fillText(l, tx, ty + 38 * 0.9 + i * 38 * 1.25));
        }
        ctx.font = font(32); ctx.fillStyle = '#9a8a85'; ctx.textAlign = 'center';
        ctx.fillText(foot, CW / 2, y + 30 + 32 * 0.85);
        ctx.restore();
        textBoxes.set(slide, { x0: X, x1: X + CW, y0: Y, y1: Y + CH, wrapRight: X + CW });
    }
    async function renderMood(slide) {
        await Promise.all(['600 50px "TikTok Native"', 'italic 600 120px "Explain Serif"', '500 60px "TikTok Sans"'].map((f) => document.fonts?.load?.(f).catch(() => {})));
        const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        if (slide.role === 'chart') { await moodChart(ctx, slide, H); return canvas; }
        if (slide.role === 'plan') { moodPlan(ctx, slide, H); return canvas; }
        ctx.drawImage(await base(slide), 0, 0);
        if (slide.role === 'hook') moodHook(ctx, slide); else moodTip(ctx, slide, H);
        return canvas;
    }
    // data: the answer of /generate-ss-slideshow with format 'mood_proof'. photos: hook photo, then one per tip.
    function buildMoodSlides(data, photos, dim) {
        const size = { width: MOOD_COL, scale: 1 };
        return [
            { role: 'hook', look: 'mood', headline: data.hook, photo: photos[0], dim: MIRROR_DIM, textSize: size },
            { role: 'chart', look: 'mood', headline: data.chart, textSize: size },
            ...data.slides.map((x, i) => ({ role: 'story', look: 'mood', headline: x.text, photo: photos[i + 1], dim, textSize: size })),
            { role: 'plan', look: 'mood', headline: data.plan, textSize: size },
        ];
    }

    async function render(slide) {
        if (slide?.look === 'mood') return renderMood(slide);
        await document.fonts?.load?.('600 50px "TikTok Native"').catch(() => {});
        const h = heightOf(slide);
        const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(await base(slide), 0, 0);
        if (isMirrorHook(slide)) {
            await Promise.all(['italic 600 120px "Explain Serif"', '500 60px "TikTok Sans"'].map((f) => document.fonts?.load?.(f).catch(() => {})));
            const parts = drawMirrorHook(ctx, slide, h);
            // The frame and its resize square go round the big words; the square scales all three blocks.
            const main = parts.big || parts.mid || parts.teaser;
            if (main) textBoxes.set(slide, { ...main, wrapRight: main.x1, parts });
            return canvas;
        }
        // The corner handle in the Batch stage sets the wrap width and the text scale. The default
        // width keeps the text left of TikTok's button column.
        const tw = Math.max(240, Math.min(1060, slide.textSize?.width || DEFAULT_WIDTH));
        const k = Math.max(0.4, Math.min(2.5, slide.textSize?.scale || 1));
        const off = slide.offsets?.text || { dx: 0, dy: 0 };
        const cx = W / 2 + (off.dx || 0);
        // Lines are short (4 to 16 words), so the text is large, like on the viral bpd carousels.
        // Story slides run from 12 to about 35 words (the talking voice of ss_proven): longer text is set smaller.
        const count = String(slide.headline || '').split(/\s+/).filter(Boolean).length;
        // Weird hacks: one size on every slide, hook included, as on the old account's posts.
        // (The old look sets its own, larger size in textPx.)
        const hackPx = Math.max(36, Math.min(72, Number(slide.textPx) || 48));
        const size = Math.round((slide.look === 'hack' ? hackPx : slide.role === 'hook' ? 62 : count > 28 ? 44 : count > 18 ? 48 : 54) * k);
        ctx.font = `600 ${size}px ${FONT}`;
        const lines = wrap(ctx, slide.headline, tw);
        const width = Math.max(...lines.map((l) => ctx.measureText(l).width), 0);
        const height = lines.length * size * 1.24;
        // An offset of 0 is the middle of the slide, which the stage's guides snap to.
        const top = h / 2 - height / 2 + (off.dy || 0);
        tiktokText(ctx, lines, size, top, cx);
        const half = width / 2 + 20;
        textBoxes.set(slide, { x0: cx - half, x1: cx + half, y0: top - 10, y1: top + height + 10, wrapRight: cx + tw / 2 });
        return canvas;
    }

    // Text sits at a different height on every slide, like text placed by hand, and inside
    // TikTok's safe zone (clear of the caption at the bottom).
    function textHome(text, previous) {
        const long = String(text || '').split(/\s+/).length > 18;
        const spots = (long ? [-220, -60, 100] : [-320, -140, 60, 240]).filter((dy) => dy !== previous);
        return spots[Math.floor(Math.random() * spots.length)];
    }

    // photos: one { set, name, zoom, fx, fy } per slide, in order (hook, story slides, app).
    function buildSlides(data, photos) {
        const texts = [
            { role: 'hook', headline: data.hook, wish: 'couple' },
            ...data.slides.map((x) => ({ role: 'story', headline: x.text, wish: x.photo })),
            { role: 'cta', headline: data.app, wish: 'app' },
        ];
        let last = null;
        return texts.map((t, i) => {
            // The hook sits low, under the two faces of a selfie, like on the original post.
            const dy = t.role === 'hook' ? 380 : t.role === 'cta' ? 240 : textHome(t.headline, last);
            last = dy;
            return { ...t, photo: photos[i], textSize: { width: DEFAULT_WIDTH, scale: 1 }, offsets: { text: { dx: 0, dy } } };
        });
    }

    // Weird hacks from my therapist (server/src/projects/dbt/weird_hacks.ts): hook, five hacks, the
    // app as hack 6. Text a little above the middle on every slide; slides 2 to 7 get the dark layer.
    const HACK_HOOK_SET = 'Posts/Weird Hacks Slideshows/Images/Hook images';
    const HACK_SET = 'Posts/Weird Hacks Slideshows/Images/Images';
    // The photos behind the app hack (the last slide), filled by hand like the other two folders.
    const HACK_CTA_SET = 'Posts/Weird Hacks Slideshows/Images/CTA';
    const HACK_WIDTH = 840;
    // The old look (2026-12-16), a test against the look above. What the four most played old posts
    // have and the rebuilt format does not: a photo made for each hack that shows it being done
    // (server/src/projects/dbt/hack_photo.ts, kept in HACK_GEN_SET), 2:3 slides, larger text in one
    // size on every slide, and no dark layer unless the slider is moved.
    const HACK_GEN_SET = 'Posts/Weird Hacks Slideshows/Images/Generated';
    // The photos behind the mirror hook: mirror selfies with the phone in front of the face, found
    // on Pinterest and picked by eye (sources.json in the folder says where each is from).
    const HACK_MIRROR_SET = 'Posts/Weird Hacks Slideshows/Images/Mirror selfies';
    const OLD_PX = 54;
    function buildHackSlides(data, photos, dim, look) {
        const old = look === 'old';
        const texts = [
            // (hookStyle 'mirror': the hook is drawn by drawMirrorHook, from the four blocks of its text.)
            { role: 'hook', headline: data.hook, wish: 'hook', ...(data.hookStyle === 'mirror' ? { hookStyle: 'mirror' } : {}) },
            // scene and shot: what the generated photo shows, kept so the review can make it again.
            ...data.slides.map((x) => ({ role: 'story', headline: x.text, wish: x.photo || 'any', ...(old ? { scene: x.scene || '', shot: x.shot || 'object' } : {}) })),
            { role: 'cta', headline: data.app, wish: 'any' },
        ];
        // (The mirror hook places its own blocks: no offsets until one is dragged.)
        if (old) return texts.map((t, i) => ({ ...t, look: 'hack', h: OLD_H, textPx: OLD_PX, photo: photos[i], dim: i ? dim : t.hookStyle ? MIRROR_DIM : 0, textSize: { width: HACK_WIDTH, scale: 1 }, ...(t.hookStyle ? {} : { offsets: { text: { dx: 0, dy: -40 } } }) }));
        // The hook is set larger than the hacks (64px in a 780px column), the size the user dragged it to on 2026-11-11.
        // (A mirror hook places its own blocks, at scale 1, with its own light dark layer.)
        return texts.map((t, i) => (t.hookStyle
            ? { ...t, look: 'hack', photo: photos[i], dim: MIRROR_DIM, textSize: { width: HACK_WIDTH, scale: 1 } }
            : { ...t, look: 'hack', photo: photos[i], dim: i ? dim : 0, textSize: i ? { width: HACK_WIDTH, scale: 1 } : { width: 780, scale: 64 / 48 }, offsets: { text: { dx: 0, dy: -110 } } }));
    }

    const inside = (b, x, y) => Boolean(b) && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
    // What is under the pointer: 'text', or on a mirror hook the block ('big', 'mid', 'teaser').
    const textAt = (slide, x, y) => {
        const b = textBoxes.get(slide);
        if (b?.parts) return Object.keys(b.parts).find((key) => inside(b.parts[key], x, y)) || null;
        return inside(b, x, y) ? 'text' : null;
    };
    const textBox = (slide) => textBoxes.get(slide) || null;

    window.storySlides = { render, textAt, textBox, buildSlides, buildHackSlides, buildMoodSlides, candidates, tagOf, freshCrop, heightOf, isMirrorHook, SET, APP_SET, HACK_HOOK_SET, HACK_SET, HACK_CTA_SET, HACK_GEN_SET, HACK_MIRROR_SET, MIRROR_CROP, MIRROR_DIM, W, H };
})();
