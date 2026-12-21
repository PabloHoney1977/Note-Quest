"""Writes Note Garden's Android launcher icons from the two layers in assets/android/.

The layers are drawn on Android's full 108dp adaptive-icon canvas: the launcher masks
them to its own shape and shows only the middle two-thirds, so the character sits in
that middle area and the sky and grass run to the edges. (@capacitor/assets shrinks
the layers a second time, which left the character tiny — hence this script.)

Run from the repo root after changing the artwork:  python3 scripts/android-icons.py
Needs Pillow. Re-render the layers first with scripts/android-icon-layers.cjs.
"""
from PIL import Image, ImageDraw

RES = 'android/app/src/main/res'
fg = Image.open('assets/android/icon-foreground.png').convert('RGBA')
bg = Image.open('assets/android/icon-background.png').convert('RGBA')
# The part of the 108dp canvas a launcher actually shows (72dp in the middle).
visible = Image.alpha_composite(bg, fg).crop((171, 171, 853, 853))

for dpi, scale in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
    d = f'{RES}/mipmap-{dpi}'
    layer = round(108 * scale)
    fg.resize((layer, layer), Image.LANCZOS).save(f'{d}/ic_launcher_foreground.png')
    bg.convert('RGB').resize((layer, layer), Image.LANCZOS).save(f'{d}/ic_launcher_background.png')
    # Older Android (before 8) shows these as they are, with no mask.
    n = round(48 * scale)
    pic = visible.resize((n, n), Image.LANCZOS)
    for name, shape in (('ic_launcher', 'square'), ('ic_launcher_round', 'circle')):
        m = Image.new('L', (n, n), 0)
        dr = ImageDraw.Draw(m)
        if shape == 'circle':
            dr.ellipse((0, 0, n - 1, n - 1), fill=255)
        else:
            dr.rounded_rectangle((0, 0, n - 1, n - 1), radius=round(n * 0.18), fill=255)
        out = Image.new('RGBA', (n, n), (0, 0, 0, 0))
        out.paste(pic, (0, 0), m)
        out.save(f'{d}/{name}.png')

ADAPTIVE = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
'''
for name in ('ic_launcher', 'ic_launcher_round'):
    open(f'{RES}/mipmap-anydpi-v26/{name}.xml', 'w').write(ADAPTIVE)
print('Android icons written.')

# Launch screen for Android 11 and older: the round icon on the app's lavender. (Android 12 and
# later draw their own launch screen from the launcher icon, on windowSplashScreenBackground.)
import glob
LAVENDER = (0xF3, 0xF0, 0xFF, 255)
for path in glob.glob(f'{RES}/drawable*/splash.png'):
    w, h = Image.open(path).size
    n = round(min(w, h) * 0.32)
    pic = visible.resize((n, n), Image.LANCZOS)
    m = Image.new('L', (n, n), 0)
    ImageDraw.Draw(m).ellipse((0, 0, n - 1, n - 1), fill=255)
    out = Image.new('RGBA', (w, h), LAVENDER)
    out.paste(pic, ((w - n) // 2, (h - n) // 2), m)
    out.convert('RGB').save(path)
print('Splash screens written.')
