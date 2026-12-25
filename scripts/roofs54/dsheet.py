# python3 dsheet.py M.npy prefix ids.json [rows]
import sys,json,numpy as np
import diff
from PIL import Image
M=np.load(diff.O+'/'+sys.argv[1],mmap_mode='r');ids=json.load(open(sys.argv[3]));rows=int(sys.argv[4]) if len(sys.argv)>4 else 8
F=json.load(open('/tmp/claude-0/s/895844480482/scratchpad/ag/strechy2/src/data/roof-fixes54.json'))['roofs']
from PIL import ImageDraw
for k in range(0,len(ids),rows):
    ts=[]
    for i in ids[k:k+rows]:
        t=diff.tile(M,int(i),4,300)
        f=F.get(str(i))
        if f:ImageDraw.Draw(t).text((600,301),f"fit {f['lidar']['fit']} was {f['lidar']['was']} "+('bodies %d'%len(f['b']) if 'b' in f else 'one: '+'+'.join(q['t'] for q in f['q'])),fill=(120,255,120))
        ts.append(t)
    S=Image.new('RGB',(ts[0].width,sum(t.height for t in ts)));y=0
    for t in ts:S.paste(t,(0,y));y+=t.height
    S.save(f'{sys.argv[2]}{k//rows:02d}.jpg',quality=82)
print((len(ids)+rows-1)//rows)
