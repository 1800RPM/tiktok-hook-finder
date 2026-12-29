// "congrats, a bpd girl loves you" slides (2026-12-28), the look of the first post the user approved: a 4:5 photo to the
// edges, TikTok's own text in white with a dark outline, a white box with a small job, and on slide 3 a white card with
// two entries drawn like the app's Daily Mood timeline (DailyMoodOverviewScreen, same sizes and colours).
//
// The photos come from the shared pool SET. A file name carries where the face is ("__f12-48-55": top, bottom, middle in
// percent; "__w": the wider box with the hat or the thing it holds), so the crop and the side of the text are chosen here to keep the face free. slide.place overrides the choice.
(() => {
    'use strict';
    const W = 1080, H = 1350;
    const SET = 'Meme Animals';
    const FONT = '"TikTok Native", "TikTok Sans", "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    const APP = '"App Sans", "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    const TOP = 96, BOTTOM = 62, GAP = 34;
    const INK = '#192126', ACCENT = '#e87a3a', HAIRLINE = '#f6e6dd';
    const MOODS = ['😫', '😢', '😔', '😕', '😐', '🙂', '😊', '😄', '😁', '🤩'];
    // Ionicons "flash-outline" (MIT), the icon on the app's Note chip.
    const FLASH = 'M315.27 33L96 304h128l-31.51 173.23a2.36 2.36 0 002.33 2.77h0a2.36 2.36 0 001.89-.95L416 208H288l31.66-173.25a2.45 2.45 0 00-2.44-2.75h0a2.42 2.42 0 00-1.95 1z';

    const boxOf = (name, key) => { const m = String(name || '').match(new RegExp(`__${key}(\\d+)-(\\d+)-(\\d+)`)); return m ? { top: m[1] / 100, bottom: m[2] / 100, x: m[3] / 100 } : null; };

    // Lines of about the same length, so no line ends up with one word.
    function wrap(ctx, text, max) {
        const flow = (t, limit) => {
            const lines = []; let line = '';
            for (const word of t.split(/\s+/).filter(Boolean)) {
                const next = line ? `${line} ${word}` : word;
                if (line && ctx.measureText(next).width > limit) { lines.push(line); line = word; } else line = next;
            }
            if (line) lines.push(line);
            return lines;
        };
        return String(text || '').split('\n').flatMap((part) => {
            const lines = flow(part, max);
            if (lines.length < 2) return lines;
            let lo = max / 2, hi = max;
            while (hi - lo > 6) { const mid = (lo + hi) / 2; if (flow(part, mid).length > lines.length) lo = mid; else hi = mid; }
            return flow(part, hi);
        });
    }
    const outlined = (ctx, lines, x, y, size, lh) => {
        ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
        ctx.lineWidth = size * 0.17; ctx.strokeStyle = '#111';
        lines.forEach((l, i) => ctx.strokeText(l, x, y + size * 0.82 + i * lh));
        ctx.fillStyle = '#fff';
        lines.forEach((l, i) => ctx.fillText(l, x, y + size * 0.82 + i * lh));
    };
    const widest = (ctx, lines) => Math.max(0, ...lines.map((l) => ctx.measureText(l).width));

    // Each block measures itself first: { w, h, draw(x, y) } with x the middle and y the top.
    function textBlock(ctx, slide, k) {
        const cover = slide.role === 'hook';
        let size = Math.round((cover ? 98 : 86) * k);
        ctx.font = `600 ${size}px ${FONT}`;
        const head = String(slide.headline || '').split('\n').filter(Boolean);
        const room = cover ? 1000 : 960, w0 = widest(ctx, head);
        if (w0 > room) { size = Math.floor(size * room / w0); ctx.font = `600 ${size}px ${FONT}`; }
        const headLh = size * 1.16, headW = widest(ctx, head);
        const card = Boolean(slide.entries?.length), bodySize = Math.round((card ? 52 : 58) * k), bodyLh = bodySize * 1.27;
        ctx.font = `600 ${bodySize}px ${FONT}`;
        const body = cover ? [] : wrap(ctx, slide.body, card ? 900 : 850);
        const h = head.length * headLh + (body.length ? 14 + body.length * bodyLh : 0) - size * 0.12;
        return { w: Math.max(headW, widest(ctx, body)), h, draw(x, y) { outlined(ctx, head, x, y, size, headLh); if (body.length) outlined(ctx, body, x, y + head.length * headLh + 14, bodySize, bodyLh); } };
    }
    function jobBlock(ctx, slide, k) {
        if (slide.role === 'hook') {
            const size = Math.round(84 * k); ctx.font = `600 ${size}px ${FONT}`;
            return { w: ctx.measureText(slide.body || '').width, h: size, draw(x, y) { outlined(ctx, [slide.body || ''], x, y, size, size); } };
        }
        if (slide.entries?.length) return cardBlock(ctx, slide);
        if (!String(slide.box || '').trim()) return null;
        const size = Math.round(54 * k), lh = size * 1.18;
        ctx.font = `600 ${size}px ${FONT}`;
        const lines = wrap(ctx, slide.box, 780), w = widest(ctx, lines) + 56, h = lines.length * lh + 30;
        return { w, h, draw(x, y) {
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, h, 16); ctx.fill();
            ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#111';
            lines.forEach((l, i) => ctx.fillText(l, x, y + 13 + size * 0.88 + i * lh));
        } };
    }
    // Drawn in the app's own pixels (312 wide), then scaled up.
    function cardBlock(ctx, slide) {
        const S = 2.7, cw = 312, textX = 48, textW = cw - textX - 16;
        ctx.font = `500 14px ${APP}`;
        const rows = slide.entries.map((e) => ({ ...e, lines: wrap(ctx, e.text, textW) }));
        const rowH = (r, last) => 26 + r.lines.length * 20 + (last ? 0 : 26);
        const ch = 14 + rows.reduce((a, r, i) => a + rowH(r, i === rows.length - 1), 0) + 13;
        return { w: cw * S, h: ch * S, x: 50 + cw * S / 2, draw(x, y) {
            ctx.save(); ctx.translate(x - cw * S / 2, y); ctx.scale(S, S);
            ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 14 * S; ctx.shadowOffsetY = 4 * S;
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(0, 0, cw, ch, 16); ctx.fill(); ctx.restore();
            ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            let t = 14;
            rows.forEach((r, i) => {
                const last = i === rows.length - 1, m = Math.max(1, Math.min(10, Number(r.mood) || 5));
                ctx.fillStyle = m <= 3 ? '#ef4444' : m <= 6 ? '#f59e0b' : '#10b981';
                ctx.beginPath(); ctx.arc(24, t + 10, 6, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = HAIRLINE;
                if (!last) { ctx.fillRect(23, t + 20, 2, rowH(r) - 20); ctx.fillRect(textX, t + rowH(r) - 14, textW, 1); }
                ctx.font = `600 13px ${APP}`; ctx.fillStyle = ACCENT; ctx.fillText(r.time || '', textX, t + 10.5);
                const nx = textX + ctx.measureText(r.time || '').width + 8;
                ctx.fillStyle = 'rgba(255,158,105,.15)'; ctx.beginPath(); ctx.roundRect(nx, t + 1, 46, 18, 6); ctx.fill();
                ctx.save(); ctx.translate(nx + 6, t + 5); ctx.scale(10 / 512, 10 / 512); ctx.strokeStyle = ACCENT; ctx.lineWidth = 36; ctx.lineJoin = 'round'; ctx.stroke(new Path2D(FLASH)); ctx.restore();
                ctx.font = `600 10px ${APP}`; ctx.fillStyle = ACCENT; ctx.fillText('Note', nx + 18, t + 10.5);
                ctx.font = `500 16px ${APP}`; ctx.fillStyle = INK; ctx.fillText(MOODS[m - 1], cw - 16 - 21, t + 10);
                ctx.font = `500 14px ${APP}`;
                r.lines.forEach((l, j) => ctx.fillText(l, textX, t + 26 + 10 + j * 20));
                t += rowH(r, last);
            });
            ctx.restore();
        } };
    }

    // The photo's crop and where the blocks go: every arrangement with every crop, scored by how much of the face the text
    // covers and how much of it the crop cuts off. Ties go to the first arrangement.
    function plan(slide, img, text, job) {
        const scale = Math.max(W / img.width, H / img.height), dw = img.width * scale, dh = img.height * scale;
        const face = boxOf(slide.photo?.name, 'f'), wide = boxOf(slide.photo?.name, 'w'), both = text.h + (job ? GAP + job.h : 0);
        const ways = {
            bottom: { text: H - BOTTOM - both, job: H - BOTTOM - (job?.h || 0) },
            top: { text: TOP, job: TOP + text.h + GAP },
            split: { text: TOP, job: H - BOTTOM - (job?.h || 0) },
        };
        const order = slide.role === 'hook' ? ['split', 'bottom', 'top'] : slide.entries?.length ? ['bottom', 'top'] : ['bottom', 'split', 'top'];
        const names = ways[slide.place] ? [slide.place] : order;
        const x = face ? Math.max(0, Math.min(1, (face.x * dw - W / 2) / Math.max(1, dw - W))) : 0.5;
        let best = null;
        names.forEach((name, rank) => {
            for (let i = 0; i <= (dh - H > 8 ? 10 : 0); i++) {
                const fy = dh - H > 8 ? i / 10 : 0.5, top = -(dh - H) * fy;
                let cost = rank * 12 + Math.abs(fy - 0.45) * 6;
                if (face) {
                    // The face counts in full, the hat or the thing in its paws (the wide box) a quarter.
                    const way = ways[name], covered = (box) => {
                        const a = top + box.top * dh, b = top + box.bottom * dh;
                        const over = (y, h) => Math.max(0, Math.min(b, y + h + 12) - Math.max(a, y - 12));
                        return (Math.max(0, 16 - a) + Math.max(0, b - H + 16)) * 1.4 + over(way.text, text.h) + (job ? over(way.job, job.h) : 0);
                    };
                    cost += covered(face) + (wide ? covered(wide) * 0.25 : 0);
                }
                if (!best || cost < best.cost) best = { cost, name, fy, ...ways[name] };
            }
        });
        return { ...best, dw, dh, x: -(dw - W) * x, y: -(dh - H) * best.fy };
    }

    async function render(slide, libraryImage, textBoxes) {
        await Promise.all(['600 50px "TikTok Native"', '500 14px "App Sans"', '600 14px "App Sans"'].map((f) => document.fonts?.load?.(f).catch(() => {})));
        const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        const k = Math.max(0.5, Math.min(1.6, slide.textSize?.scale || 1));
        const text = textBlock(ctx, slide, k), job = jobBlock(ctx, slide, k);
        const img = slide.photo?.name ? await libraryImage(slide.photo.set, slide.photo.name) : null;
        const p = plan(slide, img || { width: W, height: H }, text, job);
        ctx.imageSmoothingQuality = 'high';
        if (img) ctx.drawImage(img, p.x, p.y, p.dw, p.dh); else { ctx.fillStyle = '#6b6f76'; ctx.fillRect(0, 0, W, H); }
        const parts = {};
        const put = (key, block, y) => {
            const off = slide.offsets?.[key] || { dx: 0, dy: 0 }, x = (block.x || W / 2) + off.dx, top = y + off.dy;
            parts[key] = { x0: x - block.w / 2 - 16, x1: x + block.w / 2 + 16, y0: top - 12, y1: top + block.h + 12 };
            block.draw(x, top);
        };
        if (job) put('box', job, p.job);
        put('text', text, p.text);
        textBoxes?.set(slide, { ...parts.text, wrapRight: parts.text.x1, parts });
        return canvas;
    }

    // data: the answer of /generate-ss-slideshow with format 'congrats'. The app is on slide 3.
    function build(data) {
        const photo = (name) => ({ set: SET, name });
        return [
            { role: 'hook', headline: data.cover.title, body: data.cover.body, photo: photo(data.cover.photo) },
            ...data.prizes.map((x, i) => ({ role: i === 1 ? 'cta' : 'story', headline: x.title, body: x.body, ...(x.entries ? { entries: x.entries } : { box: x.box }), photo: photo(x.photo) })),
        ].map((s) => ({ ...s, look: 'congrats', h: H, aspect: '4:5' }));
    }

    // Room for the app card under the face (the same limit as in congrats.ts).
    const roomy = (name) => (boxOf(name, 'f')?.bottom ?? 1) <= 0.45;

    // tools: shared with explain-slides.js, which uses the same lettering.
    window.congratsSlides = { render, build, roomy, SET, H, tools: { wrap, outlined, widest, boxOf } };
})();
