# Download candidate covers and tile them into labelled contact sheets: sheets/<group>_<n>.jpg
import json, io, os, sys, urllib.request
from PIL import Image, ImageDraw, ImageFont
import pillow_heif; pillow_heif.register_heif_opener()
c = json.load(open("cand.json", encoding="utf8"))
os.makedirs("covers", exist_ok=True); os.makedirs("sheets", exist_ok=True)
font = ImageFont.truetype("arial.ttf", 22)
W, H, COLS, PER = 240, 400, 8, 24
for group, items in c.items():
    tiles = []
    for i, v in enumerate(items):
        p = f"covers/{group}_{i}.jpg"
        try:
            if not os.path.exists(p):
                req = urllib.request.Request(v["cover"], headers={"User-Agent": "Mozilla/5.0"})
                Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=20).read())).convert("RGB").save(p)
            im = Image.open(p).convert("RGB")
        except Exception as e:
            im = Image.new("RGB", (W, H), "gray")
        im.thumbnail((W, H)); t = Image.new("RGB", (W, H + 30), "white"); t.paste(im, (0, 30))
        ImageDraw.Draw(t).text((4, 2), f"{i} @{(v.get('author') or '')[:16]}", fill="black", font=font)
        tiles.append(t)
    for s in range(0, len(tiles), PER):
        chunk = tiles[s:s + PER]; rows = (len(chunk) + COLS - 1) // COLS
        sheet = Image.new("RGB", (COLS * W, rows * (H + 30)), "white")
        for k, t in enumerate(chunk): sheet.paste(t, ((k % COLS) * W, (k // COLS) * (H + 30)))
        sheet.save(f"sheets/{group}_{s // PER}.jpg", quality=80)
    print(group, len(tiles))
