import glob, os, numpy as np, sys
from PIL import Image, ImageFilter, ImageDraw
from scipy import ndimage
OUT = sys.argv[1]; W, H = 400, 600   # tüm kartlar aynı oran (2:3)
def rounded(w, h, r):
    m = Image.new('L', (w*4, h*4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w*4-1, h*4-1), r*4, fill=255); return m.resize((w, h), Image.LANCZOS)
rep = []
for f in sorted(glob.glob('raw/*.png')):
    nm = os.path.basename(f)[:-4]
    if nm.startswith('arka_'): continue
    im = Image.open(f).convert('RGB'); a = np.asarray(im).astype(int)
    white = (a.min(axis=2) > 200) & ((a.max(axis=2) - a.min(axis=2)) < 40)
    lab, _ = ndimage.label(white); edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    fg = ~np.isin(lab, list(edge))
    fg = ndimage.binary_opening(fg, iterations=2)
    # yalnızca en büyük parça: kartın kendisi (komşu kart şeritleri atılır)
    cl, n = ndimage.label(fg); sizes = ndimage.sum(fg, cl, range(1, n + 1)); keep = cl == (1 + int(np.argmax(sizes)))
    keep = ndimage.binary_fill_holes(keep)
    ys, xs = np.where(keep); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    # kenar şeridi temizliği: kartın gövdesi (sütunların %70'i dolu olan bölge)
    colfill = keep[y0:y1, x0:x1].mean(axis=0); good = np.where(colfill > 0.7)[0]; x0, x1 = x0 + good[0], x0 + good[-1] + 1
    rowfill = keep[y0:y1, x0:x1].mean(axis=1); goodr = np.where(rowfill > 0.7)[0]; y0, y1 = y0 + goodr[0], y0 + goodr[-1] + 1
    c = im.crop((x0, y0, x1, y1)); ratio = c.size[0] / c.size[1]
    c = c.resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2)).convert('RGBA')
    c.putalpha(rounded(W, H, int(W * 0.06)))
    c.save(f'{OUT}/{nm}.webp', 'WEBP', quality=88, method=6); rep.append((nm, round(ratio, 2), x1 - x0, y1 - y0))
for r in rep: print(r)
