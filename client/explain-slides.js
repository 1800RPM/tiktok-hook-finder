// "how to explain bpd to your dad (he only speaks car)" slides (2026-12-28), the look of the two posts sent to @dbtmind:
// a 4:5 photo with TikTok's own text at the top, and on slide 3 the app's tension check as a card (TensionCheckSheet.tsx,
// same sizes, colours and texts).
//
// Two looks take turns by themselves. When the photo has free space above the face, the text stands on the photo. When it
// has not, the text gets a black strip and the photo sits under it, like a meme. slide.place ('photo' or 'strip')
// overrides the choice. Photos: "<ROOT>/<topic id>/s<slide>a__what-it-shows__f<top>-<bottom>-<middle>__<pin>.jpg".
(() => {
    'use strict';
    const W = 1080, H = 1350, ROOT = 'Explain BPD Photos';
    const { wrap, outlined, widest, boxOf } = congratsSlides.tools;
    const FONT = '"TikTok Native", "TikTok Sans", "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    const SANS = '"App Sans", sans-serif', SERIF = '"App Serif", serif';
    const TOP = 74, EDGE = 60;
    const INK = '#192126', GREY = '#6B6B6B';
    const ZONES = [
        { from: 70, name: 'High stress', solid: '#C0715A', tint: 'rgba(192,113,90,.16)' },
        { from: 30, name: 'Medium tension', solid: '#D4A574', tint: 'rgba(212,165,116,.18)' },
        { from: 0, name: 'Low tension', solid: '#7FA08C', tint: 'rgba(127,160,140,.16)' },
    ];
    const zoneOf = (level) => ZONES.find((z) => level >= z.from) || ZONES[2];
    // The app offers these three between 30 and 69 (tensionZones.ts, English texts from skills_translations).
    const SKILLS = {
        senses: ['Self-Soothing with the 5 Senses', 'Calming through sensory experiences'],
        accepts: ['ACCEPTS Strategies', 'Distraction techniques for distressing situations'],
        improve: ['IMPROVE the Moment', 'Make difficult moments more bearable'],
    };

    // Lines with their size, measured once: [{ text, size, y }] from the top of the block.
    function lay(ctx, slide, k) {
        const rows = []; let y = 0;
        const add = (text, size, lh, max) => {
            ctx.font = `600 ${size}px ${FONT}`;
            const lines = wrap(ctx, text, max), wide = widest(ctx, lines);
            if (wide > max) { size = Math.floor(size * max / wide); ctx.font = `600 ${size}px ${FONT}`; }
            for (const line of lines) { rows.push({ line, size, y, w: ctx.measureText(line).width }); y += size * lh; }
        };
        if (slide.role === 'hook') { add(slide.headline, Math.round(98 * k), 1.12, 960); y += 14; add(slide.body || '', Math.round(62 * k), 1.2, 960); }
        else if (slide.role === 'end') { add(slide.headline, Math.round(70 * k), 1.2, 960); y += 16; add(slide.body || '', Math.round(66 * k), 1.2, 960); }
        else {
            // The biggest size that keeps the text on four lines.
            let size = Math.round(58 * k);
            const lines = (px) => { ctx.font = `600 ${px}px ${FONT}`; return wrap(ctx, slide.headline, 950).length; };
            while (size > 50 * k && lines(size) > 4) size -= 1;
            add(slide.headline, size, 1.25, 950);
        }
        return { rows, w: Math.max(0, ...rows.map((r) => r.w)), h: y };
    }

    function card(ctx, spec) {
        const zone = zoneOf(spec.level), skills = spec.kind === 'skills', cw = skills ? 364 : 360, ch = skills ? 172 : 196, S = skills ? 2.35 : 2.1;
        return { w: cw * S, h: ch * S, draw(x, y) {
            ctx.save(); ctx.translate(x - cw * S / 2, y); ctx.scale(S, S);
            ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.32)'; ctx.shadowBlur = 16 * S; ctx.shadowOffsetY = 5 * S;
            ctx.fillStyle = '#fff9f6'; ctx.beginPath(); ctx.roundRect(0, 0, cw, ch, 24); ctx.fill(); ctx.restore();
            ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
            const say = (text, font, color, tx, ty) => { ctx.font = font; ctx.fillStyle = color; ctx.fillText(text, tx, ty); return ctx.measureText(text).width; };
            if (skills) {
                ctx.font = `600 13px ${SANS}`;
                const tag = `${zone.name} · ${spec.level}`, tw = ctx.measureText(tag).width;
                ctx.fillStyle = zone.tint; ctx.beginPath(); ctx.roundRect(18, 16, tw + 36, 26, 8); ctx.fill();
                ctx.fillStyle = zone.solid; ctx.beginPath(); ctx.arc(32, 29, 4, 0, Math.PI * 2); ctx.fill();
                say(tag, `600 13px ${SANS}`, INK, 44, 33.5);
                say('Distract and soothe', `400 24px ${SERIF}`, INK, 18, 73);
                const [title, text] = SKILLS[spec.skill] || SKILLS.senses;
                ctx.fillStyle = '#fff'; ctx.strokeStyle = '#E8E8E8'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(18.5, 89.5, cw - 37, 65, 14); ctx.fill(); ctx.stroke();
                say(title, `600 16px ${SANS}`, INK, 34, 117);
                ctx.font = `500 13px ${SANS}`; const room = cw - 34 - 50; const w = ctx.measureText(text).width;
                say(text, `500 ${w > room ? 13 * room / w : 13}px ${SANS}`, GREY, 34, 138);
                ctx.strokeStyle = GREY; ctx.lineWidth = 1.6; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(cw - 38, 117); ctx.lineTo(cw - 33, 122); ctx.lineTo(cw - 38, 127); ctx.stroke();
            } else {
                say('How high is your tension', `400 22px ${SERIF}`, INK, 22, 39); say('right now?', `400 22px ${SERIF}`, INK, 22, 67);
                ctx.letterSpacing = '-1.5px'; const nw = say(String(spec.level), `600 54px ${SANS}`, zone.solid, 22, 124); ctx.letterSpacing = '0px';
                say(zone.name, `600 15px ${SANS}`, GREY, 22 + nw + 10, 124);
                const x0 = 22, w = cw - 44, by = 146, at = x0 + w * spec.level / 100;
                ctx.save(); ctx.beginPath(); ctx.roundRect(x0, by, w, 10, 5); ctx.clip();
                [[0, 0.3, ZONES[2]], [0.3, 0.4, ZONES[1]], [0.7, 0.3, ZONES[0]]].forEach(([a, b, z]) => { ctx.fillStyle = z.tint; ctx.fillRect(x0 + w * a, by, w * b, 10); });
                ctx.fillStyle = zone.solid; ctx.fillRect(x0, by, at - x0, 10); ctx.restore();
                ctx.save(); ctx.shadowColor = 'rgba(122,74,54,.25)'; ctx.shadowBlur = 6 * S; ctx.shadowOffsetY = 3 * S; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(at, by + 5, 16, 0, Math.PI * 2); ctx.fill(); ctx.restore();
                ctx.strokeStyle = zone.solid; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(at, by + 5, 14.5, 0, Math.PI * 2); ctx.stroke();
                const f = `500 12px ${SANS}`; say('0', f, GREY, x0, 184); say('30', f, GREY, x0 + w * 0.3 - 8, 184); say('70', f, GREY, x0 + w * 0.7 - 8, 184); ctx.font = f; say('100', f, GREY, x0 + w - ctx.measureText('100').width, 184);
            }
            ctx.restore();
        } };
    }

    // The photo in the box y0..H. free = the part of the slide the text and the card leave open. Returns how many pixels of
    // the face that cannot be shown there (0 = all of it is free).
    function fit(slide, img, y0, free) {
        const h = H - y0, scale = Math.max(W / img.width, h / img.height), dw = img.width * scale, dh = img.height * scale;
        const face = boxOf(slide.photo?.name, 'f') || { top: 0.3, bottom: 0.7, x: 0.5 }, wide = boxOf(slide.photo?.name, 'w');
        const x = Math.max(W - dw, Math.min(0, W / 2 - face.x * dw));
        let best = null;
        for (let i = 0; i <= 20; i++) {
            const y = y0 - (dh - h) * i / 20;
            const lost = (b) => { const a = y + b.top * dh, z = y + b.bottom * dh; return Math.max(0, free[0] - a) + Math.max(0, z - free[1]); };
            const cost = lost(face) + (wide ? lost(wide) * 0.25 : 0), middle = Math.abs(y + (face.top + face.bottom) / 2 * dh - (free[0] + free[1]) / 2);
            if (!best || cost < best.cost - 0.5 || (cost < best.cost + 0.5 && middle < best.middle)) best = { cost, middle, x, y, dw, dh, y0 };
        }
        return best;
    }

    async function render(slide, libraryImage, textBoxes) {
        await Promise.all(['600 50px "TikTok Native"', '500 14px "App Sans"', '600 14px "App Sans"', '400 24px "App Serif"'].map((f) => document.fonts?.load?.(f).catch(() => {})));
        const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        const k = Math.max(0.5, Math.min(1.6, slide.textSize?.scale || 1));
        const text = lay(ctx, slide, k), box = slide.card ? card(ctx, slide.card) : null;
        const img = slide.photo?.name ? await libraryImage(slide.photo.set, slide.photo.name) : null;
        const boxY = box ? H - EDGE - box.h : H, stripTop = 46, strip = Math.round(stripTop + text.h + 34);
        let look = 'photo', p = null;
        if (img) {
            const over = fit(slide, img, 0, [TOP + text.h + 10, boxY - 10]), under = fit(slide, img, strip, [strip + 8, boxY - 10]);
            // Covers always get the strip, so the posts look alike in the profile, and so do photos with __strip in their name (too busy behind the text).
            look = ['photo', 'strip'].includes(slide.place) ? slide.place : slide.role !== 'hook' && !/__strip__/.test(slide.photo?.name || '') && over.cost <= under.cost + 12 ? 'photo' : 'strip';
            p = look === 'photo' ? over : under;
        }
        ctx.fillStyle = img ? '#000' : '#6b6f76'; ctx.fillRect(0, 0, W, H);
        ctx.imageSmoothingQuality = 'high';
        if (p) { ctx.save(); ctx.beginPath(); ctx.rect(0, p.y0, W, H - p.y0); ctx.clip(); ctx.drawImage(img, p.x, p.y, p.dw, p.dh); ctx.restore(); }
        const parts = {};
        if (box) {
            const off = slide.offsets?.box || { dx: 0, dy: 0 }, x = W / 2 + off.dx, y = boxY + off.dy;
            parts.box = { x0: x - box.w / 2 - 10, x1: x + box.w / 2 + 10, y0: y - 10, y1: y + box.h + 10 }; box.draw(x, y);
        }
        const off = slide.offsets?.text || { dx: 0, dy: 0 }, x = W / 2 + off.dx, top = (look === 'strip' ? stripTop : TOP) + off.dy;
        parts.text = { x0: x - text.w / 2 - 16, x1: x + text.w / 2 + 16, y0: top - 12, y1: top + text.h + 12 };
        text.rows.forEach((r) => outlined(ctx, [r.line], x, top + r.y, r.size, r.size));
        textBoxes?.set(slide, { ...parts.text, wrapRight: parts.text.x1, parts });
        return canvas;
    }

    // data: the answer of /generate-ss-slideshow with format 'explain_bpd'.
    function build(data) {
        const t = data.text, quote = (x) => `“${x}”`;
        return [
            { role: 'hook', headline: `how to explain bpd to\n${data.cover}`, body: data.speaks },
            { role: 'story', headline: quote(t.feel) },
            { role: 'cta', headline: quote(t.app), card: data.card },
            { role: 'story', headline: quote(t.help) },
            { role: 'story', headline: quote(t.stay) },
            { role: 'end', headline: `${data.name}: ${t.them}`, body: `me: ${t.me}` },
        ].map((s, i) => ({ ...s, photo: { set: `${ROOT}/${data.topic}`, name: data.photos[i] }, look: 'explain', h: H, aspect: '4:5' }));
    }
    window.explainSlides = { render, build, ROOT, H, SKILLS };
})();
