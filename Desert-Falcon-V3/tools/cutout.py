import sys
from rembg import remove, new_session
from PIL import Image
sess = new_session(sys.argv[1])
for f in sys.argv[2:]:
    src, dst = f.split(':')
    im = Image.open(src).convert('RGB')
    out = remove(im, session=sess, alpha_matting=False)
    out.save(dst)
    print(dst, out.getbbox())
