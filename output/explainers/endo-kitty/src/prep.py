"""Bring the Kittie assets from the shared Assets folder into this template, render-ready.

  python src/prep.py            (only missing files)
  python src/prep.py --force    (everything again)

Source: KITTIE_ASSETS or "G:/Projects/DBT-Mind Tiktok/Cat Explainer Videos/Assets".
  cats    src/cats.json -> assets/cats/<id>.webm (+ _poster.png) or <id>.png
          webm: cropped to the alpha box of the whole clip; mp4: green screen keyed first (key colour
          sampled from the top-left corner, the CapCut watermark corner painted over); gif: alpha kept.
          "audio": that mp4's own sound -> assets/cats/<id>_audio.mp3 when it is not silent.
  bg      Background Images/*.jpg -> assets/bg/<id>.jpg, 1080x1920 cover crop, slightly darkened with
          a soft vignette so captions and cats read on top (the grade is baked in, not CSS).
  sfx     Sounds/*.mp3 -> assets/sfx/<id>.mp3
  ui      the Endumi app screen and Umi -> assets/ui/
Writes src/manifest.json with sizes and durations, so the build never probes files.
"""
import json, os, re, shutil, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.environ.get("KITTIE_ASSETS", "G:/Projects/DBT-Mind Tiktok/Cat Explainer Videos/Assets")
APP_SCREEN = os.path.join(ROOT, "..", "..", "..", "client", "assets", "starter-pack", "app_screen_endo.png")
UMI = "G:/Projects/Endumi/app/assets/umi"
FORCE = "--force" in sys.argv
A = lambda *p: os.path.join(ROOT, "assets", *p)
for d in ("cats", "bg", "sfx", "ui", "fonts"): os.makedirs(A(d), exist_ok=True)
cats = {k: v for k, v in json.load(open(os.path.join(ROOT, "src", "cats.json"), encoding="utf-8")).items() if not k.startswith("_")}
VP9 = ["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "1.6M", "-auto-alt-ref", "0", "-deadline", "realtime", "-cpu-used", "8", "-an"]

def find(name):
    for d, _, files in os.walk(SRC):
        if name in files: return os.path.join(d, name)
    raise SystemExit(f"missing in Assets: {name}")

def ff(*args): subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)
def probe(path, entries):
    return subprocess.run(["ffprobe", "-v", "error", "-show_entries", entries, "-of", "csv=p=0", path], capture_output=True, text=True).stdout.strip()
def duration(path): return float(probe(path, "format=duration") or 0)
def slug(s): return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")

def alpha_crop(src_args):
    log = subprocess.run(["ffmpeg", *src_args, "-vf", "alphaextract,cropdetect=limit=24:round=2:reset=0", "-f", "null", "-"], capture_output=True, text=True).stderr
    found = re.findall(r"crop=(\d+:\d+:\d+:\d+)", log)
    return found[-1] if found else None

manifest = {"cats": {}, "bg": {}, "sfx": {}, "ui": {}}

# ---------- cats ----------
for cid, c in cats.items():
    src = find(c["src"])
    ext = os.path.splitext(src)[1].lower()
    if ext in (".png", ".jpg"):
        out = A("cats", cid + ".png")
        if FORCE or not os.path.exists(out):
            im = Image.open(src).convert("RGBA")
            im.crop(im.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()).save(out)
        w, h = Image.open(out).size
        manifest["cats"][cid] = {"file": f"assets/cats/{cid}.png", "video": False, "w": w, "h": h}
        continue
    out = A("cats", cid + ".webm")
    if FORCE or not os.path.exists(out):
        if ext == ".webm":
            inp = ["-c:v", "libvpx-vp9", "-i", src]
            pre = ""
        elif ext == ".gif":
            inp = ["-i", src]
            pre = "format=rgba,"
        else:  # green screen mp4: key it
            frame = A("cats", f"_{cid}_probe.png")
            ff("-ss", "0.3", "-i", src, "-frames:v", "1", frame)
            r, g, b = Image.open(frame).convert("RGB").getpixel((6, 6))[:3]
            os.remove(frame)
            key = f"0x{r:02x}{g:02x}{b:02x}"
            inp = ["-i", src]
            pre = f"drawbox=x=iw*0.55:y=0:w=iw*0.45:h=ih*0.12:color={key}:t=fill,chromakey={key}:0.17:0.06,despill=type=green,format=yuva420p,"
        keyed = A("cats", f"_{cid}_keyed.webm")
        ff(*inp, "-vf", pre.rstrip(",") or "null", *VP9, keyed)
        crop = alpha_crop(["-c:v", "libvpx-vp9", "-i", keyed])
        ff("-c:v", "libvpx-vp9", "-i", keyed, "-vf", (f"crop={crop}," if crop else "") + "scale='min(720,iw)':-2", *VP9, out)
        os.remove(keyed)
        ff("-c:v", "libvpx-vp9", "-i", out, "-frames:v", "1", A("cats", cid + "_poster.png"))
    w, h = Image.open(A("cats", cid + "_poster.png")).size
    entry = {"file": f"assets/cats/{cid}.webm", "video": True, "w": w, "h": h, "dur": round(duration(out), 3)}
    if c.get("audio") and not c.get("mute"):
        aout = A("cats", cid + "_audio.mp3")
        if FORCE or not os.path.exists(aout):
            vol = subprocess.run(["ffmpeg", "-i", find(c["audio"]), "-af", "volumedetect", "-vn", "-f", "null", "-"], capture_output=True, text=True).stderr
            m = re.search(r"mean_volume: (-?[\d.]+) dB", vol)
            if m and float(m.group(1)) > -45:
                ff("-i", find(c["audio"]), "-vn", "-ac", "1", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "128k", aout)
        if os.path.exists(aout):
            entry["audio"] = f"assets/cats/{cid}_audio.mp3"
            entry["audioDur"] = round(duration(aout), 3)
    manifest["cats"][cid] = entry
    print("cat", cid, entry["w"], entry["h"], "audio" if "audio" in entry else "")

