# Menu cover, hero cards and HUD face portraits.
from PIL import Image
Image.open('src/team.png').convert('RGB').save('../assets/ui/cover.webp', quality=82, method=6)
FACES = {'raven': ((440, 20, 700, 280), False), 'luna': ((570, 90, 790, 310), True),
         'nova': ((470, 30, 720, 280), False), 'titan': ((490, 40, 690, 240), True)}
for n, (b, flip) in FACES.items():
    src = Image.open(f'src/hero_{n}.png').convert('RGB')
    src.resize((560, 560), Image.LANCZOS).save(f'../assets/ui/card_{n}.webp', quality=82, method=6)
    f = src.crop(b).resize((256, 256), Image.LANCZOS)
    if flip: f = f.transpose(Image.FLIP_LEFT_RIGHT)
    f.save(f'../assets/ui/face_{n}.webp', quality=85)
