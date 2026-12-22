"""Painted squares -> repeating colour + height tiles for src/world/tex.   python3 -I tools/textures.py <folder with source pngs>
Whatever is missing gets a stand-in made from what is there, so that nobody has to wait for a painting."""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
src, out, N = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/world/tex'), 1024
def blur(a, s):  # wraps round
    f = np.fft.fftfreq(a.shape[0])[:, None] ** 2 + np.fft.fftfreq(a.shape[1])[None] ** 2; g = np.exp(-2 * (np.pi * s) ** 2 * f)
    return np.stack([np.real(np.fft.ifft2(np.fft.fft2(a[..., c]) * g)) for c in range(a.shape[2])], -1) if a.ndim == 3 else np.real(np.fft.ifft2(np.fft.fft2(a) * g))
def repeat(a):  # the middle of the picture over a copy moved by half: the copy's edges meet, its cross is under the middle
    n = a.shape[0]; b = np.roll(a, (n // 2, n // 2), (0, 1)); t = np.abs(np.linspace(-1, 1, n)); m = np.maximum(t[:, None], t[None]); rough = blur(a.mean(-1) - b.mean(-1), 3); w = np.clip((0.8 - m) / 0.16 + rough * 1.6, 0, 1) * (m < 0.97); w = w[..., None]; w = w * w * (3 - 2 * w); return a * w + b * (1 - w)
def even(a, s=110, k=0.8): low = blur(a, s); return a - k * (low - low.mean((0, 1)))
def height(a, s=26): l = a.mean(-1); h = l - blur(l, s); h = h / (3.2 * h.std() + 1e-6); return np.clip(0.5 + 0.5 * h, 0, 1)
def save(name, a, h=None):
    h = height(a) if h is None else h; Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).save(f'{out}/{name}.webp', quality=82, method=6); Image.fromarray((h * 255).astype('uint8')).resize((N, N)).save(f'{out}/{name}-h.webp', quality=74, method=6); print(name, 'mean', (a.mean((0, 1)) * 255).round().astype(int), 'seam', round(float(np.abs(a[:, 0] - a[:, -1]).mean() / (np.abs(a[:, 1] - a[:, 0]).mean() + 1e-6)), 2))
def load(p): im = Image.open(p).convert('RGB'); s = min(im.size); return np.asarray(im.crop((0, 0, s, s)).resize((N, N), Image.LANCZOS)).astype('float64') / 255
def grain(sx, sy, seed): return (lambda z: (z - z.mean()) / z.std())(np.real(np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).normal(size=(N, N))) * np.exp(-2 * np.pi ** 2 * ((np.fft.fftfreq(N)[:, None] * sy) ** 2 + (np.fft.fftfreq(N)[None] * sx) ** 2)))))
def tone(g, c, k): return np.clip(np.array(c)[None, None] / 255 * (1 + k * g[..., None]), 0, 1)
got = {f[:-4]: load(os.path.join(src, f)) for f in sorted(os.listdir(src)) if f.endswith('.png') and not f.endswith('-height.png') and not f.startswith('sky')}
for n, a in got.items():
    hp = os.path.join(src, n + '-height.png'); save(n, even(repeat(a)), repeat(load(hp)).mean(-1) if os.path.exists(hp) else None)
def standin(n, f):
    if n not in got: a, h = f(); save(n, a, h)
def of(n, c, k): a = even(repeat(got[n])); l = a.mean(-1); g = (l - l.mean()) / l.std(); return tone(np.clip(g, -3, 3), c, k), height(a)
standin('shorestone', lambda: of('oxblood', (66, 74, 86), 0.2)); standin('skin', lambda: of('brick', (196, 122, 104), 0.07)); standin('berry', lambda: of('brick', (206, 74, 56), 0.09))
def wood(): g = 0.6 * grain(3, 90, 1) + 0.5 * grain(9, 200, 2) + 0.35 * grain(1.2, 30, 3) - 0.5 * np.maximum(0, grain(2, 70, 4) - 1.6); g = np.clip(g, -3, 3); return tone(g, (122, 74, 48), 0.2), np.clip(0.5 + 0.17 * g, 0, 1)
def rope(): g = 0.8 * grain(2, 80, 5) + 0.6 * grain(1, 26, 6); g = np.clip(g, -3, 3); return tone(g, (186, 138, 84), 0.17), np.clip(0.5 + 0.18 * g, 0, 1)
standin('wood', wood); standin('rope', rope)
