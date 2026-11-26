import numpy as np, cv2
from PIL import Image
from rembg import remove, new_session

# Nova's reference art includes her robot: segment the robot separately and subtract it
src = Image.open('src/hero_nova.png').convert('RGB')
rbox = (770, 330, 1254, 1040)
rm_mask = np.array(remove(src.crop(rbox), session=new_session('u2net')))[..., 3]
FLIP = {'luna': True, 'titan': True}
for n in ['raven', 'luna', 'nova', 'titan']:
    a = np.array(Image.open(f'work/{n}.png'))
    if n == 'nova':
        rm = np.zeros(a.shape[:2], np.uint8)
        rm[rbox[1]:rbox[3], rbox[0]:rbox[2]] = (rm_mask > 60)
        a[..., 3] = a[..., 3] * (1 - cv2.dilate(rm, np.ones((7, 7), np.uint8)))
    al = a[..., 3].copy()
    bw = (al > 180).astype(np.uint8)
    k, lab, st, _ = cv2.connectedComponentsWithStats(bw, 8)
    bi = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
    keep = np.zeros_like(bw)
    for i in range(1, k):
        if st[i, cv2.CC_STAT_AREA] > st[bi, cv2.CC_STAT_AREA] * 0.01 and (i == bi or n != 'nova'): keep[lab == i] = 1
    keep = cv2.dilate(keep, np.ones((3, 3), np.uint8))
    al = (al * keep).astype(np.uint8); al[al < 30] = 0
    a[..., 3] = al
    im = Image.fromarray(a); im = im.crop(im.getbbox())
    if FLIP.get(n): im = im.transpose(Image.FLIP_LEFT_RIGHT)
    im.save(f'work/h_{n}.png')
    # find crotch: lowest row (scanning upward from 92%) where a gap exists between two leg masses
    A = np.array(im)[..., 3] > 100
    H, W = A.shape
    info = None
    for y in range(int(H * 0.9), int(H * 0.4), -1):
        row = A[y]; xs = np.where(row)[0]
        if len(xs) == 0: continue
        segs = np.split(xs, np.where(np.diff(xs) > 3)[0] + 1)
        segs = [s for s in segs if len(s) > W * 0.04]
        if len(segs) >= 2:
            # gap between the two widest segments nearest center
            gaps = [(segs[i][-1], segs[i + 1][0]) for i in range(len(segs) - 1)]
            g = min(gaps, key=lambda g: abs((g[0] + g[1]) / 2 - W / 2))
            info = (y, (g[0] + g[1]) // 2)
        elif info: break
    print(n, im.size, 'crotch', info, 'rel', info[0] / H, info[1] / W)
