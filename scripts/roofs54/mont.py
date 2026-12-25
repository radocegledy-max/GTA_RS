# python3 mont.py out.jpg cols width img1 img2 ...
import sys
from PIL import Image,ImageDraw
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);fs=sys.argv[4:]
ims=[]
for f in fs:
    try:im=Image.open(f).convert('RGB')
    except Exception:im=Image.new('RGB',(w,w*9//16),(60,0,0))
    im=im.resize((w,int(im.height*w/im.width)));ImageDraw.Draw(im).text((4,4),f.split('/')[-2]+'/'+f.split('/')[-1],fill=(255,255,0),stroke_width=2,stroke_fill=(0,0,0));ims.append(im)
h=max(i.height for i in ims);rows=(len(ims)+cols-1)//cols
S=Image.new('RGB',(w*cols,h*rows))
for k,i in enumerate(ims):S.paste(i,((k%cols)*w,(k//cols)*h))
S.save(out,quality=85)
