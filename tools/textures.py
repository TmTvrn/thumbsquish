"""ChatGPT's material library (art/thumbsquish/textures/tiles) -> the few files the game carries, src/journey/materials/textures.   python3 -I tools/textures.py
Colours stay as they are (1024). Heights go to 768: finer than that nobody sees, and the game is one small file. water and foam have no colour: grey."""
import os, shutil
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); src, out = os.path.join(here, '../art/thumbsquish/textures/tiles'), os.path.join(here, '../src/journey/materials/textures'); total = 0
for n in ['brick', 'ochre', 'oxblood', 'moss', 'mass', 'shorestone', 'wood', 'rope', 'skin', 'berry', 'eye', 'copper', 'jelly', 'water', 'foam']:
    d, c = os.path.join(src, n), os.path.join(out, n + '.webp'); col = os.path.join(d, 'color.webp'); hgt = os.path.join(d, 'height.webp' if os.path.exists(os.path.join(d, 'height.webp')) else 'opacity.webp')
    if os.path.exists(col): Image.open(col).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(c, quality=80, method=6)
    else: Image.new('RGB', (64, 64), (128, 128, 128)).save(c)
    Image.open(hgt).convert('L').resize((768, 768), Image.LANCZOS).save(os.path.join(out, n + '-h.webp'), quality=72, method=6); k = os.path.getsize(c) + os.path.getsize(os.path.join(out, n + '-h.webp')); total += k; print(n, k // 1024, 'KB')
for n in ['sky-canyon', 'sky-shore']: im = Image.open(os.path.join(src, n + '.webp')).convert('RGB'); im.save(os.path.join(out, n + '.webp'), quality=74, method=6); k = os.path.getsize(os.path.join(out, n + '.webp')); total += k; print(n, im.size, k // 1024, 'KB')
im = Image.open(os.path.join(src, 'iris/color.webp')); im.convert('RGBA').resize((512, 512), Image.LANCZOS).save(os.path.join(out, 'iris.webp'), quality=84); print('all', total // 1024, 'KB')
