# Cut individual enemies / props out of reference sheets with rembg, keep main component.
import json, sys
import numpy as np, cv2
from PIL import Image
from rembg import remove, new_session
S = {'isnet-anime': new_session('isnet-anime'), 'u2net': new_session('u2net')}
JOBS = json.load(open('parts.json'))
for name, j in JOBS.items():
    if len(sys.argv) > 1 and name not in sys.argv[1:]: continue
    src = Image.open('src/' + j['src']).convert('RGB')
    x0, y0, x1, y1 = j['box']
    pad = 20
    crop = src.crop((x0 - pad, y0 - pad, x1 + pad, y1 + pad))
    # upscale small crops so the segmenter sees detail
    sc = max(1, 640 / max(crop.size))
    big = crop.resize((int(crop.width * sc), int(crop.height * sc)), Image.LANCZOS)
    out = remove(big, session=S[j.get('model', 'isnet-anime')])
    out = out.resize(crop.size, Image.LANCZOS)
    a = np.array(out)
    al = a[:, :, 3]
    # zero alpha outside the box (pad area belongs to neighbours)
    m = np.zeros_like(al); m[pad:-pad, pad:-pad] = 1
    for bx in j.get('erase', []):  # extra rectangles to erase (abs coords)
        ex0, ey0, ex1, ey1 = bx
        m[ey0 - y0 + pad:ey1 - y0 + pad, ex0 - x0 + pad:ex1 - x0 + pad] = 0
    al = al * m
    for dx0, dy0, dx1, dy1, thr in j.get('darkonly', []):
        sub = np.array(out)[dy0 - y0 + pad:dy1 - y0 + pad, dx0 - x0 + pad:dx1 - x0 + pad, :3].astype(int)
        lum = sub.mean(-1)
        reg = al[dy0 - y0 + pad:dy1 - y0 + pad, dx0 - x0 + pad:dx1 - x0 + pad]
        reg[lum > thr] = 0
    # keep components above size threshold
    bw = (al > 100).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(bw, 8)
    if n > 1:
        keep = np.zeros_like(bw)
        big_i = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
        thr = st[big_i, cv2.CC_STAT_AREA] * j.get('keep', 0.08)
        for i in range(1, n):
            if st[i, cv2.CC_STAT_AREA] >= thr: keep[lab == i] = 1
        keep = cv2.dilate(keep, np.ones((5, 5), np.uint8))
        al = (al * keep).astype(np.uint8)
    al[al < j.get("athr", 24)] = 0
    if 'dust' in j:  # remove pale sand-dust in the lower part of the crop
        rgb = a[:, :, :3].astype(np.float32)
        R, G, B = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        mx = rgb.max(-1); mn = rgb.min(-1); sat = (mx - mn) / (mx + 1)
        dusty = (R > 150) & (B / (R + 1) > 0.52) & (sat < 0.42) & (G / (R + 1) > 0.62)
        rows = np.arange(al.shape[0])[:, None] > al.shape[0] * j['dust']
        dm = (dusty & rows).astype(np.uint8)
        dm = cv2.morphologyEx(dm, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        al = (al * (1 - dm)).astype(np.uint8)
        bw = (al > 100).astype(np.uint8)
        n, lab, st, _ = cv2.connectedComponentsWithStats(bw, 8)
        if n > 1:
            bi = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); keep = np.zeros_like(bw)
            for i in range(1, n):
                if st[i, cv2.CC_STAT_AREA] > st[bi, cv2.CC_STAT_AREA] * 0.02: keep[lab == i] = 1
            al = (al * cv2.dilate(keep, np.ones((3, 3), np.uint8))).astype(np.uint8)
    a[:, :, 3] = al
    im = Image.fromarray(a)
    im = im.crop(im.getbbox())
    if j.get('round_front'):  # rounded track end where a neighbouring sprite overlapped
        b = np.array(im).astype(np.float32); H, W = b.shape[:2]; yy, xx = np.mgrid[0:H, 0:W]
        cx, cy, rx, ry = 0.45 * W, 0.60 * H, 0.38 * W, 0.40 * H
        b[..., 3][(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 > 1) & (xx < cx) & (yy > cy)] = 0
        b[..., 3][(yy > 0.86 * H) & (b[..., :3].mean(-1) > 150)] = 0
        im = Image.fromarray(b.astype(np.uint8))
    if j.get('flip'): im = im.transpose(Image.FLIP_LEFT_RIGHT)
    im.save('work/p_' + name + '.png')
    print(name, im.size)
