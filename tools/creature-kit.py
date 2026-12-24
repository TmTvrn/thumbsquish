"""The pictures that go with the prompts in art/thumbsquish/creature/nano: a layout to paint over, the marked creature, the sheet of samples.

  python3 tools/creature-kit.py <folder>

Views and marks are read off E1.png (B, S). For a new turnaround: its file into A, its pixels into B and S.
"""
import math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
A=str(Path(__file__).parent.parent/'art/thumbsquish/creature/E1.png')
im=Image.open(A).convert('RGB');a=np.asarray(im,np.float32)
def lift(box,seed):
    x0,y0,x1,y1=box;c=a[y0:y1,x0:x1]
    # background: a plane fitted to the border
    h,w,_=c.shape;yy,xx=np.mgrid[0:h,0:w];b=np.zeros((h,w),bool);b[:14]=b[:, :8]=b[:,-8:]=True
    M=np.c_[xx[b],yy[b],np.ones(b.sum())];bg=np.stack([np.dstack([xx,yy,np.ones_like(xx)])@np.linalg.lstsq(M,c[...,k][b],rcond=None)[0] for k in range(3)],2)
    sat=c.max(2)-c.min(2);sb=bg.max(2)-bg.min(2)
    d=np.abs(c-bg).max(2)
    m=((sat-sb>16)|(d>60))
    I=Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(7))
    # flood from outside; what is not reached is it
    f=I.copy();f2=Image.new('L',(w+2,h+2),0);f2.paste(f,(1,1));ImageDraw.floodfill(f2,(0,0),128);n=np.asarray(f2)[1:-1,1:-1]!=128
    n=Image.fromarray((n*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))
    ImageDraw.floodfill(n,(seed[0]-x0,seed[1]-y0),77)
    mask=n.point(lambda v:255*(v==77)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.8))
    bb=mask.point(lambda v:255*(v>100)).getbbox()
    out=im.crop(box).convert('RGBA');out.putalpha(mask);return out.crop(bb)
B={'three':((5,2,700,640),(250,330)),'side':((722,30,1086,312),(880,240)),'front':((1096,18,1366,312),(1230,250)),'back':((1384,26,1648,312),(1510,270))}
K=sys.argv[1].rstrip('/')+'/'
for d in ('1-turnaround','2-texture-sheet'): Path(K+d).mkdir(parents=True,exist_ok=True)
G=(128,128,128);V={k:lift(*b) for k,b in B.items()}
big=lambda v,k:v.resize((round(v.width*k),round(v.height*k)),Image.LANCZOS)
# ---- 1: the turnaround to paint over: all bodies the same size, feet on one line in each row
W,H=3072,2048;o=Image.new('RGB',(W,H),G)
for k,(cx,foot,h) in {'side':(790,960,830),'front':(2300,960,855),'back':(790,1970,827),'three':(2300,1970,835)}.items():
    v=big(V[k],h/V[k].height);o.paste(v,(round(cx-v.width/2),foot-v.height),v)
o.save(K+'1-turnaround/A-layout.png')
Image.open(A).save(K+'1-turnaround/B-character-sheet.png')
# ---- 2: which stuff is where. Boxes in pixels of the three-quarter view
S=[('hide',(212,318,262,368)),('band',(100,362,150,412)),('belly',(374,434,420,480)),('knuckle',(226,530,280,584)),
   ('lip',(338,384,366,412)),('fin',(82,208,152,278)),('neck',(312,100,376,164)),('lid',(514,48,564,98)),
   ('moss',(92,419,120,447)),('tongue',(362,326,398,362)),('tooth',(425,367,453,395)),('eyeball',(520,138,580,198))]
t=V['three'];k=2.9;v=big(t,k);ox,oy=520,110
o=Image.new('RGB',(2880,2040),G);o.paste(v,(ox,oy),v);o.save(K+'2-texture-sheet/B-clean.png')
d=ImageDraw.Draw(o);R=(255,0,0);f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',78)
tag={0:(150,1130),1:(150,1390),2:(2420,1560),3:(700,1950),4:(2420,1290),5:(150,560),6:(1000,120),7:(2060,90),8:(150,1640),9:(2420,1060),10:(2420,830),11:(2660,560)}
for i,(n,(x0,y0,x1,y1)) in enumerate(S):
    b=[ox+(x0-10)*k,oy+(y0-10)*k,ox+(x1-10)*k,oy+(y1-10)*k];b=[ox+x0*k,oy+y0*k,ox+x1*k,oy+y1*k]
    (d.ellipse if n in('moss','tooth') else d.rectangle)(b,outline=R,width=9)
    c=((b[0]+b[2])/2,(b[1]+b[3])/2);p=tag[i];a=math.atan2(c[1]-p[1],c[0]-p[0]);r=(b[2]-b[0])/2+14
    # stop at the edge of the box
    s=min((b[2]-b[0])/2/max(1e-6,abs(math.cos(a))),(b[3]-b[1])/2/max(1e-6,abs(math.sin(a))))+8
    e=(c[0]-math.cos(a)*s,c[1]-math.sin(a)*s)
    d.line([p,e],fill=R,width=9)
    d.polygon([e]+[(e[0]-46*math.cos(a+q),e[1]-46*math.sin(a+q)) for q in(.42,-.42)],fill=R)
    d.ellipse([p[0]-62,p[1]-62,p[0]+62,p[1]+62],fill='white',outline=R,width=9);d.text(p,str(i+1),fill=R,font=f,anchor='mm')
o.save(K+'2-texture-sheet/A-marked.png')
# the sheet itself: twelve squares, each already holding its own stuff out of the picture, blown up
C,gap=960,64;W,H=4*C+5*gap,3*C+4*gap;o=Image.new('RGB',(W,H),'white')
flat=Image.new('RGB',t.size,(118,62,52));flat.paste(t,(0,0),t)
for i,(n,b) in enumerate(S):
    o.paste(flat.crop(b).resize((C,C),Image.LANCZOS),(gap+(i%4)*(C+gap),gap+(i//4)*(C+gap)))
o.resize((W*3//4,H*3//4),Image.LANCZOS).save(K+'2-texture-sheet/C-layout.png');print(W,H,W/H)
