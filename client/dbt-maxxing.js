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

    // Slide 2 comes in four layouts, rotated per post, the way mentalapp switches its second slide between
    // a tier grid, a sticker ring around a word, a hero over a borderless grid and a numbered list. One
    // look on every post reads as a template to TikTok and to viewers.
    //   grid: title top left, 3x3 boxes with 1.5px lines, cell 9 "?"           (the hand-made pt1 to pt6)
    //   ring: no lines, the title big in the middle cell, the eight ideas around it
    //   hero: a second hero cut-out on top, the title under it, 4x2 borderless items
    //   list: title top left, numbered two-column list, picture left of each text
    const LAYOUTS = ['grid', 'ring', 'hero', 'list'];
    const QUESTION = { label: 'your option (comment)', question: true };

    function drawPicture(ctx, cell, img, box) {
        if (cell.question) {
            ctx.fillStyle = INK; ctx.textAlign = 'center'; setFont(ctx, box.h * 1.07);
            ctx.fillText('?', box.x + box.w / 2, box.y + box.h * 0.92);
        } else if (cell.app && img) {
            // A rounded app tile with a faint shadow.
            const s = Math.min(box.h, box.w) * 0.93, ix = box.x + (box.w - s) / 2, iy = box.y + (box.h - s) / 2, r = s * 0.23;
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.12)'; ctx.shadowBlur = 2; ctx.shadowOffsetY = 1;
            roundRect(ctx, ix, iy, s, s, r); ctx.fillStyle = '#fff'; ctx.fill();
            ctx.restore();
            ctx.save(); roundRect(ctx, ix, iy, s, s, r); ctx.clip(); ctx.drawImage(img, ix, iy, s, s); ctx.restore();
        } else if (img) drawContain(ctx, img, box, { valign: 'center' });
    }
    // Label and body as lines from y down, aligned at x ('center' or 'left'). The body shrinks a step at a
    // time until it fits above bottom. Returns the y below the text.
    function drawText(ctx, cell, { x, y, width, align, label, body, bottom, number }) {
        ctx.textAlign = align; ctx.fillStyle = INK; setFont(ctx, label);
        const text = number ? `${number}. ${cell.label}` : cell.label;
        for (const line of wrap(ctx, text, width)) { ctx.fillText(line, x, y + label * 0.8); y += label * 1.02; }
        if (!cell.body) return y;
        ctx.fillStyle = BODY;
        let size = body, lines;
        for (; size >= body - 5; size--) {
            setFont(ctx, size, -0.01);
            lines = wrap(ctx, cell.body, width);
            if (y + 8 + lines.length * size * 1.18 <= bottom) break;
        }
        size = Math.max(size, body - 5);
        y += 8;
        for (const line of lines) { ctx.fillText(line, x, y + size * 0.82); y += size * 1.18; }
        return y;
    }
    // A stacked item: picture on top, label and body centred under it.
    function drawStack(ctx, cell, img, { x, y, w, h, pic, label, body }) {
        drawPicture(ctx, cell, img, { x: x + (w - Math.min(w, pic * 1.8)) / 2, y, w: Math.min(w, pic * 1.8), h: pic });
        drawText(ctx, cell, { x: x + w / 2, y: y + pic + 8, width: w - 24, align: 'center', label, body, bottom: y + h });
    }

    function layoutGrid(ctx, slide, cells, loaded) {
        const G = { x: 60, y: 234, cw: 320, ch: 338 };
        ctx.fillStyle = INK; ctx.textAlign = 'left';
        setFont(ctx, 84); haloText(ctx, slide.title || '', 70, 100 + 84 * 0.8);
        ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let c = 0; c <= 3; c++) { const x = G.x + c * G.cw; ctx.moveTo(x, G.y); ctx.lineTo(x, G.y + 3 * G.ch); }
        for (let r = 0; r <= 3; r++) { const y = G.y + r * G.ch; ctx.moveTo(G.x, y); ctx.lineTo(G.x + 3 * G.cw, y); }
        ctx.stroke();
        [...cells, QUESTION].forEach((cell, i) => drawStack(ctx, cell, loaded[i], {
            x: G.x + (i % 3) * G.cw + 4, y: G.y + Math.floor(i / 3) * G.ch + 14, w: G.cw - 8, h: G.ch - 26, pic: 112, label: 33, body: 24,
        }));
    }
    function layoutRing(ctx, slide, cells, loaded) {
        // 3x3 without lines; the middle cell holds the title (up to 3 lines) and the "your option" nudge.
        const x0 = 40, y0 = 70, cw = 333, ch = 405;
        const order = [0, 1, 2, 3, 5, 6, 7, 8];
        cells.forEach((cell, i) => {
            const slot = order[i];
            // The two side cells of the middle row give the title room: narrower, pushed to the edge.
            const side = slot === 3 || slot === 5, w = side ? cw - 50 : cw, x = x0 + (slot % 3) * cw + (slot === 5 ? 50 : 0);
            drawStack(ctx, cell, loaded[i], { x, y: y0 + Math.floor(slot / 3) * ch + 10, w, h: ch - 24, pic: 130, label: 34, body: 24 });
        });
        ctx.fillStyle = INK; ctx.textAlign = 'center';
        let size = 76, lines;
        for (; size >= 48; size -= 2) { setFont(ctx, size); lines = wrap(ctx, slide.title || '', cw - 70); if (lines.length <= 4 && lines.every((l) => ctx.measureText(l).width <= cw - 50)) break; }
        const cx = W / 2, mid = y0 + ch * 1.5, block = lines.length * size * 1.0;
        let y = mid - block / 2 - 26;
        for (const line of lines) { haloText(ctx, line, cx, y + size * 0.8); y += size; }
        setFont(ctx, 30); ctx.fillStyle = BODY;
        ctx.fillText('? your option (comment)', cx, y + 44);
    }
    function layoutHero(ctx, slide, cells, loaded, hero) {
        if (hero) {
            const scale = Math.min(360 / hero.naturalHeight, 620 / hero.naturalWidth);
            drawContain(ctx, hero, { x: (W - hero.naturalWidth * scale) / 2, y: 40, w: hero.naturalWidth * scale, h: 360 });
        }
        ctx.fillStyle = INK; ctx.textAlign = 'center';
        let size = 92;
        for (; size >= 60; size -= 4) { setFont(ctx, size); if (ctx.measureText(slide.title || '').width <= W - 120) break; }
        haloText(ctx, slide.title || '', W / 2, 420 + size * 0.8);
        const x0 = 30, y0 = 560, cw = 255, ch = 370;
        cells.forEach((cell, i) => drawStack(ctx, cell, loaded[i], { x: x0 + (i % 4) * cw, y: y0 + Math.floor(i / 4) * ch, w: cw, h: ch - 16, pic: 104, label: 30, body: 22 }));
        setFont(ctx, 30); ctx.fillStyle = BODY; ctx.textAlign = 'center';
        ctx.fillText('? your option (comment)', W / 2, H - 34);
    }
    function layoutList(ctx, slide, cells, loaded) {
        ctx.fillStyle = INK; ctx.textAlign = 'left';
        setFont(ctx, 84); haloText(ctx, slide.title || '', 70, 96 + 84 * 0.8);
        // Two columns of four, numbered 1-4 left and 5-8 right; picture left of each text block.
        const top = 250, rowH = 250, colW = 480, pic = 110;
        cells.forEach((cell, i) => {
            const col = Math.floor(i / 4), row = i % 4;
            const x = 60 + col * (colW + 20), y = top + row * rowH;
            drawPicture(ctx, cell, loaded[i], { x, y: y + 4, w: pic, h: pic });
            drawText(ctx, cell, { x: x + pic + 20, y, width: colW - pic - 24, align: 'left', label: 36, body: 26, bottom: y + rowH - 22, number: i + 1 });
        });
        ctx.fillStyle = INK; ctx.textAlign = 'left'; setFont(ctx, 34);
        ctx.fillText('9. your option (comment)', 60 + pic + 20, top + 4 * rowH + 20);
    }

    async function renderGrid(ctx, slide) {
        ctx.textBaseline = 'alphabetic';
        const layout = LAYOUTS.includes(slide.layout) ? slide.layout : 'grid';
        const cells = (slide.cells || []).slice(0, 8);
        const refs = [...cells, QUESTION].map((c) => (c.app ? { set: SET.app, name: APP_ICON } : c.image || null));
        const [hero, ...loaded] = await Promise.all([layout === 'hero' ? slide.hero : null, ...refs].map((r) => (r ? loadImage(r).catch(() => null) : null)));
        if (layout === 'ring') layoutRing(ctx, slide, cells, loaded);
        else if (layout === 'hero') layoutHero(ctx, slide, cells, loaded, hero);
        else if (layout === 'list') layoutList(ctx, slide, cells, loaded);
        else layoutGrid(ctx, slide, cells, loaded);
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
    function buildSlides(data, { part, hero, accents, celebrities, layout = 'grid', hero2 = null }) {
        const celeb = new Set(celebrities || []);
        return [
            { role: 'cover', part, hero, accents, sub: 'the deep part', headline: `how to DBTmaxxing pt${part}` },
            {
                role: 'grid', layout, hero: hero2, title: data.title, headline: data.title,
                cells: (data.cells || []).map((c) => (c.app ? { label: c.label, body: c.body, app: true }
                    : { label: c.label, body: c.body, image: c.image ? { set: celeb.has(c.image) ? SET.celebrity : SET.sticker, name: `${c.image}.png` } : null })),
            },
        ];
    }

    window.dbtMaxxing = { render, buildSlides, SET, APP_ICON, W, H, LAYOUTS };
})();
