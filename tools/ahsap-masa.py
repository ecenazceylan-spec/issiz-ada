# Lobi için gerçekçi ahşap masa dokusu üretir: python3 tools/ahsap-masa.py public/assets/masa.jpg
import sys, numpy as np
from PIL import Image, ImageFilter
W, H = 1920, 1200
rng = np.random.default_rng(7)
def noise(w, h, scale, oct=5):
    out = np.zeros((h, w)); amp = 1; tot = 0
    for o in range(oct):
        sw, sh = max(2, int(w / scale * 2**o)), max(2, int(h / scale * 2**o))
        g = rng.random((sh, sw))
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        out += np.asarray(im, float) / 255 * amp; tot += amp; amp *= .5
    return out / tot
y, x = np.mgrid[0:H, 0:W].astype(float)
plank_h = 150
img = np.zeros((H, W, 3))
n_big = noise(W, H, 900, 3)
n_fine = noise(W, H, 60, 4)
for i in range(H // plank_h + 1):
    y0 = i * plank_h; y1 = min(H, y0 + plank_h)
    if y0 >= H: break
    sl = slice(y0, y1)
    yy = y[sl] - y0; xx = x[sl]
    off = rng.random() * 1000
    # damar: uzun yönde akan sinüs, gürültüyle bükülmüş
    warp = n_big[sl] * 60 + n_fine[sl] * 6
    ph = y1 - y0
    # boyuna lifler: x yönünde uzun, y yönünde ince gürültü
    def streak(sx, sy):
        g = rng.random((max(2, ph // sy), max(2, W // sx)))
        return np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((W, ph), Image.BICUBIC), float) / 255
    fib = streak(220, 2) * .5 + streak(500, 5) * .3 + streak(90, 1) * .2
    rings = np.sin((yy + warp * 1.6 + off) * (0.05 + rng.random() * .05))
    grain = 0.55 * (0.5 + 0.5 * rings) ** 4 + 0.75 * (fib - .5) + .35
    # budak
    for _ in range(rng.integers(0, 3)):
        kx, ky = rng.random() * W, rng.random() * plank_h
        d = np.sqrt(((xx - kx) / 2.6) ** 2 + (yy - ky) ** 2)
        grain += np.exp(-d / 9) * .9 + 0.25 * np.sin(d * .9) * np.exp(-d / 30)
    tone = 0.82 + rng.random() * .3
    base = np.array([96, 56, 28]) * tone
    dark = np.array([46, 24, 10]) * tone
    t = np.clip(grain * .55 + n_fine[sl] * .35 + n_big[sl] * .2, 0, 1)[..., None]
    col = base * (1 - t) + dark * t
    # tahta kenarları: arada koyu boşluk, kenarda hafif aşınma
    edge = np.minimum(yy, (y1 - y0 - 1) - yy)
    col *= (0.35 + 0.65 * np.clip(edge / 4, 0, 1))[..., None]
    col *= (1 + 0.06 * np.exp(-edge / 6))[..., None]
    img[sl] = col
# çiviler / perçinler
nails = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
arr = np.asarray(nails, float)
for i in range(1, H // plank_h + 1):
    for xn in range(120, W, 520):
        cy = i * plank_h - plank_h // 2
        d = np.sqrt((x - xn - (i % 2) * 260) ** 2 + (y - cy) ** 2)
        m = np.exp(-(d / 5) ** 2)[..., None]
        arr = arr * (1 - m * .8) + np.array([30, 22, 16]) * m * .8
        hl = np.exp(-(((x - xn - (i % 2) * 260 + 1.5) ** 2 + (y - cy + 1.5) ** 2) / 3))[..., None]
        arr += hl * 40
# mum ışığı ve vinyet
cx, cy = W * .42, H * .45
d = np.sqrt(((x - cx) / W) ** 2 + ((y - cy) / H) ** 2)
light = np.clip(1.35 - d * 1.9, 0.18, 1.35)[..., None]
warm = np.array([1.08, 0.98, 0.84])
arr = arr * light * warm
# cila parlaması
arr += (np.exp(-(((x - W * .62) / (W * .25)) ** 2 + ((y - H * .3) / (H * .18)) ** 2)) * 22)[..., None]
out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.6))
out.save(sys.argv[1], quality=84, optimize=True, progressive=True)
print('yazıldı', sys.argv[1])
