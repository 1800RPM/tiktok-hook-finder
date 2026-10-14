# Builds client/assets/endo-slides/ss_app_overlay.png: a transparent 1080x1920 layer with the
# Endumi phone (from the Play Store screenshot) that the Batch tab lays over the sky photo of an
# Endo slideshow's closing app slide ("App slide at the end"). The slide's own text sits above it.
# The app icon sits centred between the text and the phone, like on a home screen.
# Usage: python server/scripts/make_endo_ss_app_overlay.py [store screenshot] [out.png] [icon.png]
import os, sys
from PIL import Image, ImageDraw, ImageFilter

here = os.path.dirname(os.path.abspath(__file__))
src_path = sys.argv[1] if len(sys.argv) > 1 else 'G:/Projects/Endumi/app/store/play/01-heute.png'
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(here, '..', '..', 'client', 'assets', 'endo-slides', 'ss_app_overlay.png')
icon_path = sys.argv[3] if len(sys.argv) > 3 else 'G:/Projects/Endumi/app/assets/icon.png'

# The phone frame on the 1080x2400 store screenshot, measured from its dark border.
box, radius = (119, 648, 961, 2370), 113
phone = Image.open(src_path).convert('RGBA').crop(box)
mask = Image.new('L', phone.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, phone.width - 1, phone.height - 1), radius=radius, fill=255)
phone.putalpha(mask.filter(ImageFilter.GaussianBlur(1)))

W, H, width = 1080, 1920, 470
phone = phone.resize((width, round(phone.height * width / phone.width)), Image.LANCZOS)
x, y = (W - width) // 2, H - phone.height - 130

layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
# A soft shadow so the phone sits on the photo instead of floating as a cut-out.
shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
shape = Image.new('L', (W, H), 0)
ImageDraw.Draw(shape).rounded_rectangle((x + 6, y + 24, x + width + 6, y + phone.height + 24), radius=round(radius * width / (box[2] - box[0])), fill=110)
shadow.putalpha(shape.filter(ImageFilter.GaussianBlur(28)))
layer = Image.alpha_composite(layer, shadow)
layer.alpha_composite(phone, (x, y))

# App icon: iOS-style rounded square with its own soft shadow.
size = 140
icon = Image.open(icon_path).convert('RGBA').resize((size, size), Image.LANCZOS)
icon_mask = Image.new('L', (size, size), 0)
ImageDraw.Draw(icon_mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=round(size * 0.225), fill=255)
icon.putalpha(icon_mask.filter(ImageFilter.GaussianBlur(0.8)))
ix, iy = (W - size) // 2, y - size - 40
icon_shadow = Image.new('L', (W, H), 0)
ImageDraw.Draw(icon_shadow).rounded_rectangle((ix + 3, iy + 12, ix + size + 3, iy + size + 12), radius=round(size * 0.225), fill=100)
shade = Image.new('RGBA', (W, H), (0, 0, 0, 0))
shade.putalpha(icon_shadow.filter(ImageFilter.GaussianBlur(14)))
layer = Image.alpha_composite(layer, shade)
layer.alpha_composite(icon, (ix, iy))
layer.save(out)
print(out, 'phone', x, y, width, phone.height, 'icon', ix, iy, size)
