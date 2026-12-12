// Contact sheet of ref_library: one row per shot type. Usage: node ref_sheet.mjs
import sharp from 'sharp'; import fs from 'fs';
const refs = JSON.parse(fs.readFileSync('ref_library/refs.json', 'utf8'));
const types = [...new Set(refs.map((r) => r.type))];
const W = 220, H = 391, LW = 150, cols = Math.max(...types.map((t) => refs.filter((r) => r.type === t).length));
const comps = [];
for (const [y, t] of types.entries()) {
  const row = refs.filter((r) => r.type === t);
  comps.push({ input: Buffer.from(`<svg width="${LW}" height="${H}"><text x="10" y="40" font-size="34" fill="white" font-family="Arial" font-weight="bold">${t}</text><text x="10" y="70" font-size="15" fill="#ccc" font-family="Arial">${row[0].typeName.replace('&', '+')}</text></svg>`), left: 0, top: y * H });
  for (const [x, r] of row.entries()) {
    const img = await sharp(r.file).resize(W, H, { fit: 'cover' }).toBuffer();
    const lab = `${r.source} ${(r.saveRate * 100).toFixed(1)}% ${r.light}`;
    const svg = Buffer.from(`<svg width="${W}" height="24"><rect width="${W}" height="24" fill="black" opacity="0.75"/><text x="5" y="17" font-size="13" fill="white" font-family="Arial">${lab}</text></svg>`);
    comps.push({ input: await sharp(img).composite([{ input: svg, top: 0, left: 0 }]).toBuffer(), left: LW + x * W, top: y * H });
  }
}
await sharp({ create: { width: LW + cols * W, height: types.length * H, channels: 3, background: '#1b1b1b' } }).composite(comps).jpeg({ quality: 78 }).toFile('ref_library/sheet.jpg');
console.log('ok');
