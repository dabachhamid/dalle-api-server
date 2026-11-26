import sys
from PIL import Image, ImageDraw
n, x0, y0, x1, y1 = sys.argv[1], *map(int, sys.argv[2:6]); step = int(sys.argv[6]) if len(sys.argv) > 6 else 20
im = Image.open(f'src/{n}.png').convert('RGBA').crop((x0, y0, x1, y1)); sc = 800 / max(im.size)
big = im.resize((int(im.width * sc), int(im.height * sc)), Image.NEAREST)
bg = Image.new('RGBA', big.size, (60, 60, 80, 255)); bg.alpha_composite(big); d = ImageDraw.Draw(bg)
for x in range((x0 // step) * step, x1, step):
    X = int((x - x0) * sc); d.line([(X, 0), (X, big.height)], fill=(255, 255, 0, 170) if x % (step * 5) == 0 else (0, 255, 255, 70))
    if x % (step * 5) == 0: d.text((X + 2, 2), str(x), fill=(255, 255, 255))
for y in range((y0 // step) * step, y1, step):
    Y = int((y - y0) * sc); d.line([(0, Y), (big.width, Y)], fill=(255, 255, 0, 170) if y % (step * 5) == 0 else (0, 255, 255, 70))
    if y % (step * 5) == 0: d.text((2, Y + 2), str(y), fill=(255, 255, 255))
bg.convert('RGB').save(f'work/zoom_{n}.png')
