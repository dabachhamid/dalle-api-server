# Builds skeletal cut-out rigs for the heroes: partitions the reference art into bone parts
# (nearest-bone assignment), adds joint caps, exports one atlas per hero + rig metadata.
import json, math, sys, numpy as np, cv2
from PIL import Image
S = 0.36  # default stored texture scale relative to reference (per-rig 'S' overrides)
BONES = [  # name, parent, pivot joint, end joint, assignment weight
    ('torso', None, 'hip', 'neck', 2.3), ('head', 'torso', 'neck', 'top', 1.7),
    ('uarmG', 'torso', 'shG', 'elG', 1.0), ('farmG', 'uarmG', 'elG', 'wrG', 1.0),
    ('uarmS', 'torso', 'shS', 'elS', 1.0), ('farmS', 'uarmS', 'elS', 'wrS', 1.0),
    ('thighL', None, 'hipL', 'kneeL', 1.35), ('shinL', 'thighL', 'kneeL', 'ankleL', 1.25), ('footL', 'shinL', 'ankleL', 'toeL', 1.1),
    ('thighR', None, 'hipR', 'kneeR', 1.35), ('shinR', 'thighR', 'kneeR', 'ankleR', 1.25), ('footR', 'shinR', 'ankleR', 'toeR', 1.1),
]
CAP = {'head': 0.9, 'uarmG': 0.7, 'farmG': 0.6, 'uarmS': 0.7, 'farmS': 0.6, 'thighL': 0.9, 'shinL': 0.75, 'footL': 0.7,
       'thighR': 0.9, 'shinR': 0.75, 'footR': 0.7, 'scarf': 0.5}

def segdist(P, a, b):
    a = np.array(a, np.float32); b = np.array(b, np.float32); ab = b - a
    t = np.clip(((P - a) @ ab) / max(1e-6, ab @ ab), 0, 1)
    q = a + t[..., None] * ab
    return np.linalg.norm(P - q, axis=-1)

def defringe(im):
    # removes light/background-coloured halos: semi-transparent edge pixels take the colour of the
    # nearest solid pixel, and the alpha edge is pulled in by ~1px
    a = im[..., 3].astype(np.float32)
    solid = (a > 230).astype(np.uint8)
    rgb = im[..., :3].astype(np.float32)
    k = np.ones((3, 3), np.uint8)
    acc = rgb * solid[..., None]; wsum = solid.astype(np.float32)
    for _ in range(3):
        acc = cv2.dilate(acc, k); wsum = cv2.dilate(wsum, k)
    fill = acc / np.maximum(wsum, 1e-3)[..., None]
    edge = (a <= 230) & (wsum > 0)
    rgb[edge] = fill[edge]
    a = cv2.erode(a, k, iterations=1) * 0.6 + a * 0.4
    out = np.dstack([np.clip(rgb, 0, 255), a]).astype(np.uint8)
    return out

