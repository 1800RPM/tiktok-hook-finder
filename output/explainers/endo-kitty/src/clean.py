"""Remove stray specks (leftover watermarks, keying dust) from the cat clips' alpha.

  python src/clean.py [id ...]     (default: every video cat)

The sticker outline in the composition draws a white edge around every visible pixel, so a faint
watermark letter turns into a white blob. For each clip: sample frames, build the union of the alpha,
keep only connected regions larger than 3% of the biggest one, and multiply the clip's alpha with
that keep-mask (alpha below 40 also goes to 0). Then the clip is re-cropped and the poster rewritten.
Run after prep.py; marks each cleaned clip in src/manifest.json ("clean": true).
"""
import json, os, subprocess, sys, tempfile
from collections import deque
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = lambda *p: os.path.join(ROOT, "assets", *p)
M = json.load(open(os.path.join(ROOT, "src", "manifest.json"), encoding="utf-8"))
VP9 = ["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "1.6M", "-auto-alt-ref", "0", "-deadline", "realtime", "-cpu-used", "8", "-an"]
ids = sys.argv[1:] or [k for k, v in M["cats"].items() if v["video"] and not v.get("clean")]

def ff(*a): subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True)

for cid in ids:
    src = A("cats", cid + ".webm")
    tmp = tempfile.mkdtemp()
    ff("-c:v", "libvpx-vp9", "-i", src, "-vf", "fps=4,alphaextract", os.path.join(tmp, "a%03d.png"))
    frames = sorted(f for f in os.listdir(tmp) if f.startswith("a"))
    union = None
    for f in frames:
        im = Image.open(os.path.join(tmp, f)).convert("L").point(lambda v: 255 if v > 40 else 0)
        union = im if union is None else Image.fromarray(__import__("numpy").maximum(__import__("numpy").array(union), __import__("numpy").array(im)))
    w, h = union.size
    s = 4  # components on a quarter-size grid
    small = union.resize((w // s, h // s), Image.NEAREST)
    sw, sh = small.size
    px = small.load()
    seen = [[False] * sw for _ in range(sh)]
    comps = []
    for y in range(sh):
        for x in range(sw):
            if px[x, y] and not seen[y][x]:
                q, pts = deque([(x, y)]), []
                seen[y][x] = True
                while q:
                    cx, cy = q.popleft(); pts.append((cx, cy))
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < sw and 0 <= ny < sh and px[nx, ny] and not seen[ny][nx]:
                            seen[ny][nx] = True; q.append((nx, ny))
                comps.append(pts)
    if not comps: continue
    big = max(len(c) for c in comps)
    keep = Image.new("L", (sw, sh), 0)
    kp = keep.load()
    for c in comps:
        if len(c) >= big * 0.03:
            for x, y in c: kp[x, y] = 255
    keep = keep.resize((w, h), Image.NEAREST)
    # grow the keep-mask a little so soft edges of the kept regions survive
    from PIL import ImageFilter
    keep = keep.filter(ImageFilter.MaxFilter(9))
    mask = os.path.join(tmp, "keep.png")
    keep.save(mask)
    out = os.path.join(tmp, "clean.webm")
    ff("-c:v", "libvpx-vp9", "-i", src, "-loop", "1", "-i", mask, "-filter_complex",
       "[0:v]format=yuva420p,split[c][a];[a]alphaextract,lut=y='if(lt(val,40),0,val)'[al];[1:v]format=gray[m];[al][m]blend=all_mode=multiply:shortest=1[am];[c][am]alphamerge,format=yuva420p",
       "-shortest", *VP9, out)
    log = subprocess.run(["ffmpeg", "-c:v", "libvpx-vp9", "-i", out, "-vf", "alphaextract,cropdetect=limit=24:round=2:reset=0", "-f", "null", "-"], capture_output=True, text=True).stderr
    crop = [l.split("crop=")[1].split()[0] for l in log.splitlines() if "crop=" in l]
    ff("-c:v", "libvpx-vp9", "-i", out, *(["-vf", f"crop={crop[-1]}"] if crop else []), *VP9, src)
    ff("-c:v", "libvpx-vp9", "-i", src, "-frames:v", "1", A("cats", cid + "_poster.png"))
    pw, ph = Image.open(A("cats", cid + "_poster.png")).size
    M["cats"][cid].update({"w": pw, "h": ph, "clean": True})
    print("clean", cid, len(comps), "regions ->", sum(1 for c in comps if len(c) >= big * 0.03), "kept", (pw, ph))

json.dump(M, open(os.path.join(ROOT, "src", "manifest.json"), "w", encoding="utf-8"), indent=1)
