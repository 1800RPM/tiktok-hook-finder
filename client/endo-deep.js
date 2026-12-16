// "Endo Deep" (server/src/projects/endo/endo_deep.ts): Endumi's German port of the DBTmaxxing grid, approved
// as test renders on 2026-12-15 (G:/Projects/DBT-Mind Tiktok/Endo Deep Assets/_test_covers). Two slides, 1080x1350:
//   cover: odd parts  "Endo-Tipps" / hero / "jenseits von" / "Wärmflasche und Tee" / two accents / "Teil N"
//          even parts "Endo" / hero / "Deep Dive" / two accents / "Teil N"
//   grid:  a title, a 3x3 grid with 1.5px lines, eight cells (sticker, label, body), cell 9 "?"
// Blush ground, Segoe UI Light 300 with a white halo, pictures with a soft dark shadow (the user picked the
// shadow over the white glow for contrast on blush). Pictures come from the image library, never the repo:
// Endo Deep Assets/heroes (cover), Tier List Assets/stickers (grid), Endo Deep Assets/app (Endumi icon).
// Used by the Batch tab (kind "endodeep").
(() => {
    const W = 1080, H = 1350;
    const BG = '#F6ECE8', INK = '#111', BODY = '#2a2a2a';
    const FAMILY = '"Maxxing Light", "Segoe UI Light", "TikTok Sans", sans-serif';
    const SET = { hero: 'Endo Deep Assets/heroes', sticker: 'Tier List Assets/stickers', app: 'Endo Deep Assets/app' };
    const APP_ICON = 'endumi_icon.png';
    const SHADOW = 'drop-shadow(0 10px 18px rgba(110,50,50,0.28))';
    const SHADOW_SMALL = 'drop-shadow(0 6px 10px rgba(110,50,50,0.26))';
    const font = (size) => `300 ${size}px ${FAMILY}`;

    let fontsReady = null;
    const ensureFonts = () => (fontsReady ||= Promise.all([document.fonts.load(font(80)), document.fonts.load(font(24))]).catch(() => null));
    const images = new Map();
    const loadImage = (ref) => {
        const key = `${ref.set}|${ref.name}`;
        if (!images.has(key)) {
            images.set(key, ssFetchImageAsDataUrl(ref.set, ref.name).then((src) => new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => reject(new Error(`${ref.name} did not load.`));
                img.src = src;
            })).catch((error) => { images.delete(key); throw error; }));
        }
        return images.get(key);
    };
    function setFont(ctx, size, spacing = -0.03) {
        ctx.font = font(size);
        ctx.letterSpacing = `${(size * spacing).toFixed(2)}px`;
    }
    function haloText(ctx, text, x, y, halo = true) {
        if (halo) {
            ctx.save(); ctx.shadowColor = '#fff';
            for (const blur of [6, 2]) { ctx.shadowBlur = blur; ctx.fillText(text, x, y); }
            ctx.restore();
        }
        ctx.fillText(text, x, y);
    }
    function wrap(ctx, text, maxWidth) {
        const lines = []; let line = '';
        for (const word of String(text || '').split(/\s+/).filter(Boolean)) {
            const next = line ? `${line} ${word}` : word;
            if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = word; } else line = next;
        }
        if (line) lines.push(line);
        return lines;
    }
    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function place(ctx, img, box, shadow = SHADOW) {
        if (!img) return;
        const k = Math.min(box.w / img.naturalWidth, box.h / img.naturalHeight);
        const w = img.naturalWidth * k, h = img.naturalHeight * k;
        ctx.save();
        ctx.filter = `contrast(1.05) saturate(1.08) ${shadow}`;
        ctx.drawImage(img, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h);
        ctx.restore();
    }
    function coverText(ctx, text, size, top) {
        ctx.fillStyle = INK; ctx.textAlign = 'center'; setFont(ctx, size);
        // Long German lines ("Wärmflasche und Tee") shrink until they fit with a margin.
        let s = size;
        while (s > 40 && ctx.measureText(text).width > W - 120) { s -= 4; setFont(ctx, s); }
        haloText(ctx, text, W / 2, top + s * 0.8);
    }
    const isDeepDive = (slide) => slide.series === 'deepdive' || (!slide.series && Number(slide.part) % 2 === 0);

    async function renderCover(ctx, slide) {
        ctx.textBaseline = 'alphabetic';
        const [hero, ...accents] = await Promise.all([slide.hero, ...(slide.accents || [])].map((r) => (r ? loadImage(r).catch(() => null) : null)));
        if (isDeepDive(slide)) {
            coverText(ctx, 'Endo', 150, 80);
            place(ctx, hero, { x: 150, y: 290, w: 780, h: 600 });
            coverText(ctx, 'Deep Dive', 140, 920);
        } else {
            coverText(ctx, 'Endo-Tipps', 140, 90);
            place(ctx, hero, { x: 150, y: 290, w: 780, h: 560 });
            coverText(ctx, 'jenseits von', 92, 880);
            coverText(ctx, 'Wärmflasche und Tee', 92, 985);
        }
        place(ctx, accents[0], { x: 70, y: 1110, w: 190, h: 190 });
        place(ctx, accents[1], { x: W - 260, y: 1110, w: 190, h: 190 });
        ctx.fillStyle = INK; ctx.textAlign = 'center'; setFont(ctx, 40);
        haloText(ctx, `Teil ${slide.part || 1}`, W / 2, 1310, false);
    }

    function drawPicture(ctx, cell, img, b) {
        if (cell.question) {
            ctx.fillStyle = INK; ctx.textAlign = 'center'; setFont(ctx, b.h * 1.07);
            ctx.fillText('?', b.x + b.w / 2, b.y + b.h * 0.92);
            return;
        }
        if (!img) return;
        if (cell.app) {
            const s = Math.min(b.h, b.w) * 0.93, x = b.x + (b.w - s) / 2, y = b.y + (b.h - s) / 2, r = s * 0.23;
            ctx.save(); ctx.filter = SHADOW_SMALL; roundRect(ctx, x, y, s, s, r); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
            ctx.save(); roundRect(ctx, x, y, s, s, r); ctx.clip(); ctx.drawImage(img, x, y, s, s); ctx.restore();
            return;
        }
        place(ctx, img, b, SHADOW_SMALL);
    }
    function drawText(ctx, cell, { x, y, width, label, body, bottom }) {
        ctx.textAlign = 'center'; ctx.fillStyle = INK; setFont(ctx, label);
        for (const l of wrap(ctx, cell.label, width)) { ctx.fillText(l, x, y + label * 0.8); y += label * 1.02; }
        if (!cell.body) return;
        ctx.fillStyle = BODY;
        let size = body, lines;
        for (; size >= body - 6; size--) { setFont(ctx, size, -0.01); lines = wrap(ctx, cell.body, width); if (y + 8 + lines.length * size * 1.18 <= bottom) break; }
        y += 8;
        for (const l of lines) { ctx.fillText(l, x, y + size * 0.82); y += size * 1.18; }
    }
    async function renderGrid(ctx, slide) {
        ctx.textBaseline = 'alphabetic';
        const cells = [...(slide.cells || []).slice(0, 8), { label: 'deine option (kommentar)', question: true }];
        const loaded = await Promise.all(cells.map((c) => {
            const ref = c.app ? { set: SET.app, name: APP_ICON } : c.image;
            return ref ? loadImage(ref).catch(() => null) : null;
        }));
        const G = { x: 60, y: 234, cw: 320, ch: 338 };
        ctx.fillStyle = INK; ctx.textAlign = 'left';
        let ts = 84; setFont(ctx, ts);
        while (ts > 52 && ctx.measureText(slide.title || '').width > W - 140) { ts -= 4; setFont(ctx, ts); }
        haloText(ctx, slide.title || '', 70, 100 + ts * 0.8);
        ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath();
        for (let k = 0; k <= 3; k++) {
            const x = G.x + k * G.cw; ctx.moveTo(x, G.y); ctx.lineTo(x, G.y + 3 * G.ch);
            const y = G.y + k * G.ch; ctx.moveTo(G.x, y); ctx.lineTo(G.x + 3 * G.cw, y);
        }
        ctx.stroke();
        cells.forEach((cell, i) => {
            const x = G.x + (i % 3) * G.cw + 4, y = G.y + Math.floor(i / 3) * G.ch + 14, w = G.cw - 8, h = G.ch - 26, pic = 112;
            const pw = Math.min(w, pic * 1.8);
            drawPicture(ctx, cell, loaded[i], { x: x + (w - pw) / 2, y, w: pw, h: pic });
            drawText(ctx, cell, { x: x + w / 2, y: y + pic + 8, width: w - 24, label: 33, body: 24, bottom: y + h });
        });
    }

    async function render(slide) {
        await ensureFonts();
        const canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
        if (slide.role === 'cover') await renderCover(ctx, slide);
        else await renderGrid(ctx, slide);
        return canvas;
    }
    const coverTitle = (part) => (Number(part) % 2 ? `Endo-Tipps jenseits von Wärmflasche und Tee · Teil ${part}` : `Endo Deep Dive · Teil ${part}`);
    // data: the server's { series, title, cells }. pictures: { hero, accents } chosen by the Batch tab.
    function buildSlides(data, { part, hero, accents }) {
        return [
            { role: 'cover', part, series: data.series, hero, accents, headline: coverTitle(part) },
            {
                role: 'grid', title: data.title, headline: data.title,
                cells: (data.cells || []).map((c) => (c.app ? { label: c.label, body: c.body, app: true }
                    : { label: c.label, body: c.body, image: c.image ? { set: SET.sticker, name: `${c.image}.png` } : null })),
            },
        ];
    }
    window.endoDeep = { render, buildSlides, coverTitle, SET, APP_ICON, W, H };
})();
