"""Download extra 3D stickers from Microsoft's Fluent Emoji set (MIT licence) into assets/ui/emoji/.

  python src/stickers.py

Same 3D family as the existing emoji (client/assets/starter-pack/objects). The list is chosen for
everyday endo moments: clothes, the toilet days, heat and rest, feelings, planning and a few reactions.
prep.py lists every png in assets/ui/emoji, so new stickers are picked up by the next prep run.
"""
import os, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "ui", "emoji")
BASE = "https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/"
# (folder name in the repo, our id); skin-tone emoji live under Default/
STICKERS = [
    ("Jeans", "jeans"), ("Shorts", "shorts"), ("Womans clothes", "womans_clothes"), ("Roll of paper", "roll_of_paper"),
    ("Toilet", "toilet"), ("Adhesive bandage", "adhesive_bandage"), ("Drop of blood", "drop_of_blood"),
    ("Hot springs", "hot_springs"), ("Fire", "fire"), ("Thermometer", "thermometer"), ("Zzz", "zzz"),
    ("Sleeping face", "sleeping_face"), ("Melting face", "melting_face"), ("Face with spiral eyes", "face_with_spiral_eyes"),
    ("Face holding back tears", "face_holding_back_tears"), ("Pleading face", "pleading_face"), ("Exploding head", "exploding_head"),
    ("Smiling face with tear", "smiling_face_with_tear"), ("Face with rolling eyes", "face_with_rolling_eyes"),
    ("Grimacing face", "grimacing_face"), ("Smiling face with hearts", "smiling_face_with_hearts"), ("Relieved face", "relieved_face"),
    ("Thumbs up", "thumbs_up"), ("Raising hands", "raising_hands"), ("Flexed biceps", "flexed_biceps"),
    ("Check mark button", "check_mark_button"), ("Cross mark", "cross_mark"), ("Warning", "warning"),
    ("Red heart", "red_heart"), ("Backpack", "backpack"), ("Handbag", "handbag"), ("Bottle with popping cork", "bottle_with_popping_cork"),
    ("Pizza", "pizza"), ("Microbe", "microbe"), ("Stethoscope", "stethoscope"), ("Clipboard", "clipboard"),
    ("Hourglass done", "hourglass_done"), ("Battery", "battery_full"), ("Speaking head", "speaking_head"),
]

def url(folder, sid, default):
    path = f"{folder}/{'Default/' if default else ''}3D/{sid}_3d{'_default' if default else ''}.png"
    return BASE + urllib.parse.quote(path)

os.makedirs(OUT, exist_ok=True)
for folder, sid in STICKERS:
    out = os.path.join(OUT, sid + ".png")
    if os.path.exists(out): continue
    name = folder.lower().replace(" ", "_")
    for default in (False, True):
        try:
            data = urllib.request.urlopen(url(folder, name, default), timeout=30).read()
            open(out, "wb").write(data)
            print("ok", sid)
            break
        except Exception:
            continue
    else:
        print("missing", sid)
