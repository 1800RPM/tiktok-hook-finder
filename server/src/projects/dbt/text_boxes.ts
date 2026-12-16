// Text boxes for faithful clones (2026-12-16, from CLONE_SKILL_RESEARCH.md: banana-slides / manga-image-translator).
// 1. detectText: Gemini Flash finds every text block with a box and says whether it is a TikTok overlay or part of the
//    scene. 2. eraseBoxes: the overlay boxes, grown by ~30 px, are filled with a heavily blurred copy of the picture, so
//    the image model never sees the old caption and cannot redraw it (the doubled-text bug). The same detection on our
//    generated image finds leftover overlay text, which a repair pass then paints out.
import sharp from 'sharp';

export const BOX_MODEL = 'gemini-flash-latest';
export type TextBox = { box: [number, number, number, number]; text: string; kind: 'overlay' | 'scene' }; // ymin,xmin,ymax,xmax 0-1000

export async function detectText(key: string | undefined, buf: Buffer): Promise<{ boxes: TextBox[]; usd: number }> {
    if (!key) throw new Error('GEMINI_API_KEY missing');
    const jpg = await sharp(buf).rotate().resize({ width: 1024, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
    const prompt = `Find every block of readable text in this TikTok slide. For each block return its bounding box as box_2d [ymin, xmin, ymax, xmax] normalised to 0-1000, the text, and its kind:
"overlay" = typed text added on top of the photo afterwards (TikTok captions, titles, description lines, typed text with a shadow or background box, watermarks, @handles);
"scene" = text physically part of the picture (handwriting on paper, journal lettering, stickers, printed labels, signs, book covers, text on a phone screen in the photo).
One box per visually separate block (a title and its small description line are two blocks). Return ONLY JSON: [{"box_2d":[...],"text":"...","kind":"overlay|scene"}]`;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${BOX_MODEL}:generateContent`, {
        method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ inline_data: { mime_type: 'image/jpeg', data: jpg.toString('base64') } }, { text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }),
    });
    const j: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`text boxes: ${j?.error?.message || res.status}`);
    const u = j.usageMetadata || {};
    const usd = ((u.promptTokenCount || 0) * 0.5 + ((u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0)) * 3) / 1e6; // flash-class estimate
    const raw = (j.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('');
    let arr: any[] = [];
    try { arr = JSON.parse(raw); } catch { const m = raw.match(/\[[\s\S]*\]/); if (m) arr = JSON.parse(m[0]); }
    const boxes = (Array.isArray(arr) ? arr : []).filter((x) => Array.isArray(x?.box_2d) && x.box_2d.length === 4).map((x) => ({
        box: x.box_2d.map((n: any) => Math.max(0, Math.min(1000, Number(n) || 0))) as [number, number, number, number],
        text: String(x.text || '').slice(0, 300), kind: x.kind === 'scene' ? 'scene' as const : 'overlay' as const,
    })).filter((b) => b.box[2] > b.box[0] && b.box[3] > b.box[1]);
    return { boxes, usd };
}

/** Fills the boxes (grown by `grow` px at the image's size) with a heavily blurred copy of the image, soft edges. */
export async function eraseBoxes(buf: Buffer, boxes: TextBox[], grow = 30): Promise<Buffer> {
    const img = sharp(buf).rotate();
    const { width: W = 1080, height: H = 1440 } = await img.metadata();
    if (!boxes.length) return img.jpeg({ quality: 92 }).toBuffer();
    const base = await img.toBuffer();
    const blurred = await sharp(base).blur(45).toBuffer();
    const rects = boxes.map((b) => {
        const x = Math.max(0, Math.round((b.box[1] / 1000) * W) - grow), y = Math.max(0, Math.round((b.box[0] / 1000) * H) - grow);
        const x2 = Math.min(W, Math.round((b.box[3] / 1000) * W) + grow), y2 = Math.min(H, Math.round((b.box[2] / 1000) * H) + grow);
        return `<rect x="${x}" y="${y}" width="${x2 - x}" height="${y2 - y}" rx="${grow}" ry="${grow}" fill="#fff"/>`;
    }).join('');
    const mask = await sharp(Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${rects}</svg>`)).blur(8).png().toBuffer();
    const patch = await sharp(blurred).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
    return sharp(base).composite([{ input: patch }]).jpeg({ quality: 92 }).toBuffer();
}
