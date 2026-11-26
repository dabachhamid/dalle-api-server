import sys
from PIL import Image, ImageDraw
# draws a labelled coordinate grid over images for joint placement
for n in sys.argv[1:]:
    im = Image.open(f'src/{n}.png').convert('RGBA'); sc = 700 / max(im.size)
    big = im.resize((int(im.width * sc), int(im.height * sc)))
    bg = Image.new('RGBA', big.size, (60, 60, 80, 255)); bg.alpha_composite(big); d = ImageDraw.Draw(bg)
    step = 50 if max(im.size) > 400 else 20
    for x in range(0, im.width, step):
        X = int(x * sc); d.line([(X, 0), (X, big.height)], fill=(255, 255, 0, 160) if x % (step * 2) == 0 else (0, 255, 255, 80))
    for y in range(0, im.height, step):
        Y = int(y * sc); d.line([(0, Y), (big.width, Y)], fill=(255, 255, 0, 160) if y % (step * 2) == 0 else (0, 255, 255, 80))
    for x in range(0, im.width, step * 2):
        for y in range(0, im.height, step * 2): d.text((int(x * sc) + 2, int(y * sc) + 2), f'{x},{y}', fill=(255, 255, 255))
    bg.convert('RGB').save(f'work/grid_{n}.png')
