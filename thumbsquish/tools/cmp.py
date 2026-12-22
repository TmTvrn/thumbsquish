# side by side with the reference, plus colour statistics per clay: python3 tools/cmp.py shot.png out.png [x0 y0 x1 y1]
import sys, numpy as np, colorsys
from PIL import Image
ref=Image.open('/home/user/esper-elfy-save-sparky/assets/refs/thumbsquish.jpg').convert('RGB'); a=Image.open(sys.argv[1]).convert('RGB').resize((640,640),Image.LANCZOS) if len(sys.argv)<8 else None
full=Image.open(sys.argv[1]).convert('RGB'); k=full.width/640
if len(sys.argv)>=7:
  b=[int(v) for v in sys.argv[3:7]]; s=760/(b[2]-b[0]); sz=(760,int((b[3]-b[1])*s))
  A=ref.crop(b).resize(sz,Image.LANCZOS); B=full.crop([int(v*k) for v in b]).resize(sz,Image.LANCZOS)
else: A,B=ref,full.resize((640,640),Image.LANCZOS)
o=Image.new('RGB',(A.width+B.width,A.height)); o.paste(A,(0,0)); o.paste(B,(A.width,0)); o.save(sys.argv[2])
def st(im,n):
  x=np.asarray(im.resize((320,320),Image.BOX)).astype(float); mx=x.max(2); mn=x.min(2); sat=(mx-mn)/(mx+1); r,g,b=x[...,0],x[...,1],x[...,2]
  M={'lime':(g>r)&(sat>.5),'purple':(b>g+25)&(r>g+15),'cream':(sat>.1)&(sat<.5)&(r>g)&(g>b+12)&(r>120),'red':(r>g*1.7)&(r>b*1.3)&(sat>.4),'bg':(sat<.05)&(abs(g-127)<20)}
  for k2,m in M.items():
    if m.sum()<30: continue
    p=x[m]; l=p@[.3,.59,.11]; q=np.percentile(l,[5,25,50,75,95]); print(n,k2,int(m.sum()),'mean #%02x%02x%02x'%tuple(int(v) for v in p.mean(0)),'lum',q.astype(int))
if len(sys.argv)<7: st(ref,'ref'); st(full,'me ')
