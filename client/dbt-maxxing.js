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

    // Slide 1 rotates four layouts too (mentalapp switches its covers between a centred cut-out, two
    // pictures side by side, a cut-out with glossy stickers bleeding off the edges and a small collage).
    //   classic: "how to" / hero / "DBTmaxxing" / sub / two corner stickers / ptN      (the hand-made pt1 to pt6)
    //   pair:    "how to DBTmaxxing" on top, two cut-outs side by side, sub, ptN
    //   bleed:   "how to", one big hero, four stickers cut off by the left and right edge, "DBTmaxxing", sub
    //   collage: title block top left, a big hero bottom right with a second one overlapping on the left
    const COVERS = ['classic', 'pair', 'bleed', 'collage'];
    // Draws img contain-fit into box; align 'center' | 'left' | 'right' horizontally, 'top' | 'center' | 'bottom' vertically.
    function placeImage(ctx, img, box, { h = 'center', v = 'center', glow = true } = {}) {
        if (!img) return;
        const scale = Math.min(box.w / img.naturalWidth, box.h / img.naturalHeight);
        const w = img.naturalWidth * scale, ht = img.naturalHeight * scale;
        const x = h === 'left' ? box.x : h === 'right' ? box.x + box.w - w : box.x + (box.w - w) / 2;
        const y = v === 'top' ? box.y : v === 'bottom' ? box.y + box.h - ht : box.y + (box.h - ht) / 2;
        ctx.save();
        ctx.filter = glow ? 'contrast(1.05) saturate(1.08) drop-shadow(0 0 3px rgba(255,255,255,0.9))' : 'none';
        ctx.drawImage(img, x, y, w, ht);
        ctx.restore();
    }
    function coverText(ctx, text, size, x, top, align = 'center', halo = true) {
        ctx.fillStyle = INK; ctx.textAlign = align; setFont(ctx, size);
        haloText(ctx, text, x, top + size * 0.8, halo);
    }
    async function renderCover(ctx, slide) {
        ctx.textBaseline = 'alphabetic';
        const layout = COVERS.includes(slide.coverLayout) ? slide.coverLayout : 'classic';
        const [hero, hero2, ...accents] = await Promise.all([slide.hero, slide.hero2, ...(slide.accents || [])].map((ref) => (ref ? loadImage(ref).catch(() => null) : null)));
        const sub = slide.sub || 'the deep part', part = `pt${slide.part || 1}`;
        if (layout === 'pair') {
            coverText(ctx, 'how to', 120, W / 2, 70);
            coverText(ctx, 'DBTmaxxing', 150, W / 2, 205);
            placeImage(ctx, hero, { x: 40, y: 410, w: 490, h: 660 }, { v: 'bottom' });
            placeImage(ctx, hero2 || hero, { x: 550, y: 410, w: 490, h: 660 }, { v: 'bottom' });
            coverText(ctx, sub, 64, W / 2, 1110);
            coverText(ctx, part, 40, W / 2, 1255, 'center', false);
        } else if (layout === 'bleed') {
            coverText(ctx, 'how to', 130, W / 2, 80);
            // Stickers first, so the hero sits on top where they meet. About a third of each is off canvas.
            const spots = [{ x: -115, y: 240, s: 330 }, { x: W - 205, y: 300, s: 310 }, { x: -95, y: 690, s: 300 }, { x: W - 225, y: 650, s: 320 }];
            accents.slice(0, 4).forEach((img, i) => img && placeImage(ctx, img, { x: spots[i].x, y: spots[i].y, w: spots[i].s, h: spots[i].s }));
            placeImage(ctx, hero, { x: 170, y: 270, w: 740, h: 740 });
            coverText(ctx, 'DBTmaxxing', 165, W / 2, 1015);
            coverText(ctx, sub, 58, W / 2, 1192);
            coverText(ctx, part, 38, W / 2, 1276, 'center', false);
        } else if (layout === 'collage') {
            coverText(ctx, 'how to', 110, 70, 80, 'left');
            coverText(ctx, 'DBTmaxxing', 150, 62, 190, 'left');
            coverText(ctx, sub, 58, 72, 360, 'left');
            placeImage(ctx, hero, { x: 360, y: 470, w: 680, h: 820 }, { h: 'right', v: 'bottom' });
            placeImage(ctx, hero2, { x: 40, y: 640, w: 430, h: 560 }, { h: 'left', v: 'bottom' });
            if (accents[0]) placeImage(ctx, accents[0], { x: W - 230, y: 240, w: 170, h: 170 });
            coverText(ctx, part, 40, 70, 1262, 'left', false);
        } else {
            // CSS line-height 1 boxes: the baseline sits about 0.8 em below the box top.
            coverText(ctx, 'how to', 150, W / 2, 120);
            if (hero) {
                // height 560, at most 780 wide, centred, top 300.
                const scale = Math.min(560 / hero.naturalHeight, 780 / hero.naturalWidth);
                drawContain(ctx, hero, { x: (W - hero.naturalWidth * scale) / 2, y: 300, w: hero.naturalWidth * scale, h: 560 });
            }
            coverText(ctx, 'DBTmaxxing', 150, W / 2, 900);
            coverText(ctx, sub, 64, W / 2, 1075);
            if (accents[0]) drawContain(ctx, accents[0], { x: 80, y: 1120, w: 190, h: 190 });
            if (accents[1]) drawContain(ctx, accents[1], { x: W - 80 - 190, y: 1120, w: 190, h: 190 });
            setFont(ctx, 40); haloText(ctx, part, W / 2, 1268 + 40 * 1.05, false);
        }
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


    // Tier variant (server mode "tier"): slide 2 is mentalapp's gen z tier list ("prove me wrong", S+ "next
    // slide explained", A to D, a "+", F with "? your option"), slide 3 explains the S+ row: three items and
    // DBT-Mind as the fourth, then a line pointing to the App Store and a store card.
    const TIER_COLOR = { 'S+': '#F21B14', A: '#FF9E45', B: '#FFD27A', C: '#FFFF66', D: '#C4FF8C', F: '#8C88F2' };
    const APP_STORE_NAME = 'DBT-Mind: DBT Skills Coach';
    const ui = (size, weight = 600) => `${weight} ${size}px "Segoe UI", "TikTok Sans", sans-serif`;

    function tierCell(ctx, tier, desc, x, y, w, h) {
        ctx.fillStyle = TIER_COLOR[tier] || '#ddd'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = INK; ctx.textAlign = 'center';
        setFont(ctx, 82); ctx.fillText(tier, x + w / 2, y + h / 2 + (desc ? 14 : 28));
        if (desc) { setFont(ctx, 20, 0); ctx.fillText(desc, x + w / 2, y + h - 16); }
    }
    // One ranked item: picture on top, a one or two line label under it, both centred in the column.
    function tierItem(ctx, item, img, x, y, w, h) {
        const label = 27, pic = h - 12 - 4 - label * 2.1;
        if (item.question) {
            ctx.fillStyle = INK; ctx.textAlign = 'center'; setFont(ctx, 86);
            ctx.fillText('?', x + w / 2, y + 12 + 80);
            setFont(ctx, 21, -0.01); ctx.fillText('your option', x + w / 2, y + h - 34); ctx.fillText('(comment)', x + w / 2, y + h - 12);
            return;
        }
        if (img) drawContain(ctx, img, { x: x + 10, y: y + 12, w: w - 20, h: pic }, { valign: 'center' });
        ctx.fillStyle = INK; ctx.textAlign = 'center';
        let size = label, lines;
        for (; size >= 21; size--) { setFont(ctx, size, -0.02); lines = wrap(ctx, item.label, w - 12); if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= w - 6)) break; }
        const base = y + h - 10 - (lines.length - 1) * size * 0.95;
        lines.forEach((line, i) => ctx.fillText(line, x + w / 2, base + i * size * 0.95));
    }
    async function renderTier(ctx, slide) {
        const order = ['A', 'B', 'C', 'D', 'F'];
        const rows = order.map((t) => (slide.tiers?.[t] || []).map((it) => ({ ...it })));
        rows[4] = [...rows[4].slice(0, 4), { question: true }];
        const loaded = await Promise.all(rows.map((r) => Promise.all(r.map((it) => (it.image ? loadImage(it.image).catch(() => null) : null)))));
        ctx.fillStyle = INK; ctx.textAlign = 'left';
        setFont(ctx, 84); haloText(ctx, slide.title || 'prove me wrong', 120, 70 + 84 * 0.8);
        const X0 = 70, X1 = 1010, LC = 180, top = 200;
        const box = [{ t: 'S+', y: top, h: 150 }];
        let y = top + 150;
        for (const t of ['A', 'B', 'C', 'D']) { box.push({ t, y, h: 172 }); y += 172; }
        const plusY = y; y += 80;
        box.push({ t: 'F', y, h: 172 });
        for (const b of box) tierCell(ctx, b.t, b.t === 'S+' ? '' : slide.tierDesc?.[b.t] || '', X0, b.y, LC, b.h);
        ctx.fillStyle = INK; ctx.textAlign = 'center'; setFont(ctx, 72);
        haloText(ctx, 'next slide explained', X0 + LC + (X1 - X0 - LC) / 2, top + 75 + 26);
        ctx.font = `300 96px ${FAMILY}`; ctx.letterSpacing = '0px'; ctx.fillText('+', X0 + LC / 2, plusY + 72);
        box.slice(1).forEach((b, r) => {
            const items = rows[r], cols = r === 4 ? 5 : 4, cw = (X1 - X0 - LC) / cols;
            items.forEach((it, i) => tierItem(ctx, it, loaded[r][i], X0 + LC + i * cw, b.y, cw, b.h));
        });
        ctx.strokeStyle = INK; ctx.lineWidth = 2;
        const frame = (y0, y1) => { ctx.strokeRect(X0, y0, X1 - X0, y1 - y0); ctx.beginPath(); ctx.moveTo(X0 + LC, y0); ctx.lineTo(X0 + LC, y1); ctx.stroke(); };
        frame(top, plusY);
        ctx.beginPath(); for (const b of box.slice(1, 5)) { ctx.moveTo(X0, b.y); ctx.lineTo(X1, b.y); } ctx.stroke();
        frame(box[5].y, box[5].y + box[5].h);
    }
    async function renderSplus(ctx, slide) {
        const items = (slide.items || []).slice(0, 3);
        const [icon, ...loaded] = await Promise.all([{ set: SET.app, name: APP_ICON }, ...items.map((it) => it.image)].map((r) => (r ? loadImage(r).catch(() => null) : null)));
        const X0 = 60, X1 = 1020, LC = 210, top = 70, HEAD = 160, ROW = 175, APP = 250;
        tierCell(ctx, 'S+', '', X0, top, LC, HEAD);
        ctx.fillStyle = INK; ctx.textAlign = 'center';
        let size = 60;
        for (; size >= 40; size -= 2) { setFont(ctx, size); if (ctx.measureText(slide.headline || '').width <= X1 - X0 - LC - 60) break; }
        haloText(ctx, slide.headline || '', X0 + LC + (X1 - X0 - LC) / 2, top + HEAD / 2 + size * 0.32);
        const rightX = X0 + LC, rightW = X1 - X0 - LC;
        items.forEach((it, i) => {
            const y = top + HEAD + i * ROW;
            if (loaded[i]) drawContain(ctx, loaded[i], { x: X0 + 30, y: y + 14, w: LC - 60, h: 108 }, { valign: 'center' });
            ctx.fillStyle = INK; ctx.textAlign = 'center';
            let s = 30; for (; s >= 22; s--) { setFont(ctx, s, -0.02); if (ctx.measureText(it.label).width <= LC - 16) break; }
            ctx.fillText(it.label, X0 + LC / 2, y + ROW - 18);
            ctx.fillStyle = BODY; setFont(ctx, 34, -0.01);
            const lines = wrap(ctx, it.line, rightW - 80);
            const y0 = y + ROW / 2 - (lines.length * 42) / 2 + 30;
            lines.forEach((line, k) => ctx.fillText(line, rightX + rightW / 2, y0 + k * 42));
        });
        const ay = top + HEAD + 3 * ROW;
        if (icon) {
            const s = 140, ix = X0 + (LC - s) / 2, iy = ay + 22;
            ctx.save(); roundRect(ctx, ix, iy, s, s, s * 0.23); ctx.clip(); ctx.drawImage(icon, ix, iy, s, s); ctx.restore();
        }
        ctx.fillStyle = INK; ctx.textAlign = 'center'; setFont(ctx, 32, -0.02); ctx.fillText('DBT-Mind', X0 + LC / 2, ay + APP - 26);
        ctx.fillStyle = INK; ctx.textAlign = 'left';
        let ls = 36, lines;
        for (; ls >= 28; ls--) { setFont(ctx, ls, -0.01); lines = wrap(ctx, slide.appLine || '', rightW - 60); if (lines.length * ls * 1.25 <= APP - 40) break; }
        const ly = ay + APP / 2 - (lines.length * ls * 1.25) / 2 + ls * 0.9;
        lines.forEach((line, k) => ctx.fillText(line, rightX + 30, ly + k * ls * 1.25));
        ctx.strokeStyle = INK; ctx.lineWidth = 2;
        const bottom = ay + APP;
        ctx.strokeRect(X0, top, X1 - X0, bottom - top);
        ctx.beginPath(); ctx.moveTo(X0 + LC, top); ctx.lineTo(X0 + LC, bottom);
        for (let i = 0; i <= 3; i++) { const y = top + HEAD + i * ROW; ctx.moveTo(X0, y); ctx.lineTo(X1, y); }
        ctx.stroke();
        // "search dbt-mind on the app store" and an App Store style card.
        ctx.fillStyle = INK; ctx.textAlign = 'left'; setFont(ctx, 50);
        haloText(ctx, slide.cta || 'search dbt-mind on the app store', X0, bottom + 78);
        const cy = bottom + 112, ch = H - 40 - cy;
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.06)'; ctx.shadowBlur = 12; roundRect(ctx, X0, cy, X1 - X0, ch, 34); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
        const is = Math.min(150, ch - 36), ix = X0 + 24, iy = cy + (ch - is) / 2;
        if (icon) { ctx.save(); roundRect(ctx, ix, iy, is, is, is * 0.23); ctx.clip(); ctx.drawImage(icon, ix, iy, is, is); ctx.restore(); }
        const tx = ix + is + 32;
        ctx.letterSpacing = '0px'; ctx.fillStyle = '#111'; ctx.font = ui(42);
        const nameLines = wrap(ctx, APP_STORE_NAME, X1 - tx - 30).slice(0, 2);
        nameLines.forEach((line, k) => ctx.fillText(line, tx, iy + 42 + k * 50));
        const by = iy + is - 52;
        roundRect(ctx, tx, by, 130, 52, 26); ctx.fillStyle = '#0A84FF'; ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = ui(30); ctx.fillText('Get', tx + 65, by + 37);
    }

    async function render(slide) {
        await ensureFonts();
        const canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
        if (slide.role === 'cover') await renderCover(ctx, slide);
        else if (slide.role === 'tier') await renderTier(ctx, slide);
        else if (slide.role === 'splus') await renderSplus(ctx, slide);
        else await renderGrid(ctx, slide);
        return canvas;
    }

    // data: the server's { title, cells }. pictures: { hero, accents, celebrities } chosen by the Batch tab.
    function buildSlides(data, { part, hero, accents, celebrities, layout = 'grid', hero2 = null }) {
        const celeb = new Set(celebrities || []);
        if (data.mode === 'tier') {
            const ref = (it) => ({ ...it, image: it.image ? { set: SET.sticker, name: `${it.image}.png` } : null });
            return [
                { role: 'cover', part, hero, accents, sub: 'the tier list', headline: `how to DBTmaxxing pt${part}` },
                { role: 'tier', title: data.title, headline: data.title, tierDesc: data.tierDesc,
                    tiers: Object.fromEntries(Object.entries(data.tiers || {}).map(([k, list]) => [k, list.map(ref)])) },
                { role: 'splus', headline: data.splus?.headline || '', items: (data.splus?.items || []).map(ref), appLine: data.splus?.appLine || '', cta: data.splus?.cta || '' },
            ];
        }
        return [
            { role: 'cover', part, hero, accents, sub: 'the deep part', headline: `how to DBTmaxxing pt${part}` },
            {
                role: 'grid', layout, hero: hero2, title: data.title, headline: data.title,
                cells: (data.cells || []).map((c) => (c.app ? { label: c.label, body: c.body, app: true }
                    : { label: c.label, body: c.body, image: c.image ? { set: celeb.has(c.image) ? SET.celebrity : SET.sticker, name: `${c.image}.png` } : null })),
            },
        ];
    }

    window.dbtMaxxing = { render, buildSlides, SET, APP_ICON, W, H, LAYOUTS, COVERS, ROTATION: ['grid', 'ring', 'tier', 'hero', 'list'] };
})();
