import sys
from PIL import Image
# composite RGBA images on magenta checker for inspection
fs=sys.argv[2:]; out=sys.argv[1]
ims=[Image.open(f).convert('RGBA') for f in fs]
h=400
ims=[m.resize((max(1,int(m.width*h/m.height)),h)) for m in ims]
W=sum(m.width for m in ims)
o=Image.new('RGBA',(W,h),(255,0,255,255))
x=0
for m in ims:
    o.alpha_composite(m,(x,0)); x+=m.width
o.convert('RGB').save(out)
