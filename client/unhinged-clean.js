// "BPD tips but make it unhinged pt. N" (2026-12-04): the Unhinged tips on white 9:16 slides, in the
// look of two Pinterest "font sandwich" pins the user picked (chunky rounded headline, one script line,
// a big cut-out under it). Mockups: output/cream-explainer/mockup6.html (cover) and mockup8.html (tip).
//
// Cover: "bpd tips / but make it / unhinged", a cursed face from the Unhinged Math hook folder cut out by
// the server (/starter-pack/cutout), "pt. N" under it. Tip slides: big number, the trick as a chunky
// headline, the optional "small" aside as a script line, the full tip, and one reacting meme photo as a
// tilted card. The user found object stickers took the humour out; meme cats put it back.
(() => {
    'use strict';
    const W = 1080, H = 1920;
    const INK = '#0e0e0e', BODY = '#3a3a3a';
    const CHUNK = '"Clean Chunk", "Fredoka", sans-serif';
    const SCRIPT = '"Clean Script", cursive';
    const SANS = '"Clean Sans", "Instrument Sans", sans-serif';
    const LEFT = 90, TEXT_W = 870;
    // TikTok covers the bottom of a 9:16 post with the caption; the meme card ends above it.
    const CARD_MAX = 580, CARD_BOTTOM = 1720;

    const loadImg = (src) => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('Image failed to load')); i.src = src; });
    const cache = new Map();
    function libraryImage(set, name) {
        const key = `lib|${set}|${name}`;
        if (!cache.has(key)) cache.set(key, ssFetchImageAsDataUrl(set, name).then(loadImg).catch((e) => { cache.delete(key); throw e; }));
        return cache.get(key);
    }
    // The cover face without its background, cut once by the server and cached there.
    function cutout(set, name) {
        const key = `cut|${set}|${name}`;
        if (!cache.has(key)) {
            const url = `${API_BASE}/starter-pack/cutout?set=${encodeURIComponent(set)}&name=${encodeURIComponent(name)}`;
            cache.set(key, fetch(url, { headers: { ...getApiAuthHeaders() } }).then(async (res) => {
                if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Cut-out failed (${res.status}).`);
                return createImageBitmap(await res.blob());
            }).catch((e) => { cache.delete(key); throw e; }));
        }
        return cache.get(key);
    }
    let fontsReady = null;
    const fonts = () => (fontsReady ??= Promise.all([`700 100px ${CHUNK}`, `400 100px ${SCRIPT}`, `400 46px ${SANS}`].map((f) => document.fonts.load(f))).catch(() => {}));

    function wrap(ctx, text, maxWidth) {
        const lines = [];
        for (const para of String(text || '').split('\n')) {
            let line = '';
            for (const word of para.split(/\s+/).filter(Boolean)) {
                const test = line ? `${line} ${word}` : word;
                if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test;
            }
            if (line) lines.push(line);
        }
        return lines;
    }
    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }

    async function renderCover(ctx, slide) {
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = INK;
        ctx.font = `700 168px ${CHUNK}`; ctx.letterSpacing = '-4px';
        ctx.fillText('bpd tips', W / 2, 345);
        ctx.font = `400 150px ${SCRIPT}`; ctx.letterSpacing = '0px';
        ctx.fillText('but make it', W / 2, 520);
        ctx.font = `700 168px ${CHUNK}`; ctx.letterSpacing = '-4px';
        ctx.fillText('unhinged', W / 2, 740);
        let bottom = 1600;
        if (slide.photo?.set && slide.photo?.name) {
            let img = null;
            try { img = await cutout(slide.photo.set, slide.photo.name); } catch { img = await libraryImage(slide.photo.set, slide.photo.name).catch(() => null); }
            if (img) {
                // Fits a 900 x 760 box under the headline, centred, at least as big as the mockup's face.
                const scale = Math.min(900 / img.width, 760 / img.height);
                const dw = img.width * scale, dh = img.height * scale;
                const top = 830 + (760 - dh) / 2;
                ctx.drawImage(img, (W - dw) / 2, top, dw, dh);
                bottom = top + dh;
            }
        }
        ctx.font = `700 70px ${CHUNK}`; ctx.letterSpacing = '-1px'; ctx.fillStyle = INK;
        ctx.fillText(`pt. ${slide.part || 1}`, W / 2, Math.min(bottom + 100, 1720));
        ctx.letterSpacing = '0px';
    }

    async function renderTip(ctx, slide) {
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = INK;
        ctx.font = `700 250px ${CHUNK}`; ctx.letterSpacing = '-6px';
        ctx.fillText(`${slide.number}.`, LEFT - 6, 250 + 205);
        let y = 455 + 40;
        ctx.font = `700 104px ${CHUNK}`; ctx.letterSpacing = '-2.6px';
        for (const line of wrap(ctx, String(slide.headline || '').toLowerCase(), TEXT_W)) { y += 104; ctx.fillText(line, LEFT, y); }
        ctx.letterSpacing = '0px';
        if (slide.small) {
            ctx.font = `400 116px ${SCRIPT}`;
            for (const line of wrap(ctx, slide.small, TEXT_W - 40)) { y += 118; ctx.fillText(line, LEFT + 40, y); }
            y += 10;
        }
        y += 50;
        ctx.font = `400 46px ${SANS}`; ctx.fillStyle = BODY;
        for (const line of wrap(ctx, slide.body, TEXT_W)) { y += 65; ctx.fillText(line, LEFT, y); }

        // The meme card: as big as fits between the text and TikTok's caption area, tilted a little.
        const top = y + 90;
        const size = Math.min(CARD_MAX, CARD_BOTTOM - top);
        if (size < 260 || !slide.photo?.set) return;
        const img = await libraryImage(slide.photo.set, slide.photo.name).catch(() => null);
        if (!img) return;
        ctx.save();
        ctx.translate(W / 2, top + size / 2);
        ctx.rotate((slide.tilt ?? -4) * Math.PI / 180);
        ctx.shadowColor = 'rgba(0,0,0,0.18)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
        roundRect(ctx, -size / 2, -size / 2, size, size, 18);
        ctx.fillStyle = '#ffffff'; ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.clip();
        const s = Math.max(size / img.width, size / img.height);
        ctx.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s);
        ctx.restore();
    }

    async function render(slide) {
        await fonts();
        const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
        if (slide.role === 'clean_cover') await renderCover(ctx, slide);
        else await renderTip(ctx, slide);
        return canvas;
    }

    // photos: one { set, name } per tip from the meme folder; cover: { set, name } from the hook folder.
    function buildSlides(data, photos, cover) {
        const part = data.part || 1;
        const tilts = [-4, 3, -3, 4, -2];
        return [
            { role: 'clean_cover', part, headline: `bpd tips but make it unhinged pt. ${part}`, small: '', ...(cover ? { photo: cover } : {}) },
            ...data.tips.map((t, i) => ({
                role: 'clean_tip', number: i + 1,
                // The generator's short "trick" label is the headline; the whole tip goes underneath.
                headline: String(t.trick || '').replace(/\.$/, '') || String(t.text).split(/[,.]/)[0],
                small: t.small || '', body: `${String(t.text).replace(/\.$/, '')}.`,
                weird: !!t.weird, app: !!t.app, photo: photos[i], tilt: tilts[i % tilts.length],
            })),
        ];
    }

    window.unhingedClean = { render, buildSlides, W, H };
})();
