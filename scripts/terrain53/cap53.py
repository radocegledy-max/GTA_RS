# Keeps the scanned ground from covering paving that was visible in v52.
# python3 cap53.py bury_old.bin bury_now.bin aerial-ground.json
# For every 3.94 m node of a fine cell: the largest depth by which a paved
# surface (pavement, apron, parking) inside the four quads around the node
# lies under the drawn terrain, plus 4 cm, is taken off the node. Nodes on an
# edge shared with a coarse cell stay (the seam must remain a straight line).
import numpy as np,json,sys
from scipy import ndimage as ni
NX,NZ=6600,5800;X0,Z0=-1750,-1550;P=['sidewalk','parkingLot']
def L(b):
    d=np.fromfile(b,np.float32).reshape(NZ,NX);m=np.fromfile(b+'.mat',np.uint8).reshape(NZ,NX);n=json.load(open(b+'.names'))
    return np.nan_to_num(d,nan=-9),np.isin(m,[n.index(k) for k in P])&(d==d)
o,po=L(sys.argv[1]);n,pn=L(sys.argv[2])
bur=po&(o<=.02)&pn&(n>.02)
depth=np.where(bur,np.minimum(n,.6)+.04,0).astype(np.float32)
# max depth within the open square of half side 3.9375 m (7 cells of 0.5 m each way)
near=ni.maximum_filter(depth,size=15)
a=json.load(open(sys.argv[3]));x0,z0,st,cols,rows=a['x0'],a['z0'],a['step'],a['cols'],a['rows']
cells=a['fine']['cells'];cm=np.array(a['fine']['cm'],np.int32).reshape(-1,25);dc=np.array(a['deltaCm'],np.int32)
fine=np.zeros((rows-1)*(cols-1),bool);fine[cells]=True;fine=fine.reshape(rows-1,cols-1)
# A coarse cell with covered paving gets its own 5 x 5 samples: the same
# bilinear surface at first, so that its inner nodes can be lowered.
added=0
for v,u in zip(*np.nonzero(bur)):
    i=int((X0+u/2-x0)//st);j=int((Z0+v/2-z0)//st)
    if 0<=i<cols-1 and 0<=j<rows-1 and not fine[j,i]:
        k=j*cols+i;c=[dc[k],dc[k+1],dc[k+cols],dc[k+cols+1]]
        g=[round((c[0]*(1-m/4)+c[1]*m/4)*(1-t/4)+(c[2]*(1-m/4)+c[3]*m/4)*t/4) for t in range(5) for m in range(5)]
        cells.append(j*(cols-1)+i);cm=np.vstack([cm,np.array(g,np.int32)]);fine[j,i]=True;added+=1
print('coarse cells given fine samples',added)
def isfine(j,i):return 0<=j<rows-1 and 0<=i<cols-1 and fine[j,i]
low=0;nodes=0;skipped=0;mx=0
for q,k in enumerate(cells):
    j,i=divmod(k,cols-1);cx,cz=x0+i*st,z0+j*st
    if cx>X0+NX/2 or cx+st<X0 or cz>Z0+NZ/2 or cz+st<Z0:continue
    for b in range(5):
        for m in range(5):
            u=int(round((cx+m*st/4-X0)*2));v=int(round((cz+b*st/4-Z0)*2))
            if not(0<=u<NX and 0<=v<NZ):continue
            d=near[v,u]
            if d<=0:continue
            # every cell sharing this node must be fine
            ok=True
            for dj in([-1,0] if b==0 else [0,1] if b==4 else [0]):
                for di in([-1,0] if m==0 else [0,1] if m==4 else [0]):
                    if not isfine(j+dj,i+di):ok=False
            if not ok:skipped+=1;continue
            c=int(np.ceil(d*100));cm[q,b*5+m]-=c;low+=c;nodes+=1;mx=max(mx,c)
            if b in(0,4) and m in(0,4):dc[(j+(b==4))*cols+i+(m==4)]=cm[q,b*5+m]
a['fine']['cells']=cells;a['fine']['cm']=cm.reshape(-1).tolist();a['deltaCm']=dc.tolist()
json.dump(a,open(sys.argv[3],'w'),separators=(',',':'))
print('buried paving m2',bur.sum()/4,'| node samples lowered',nodes,'(shared nodes counted per cell) mean cm',round(low/max(nodes,1),1),'max',mx,'| kept on coarse seams',skipped)
