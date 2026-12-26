"""Materials for the later levels, grown by code: bark, felt, salt, pearl (colour 1024, height 768, all tile) and the three skies (3:1, their sides meet).
   (needs numpy, scipy, pillow)   python3 -I tools/grown-textures.py     writes src/journey/materials/textures. Colours follow art/thumbsquish/look-1/L2, L3 and L6."""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '../src/journey/materials/textures')
N = 1024; rng = np.random.default_rng(11)
blur = lambda a, s: nd.gaussian_filter(a, s, mode='wrap')
def norm(a, lo=1, hi=99):
    p, q = np.percentile(a, [lo, hi]); return np.clip((a - p) / (q - p + 1e-9), 0, 1)
def fbm(beta=2.0, sx=1.0, sy=1.0, n=N, m=None):
    """Tiling cloud noise; sx, sy > 1 stretch it that way."""
    m = m or n; fy, fx = np.fft.fftfreq(n)[:, None] * n, np.fft.fftfreq(m)[None, :] * m
    f = np.sqrt((fx * sx) ** 2 + (fy * sy) ** 2); f[0, 0] = 1; s = f ** (-beta / 2 - .5); s[0, 0] = 0
    return norm(np.real(np.fft.ifft2(np.fft.fft2(rng.normal(size=(n, m))) * s)), .5, 99.5)
def look(a, dx, dy):
    y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]]; return nd.map_coordinates(a, [y + dy, x + dx], order=1, mode='wrap')