# ---------- backgrounds ----------
for f in sorted(os.listdir(os.path.join(SRC, "Background Images"))):
    if not f.lower().endswith((".jpg", ".jpeg", ".png")): continue
    bid = slug(os.path.splitext(f)[0].replace("aesthetic", "").replace("no people", ""))
    out = A("bg", bid + ".jpg")
    if FORCE or not os.path.exists(out):
        im = Image.open(os.path.join(SRC, "Background Images", f)).convert("RGB")
        k = max(1080 / im.width, 1920 / im.height)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        x, y = (im.width - 1080) // 2, (im.height - 1920) // 2
        im = im.crop((x, y, x + 1080, y + 1920))
        im = Image.eval(im, lambda v: int(v * 0.82))  # darken so white-stroked captions and cats pop
        mask = Image.new("L", (1080, 1920), 0)
        ImageDraw.Draw(mask).ellipse((-260, -200, 1340, 2120), fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(220))
        im = Image.composite(im, Image.eval(im, lambda v: int(v * 0.55)), mask)
        im.save(out, quality=86)
    manifest["bg"][bid] = f"assets/bg/{bid}.jpg"

# ---------- sounds ----------
for f in sorted(os.listdir(os.path.join(SRC, "Sounds"))):
    if not f.lower().endswith(".mp3"): continue
    sid = slug(os.path.splitext(f)[0])
    out = A("sfx", sid + ".mp3")
    if FORCE or not os.path.exists(out): shutil.copyfile(os.path.join(SRC, "Sounds", f), out)
    manifest["sfx"][sid] = round(duration(out), 3)

# ---------- ui ----------
shutil.copyfile(APP_SCREEN, A("ui", "app_screen.png"))
manifest["ui"]["app_screen"] = {"file": "assets/ui/app_screen.png", "w": Image.open(APP_SCREEN).width, "h": Image.open(APP_SCREEN).height}
for f in os.listdir(UMI):
    if f.endswith(".png"):
        shutil.copyfile(os.path.join(UMI, f), A("ui", "umi_" + f))
        im = Image.open(A("ui", "umi_" + f))
        manifest["ui"]["umi_" + f[:-4]] = {"file": f"assets/ui/umi_{f}", "w": im.width, "h": im.height}

# cut-off edges: a cat whose body runs into the clip's edge is docked to that screen edge, not floated
def edges(path):
    al = Image.open(path).convert("RGBA").getchannel("A")
    w, h = al.size
    px = al.load()
    frac = lambda pts: sum(1 for x, y in pts if px[x, y] > 128) / len(pts)
    out = []
    if frac([(x, h - 2) for x in range(w)]) > 0.22: out.append("bottom")
    if frac([(1, y) for y in range(h)]) > 0.22: out.append("left")
    if frac([(w - 2, y) for y in range(h)]) > 0.22: out.append("right")
    return out
for cid, e in manifest["cats"].items():
    e["edges"] = edges(A("cats", cid + ("_poster.png" if e["video"] else ".png")))

# depth: a blurred twin of every background, shown behind UI beats (baked here, never a CSS filter)
manifest["bg_blur"] = {}
for bid, f in manifest["bg"].items():
    out = A("bg", bid + "_blur.jpg")
    if FORCE or not os.path.exists(out):
        Image.eval(Image.open(os.path.join(ROOT, f)).filter(ImageFilter.GaussianBlur(26)), lambda v: int(v * 0.78)).save(out, quality=84)
    manifest["bg_blur"][bid] = f"assets/bg/{bid}_blur.jpg"
# 3D emoji (Microsoft Fluent, MIT) for the emoji pops
os.makedirs(A("ui", "emoji"), exist_ok=True)
EMOJI_SRC = os.path.join(ROOT, "..", "..", "..", "client", "assets", "starter-pack", "objects")
manifest["emoji"] = {}
for e in ["sparkles", "dizzy", "right_anger_bubble", "two_hearts", "heart_with_ribbon", "glowing_star", "hot_beverage", "bed", "low_battery", "battery", "alarm_clock", "spiral_calendar", "memo", "light_bulb", "thought_balloon", "speech_balloon", "party_popper", "crescent_moon", "cloud_with_rain", "teddy_bear", "wilted_flower", "hourglass_not_done", "bathtub", "couch_and_lamp", "socks", "mobile_phone", "cookie", "chocolate_bar", "ice_cream", "t-shirt"]:
    shutil.copyfile(os.path.join(EMOJI_SRC, e + ".png"), A("ui", "emoji", e + ".png"))
    manifest["emoji"][e] = f"assets/ui/emoji/{e}.png"
# plus every extra sticker that src/stickers.py downloaded
for f in sorted(os.listdir(A("ui", "emoji"))):
    if f.endswith(".png"): manifest["emoji"][f[:-4]] = f"assets/ui/emoji/{f}"

json.dump(manifest, open(os.path.join(ROOT, "src", "manifest.json"), "w", encoding="utf-8"), indent=1)
print(f"manifest: {len(manifest['cats'])} cats, {len(manifest['bg'])} backgrounds, {len(manifest['sfx'])} sounds")
