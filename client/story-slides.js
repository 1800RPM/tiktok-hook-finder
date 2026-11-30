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

    // The photo fills the frame; zoom and focus (0 to 1 on each axis) pick the crop.
    function drawCover(ctx, img, photo) {
        // A landscape photo is already cropped hard to fill 9:16, so it gets no extra zoom.
        const scale = Math.max(W / img.width, H / img.height) * (img.width > img.height ? 1 : photo.zoom || 1);
        const dw = img.width * scale, dh = img.height * scale;
        ctx.drawImage(img, (W - dw) * (photo.fx ?? 0.5), (H - dh) * (photo.fy ?? 0.5), dw, dh);
    }
    // A new crop for a photo: a little zoom and a focus near the middle, faces stay in.
    const freshCrop = () => ({ zoom: Math.round((1 + Math.random() * 0.14) * 100) / 100, fx: Math.round((0.38 + Math.random() * 0.24) * 100) / 100, fy: Math.round((0.35 + Math.random() * 0.3) * 100) / 100 });

    const baseCache = new Map();
    async function base(slide) {
        const key = JSON.stringify([slide.photo || null, Number(slide.dim) || 0]);
        if (!baseCache.has(key)) {
            if (baseCache.size > 40) baseCache.delete(baseCache.keys().next().value);
            baseCache.set(key, (async () => {
                const c = document.createElement('canvas'); c.width = W; c.height = H;
                const ctx = c.getContext('2d');
                ctx.fillStyle = '#1b1d22'; ctx.fillRect(0, 0, W, H);
                if (slide.photo?.set && slide.photo?.name) drawCover(ctx, await libraryImage(slide.photo.set, slide.photo.name), slide.photo);
                // A dark layer over the photo (0 to 0.9), set in the Batch tab, so white text reads on bright photos.
                const dim = Math.max(0, Math.min(0.9, Number(slide.dim) || 0));
                if (dim) { ctx.fillStyle = `rgba(0,0,0,${dim})`; ctx.fillRect(0, 0, W, H); }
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

    // Where each slide's text block sat in its last render, for the Batch stage's hit test.
    const textBoxes = new WeakMap();
    async function render(slide) {
        await document.fonts?.load?.('600 50px "TikTok Native"').catch(() => {});
        const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(await base(slide), 0, 0);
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
        const size = Math.round((slide.look === 'hack' ? 48 : slide.role === 'hook' ? 62 : count > 28 ? 44 : count > 18 ? 48 : 54) * k);
        ctx.font = `600 ${size}px ${FONT}`;
        const lines = wrap(ctx, slide.headline, tw);
        const width = Math.max(...lines.map((l) => ctx.measureText(l).width), 0);
        const height = lines.length * size * 1.24;
        // An offset of 0 is the middle of the slide, which the stage's guides snap to.
        const top = H / 2 - height / 2 + (off.dy || 0);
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
    function buildHackSlides(data, photos, dim) {
        const texts = [
            { role: 'hook', headline: data.hook, wish: 'hook' },
            ...data.slides.map((x) => ({ role: 'story', headline: x.text, wish: x.photo || 'any' })),
            { role: 'cta', headline: data.app, wish: 'any' },
        ];
        // The hook is set larger than the hacks (64px in a 780px column), the size the user dragged it to on 2026-11-11.
        return texts.map((t, i) => ({ ...t, look: 'hack', photo: photos[i], dim: i ? dim : 0, textSize: i ? { width: HACK_WIDTH, scale: 1 } : { width: 780, scale: 64 / 48 }, offsets: { text: { dx: 0, dy: -110 } } }));
    }

    const textAt = (slide, x, y) => { const b = textBoxes.get(slide); return b && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 ? 'text' : null; };
    const textBox = (slide) => textBoxes.get(slide) || null;

    window.storySlides = { render, textAt, textBox, buildSlides, buildHackSlides, candidates, tagOf, freshCrop, SET, APP_SET, HACK_HOOK_SET, HACK_SET, HACK_CTA_SET, W, H };
})();
