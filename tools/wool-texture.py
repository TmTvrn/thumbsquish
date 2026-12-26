"""The wool of the felt country, grown by code: short curved locks that lie over one another like fleece, their roots dark, their ends light, all of them hanging one way (toward the top of the picture, which is down in the world).
   (needs numpy, pillow)   python3 -I tools/wool-texture.py     writes src/journey/materials/textures/felt.webp (1024) and felt-h.webp (768). Both tile."""
import os
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '../src/journey/materials/textures')
N = 1024; rng = np.random.default_rng(5); H = np.full((N, N), .16)
def lock(x0, y0, long, wide, lean, curl, tone, hairs):
    """One lock from its root at x0, y0. It is drawn into H: a shadow round it, then itself, round across, with finer hairs along it."""
    far = int(abs(lean) + abs(curl) + wide * 3 + 4); ys = np.arange(-4, int(long) + 5); xs = np.arange(-far, far + 1); y, x = np.meshgrid(ys, xs, indexing='ij')
    t = np.clip(y / long, 0, 1); mid = lean * t + curl * np.sin(np.pi * t) * t; w = wide * np.clip(np.minimum(t * 5 + .25, 1), 0, 1) * (1 - t ** 2.6) + .5
    u = (x - mid) / w; end = np.clip(np.minimum(y + 1, long + 1 - y), 0, 1); iy, ix = (N - 1 - (int(y0) + y)) % N, (int(x0) + x) % N; old = H[iy, ix]
    shade = np.clip(1.9 - np.abs(u + .25), 0, 1) * .42 * end * np.minimum(1, t * 4); old = old * (1 - shade)
    fine = .5 + .5 * np.cos(u * hairs + 5 * np.sin(t * 4 + tone * 40)); h = tone * (.46 + .54 * np.sqrt(t)) * (.62 + .38 * np.sqrt(np.clip(1 - u * u, 0, 1))) * (.84 + .16 * fine)
    a = np.clip((1 - np.abs(u)) * w, 0, 1) * end * np.minimum(1, t * 6 + .1); H[iy, ix] = old * (1 - a) + h * a
for n, long, wide in ((1500, 330, 17), (3000, 250, 11), (3400, 190, 6.5), (2600, 160, 3)):
    for _ in range(n):
        l = long * (.6 + .7 * rng.random()); lock(*rng.random(2) * N, l, wide * (.6 + .8 * rng.random()), rng.normal() * .2 * l, rng.normal() * .22 * l, .58 + .42 * rng.random(), 3 + 7 * rng.random())
p, q = np.percentile(H, [1, 99.5]); H = np.clip((H - p) / (q - p), 0, 1)
STOPS = [(0, '#9a8570'), (.35, '#cdb99e'), (.7, '#ecdcc4'), (1, '#fdf5e6')]; hexc = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
c = np.stack([np.interp(H, [s[0] for s in STOPS], [hexc(s[1])[k] for s in STOPS]) for k in range(3)], -1)
Image.fromarray((c + .5).astype('uint8')).save(os.path.join(out, 'felt.webp'), quality=80, method=6)
Image.fromarray(((.12 + .76 * H) * 255 + .5).astype('uint8')).resize((768, 768), Image.LANCZOS).save(os.path.join(out, 'felt-h.webp'), quality=78, method=6)