def build(name, preview=False):
    R = json.load(open(f'rigs/{name}.json'))
    BON = [tuple(b) for b in R['bones']] if 'bones' in R else BONES
    enemy = 'bones' in R
    im = np.array(Image.open('src/' + R['src']).convert('RGBA'))
    im = defringe(im)
    H, W = im.shape[:2]; J = {k: np.array(v, np.float32) for k, v in R['j'].items()}
    yy, xx = np.mgrid[0:H, 0:W]; P = np.stack([xx, yy], -1).astype(np.float32)
    names = [b[0] for b in BON] + (['scarf'] if 'scarf' in R else [])
    D = []
    for (n, par, a, b, w) in BON:
        segs = [(J[a], J[b])]
        if n == 'farmG': segs += [(J['wrG'], J['muz']), (J['wrG'], J['rear'])]
        if n == 'farmS': segs += [(J['wrS'], J['tipS'])]
        if n == 'torso': segs += [tuple(map(np.array, s)) for s in R.get('torsoX', [])]
        if n == 'head': segs += [tuple(map(np.array, s)) for s in R.get('headX', [])]
        if n.startswith('foot'):  # heel
            segs += [(J[a], J[a] + np.array([0, 150]))]
        d = np.min([segdist(P, s0, s1) for s0, s1 in segs], axis=0) / w
        D.append(d)
    if 'scarf' in R:
        D.append(np.min([segdist(P, np.array(s0), np.array(s1)) for s0, s1 in R['scarf']['seg']], axis=0) / 1.2)
    D = np.stack(D)
    # legs can't own pixels above the hip line; upper body can't own pixels far below it
    hipy = J['hip'][1]
    for i, n in enumerate(names):
        if n.startswith(('thigh', 'shin', 'foot')): D[i][yy < R.get('hipCut', hipy - 20)] = 1e9
        if n in ('head', 'scarf') and not enemy: D[i][yy > J['neck'][1] + 120] = 1e9
    L = np.argmin(D, 0)
    for poly_lab, pts in R.get('override', []):  # hand-drawn regions win over nearest-bone assignment
        m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.array(pts, np.int32)], 1)
        L[m > 0] = names.index(poly_lab)
    alpha = im[..., 3]
    if R.get('override') and enemy:
        # enemies: a bone that has a hand-drawn polygon owns only the pixels inside its polygon(s)
        own = {}
        for lab, pts in R['override']:
            m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.array(pts, np.int32)], 1)
            own[lab] = own.get(lab, np.zeros((H, W), bool)) | (m > 0)
        root = names.index(BON[0][0]) if BON[0][1] is None and BON[0][0] != 'canopy' else names.index('torso')
        for lab, m in own.items():
            i = names.index(lab)
            if i != root: L[(L == i) & ~m] = root
    if R.get('override') and not enemy:
        ov = np.zeros((H, W), bool)
        for lab, pts in R['override']:
            if lab in ('uarmG', 'farmG', 'uarmS', 'farmS'):
                m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.array(pts, np.int32)], 1); ov |= m > 0
        for i, n in enumerate(names):
            if n in ('uarmG', 'farmG', 'uarmS', 'farmS'): L[(L == i) & ~ov] = 0
    for pts in R.get('erase', []):
        m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.array(pts, np.int32)], 1); L[m > 0] = -1
    L[alpha < 8] = -1
    # tiny islands of a part (stray fragments) are merged into the torso so nothing floats loose
    for i, n in enumerate(names):
        k, lab, st, _ = cv2.connectedComponentsWithStats((L == i).astype(np.uint8), 8)
        if k <= 2: continue
        big = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
        for c in range(1, k):
            if c != big and st[c, cv2.CC_STAT_AREA] < st[big, cv2.CC_STAT_AREA] * 0.06:
                L[lab == c] = 0 if n != 'torso' else -1
    parts, out = [], {}
    pivots = {b[0]: b[2] for b in BON}; pivots['scarf'] = None
    parent = {b[0]: b[1] for b in BON}; parent['scarf'] = 'torso'
    for i, n in enumerate(names):
        m = (L == i).astype(np.uint8)
        if (n in CAP or enemy) and parent.get(n):
            piv = J[pivots[n]] if pivots[n] else np.array(R['scarf']['pivot'], np.float32)
            # cap radius ~ local limb thickness
            r = int(np.sqrt(m.sum() / 3.0) * 0.22 * CAP.get(n, 0.7) + (18 if not enemy else 5))
            disk = np.zeros_like(m); cv2.circle(disk, (int(piv[0]), int(piv[1])), r, 1, -1)
            m = np.maximum(m, disk & (alpha > 8).astype(np.uint8) & (L == names.index(parent[n])).astype(np.uint8))
        elif n.startswith('thigh'):  # thigh top tucked under the belt
            piv = J[pivots[n]]; disk = np.zeros_like(m); cv2.circle(disk, (int(piv[0]), int(piv[1])), 70 if not enemy else 14, 1, -1)
            m = np.maximum(m, disk & (alpha > 8).astype(np.uint8))
        m = cv2.dilate(m, np.ones((3, 3), np.uint8))
        a = im.copy(); a[..., 3] = (alpha.astype(np.float32) * m).astype(np.uint8)
        ys, xs = np.nonzero(a[..., 3] > 4)
        if len(xs) == 0: continue
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        crop = Image.fromarray(a[y0:y1, x0:x1])
        flip = n == 'footL' and R.get('flipFootL') or n == 'footR' and R.get('flipFootR')
        fs = R.get('footScale' + n[-1], 1) if n.startswith('foot') else 1
        out[n] = dict(img=crop, bx=int(x0), by=int(y0), flip=bool(flip), fs=fs)
    # pack atlas
    SS = R.get('S', 1.0 if enemy else S)
    imgs = {n: o['img'].resize((max(1, round(o['img'].width * SS * o['fs'])), max(1, round(o['img'].height * SS * o['fs']))), Image.LANCZOS) for n, o in out.items()}
    order = sorted(imgs, key=lambda n: -imgs[n].height)
    AW = 1024 if not enemy else 640; x = y = rowh = 0; pos = {}
    for n in order:
        w, h = imgs[n].size
        if x + w > AW: x = 0; y += rowh + 2; rowh = 0
        pos[n] = (x, y); x += w + 2; rowh = max(rowh, h)
    atlas = Image.new('RGBA', (AW, y + rowh), (0, 0, 0, 0))
    for n in order:
        img = imgs[n]
        if out[n]['flip']: img = img.transpose(Image.FLIP_LEFT_RIGHT)
        atlas.paste(img, pos[n])
    atlas.save(f'../assets/rig/{name}.webp', quality=90, method=6)
    meta = {'parts': {}, 'joints': {k: [float(v[0]), float(v[1])] for k, v in J.items()}, 'gunFront': R.get('gunFront', True), 'S': SS,
            'bones': [[b[0], b[1], b[2], b[3]] for b in BON], 'size': [W, H], 'order': R.get('order'),
            'footScale': {'L': R.get('footScaleL', 1), 'R': R.get('footScaleR', 1)}}
    for n, o in out.items():
        meta['parts'][n] = {'ax': pos[n][0], 'ay': pos[n][1], 'aw': imgs[n].width, 'ah': imgs[n].height,
                            'bx': o['bx'], 'by': o['by'], 'bw': o['img'].width, 'bh': o['img'].height, 'flip': o['flip'], 'fs': o['fs']}
    if 'scarf' in R: meta['scarfPivot'] = R['scarf']['pivot']
    # body box for hitboxes: central 84% of opaque columns (ignores thin weapon tips / smoke), top of the art to the feet
    ys, xs = np.nonzero(alpha > 128)
    meta['hb'] = [float(np.percentile(xs, 8)), float(np.percentile(ys, 1)), float(np.percentile(xs, 92)), float(ys.max())]
    if preview:
        cols = np.array([[230, 60, 60], [240, 200, 60], [60, 160, 240], [40, 90, 200], [80, 220, 120], [30, 140, 70],
                         [200, 90, 220], [150, 60, 170], [255, 140, 40], [255, 120, 160], [160, 100, 255], [90, 220, 230], [250, 250, 250]], np.uint8)
        vis = np.zeros((H, W, 3), np.uint8) + 40
        for i in range(len(names)):
            sel = L == i; vis[sel] = (im[..., :3][sel] * 0.45 + cols[i] * 0.55).astype(np.uint8)
        for k, v in J.items(): cv2.circle(vis, (int(v[0]), int(v[1])), 9, (255, 255, 255), -1); cv2.putText(vis, k, (int(v[0]) + 10, int(v[1])), 0, 0.9, (255, 255, 255), 2)
        Image.fromarray(vis).resize((W // 2, H // 2)).save(f'work/rig_{name}.png')
    return meta

if __name__ == '__main__':
    import os; os.makedirs('../assets/rig', exist_ok=True)
    heroes = sys.argv[1:] or sorted(f[:-5] for f in os.listdir('rigs') if f.endswith('.json'))
    allm = {}
    if os.path.exists('rig_meta.json'): allm = json.load(open('rig_meta.json'))
    for h in heroes: allm[h] = build(h, preview=True); print(h, len(allm[h]['parts']), 'parts')
    json.dump(allm, open('rig_meta.json', 'w'))
    open('../js/rig-data.js', 'w').write('// generated by tools/build_rig.py\nconst RIG_DATA = ' + json.dumps(allm) + ';\n')
