import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
import numpy as np,sys,math,json,os
W=AERIAL;G=AERIAL+'/geo'
sys.path.insert(0,G+'/tools/geodata')
X0,Z0=-3300,-2060;NC,NR=11264,9216;P=.5
def model(L,d=None):
    d=d or W+'/top';a=np.empty((NR,NC),np.int16)
    for r in range(9):
        for c in range(11):a[r*1024:(r+1)*1024,c*1024:(c+1)*1024]=np.fromfile(f'{d}/{L}_{r}_{c}.i16',np.int16).reshape(1024,1024)
    f=a.astype(np.float32)/50;f[a==-32768]=np.nan;return f
def real(n):
    from bigtiff_window import utm34
    from scipy.ndimage import map_coordinates
    f=W+f'/{n}.npy'
    if os.path.exists(f):return np.load(f,mmap_mode='r')
    w=np.load(G+f'/work/{n}_win.npy');we,no=np.load(G+f'/work/{n}_org.npy')
    out=np.empty((NR,NC),np.float32);ml=111320*math.cos(math.radians(48.3827));xs=X0+(np.arange(NC)+.5)*P
    for r in range(0,NR,512):
        zs=Z0+(np.arange(r,min(NR,r+512))+.5)*P;X,Z=np.meshgrid(xs,zs);E,N=utm34(48.3827-Z/111320,20.0222+X/ml)
        rr=no-N-.5;cc=E-we-.5
        out[r:r+512]=map_coordinates(w,[rr,cc],order=1,mode='constant',cval=np.nan)
    np.save(f,out);return out
