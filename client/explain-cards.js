// "Endo erklären" cards (server/src/projects/endo/endo_explain.ts): plain text cards like
// @fieflow's "How to explain endometriosis" carousel. A coloured frame, a lighter inner panel and
// a white ticket card with notched corners. Question cards set one big serif line with an arrow,
// answer cards set sans body text with **bold** words and "- " bullets. Colours cycle through
// three per post, picked once in buildSlides so a re-render is identical.
// Used by the Batch tab (kind "cards").
(() => {
    const W = 1080, H = 1920;
    const SERIF = '"Explain Serif", Georgia, serif';
    const SANS = '"TikTok Sans", Arial, sans-serif';
    const INK = '#1d1f24';
    const CARD = '#fdfcfa';
    const APP_SCREEN = 'assets/starter-pack/app_screen_endo.png';
    // [frame, panel] pairs. A post uses one trio and walks through it slide by slide.
    const TRIOS = [
        [['#2b4a73', '#d9e5f2'], ['#556f43', '#e4eed6'], ['#d6517d', '#f8d5e2']],
        [['#5b3a5e', '#ecdcec'], ['#2f6b6a', '#d6ecea'], ['#c2643f', '#f7e0d4']],
        [['#3c4f8a', '#dfe3f5'], ['#a8475f', '#f5d9e0'], ['#6b7d3a', '#e9efd2']],
    ];

    let fontsReady = null;
    const ensureFonts = () => (fontsReady ||= Promise.all([
        document.fonts.load(`400 80px ${SERIF}`), document.fonts.load(`italic 600 80px ${SERIF}`),
        document.fonts.load(`700 80px ${SERIF}`), document.fonts.load(`400 40px ${SANS}`), document.fonts.load(`700 40px ${SANS}`),
    ]).catch(() => null));
    let appImage = null;
    const loadApp = () => (appImage ||= new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => { appImage = null; reject(new Error('App screenshot did not load.')); };
        img.src = APP_SCREEN;
    }));

    // "Wie fühlt es sich *an*?" or "**Schmerz** wie ..." -> [{ text, bold, italic }]
    function runs(line) {
        const out = [];
        const re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
        let last = 0, m;
        while ((m = re.exec(line))) {
            if (m.index > last) out.push({ text: line.slice(last, m.index) });
            const bold = m[0].startsWith('**');
            out.push({ text: m[0].slice(bold ? 2 : 1, bold ? -2 : -1), bold, italic: !bold });
            last = m.index + m[0].length;
        }
        if (last < line.length) out.push({ text: line.slice(last) });
        return out;
    }
    // Words with their style, wrapped to maxWidth. Returns lines of positioned words.
    function wrap(ctx, styled, maxWidth, fontFor) {
        // A token only breaks the line when a space came before it, so "*an*?" stays together.
        const words = [];
        let spaced = false;
        for (const r of styled) for (const piece of r.text.match(/\S+|\s+/g) || []) {
            if (/^\s+$/.test(piece)) { spaced = true; continue; }
            words.push({ w: piece, r, spaced: spaced && words.length > 0 });
            spaced = false;
        }
        const lines = [[]];
        let x = 0;
        const space = (() => { ctx.font = fontFor({}); return ctx.measureText(' ').width; })();
        for (const word of words) {
            ctx.font = fontFor(word.r);
            const width = ctx.measureText(word.w).width;
            const line = lines.at(-1);
            const gap = word.spaced ? space : 0;
            if (line.length && word.spaced && x + gap + width > maxWidth) { lines.push([{ ...word, x: 0, width }]); x = width; continue; }
            line.push({ ...word, x: x + gap, width });
            x += gap + width;
        }
        return lines.map((l) => ({ words: l, width: l.length ? l.at(-1).x + l.at(-1).width : 0 }));
    }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    // The white card with a round notch cut into each corner, like a ticket.
    function ticket(ctx, x, y, w, h) {
        const n = 26;
        ctx.save();
        ctx.shadowColor = 'rgba(29, 31, 36, 0.10)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
        ctx.beginPath();
        ctx.moveTo(x + n, y); ctx.lineTo(x + w - n, y); ctx.arc(x + w, y, n, Math.PI, Math.PI / 2, true);
        ctx.lineTo(x + w, y + h - n); ctx.arc(x + w, y + h, n, -Math.PI / 2, Math.PI, true);
        ctx.lineTo(x + n, y + h); ctx.arc(x, y + h, n, 0, -Math.PI / 2, true);
        ctx.lineTo(x, y + n); ctx.arc(x, y, n, Math.PI / 2, 0, true);
        ctx.closePath();
        ctx.fillStyle = CARD; ctx.fill();
        ctx.restore();
    }
    function arrow(ctx, cx, y, length = 150) {
        ctx.save();
        ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx - length / 2, y); ctx.lineTo(cx + length / 2, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + length / 2 - 18, y - 13); ctx.lineTo(cx + length / 2, y); ctx.lineTo(cx + length / 2 - 18, y + 13); ctx.stroke();
        ctx.restore();
    }
    function drawLines(ctx, lines, x, y, lineHeight, fontFor, align, maxWidth, indent = 0) {
        lines.forEach((line, i) => {
            const off = align === 'center' ? (maxWidth - line.width) / 2 : (i ? indent : 0);
            for (const word of line.words) { ctx.font = fontFor(word.r); ctx.fillText(word.w, x + off + word.x, y + i * lineHeight); }
        });
    }

    // Serif headline lines, centred. Used by question, hook and app cards.
    function serifBlock(ctx, text, size, maxWidth) {
        const fontFor = (r) => `${r.italic ? 'italic 600' : r.bold ? '700' : '400'} ${size}px ${SERIF}`;
        return { lines: wrap(ctx, runs(text), maxWidth, fontFor), fontFor, lineHeight: size * 1.18 };
    }
    // Answer body: paragraphs and bullets, auto-sized down until it fits maxHeight.
    function bodyBlocks(ctx, text, maxWidth, maxHeight) {
        const rows = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
        for (let size = 44; size >= 30; size -= 2) {
            const fontFor = (r) => `${r.bold ? '700' : '400'} ${size}px ${SANS}`;
            const lineHeight = size * 1.36, bulletIndent = size * 1.1;
            let height = 0;
            const blocks = rows.map((row, i) => {
                const bullet = /^[-•]\s+/.test(row);
                const lines = wrap(ctx, runs(row.replace(/^[-•]\s+/, '')), maxWidth - (bullet ? bulletIndent : 0), fontFor);
                const gap = i === 0 ? 0 : bullet && /^[-•]/.test(rows[i - 1]) ? size * 0.35 : size * 0.8;
                height += gap + lines.length * lineHeight;
                return { bullet, lines, gap };
            });
            if (height <= maxHeight || size === 30) return { blocks, fontFor, lineHeight, bulletIndent, height, size };
        }
    }

    async function render(slide) {
        await ensureFonts();
        const canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        const [frame, panel] = slide.colors || TRIOS[0][0];
        ctx.fillStyle = frame; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = panel; roundRect(ctx, 130, 170, W - 260, H - 340, 44); ctx.fill();
        ctx.fillStyle = INK; ctx.textBaseline = 'alphabetic';
        const cardX = 70, cardW = W - 140, pad = 72, inner = cardW - pad * 2;

        if (slide.role === 'answer') {
            const b = bodyBlocks(ctx, slide.body, inner, 1180);
            const h = b.height + pad * 2;
            const y = Math.round((H - h) / 2);
            ticket(ctx, cardX, y, cardW, h);
            ctx.fillStyle = INK;
            let cy = y + pad + b.size;
            for (const block of b.blocks) {
                cy += block.gap;
                if (block.bullet) {
                    ctx.beginPath(); ctx.arc(cardX + pad + b.size * 0.28, cy - b.size * 0.33, b.size * 0.12, 0, Math.PI * 2); ctx.fill();
                }
                drawLines(ctx, block.lines, cardX + pad + (block.bullet ? b.bulletIndent : 0), cy, b.lineHeight, b.fontFor, 'left', inner);
                cy += block.lines.length * b.lineHeight;
            }
            return canvas;
        }

        if (slide.role === 'question') {
            const q = serifBlock(ctx, slide.q, 84, inner);
            const textH = q.lines.length * q.lineHeight;
            const h = Math.max(380, textH + 130 + pad * 2);
            const y = Math.round((H - h) / 2);
            ticket(ctx, cardX, y, cardW, h);
            ctx.fillStyle = INK;
            const top = y + (h - textH - 110) / 2 + 84 * 0.86;
            drawLines(ctx, q.lines, cardX + pad, top, q.lineHeight, q.fontFor, 'center', inner);
            arrow(ctx, W / 2, top + textH - q.lineHeight + 120);
            return canvas;
        }

        if (slide.role === 'hook') {
            const t = serifBlock(ctx, slide.title, 92, inner);
            const subFont = (r) => `${r.bold ? '700' : '400'} 44px ${SANS}`;
            const sub = wrap(ctx, runs(slide.sub || ''), inner - 40, subFont);
            const textH = t.lines.length * t.lineHeight + 40 + sub.length * 58;
            const h = textH + pad * 2 - 10;
            const y = Math.round((H - h) / 2);
            ticket(ctx, cardX, y, cardW, h);
            ctx.fillStyle = INK;
            const top = y + pad + 92 * 0.9;
            drawLines(ctx, t.lines, cardX + pad, top, t.lineHeight, t.fontFor, 'center', inner);
            ctx.fillStyle = '#4a4d55';
            drawLines(ctx, sub, cardX + pad + 20, top + (t.lines.length - 1) * t.lineHeight + 40 + 58, 58, subFont, 'center', inner - 40);
            return canvas;
        }

        // App card: question + short body on the ticket, the Endumi phone below it.
        const q = serifBlock(ctx, slide.q || '', 64, inner);
        const b = bodyBlocks(ctx, slide.body, inner, 360);
        const h = q.lines.length * q.lineHeight + 36 + b.height + pad * 2;
        const y = 250;
        ticket(ctx, cardX, y, cardW, h);
        ctx.fillStyle = INK;
        const top = y + pad + 64 * 0.86;
        drawLines(ctx, q.lines, cardX + pad, top, q.lineHeight, q.fontFor, 'center', inner);
        let cy = top + (q.lines.length - 1) * q.lineHeight + 36 + b.size * 1.2;
        for (const block of b.blocks) { cy += block.gap; drawLines(ctx, block.lines, cardX + pad, cy, b.lineHeight, b.fontFor, 'left', inner); cy += block.lines.length * b.lineHeight; }
        try {
            const img = await loadApp();
            // Between the card and 80px above the panel's bottom edge.
            const py = y + h + 80, ph = Math.min(H - 170 - 80 - py, 1000), pw = ph * img.width / img.height;
            const px = (W - pw) / 2;
            ctx.save();
            ctx.shadowColor = 'rgba(29, 31, 36, 0.22)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18;
            roundRect(ctx, px, py, pw, ph, 46); ctx.fillStyle = '#fff'; ctx.fill();
            ctx.restore();
            ctx.save(); roundRect(ctx, px, py, pw, ph, 46); ctx.clip(); ctx.drawImage(img, px, py, pw, ph); ctx.restore();
        } catch { /* the card still works without the phone */ }
        return canvas;
    }

    // Server slides -> render slides with their colours fixed.
    function buildSlides(data) {
        const trio = TRIOS[Math.floor(Math.random() * TRIOS.length)];
        const start = Math.floor(Math.random() * 3);
        return (data.slides || []).map((slide, i) => {
            const out = { ...slide, colors: trio[(start + i) % 3] };
            out.headline = headlineOf(out);
            return out;
        });
    }
    // A plain one-line label for the queue chip and the download folder name.
    const headlineOf = (slide) => String(slide.title || slide.q || slide.body || '').split('\n')[0].replace(/\*/g, '').replace(/^-\s+/, '').trim();

    window.explainCards = { render, buildSlides, headlineOf, TRIOS };
})();
