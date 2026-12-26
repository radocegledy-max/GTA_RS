# python3 fit83.py STATE OUT.json id... – scripts/tvarA81/fit81.py without the cells of the corner turrets (x, z, radius).
import os,sys,runpy
os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
R=os.path.abspath(__file__).rsplit('/',3)[0];sys.path[:0]=[R+'/scripts/strechy77',R+'/scripts/roofs67']
import fit67,numpy as np
T=[(41.4,-122.9,3.6),(175.9,274.9,3.0),(174.9,269.7,1.6),(17.1,-474.6,2.7),(83.8,-417.6,3.6),(-916.9,587.3,2.0)]
O=fit67.Roof
class M(O):
    def __init__(s,*a,**k):
        super().__init__(*a,**k)
        if s.ok:
            for x,z,r in T:
                if r:s.keep=s.keep&(np.hypot(np.asarray(s.x)-x,np.asarray(s.y)-z)>r)
fit67.Roof=M
sys.argv=['fit81.py']+sys.argv[1:]
runpy.run_path(R+'/scripts/tvarA81/fit81.py',run_name='__main__')
