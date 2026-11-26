# Extracts the painted characters from the shipped atlases into stand-alone RGBA images (src/*.png),
# removing detached fragments (name banners, loose smoke) so only the character remains.
import json, numpy as np, cv2
from PIL import Image
s = open('orig/rig-data.orig.js').read(); D = json.loads(s[s.index('{'):s.rindex('}') + 1])
def clean(im, keep=0.04):
    a = np.array(im); al = a[..., 3]
    n, lab, st, _ = cv2.connectedComponentsWithStats((al > 40).astype(np.uint8), 8)
    if n > 1:
        big = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); keepm = np.zeros(al.shape, bool)
        for i in range(1, n):
            # keep large pieces that are not thin horizontal banners at the very bottom
            x, y, w, h, ar = st[i]
            banner = h < al.shape[0] * 0.12 and w > al.shape[1] * 0.3 and y > al.shape[0] * 0.8
            if ar >= st[big, cv2.CC_STAT_AREA] * keep and not banner: keepm |= lab == i
        al = np.where(keepm, al, 0)
    a[..., 3] = al
    out = Image.fromarray(a); return out.crop(out.getbbox())
meta = {}
for h in ['raven', 'luna', 'nova', 'titan']:
    at = Image.open(f'orig/{h}.webp').convert('RGBA'); P = D[h]['paint']
    for pose in ['run', 'fire']:
        f = P[pose]; im = clean(at.crop((f['ax'], f['ay'], f['ax'] + f['aw'], f['ay'] + f['ah'])))
        im.save(f'src/{h}_{pose}.png'); meta[f'{h}_{pose}'] = im.size
for k, v in D.items():
    if not k.startswith('e_'): continue
    p = v['parts']['torso']; at = Image.open(f'orig/{k}.webp').convert('RGBA')
    im = clean(at.crop((p['ax'], p['ay'], p['ax'] + p['aw'], p['ay'] + p['ah'])))
    im.save(f'src/{k}.png'); meta[k] = im.size
for n in ['heli', 'general']:
    im = clean(Image.open(f'orig/{n}.webp').convert('RGBA')); im.save(f'src/e_{n}.png'); meta['e_' + n] = im.size
print(json.dumps(meta))
