// "How to DBTmaxxing ptN" (server/src/projects/dbt/dbt_maxxing.ts): the mentalapp maxxing look, rebuilt on
// canvas from the hand-made pt1 to pt6 (G:/Projects/DBT-Mind Tiktok/Tier List Posts). Two slides, 1080x1350:
//   cover: "how to" / one hero cut-out / "DBTmaxxing" / "the deep part" / two corner stickers / "ptN"
//   grid:  a title, a 3x3 grid with 1.5px black lines, eight cells (image, label, body) and cell 9 "?"
// Pale sage ground, a light grotesk (Segoe UI Light where installed, TikTok Sans 300 elsewhere) with a soft
// white halo, stickers with a thin white glow. The pictures come from the image library (never the
// public repo): Tier List Assets/heroes, stickers, celebrities and app.
// Used by the Batch tab (kind "maxxing").
(() => {
    const W = 1080, H = 1350;
    const BG = '#EEF3EC', INK = '#111', BODY = '#2a2a2a';
    const FAMILY = '"Maxxing Light", "Segoe UI Light", "TikTok Sans", sans-serif';
    const ROOT = 'Tier List Assets';
    const SET = { hero: `${ROOT}/heroes`, sticker: `${ROOT}/stickers`, celebrity: `${ROOT}/celebrities`, app: `${ROOT}/app` };
    const APP_ICON = 'dbtmind_icon.png';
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
    // Centred text with the white halo of the originals (text-shadow 0 0 6px #fff, 0 0 2px #fff).
    function haloText(ctx, text, x, y, halo = true) {
        if (halo) {
            ctx.save();
            ctx.shadowColor = '#fff';
            for (const blur of [6, 2]) { ctx.shadowBlur = blur; ctx.fillText(text, x, y); }
            ctx.restore();
        }
        ctx.fillText(text, x, y);
    }
    function wrap(ctx, text, maxWidth) {
        const lines = [];
        let line = '';
        for (const word of String(text || '').split(/\s+/).filter(Boolean)) {
            const next = line ? `${line} ${word}` : word;
            if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = word; }
            else line = next;
        }
        if (line) lines.push(line);
        return lines;
    }
    // Draws an image inside a box (contain), centred horizontally, top-aligned or centred vertically.
    function drawContain(ctx, img, box, { valign = 'top', glow = true } = {}) {
        const scale = Math.min(box.w / img.naturalWidth, box.h / img.naturalHeight);
        const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
        const x = box.x + (box.w - w) / 2, y = valign === 'center' ? box.y + (box.h - h) / 2 : box.y;
        ctx.save();
        ctx.filter = glow ? 'contrast(1.05) saturate(1.08) drop-shadow(0 0 3px rgba(255,255,255,0.9))' : 'none';
        ctx.drawImage(img, x, y, w, h);
        ctx.restore();
    }
    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }

    async function renderCover(ctx, slide) {
        ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        // CSS line-height 1 boxes: the baseline sits about 0.8 em below the box top.
        setFont(ctx, 150); haloText(ctx, 'how to', W / 2, 120 + 150 * 0.8);
        const [hero, ...accents] = await Promise.all([slide.hero, ...(slide.accents || [])].map((ref) => (ref ? loadImage(ref).catch(() => null) : null)));
        if (hero) {
            // height 560, at most 780 wide, centred, top 300.
            const scale = Math.min(560 / hero.naturalHeight, 780 / hero.naturalWidth);
            drawContain(ctx, hero, { x: (W - hero.naturalWidth * scale) / 2, y: 300, w: hero.naturalWidth * scale, h: 560 });
        }
        setFont(ctx, 150); haloText(ctx, 'DBTmaxxing', W / 2, 900 + 150 * 0.8);
        setFont(ctx, 64); haloText(ctx, slide.sub || 'the deep part', W / 2, 1075 + 64 * 0.8);
        if (accents[0]) drawContain(ctx, accents[0], { x: 80, y: 1120, w: 190, h: 190 });
        if (accents[1]) drawContain(ctx, accents[1], { x: W - 80 - 190, y: 1120, w: 190, h: 190 });
        setFont(ctx, 40); haloText(ctx, `pt${slide.part || 1}`, W / 2, 1268 + 40 * 1.05, false);
    }

    const GRID = { x: 60, y: 234, cols: 3, rows: 3, cw: 320, ch: 338, line: 1.5 };
    async function renderGrid(ctx, slide) {
        ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        setFont(ctx, 84); haloText(ctx, slide.title || '', 70, 100 + 84 * 0.8);
        const cells = [...(slide.cells || []).slice(0, 8), { label: 'your option (comment)', question: true }];
        const loaded = await Promise.all(cells.map((c) => (c.app ? loadImage({ set: SET.app, name: APP_ICON }) : c.image ? loadImage(c.image) : null)?.catch(() => null)));
        // Lines: left and top edge of the grid, then the right and bottom edge of each cell.
        ctx.strokeStyle = INK; ctx.lineWidth = GRID.line;
        ctx.beginPath();
        for (let c = 0; c <= GRID.cols; c++) { const x = GRID.x + c * GRID.cw; ctx.moveTo(x, GRID.y); ctx.lineTo(x, GRID.y + GRID.rows * GRID.ch); }
        for (let r = 0; r <= GRID.rows; r++) { const y = GRID.y + r * GRID.ch; ctx.moveTo(GRID.x, y); ctx.lineTo(GRID.x + GRID.cols * GRID.cw, y); }
        ctx.stroke();
        cells.forEach((cell, i) => {
            const x0 = GRID.x + (i % 3) * GRID.cw, y0 = GRID.y + Math.floor(i / 3) * GRID.ch;
            const cx = x0 + GRID.cw / 2, inner = GRID.cw - 32, bottom = y0 + GRID.ch - 12;
            const top = y0 + 14;
            const img = loaded[i];
            ctx.textAlign = 'center';
            if (cell.question) { ctx.fillStyle = INK; setFont(ctx, 120); ctx.fillText('?', cx, top + 120 * 0.86); }
            else if (cell.app && img) {
                // A rounded 104px app tile with a faint shadow, centred in the 112px image row.
                const s = 104, ix = cx - s / 2, iy = top + (112 - s) / 2;
                ctx.save();
                ctx.shadowColor = 'rgba(0,0,0,0.12)'; ctx.shadowBlur = 2; ctx.shadowOffsetY = 1;
                roundRect(ctx, ix, iy, s, s, 24); ctx.fillStyle = '#fff'; ctx.fill();
                ctx.restore();
                ctx.save(); roundRect(ctx, ix, iy, s, s, 24); ctx.clip(); ctx.drawImage(img, ix, iy, s, s); ctx.restore();
            } else if (img) drawContain(ctx, img, { x: cx - 100, y: top, w: 200, h: 112 }, { valign: 'center' });
            // Label 33px, line height 1.02, 8px below the image row.
            ctx.fillStyle = INK; setFont(ctx, 33);
            const labelLines = wrap(ctx, cell.label, inner);
            let y = top + 112 + 8;
            for (const line of labelLines) { ctx.fillText(line, cx, y + 33 * 0.8); y += 33 * 1.02; }
            if (!cell.body) return;
            // Body 24px, line height 1.18; shrinks a step at a time if it would run out of the cell.
            ctx.fillStyle = BODY;
            let size = 24, lines;
            for (; size >= 19; size--) {
                setFont(ctx, size, -0.01);
                lines = wrap(ctx, cell.body, inner);
                if (y + 8 + lines.length * size * 1.18 <= bottom) break;
            }
            size = Math.max(size, 19);
            y += 8;
            for (const line of lines) { ctx.fillText(line, cx, y + size * 0.82); y += size * 1.18; }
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

    // data: the server's { title, cells }. pictures: { hero, accents, celebrities } chosen by the Batch tab.
    function buildSlides(data, { part, hero, accents, celebrities }) {
        const celeb = new Set(celebrities || []);
        return [
            { role: 'cover', part, hero, accents, sub: 'the deep part', headline: `how to DBTmaxxing pt${part}` },
            {
                role: 'grid', title: data.title, headline: data.title,
                cells: (data.cells || []).map((c) => (c.app ? { label: c.label, body: c.body, app: true }
                    : { label: c.label, body: c.body, image: c.image ? { set: celeb.has(c.image) ? SET.celebrity : SET.sticker, name: `${c.image}.png` } : null })),
            },
        ];
    }

    window.dbtMaxxing = { render, buildSlides, SET, APP_ICON, W, H };
})();
