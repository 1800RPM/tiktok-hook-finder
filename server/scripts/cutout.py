"""Cut a person out of a photo for the starter-pack stickers.

Usage: python -I cutout.py <input image> <output png>

A PNG that already has a transparent background is only trimmed; anything else goes through
rembg (u2net, already downloaded to ~/.u2net). The result is cropped to the person and kept
under 1400 px high, which is plenty for a sticker about 700 px high on a 1080x1920 slide.
"""
import sys
from PIL import Image, ImageOps

src, dst = sys.argv[1], sys.argv[2]
im = ImageOps.exif_transpose(Image.open(src)).convert('RGBA')
alpha = im.getchannel('A')
transparent = sum(alpha.histogram()[:250]) / (im.width * im.height)
if transparent < 0.05:
    from rembg import new_session, remove
    im = remove(im, session=new_session('u2net'))
    # Soft fringes read as a halo once the white sticker border goes around them.
    im.putalpha(im.getchannel('A').point(lambda v: 0 if v < 40 else (255 if v > 200 else v)))
box = im.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
if not box:
    sys.exit('No person found in the photo.')
im = im.crop(box)
if im.height > 1400:
    im = im.resize((round(im.width * 1400 / im.height), 1400), Image.LANCZOS)
im.save(dst, optimize=True)
print(f'{im.width}x{im.height}')
