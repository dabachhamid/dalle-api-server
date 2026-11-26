# Build animated sprite sheets for the 4 heroes from their reference cut-outs.
# Cut-out rig: upper body + left leg + right leg, each transformed per frame.
import json, math
import numpy as np
from PIL import Image, ImageFilter
OUT = '../assets/sprites/'
TH = 300          # rendered hero height (px) in sheet = 2x of in-game logical height
FW, FH = 330, 345 # frame size
FOOT = 338        # baseline y inside frame
CROTCH = {'raven': (694, 463), 'luna': (776, 608), 'nova': (670, 391), 'titan': (604, 435)}

def layers(im, cy, cx):
    W, H = im.size
    a = np.array(im).astype(np.float32)
    yh = int(cy - 0.05 * H)            # hip line
    ov = int(0.035 * H)                # overlap band
    ys = np.arange(H)[:, None]; xs = np.arange(W)[None, :]
    up = np.clip((yh + ov - ys) / ov, 0, 1) * np.ones((1, W))
    lg = (ys >= yh - 2) * np.ones((1, W))
    L = lg * (xs < cx); R = lg * (xs >= cx)
    def mk(m):
        b = a.copy(); b[..., 3] *= m; return Image.fromarray(b.astype(np.uint8))
    return mk(up), mk(L), mk(R), yh

def dark(im, f):
    b = np.array(im).astype(np.float32); b[..., :3] *= f
    return Image.fromarray(b.astype(np.uint8))

def frame(parts, W, H, cx, yh, aL=0, aR=0, sL=1, sR=1, lift=(0, 0), body_dy=0, lean=0, breathe=0, ground=True, rot=0, back=None):
    up, L, R = parts
    pad = 300
    C = Image.new('RGBA', (W + 2 * pad, H + 2 * pad), (0, 0, 0, 0))
    pl = (cx - 0.07 * W + pad, yh + pad); pr = (cx + 0.07 * W + pad, yh + pad)
    def leg(img, ang, sc, lf, piv):
        c = Image.new('RGBA', C.size, (0, 0, 0, 0)); c.paste(img, (pad, pad))
        if sc != 1:  # squash leg vertically about hip
            hh = int(c.height * sc)
            c2 = c.resize((c.width, hh), Image.BICUBIC)
            top = int(piv[1] - piv[1] * sc)
            c = Image.new('RGBA', C.size, (0, 0, 0, 0)); c.paste(c2, (0, top))
        c = c.rotate(ang, center=piv, resample=Image.BICUBIC)
        return c, lf
    # back leg darker drawn first: whichever leg is behind (right leg when facing right moving back)
    lc, _ = leg(L, aL, sL, lift[0], pl); rc, _ = leg(R, aR, sR, lift[1], pr)
    back_is_left = (aL < aR) if back is None else back == 'L'
    b, f = (lc, rc) if back_is_left else (rc, lc)
    blift, flift = (lift[0], lift[1]) if back_is_left else (lift[1], lift[0])
    C.alpha_composite(dark(b, 0.82), (0, -int(blift)))
    C.alpha_composite(f, (0, -int(flift)))
    u = Image.new('RGBA', C.size, (0, 0, 0, 0)); u.paste(up, (pad, pad))
    if breathe:
        hh = int(u.height * (1 + breathe)); u2 = u.resize((u.width, hh), Image.BICUBIC)
        u = Image.new('RGBA', C.size, (0, 0, 0, 0)); u.paste(u2, (0, int((yh + pad) * (1 - (1 + breathe)))))
    if lean: u = u.rotate(-lean, center=(cx + pad, yh + pad), resample=Image.BICUBIC)
    C.alpha_composite(u, (0, int(body_dy)))
    if rot: C = C.rotate(rot, center=(cx + pad, H + pad), resample=Image.BICUBIC)
    bb = C.getbbox()
    s = TH / H
    small = C.resize((int(C.width * s), int(C.height * s)), Image.LANCZOS)
    out = Image.new('RGBA', (FW, FH), (0, 0, 0, 0))
    # horizontally anchor on hip x, vertically on lowest pixel (ground) or fixed hip
    ox = FW / 2 - (cx + pad) * s
    oy = (FOOT - bb[3] * s) if ground else (FOOT - (H + pad) * s)
    out.alpha_composite(small, (int(round(ox)), int(round(oy))) if ox >= 0 and oy >= 0 else (0, 0)) if ox >= 0 and oy >= 0 else out.paste(small, (int(round(ox)), int(round(oy))), small)
    return out

meta = {}
for n, (cy, cx) in CROTCH.items():
    im = Image.open(f'work/h_{n}.png')
    W, H = im.size
    up, L, R, yh = layers(im, cy, cx)
    P = (up, L, R)
    anims = {}
    def splay(Lim, piv):
        al = np.array(Lim)[..., 3] > 100
        ys, xs = np.nonzero(al); y0 = np.percentile(ys, 90)
        sel = ys >= y0; fx, fy = xs[sel].mean(), ys[sel].mean()
        return math.degrees(math.atan2(fx - piv[0], fy - piv[1]))  # + = foot forward
    tL = splay(L, (cx - 0.07 * W, yh)); tR = splay(R, (cx + 0.07 * W, yh))
    print(n, 'splay', round(tL), round(tR))
    def add(name, frames): anims[name] = frames
    F = []
    add('idle', [frame(P, W, H, cx, yh, breathe=0.012 * math.sin(i / 6 * 2 * math.pi), body_dy=3 * math.sin(i / 6 * 2 * math.pi)) for i in range(6)])
    run = []
    for i in range(10):
        t = i / 10 * 2 * math.pi
        a = 26 * math.sin(t)
        run.append(frame(P, W, H, cx, yh, aL=a - tL, aR=-a - tR, lift=(max(0, 40 * math.cos(t)), max(0, -40 * math.cos(t))),
                         lean=6, body_dy=-14 * abs(math.cos(t)), back='R' if math.sin(t) > 0 else 'L'))
    add('run', run)
    add('jump', [frame(P, W, H, cx, yh, aL=18, aR=-28, sL=0.82, sR=0.86, lift=(60, 20), lean=4, ground=False),
                 frame(P, W, H, cx, yh, aL=-8, aR=12, sL=0.95, sR=0.92, lean=-3, ground=False)])
    cr = []
    for i in range(6):
        t = i / 6 * 2 * math.pi
        a = 12 * math.sin(t)
        cr.append(frame(P, W, H, cx, yh, aL=-14 + a, aR=14 - a, sL=0.6, sR=0.6, lean=10, body_dy=(H - yh) * 0.36 + 6 * abs(math.cos(t))))
    add('crouch', cr)
    add('hurt', [frame(P, W, H, cx, yh, aL=10, aR=-6, lean=-12, rot=8)])
    add('win', [frame(P, W, H, cx, yh)])
    # pack
    allf = [(k, f) for k, v in anims.items() for f in v]
    cols = 6; rows = math.ceil(len(allf) / cols)
    sheet = Image.new('RGBA', (cols * FW, rows * FH), (0, 0, 0, 0))
    m = {'fw': FW, 'fh': FH, 'foot': FOOT, 'cols': cols, 'anims': {}}
    for i, (k, f) in enumerate(allf):
        sheet.paste(f, ((i % cols) * FW, (i // cols) * FH))
        m['anims'].setdefault(k, []).append(i)
    sheet.save(OUT + f'hero_{n}.webp', quality=88, method=6)
    sheet.save(f'work/sheet_{n}.png')
    meta[n] = m
    print(n, sheet.size)
json.dump(meta, open('work/hero_meta.json', 'w'))
