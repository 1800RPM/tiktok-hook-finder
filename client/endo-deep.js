// "Endo Deep" (server/src/projects/endo/endo_deep.ts): Endumi's German port of the DBTmaxxing grid, approved
// as test renders on 2026-12-15 (G:/Projects/DBT-Mind Tiktok/Endo Deep Assets/_test_covers). Two slides, 1080x1350:
//   cover: odd parts  "Endo-Tipps" / hero / "jenseits von" / "Wärmflasche und Tee" / two accents / "Teil N"
//          even parts "Endo" / hero / "Deep Dive" / two accents / "Teil N"
//   slide 2: eight cells (sticker, label, body) plus "?" in four rotating layouts (grid, ring, hero, list)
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
    // Label and body from y down, aligned at x ('center' or 'left'); the body shrinks until it fits above bottom.
    function drawText(ctx, cell, { x, y, width, label, body, bottom, align = 'center', number }) {
        ctx.textAlign = align; ctx.fillStyle = INK; setFont(ctx, label);
        for (const l of wrap(ctx, number ? `${number}. ${cell.label}` : cell.label, width)) { ctx.fillText(l, x, y + label * 0.8); y += label * 1.02; }
        if (!cell.body) return;
        ctx.fillStyle = BODY;
        let size = body, lines;
        for (; size >= body - 6; size--) { setFont(ctx, size, -0.01); lines = wrap(ctx, cell.body, width); if (y + 8 + lines.length * size * 1.18 <= bottom) break; }
        y += 8;
        for (const l of lines) { ctx.fillText(l, x, y + size * 0.82); y += size * 1.18; }
    }
    // A stacked item: picture on top, label and body centred under it.
    function drawStack(ctx, cell, img, { x, y, w, h, pic, label, body }) {
        const pw = Math.min(w, pic * 1.8);
        drawPicture(ctx, cell, img, { x: x + (w - pw) / 2, y, w: pw, h: pic });
        drawText(ctx, cell, { x: x + w / 2, y: y + pic + 8, width: w - 24, label, body, bottom: y + h });
    }
    function fitTitle(ctx, text, start, min, maxWidth) {
        let s = start; setFont(ctx, s);
        while (s > min && ctx.measureText(text).width > maxWidth) { s -= 4; setFont(ctx, s); }
        return s;
    }

    // Slide 2 rotates four layouts like DBTmaxxing (one look on every post reads as a template):
    //   grid: title top left, 3x3 boxes with 1.5px lines, cell 9 "?"           (the approved first look)
    //   ring: no lines, the title big in the middle cell, the eight hacks around it
    //   hero: a second hero on top, the title under it, 4x2 borderless items
    //   list: title top left, numbered two-column list, picture left of each text
    const LAYOUTS = ['grid', 'ring', 'hero', 'list'];
    const LAYOUT_LABEL = { grid: 'Raster mit Linien', ring: 'Ring, Titel in der Mitte', hero: 'Hero oben, 4x2 Tipps', list: 'Nummerierte Liste, zwei Spalten' };
    const QUESTION = { label: 'deine option (kommentar)', question: true };

    function layoutGrid(ctx, slide, cells, loaded) {
        const G = { x: 60, y: 234, cw: 320, ch: 338 };
        ctx.fillStyle = INK; ctx.textAlign = 'left';
        const ts = fitTitle(ctx, slide.title || '', 84, 52, W - 140);
        haloText(ctx, slide.title || '', 70, 100 + ts * 0.8);
        ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath();
        for (let k = 0; k <= 3; k++) {
            const x = G.x + k * G.cw; ctx.moveTo(x, G.y); ctx.lineTo(x, G.y + 3 * G.ch);
            const y = G.y + k * G.ch; ctx.moveTo(G.x, y); ctx.lineTo(G.x + 3 * G.cw, y);
        }
        ctx.stroke();
        [...cells, QUESTION].forEach((cell, i) => drawStack(ctx, cell, loaded[i], {
            x: G.x + (i % 3) * G.cw + 4, y: G.y + Math.floor(i / 3) * G.ch + 14, w: G.cw - 8, h: G.ch - 26, pic: 112, label: 33, body: 24,
        }));
    }
    function layoutRing(ctx, slide, cells, loaded) {
        const x0 = 40, y0 = 70, cw = 333, ch = 405;
        const order = [0, 1, 2, 3, 5, 6, 7, 8];
        cells.forEach((cell, i) => {
            const slot = order[i];
            const side = slot === 3 || slot === 5, w = side ? cw - 50 : cw, x = x0 + (slot % 3) * cw + (slot === 5 ? 50 : 0);
            drawStack(ctx, cell, loaded[i], { x, y: y0 + Math.floor(slot / 3) * ch + 10, w, h: ch - 24, pic: 120, label: 32, body: 23 });
        });
        ctx.fillStyle = INK; ctx.textAlign = 'center';
        let size = 72, lines;
        for (; size >= 44; size -= 2) { setFont(ctx, size); lines = wrap(ctx, slide.title || '', cw - 70); if (lines.length <= 4 && lines.every((l) => ctx.measureText(l).width <= cw - 50)) break; }
        const cx = W / 2, mid = y0 + ch * 1.5, block = lines.length * size;
        let y = mid - block / 2 - 26;
        for (const line of lines) { haloText(ctx, line, cx, y + size * 0.8); y += size; }
        setFont(ctx, 28); ctx.fillStyle = BODY;
        ctx.fillText('? deine option (kommentar)', cx, y + 44);
    }
    function layoutHero(ctx, slide, cells, loaded, hero) {
        place(ctx, hero, { x: (W - 620) / 2, y: 40, w: 620, h: 340 });
        ctx.fillStyle = INK; ctx.textAlign = 'center';
        const size = fitTitle(ctx, slide.title || '', 88, 52, W - 120);
        haloText(ctx, slide.title || '', W / 2, 410 + size * 0.8);
        const x0 = 30, y0 = 540, cw = 255, ch = 375;
        cells.forEach((cell, i) => drawStack(ctx, cell, loaded[i], { x: x0 + (i % 4) * cw, y: y0 + Math.floor(i / 4) * ch, w: cw, h: ch - 14, pic: 96, label: 29, body: 21 }));
        setFont(ctx, 28); ctx.fillStyle = BODY; ctx.textAlign = 'center';
        ctx.fillText('? deine option (kommentar)', W / 2, H - 30);
    }
    function layoutList(ctx, slide, cells, loaded) {
        ctx.fillStyle = INK; ctx.textAlign = 'left';
        const ts = fitTitle(ctx, slide.title || '', 80, 52, W - 140);
        haloText(ctx, slide.title || '', 70, 90 + ts * 0.8);
        const top = 230, rowH = 255, colW = 480, pic = 100;
        cells.forEach((cell, i) => {
            const col = Math.floor(i / 4), row = i % 4;
            const x = 60 + col * (colW + 20), y = top + row * rowH;
            drawPicture(ctx, cell, loaded[i], { x, y: y + 4, w: pic, h: pic });
            drawText(ctx, cell, { x: x + pic + 18, y, width: colW - pic - 22, align: 'left', label: 33, body: 24, bottom: y + rowH - 18, number: i + 1 });
        });
        ctx.fillStyle = INK; ctx.textAlign = 'left'; setFont(ctx, 32);
        ctx.fillText('9. deine option (kommentar)', 60 + pic + 18, top + 4 * rowH + 18);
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

    // Tier variant (server mode "tier", from part 7 on): slide 2 is the gen z tier list in German, slide 3
    // explains the S+ row with Endumi as the fourth item and an App Store card. Same layout as DBTmaxxing.
    const TIER_COLOR = { 'S+': '#F21B14', A: '#FF9E45', B: '#FFD27A', C: '#FFFF66', D: '#C4FF8C', F: '#8C88F2' };
    const STORE_NAME = 'Endumi: Endometriose-Tagebuch';
    const ui = (size, weight = 600) => `${weight} ${size}px "Segoe UI", "TikTok Sans", sans-serif`;
    function tierCell(ctx, tier, desc, x, y, w, h) {
        ctx.fillStyle = TIER_COLOR[tier] || '#ddd'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = INK; ctx.textAlign = 'center';
        setFont(ctx, 82); ctx.fillText(tier, x + w / 2, y + h / 2 + (desc ? 14 : 28));
        if (desc) {
            let ds = 20; setFont(ctx, ds, 0);
            while (ds > 14 && ctx.measureText(desc).width > w - 10) { ds--; setFont(ctx, ds, 0); }
            ctx.fillText(desc, x + w / 2, y + h - 16);
        }
    }
    function tierItem(ctx, item, img, x, y, w, h) {
        const label = 26, pic = h - 12 - 4 - label * 2.1;
        if (item.question) {
            ctx.fillStyle = INK; ctx.textAlign = 'center'; setFont(ctx, 86);
            ctx.fillText('?', x + w / 2, y + 12 + 80);
            setFont(ctx, 20, -0.01); ctx.fillText('deine option', x + w / 2, y + h - 34); ctx.fillText('(kommentar)', x + w / 2, y + h - 12);
            return;
        }
        if (img) place(ctx, img, { x: x + 12, y: y + 12, w: w - 24, h: pic }, SHADOW_SMALL);
        ctx.fillStyle = INK; ctx.textAlign = 'center';
        let size = label, lines;
        for (; size >= 19; size--) { setFont(ctx, size, -0.02); lines = wrap(ctx, item.label, w - 12); if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= w - 6)) break; }
        const base = y + h - 10 - (lines.length - 1) * size * 0.95;
        lines.forEach((line, i) => ctx.fillText(line, x + w / 2, base + i * size * 0.95));
    }
    async function renderTier(ctx, slide) {
        ctx.textBaseline = 'alphabetic';
        const order = ['A', 'B', 'C', 'D', 'F'];
        const rows = order.map((t) => (slide.tiers?.[t] || []).map((it) => ({ ...it })));
        rows[4] = [...rows[4].slice(0, 4), { question: true }];
        const loaded = await Promise.all(rows.map((r) => Promise.all(r.map((it) => (it.image ? loadImage(it.image).catch(() => null) : null)))));
        ctx.fillStyle = INK; ctx.textAlign = 'left';
        const ts = fitTitle(ctx, slide.title || 'beweis mir das gegenteil', 80, 48, W - 150);
        haloText(ctx, slide.title || 'beweis mir das gegenteil', 80, 72 + ts * 0.8);
        const X0 = 70, X1 = 1010, LC = 180, top = 200;
        const box = [{ t: 'S+', y: top, h: 150 }];
        let y = top + 150;
        for (const t of ['A', 'B', 'C', 'D']) { box.push({ t, y, h: 172 }); y += 172; }
        const plusY = y; y += 80;
        box.push({ t: 'F', y, h: 172 });
        for (const b of box) tierCell(ctx, b.t, b.t === 'S+' ? '' : slide.tierDesc?.[b.t] || '', X0, b.y, LC, b.h);
        ctx.fillStyle = INK; ctx.textAlign = 'center'; setFont(ctx, 64);
        haloText(ctx, 'nächste slide erklärt', X0 + LC + (X1 - X0 - LC) / 2, top + 75 + 22);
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
        ctx.textBaseline = 'alphabetic';
        const items = (slide.items || []).slice(0, 3);
        const [icon, ...loaded] = await Promise.all([{ set: SET.app, name: APP_ICON }, ...items.map((it) => it.image)].map((r) => (r ? loadImage(r).catch(() => null) : null)));
        const X0 = 60, X1 = 1020, LC = 210, top = 70, HEAD = 160, ROW = 175, APP = 250;
        tierCell(ctx, 'S+', '', X0, top, LC, HEAD);
        ctx.fillStyle = INK; ctx.textAlign = 'center';
        let size = 60;
        for (; size >= 38; size -= 2) { setFont(ctx, size); if (ctx.measureText(slide.headline || '').width <= X1 - X0 - LC - 60) break; }
        haloText(ctx, slide.headline || '', X0 + LC + (X1 - X0 - LC) / 2, top + HEAD / 2 + size * 0.32);
        const rightX = X0 + LC, rightW = X1 - X0 - LC;
        items.forEach((it, i) => {
            const y = top + HEAD + i * ROW;
            if (loaded[i]) place(ctx, loaded[i], { x: X0 + 30, y: y + 14, w: LC - 60, h: 108 }, SHADOW_SMALL);
            ctx.fillStyle = INK; ctx.textAlign = 'center';
            let s = 30; for (; s >= 20; s--) { setFont(ctx, s, -0.02); if (ctx.measureText(it.label).width <= LC - 16) break; }
            ctx.fillText(it.label, X0 + LC / 2, y + ROW - 18);
            ctx.fillStyle = BODY;
            let ls = 34, lines;
            for (; ls >= 26; ls--) { setFont(ctx, ls, -0.01); lines = wrap(ctx, it.line, rightW - 70); if (lines.length * ls * 1.24 <= ROW - 24) break; }
            const y0 = y + ROW / 2 - (lines.length * ls * 1.24) / 2 + ls * 0.85;
            lines.forEach((line, k) => ctx.fillText(line, rightX + rightW / 2, y0 + k * ls * 1.24));
        });
        const ay = top + HEAD + 3 * ROW;
        if (icon) {
            const s = 140, ix = X0 + (LC - s) / 2, iy = ay + 22;
            ctx.save(); ctx.filter = SHADOW_SMALL; roundRect(ctx, ix, iy, s, s, s * 0.23); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
            ctx.save(); roundRect(ctx, ix, iy, s, s, s * 0.23); ctx.clip(); ctx.drawImage(icon, ix, iy, s, s); ctx.restore();
        }
        ctx.fillStyle = INK; ctx.textAlign = 'center'; setFont(ctx, 32, -0.02); ctx.fillText('Endumi', X0 + LC / 2, ay + APP - 26);
        ctx.fillStyle = INK; ctx.textAlign = 'left';
        let ls = 36, lines;
        for (; ls >= 26; ls--) { setFont(ctx, ls, -0.01); lines = wrap(ctx, slide.appLine || '', rightW - 60); if (lines.length * ls * 1.25 <= APP - 40) break; }
        const ly = ay + APP / 2 - (lines.length * ls * 1.25) / 2 + ls * 0.9;
        lines.forEach((line, k) => ctx.fillText(line, rightX + 30, ly + k * ls * 1.25));
        ctx.strokeStyle = INK; ctx.lineWidth = 2;
        const bottom = ay + APP;
        ctx.strokeRect(X0, top, X1 - X0, bottom - top);
        ctx.beginPath(); ctx.moveTo(X0 + LC, top); ctx.lineTo(X0 + LC, bottom);
        for (let i = 0; i <= 3; i++) { const y = top + HEAD + i * ROW; ctx.moveTo(X0, y); ctx.lineTo(X1, y); }
        ctx.stroke();
        ctx.fillStyle = INK; ctx.textAlign = 'left';
        const cs = fitTitle(ctx, slide.cta || 'such endumi im app store', 50, 34, X1 - X0);
        haloText(ctx, slide.cta || 'such endumi im app store', X0, bottom + 40 + cs * 0.8);
        const cy = bottom + 112, ch = H - 40 - cy;
        ctx.save(); ctx.shadowColor = 'rgba(110,50,50,0.10)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4; roundRect(ctx, X0, cy, X1 - X0, ch, 34); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
        const is = Math.min(150, ch - 36), ix = X0 + 24, iy = cy + (ch - is) / 2;
        if (icon) { ctx.save(); roundRect(ctx, ix, iy, is, is, is * 0.23); ctx.clip(); ctx.drawImage(icon, ix, iy, is, is); ctx.restore(); }
        const tx = ix + is + 32;
        ctx.letterSpacing = '0px'; ctx.fillStyle = '#111'; ctx.font = ui(40);
        wrap(ctx, STORE_NAME, X1 - tx - 30).slice(0, 2).forEach((line, k) => ctx.fillText(line, tx, iy + 40 + k * 48));
        const by = iy + is - 52;
        roundRect(ctx, tx, by, 140, 52, 26); ctx.fillStyle = '#0A84FF'; ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = ui(28); ctx.fillText('Laden', tx + 70, by + 36);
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
    const coverTitle = (part) => (Number(part) % 2 ? `Endo-Tipps jenseits von Wärmflasche und Tee · Teil ${part}` : `Endo Deep Dive · Teil ${part}`);
    // data: the server's { series, title, cells }. pictures: { hero, accents, hero2 } chosen by the Batch tab;
    // layout is one of LAYOUTS, hero2 the second hero the "hero" layout shows on slide 2.
    function buildSlides(data, { part, hero, accents, layout = 'grid', hero2 = null }) {
        if (data.mode === 'tier') {
            const ref = (it) => ({ ...it, image: it.image ? { set: SET.sticker, name: `${it.image}.png` } : null });
            return [
                { role: 'cover', part, series: data.series, hero, accents, headline: coverTitle(part) },
                { role: 'tier', title: data.title, headline: data.title, tierDesc: data.tierDesc,
                    tiers: Object.fromEntries(Object.entries(data.tiers || {}).map(([k, list]) => [k, list.map(ref)])) },
                { role: 'splus', headline: data.splus?.headline || '', items: (data.splus?.items || []).map(ref), appLine: data.splus?.appLine || '', cta: data.splus?.cta || '' },
            ];
        }
        return [
            { role: 'cover', part, series: data.series, hero, accents, headline: coverTitle(part) },
            {
                role: 'grid', title: data.title, headline: data.title, layout, hero: hero2,
                cells: (data.cells || []).map((c) => (c.app ? { label: c.label, body: c.body, app: true }
                    : { label: c.label, body: c.body, image: c.image ? { set: SET.sticker, name: `${c.image}.png` } : null })),
            },
        ];
    }
    window.endoDeep = { render, buildSlides, coverTitle, SET, APP_ICON, W, H, LAYOUTS, LAYOUT_LABEL, ROTATION: ['grid', 'ring', 'tier', 'hero', 'list'] };
})();
