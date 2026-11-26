import numpy as np, cv2
from PIL import Image
from scipy.ndimage import median_filter, uniform_filter
res = {}
for n in ['ruins', 'arch', 'sunset', 'castle']:
    im = np.array(Image.open(f'src/bg_{n}.png').convert('RGB')).astype(np.float32)
    lum = im.mean(-1)
    Y0 = 735
    sub = lum[Y0:]
    rock = (sub < 150).astype(np.float32)
    rock = uniform_filter(rock, size=(14, 9))
    top = np.argmax(rock > 0.55, axis=0) + Y0
    top = median_filter(top, size=31)
    res[n] = top
    vis = im.copy().astype(np.uint8)
    for x in range(im.shape[1]):
        vis[max(0, top[x] - 2):top[x] + 2, x] = (0, 255, 0)
    Image.fromarray(vis[560:]).resize((836, 190)).save(f'work/line_{n}.png')
    print(n, top.min(), top.max(), int(np.median(top)))
np.save('work/toplines.npy', res, allow_pickle=True)