def cells(k, wx=0, wy=0, stretch=1):
    """Distance to the nearest and the next of k points, tiling, and which point it was."""
    from scipy.spatial import cKDTree
    p = rng.random((k, 2)) * [N, N * stretch]; q = np.concatenate([p + [i * N, j * N * stretch] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    y, x = np.mgrid[0:N, 0:N]; d, i = cKDTree(q).query(np.stack([(x + wx).ravel(), (y + wy).ravel() * stretch], 1), k=2)
    return d[:, 0].reshape(N, N), d[:, 1].reshape(N, N), (i[:, 0] % k).reshape(N, N)
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
def ramp(t, stops):
    t = np.clip(t, 0, 1); xs = [s[0] for s in stops]; cs = np.array([hexc(s[1]) for s in stops]); return np.stack([np.interp(t, xs, cs[:, k]) for k in range(3)], -1)
def save(name, col, h):
    Image.fromarray((np.clip(col, 0, 1) * 255 + .5).astype('uint8')).save(os.path.join(out, name + '.webp'), quality=80, method=6)
    Image.fromarray((np.clip(h, 0, 1) * 255 + .5).astype('uint8')).resize((768, 768), Image.LANCZOS).save(os.path.join(out, name + '-h.webp'), quality=72, method=6)
    print(name, sum(os.path.getsize(os.path.join(out, name + e)) for e in ('.webp', '-h.webp')) // 1024, 'KB')

def strokes(count, long, wide, angle, bend, wild=1, sub=2):
    """Many thin curved threads laid over one another, tiling. Returns the height, and for each point the number of the thread on top."""
    import math
    M = N * sub; h = np.zeros((M, M), 'f4'); who = np.zeros((M, M), 'i4')
    for n in range(count):
        L = long * sub * (.6 + .8 * rng.random()); a = angle + bend * rng.normal(); steps = int(L); c = wild * rng.normal() * .9 / L
        t = np.arange(steps); th = a + c * t + wild * .25 * np.sin(t / L * 6.28 * rng.random() + 6 * rng.random())
        x = rng.random() * M + np.cumsum(np.cos(th)); y = rng.random() * M + np.cumsum(np.sin(th)); w = wide * sub * (.7 + .6 * rng.random()); base = n / count
        r = int(math.ceil(w)); nx, ny = -np.sin(th), np.cos(th)
        for o in np.arange(-r, r + .5, .7):
            if abs(o) > w: continue
            v = base * .55 + .45 * math.sqrt(1 - (o / w) ** 2) * np.minimum(1, np.minimum(t, steps - t) / (w * 6 + 1)); xi = (x + nx * o).astype(int) % M; yi = (y + ny * o).astype(int) % M
            m = v > h[yi, xi]; h[yi[m], xi[m]] = v[m]; who[yi[m], xi[m]] = n
    small = h.reshape(N, sub, N, sub).mean((1, 3)); return small, who[::sub, ::sub]

def felt():
    a, ia = strokes(5200, 150, 1.15, .15, .75); b, ib = strokes(1500, 240, .8, .1, .5); lumps = fbm(2.6)
    h = norm(.5 * a + .28 * norm(b) + .5 * lumps + .15 * blur(rng.random((N, N)), 1)); tone = rng.random(5200)[ia % 5200]
    c = ramp(.25 + .5 * norm(a) + .22 * (tone - .5) + .15 * (lumps - .5), [(0, '#a89684'), (.35, '#d8c6ae'), (.7, '#efe2cd'), (1, '#fdf6e8')]); save('felt', c, .15 + .7 * h)
def bark():
    # long strands that run along x, laid over one another and wound together, with dark clefts between the thick ones
    a, ia = strokes(1900, 420, 2.2, 0, .035, .2); b, ib = strokes(210, 760, 14, 0, .05, .35); wy = (fbm(3.0) - .5) * 110
    a, b, tone = look(a, 0, wy), look(b, 0, wy), look(rng.random(230)[ib % 230], 0, wy); hair = look(fbm(.9, 1, .03), 0, wy); cleft = norm(b - blur(b, 9), 3, 60)
    h = norm(.42 * norm(b) + .22 * norm(a) + .3 * hair) * (.35 + .65 * cleft)
    c = ramp(h * .82 + .3 * (tone - .5) + .1, [(0, '#1c0f14'), (.28, '#43222c'), (.55, '#6b3d48'), (.8, '#8d6060'), (1, '#b39083')]); save('bark', c, .1 + .8 * h)
def salt():
    ripple = fbm(1.9, 1, .5); d1, d2, i = cells(5200); grain = np.clip(1 - d1 / 11, 0, 1) * (.5 + .5 * rng.random(5200)[i]); e1, e2, _ = cells(26000); fine = np.clip(1 - e1 / 5, 0, 1)
    f1, f2, _ = cells(46, (fbm(2.2) - .5) * 70, (fbm(2.2) - .5) * 70); crust = np.clip((f2 - f1) / 7, 0, 1)
    h = norm(.34 * ripple + .3 * grain + .2 * fine) * (.55 + .45 * crust)
    c = ramp(h + .1 * (fbm(2.4) - .5), [(0, '#b98f7c'), (.25, '#d6b09b'), (.55, '#ecd6c6'), (.85, '#f8ede4'), (1, '#ffffff')]); save('salt', c, .12 + .76 * h)
def pearl():
    y, x = np.mgrid[0:N, 0:N]; w = (fbm(3.4) - .5) * 190; v = (y + w) / N
    grow = .5 + .5 * np.sin(2 * np.pi * 26 * v + 1.5 * fbm(2.6)); hairline = .5 + .5 * np.sin(2 * np.pi * 118 * v); steps = (v * 13) % 1; h = norm(.4 * fbm(3.2) + .2 * grow + .07 * hairline + .28 * steps ** 3)
    hue = (.55 * fbm(3) + .9 * (v % 1) * 3 + .25 * grow) % 1
    c = ramp(np.abs(hue * 2 - 1), [(0, '#f6d9cf'), (.35, '#f3ece2'), (.6, '#d3e2dd'), (.8, '#c9cfe0'), (1, '#f1cfc3')]) * (.86 + .14 * h[..., None]); save('pearl', c, .2 + .6 * h)

def sky(name, stops, lit, shade, cover, where, long=.32, seed=0):
    """`where`: how thick the clouds are from the top (0) to the horizon (1)."""
    H, W = 512, 1536; t = np.linspace(0, 1, H)[:, None] * np.ones((1, W)); f = fbm(1.75, 1, long, H, W); g = fbm(2.6, 1, long, H, W); f = norm(.7 * f + .3 * g)
    c = ramp(t, stops); thick = np.interp(t, *zip(*where)); d = np.clip((f - (1 - cover * thick)) / .34, 0, 1); d = d * d * (3 - 2 * d)
    over = nd.shift(nd.gaussian_filter(d, (8, 14), mode=('nearest', 'wrap')), (9, 0), order=1, mode='nearest'); light = np.clip(1.15 - over, 0, 1)[..., None]
    c = c * (1 - .82 * d[..., None]) + (hexc(lit) * light + hexc(shade) * (1 - light)) * .82 * d[..., None]; c += rng.normal(size=(H, W, 1)) * .004
    p = os.path.join(out, name + '.webp'); Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype('uint8')).save(p, quality=82, method=6); print(name, os.path.getsize(p) // 1024, 'KB')
def clouds(W=2048,H=1024,seed=5):
    """The sky of the felt country as numbers, coloured in the shader (felt/sky.ts), so that every place has its own hour: red how much light a cloud gets, green how thick it is, blue thin high wisps. Left and right edges meet."""
    r=np.random.default_rng(seed)
    y,x=np.mgrid[0:H,0:W]; up=1-y/H
    # heaps: each a flat foot and many round heads, big ones low in the middle, small ones higher; one in front of the other, the nearest last
    light=np.zeros((H,W)); cover=np.zeros((H,W))
    fx=np.fft.fftfreq(W)*W; fy=np.fft.fftfreq(H)*W
    q=np.hypot(*np.meshgrid(fx,fy)); q[0,0]=1
    def noise(b,lo=0):
        n=np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((H,W)))*np.where(q<lo,0,q**-b))); return n/n.std()
    wx,wy=noise(1.9,6)*7,noise(1.9,6)*7
    fine=noise(1.7,20)
    def soft(a,s):
        g=np.exp(-(q/W*s*2*np.pi)**2/2); return np.real(np.fft.ifft2(np.fft.fft2(a)*g))
    banks=[]
    for i in range(30):
        far=r.random(); base=.12+.62*far**.9
        banks.append((base,r.random()*W,(.05+.17*r.random()**1.5)*(1.15-.5*far)))
    for base,cx,wide in sorted(banks,key=lambda b:-b[0]):
        d=np.full((H,W),-99.); hi=np.zeros((H,W)); R=wide*W
        for k in range(26):
            t=(r.random()+r.random()+r.random())/1.5-1
            rad=R*(.13+.2*r.random())*(1.12-abs(t)**1.5)
            px=cx+t*R; py=(1-base)*H-rad*.5-R*.42*r.random()*(1-t*t)
            dx=(x+wx-px+W/2)%W-W/2; dy=(y+wy-py)
            dd=rad-np.hypot(dx,dy*1.12)
            l=.5+.5*np.clip((-dx*.62-dy*.72)/rad,-1,1)
            m=dd>d; hi=np.where(m,l,hi); d=np.maximum(d,dd)
        foot=np.clip(((1-base)*H-y+6*fine)/(R*.22),0,1)
        c=np.clip((d+4*fine)/(10+R*.05),0,1); c=c*c*(3-2*c)*foot**.7
        hi=soft(hi,5)*.6+soft(hi,16)*.4
        tall=np.clip(((1-base)*H-y)/(R*.8),0,1)
        L=np.clip(.12+.62*hi*(.35+.65*tall)+.28*tall+.05*fine,0,1)
        light=light*(1-c)+L*c; cover=cover*(1-c)+c
    s=np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((H,W)))*np.hypot(np.meshgrid(fx,fy)[0]*1.0,np.meshgrid(fx,fy)[1]*.28+1e-9).clip(1)**-1.9)); s/=s.std()
    wisp=np.clip(.35*s+.1,0,1)
    a=np.stack([soft(light,1),soft(cover,1),wisp],-1)
    return Image.fromarray((np.clip(a,0,1)*255).astype('uint8'))
if __name__ == '__main__':
    felt(); bark(); salt(); pearl()
    sky('sky-wax', [(0, '#b9a48f'), (.4, '#d9bf9f'), (.72, '#efd3a8'), (1, '#f6d7a2')], '#fbe6c4', '#bf9f8a', .55, [(0, .5), (.5, .9), (.8, .6), (1, .1)], .22)
    clouds().save(os.path.join(out, 'sky-felt.webp'), quality=88, method=6)
    sky('sky-salt', [(0, '#1f6a73'), (.4, '#4f9097'), (.72, '#a8b9b3'), (1, '#f0b9a2')], '#f6cdbd', '#7fa0a2', .6, [(0, .45), (.5, .8), (.85, .9), (1, .2)], .16)
