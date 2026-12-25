import numpy as np,json,sys
from scipy import ndimage as ni
NX,NZ=6600,5800;X0,Z0=-1750,-1550
P=['sidewalk','parkingLot']
def L(b):
    d=np.fromfile(b,np.float32).reshape(NZ,NX);m=np.fromfile(b+'.mat',np.uint8).reshape(NZ,NX);n=json.load(open(b+'.names'))
    pv=np.isin(m,[n.index(k) for k in P])&~np.isnan(d);return np.nan_to_num(d,nan=-9),pv
o,po=L(sys.argv[1]);n,pn=L(sys.argv[2])
vis_o=po&(o<=.02)
bur=vis_o&pn&(n>.02);gone=vis_o&~pn
print(sys.argv[2],': paving visible in',sys.argv[1],vis_o.sum()/4,'m2; now buried >2cm',bur.sum()/4,'(>5cm',(vis_o&pn&(n>.05)).sum()/4,'>10cm',(vis_o&pn&(n>.1)).sum()/4,'); not drawn any more',gone.sum()/4,'; newly visible',(pn&(n<=.02)&~vis_o).sum()/4)
for nm,m in(('buried',bur),('gone',gone)):
    lab,c=ni.label(ni.binary_dilation(m,iterations=4));idx=np.arange(1,c+1)
    if not c:continue
    ar=ni.sum(m,lab,idx)/4;com=ni.center_of_mass(m,lab,idx)
    print(' ',nm,'groups',c,'>=2 m2',(ar>=2).sum(),'>=10 m2',(ar>=10).sum())
    top=[[round(float(X0+com[i][1]/2),1),round(float(Z0+com[i][0]/2),1),round(float(ar[i]),1)] for i in np.argsort(-ar)[:14]]
    print('   ',top);json.dump(top,open(f'lost_{nm}_{sys.argv[3]}.json','w'))
for (x,z) in((-772,-406),(-1174,115)):
    u,v=int((x-X0)*2),int((z-Z0)*2);w=np.s_[v-100:v+100,u-100:u+100];print('  site',x,z,'visible before',vis_o[w].sum()/4,'buried',bur[w].sum()/4,'gone',gone[w].sum()/4)
