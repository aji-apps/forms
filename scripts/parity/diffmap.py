from PIL import Image, ImageChops
import sys
a1,b1,out = sys.argv[1],sys.argv[2],sys.argv[3]
a=Image.open('/workspace/port/'+a1).convert('RGB'); b=Image.open('/workspace/port/'+b1).convert('RGB')
if a.size!=b.size:
    print('size differs',a.size,b.size); sys.exit()
d=ImageChops.difference(a,b)
W,H=d.size
px=d.load()
rows=[]
for y in range(H):
    s=0
    for x in range(W):
        r,g,bl=px[x,y]; s+=r+g+bl
    rows.append(s/(W*3))
bands=[]; start=None
for y,v in enumerate(rows):
    if v>3 and start is None: start=y
    elif v<=3 and start is not None: bands.append((start,y-1,round(max(rows[start:y]),1))); start=None
if start is not None: bands.append((start,H-1,round(max(rows[start:]),1)))
print(a1,'bands (y0,y1,peak):', bands[:20])
amp=d.point(lambda v: min(255,v*8))
amp.save('/workspace/port/'+out)
print('saved',out)
