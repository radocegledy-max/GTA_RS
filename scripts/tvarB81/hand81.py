# Roofs of round 81b that the automatic forms of strechy77/fit77.py cannot describe: towers, annexes and mansards.
# Each part is fitted on its own cells of the airborne scan; cuts run through corners of the plan.
import sys,json,os,numpy as np
H=os.path.abspath(__file__).rsplit('/',2)[0];sys.path[:0]=[H+'/roofs67',H+'/strechy77']
import lib67,fit67,fit77
from fit67 import refine,height,ST
D=sys.argv[1] if len(sys.argv)>1 else '.'
dsm,dtm,green=lib67.load();M={b['i']:b for b in json.load(open(D+'/m.json')) if b.get('partOf') is None};T=lib67.top(D+'/top.f32')
def roof(i):
    r=fit67.Roof(M[i]['p'],dsm,dtm,green,(0.,0.));return r,r.keep.copy(),np.asarray(M[i]['p'])@r.u,np.asarray(M[i]['p'])@r.v,M[i]['yg']+.14
if __name__=='__main__':
    for i in map(int,sys.argv[2:]):
        r,sel,A,B,base=roof(i);print(i,'yg',base,'g',round(r.g-base,2))
        for k in range(len(A)):print('   ',k,round(A[k],1),round(B[k],1),end=';')
        print();a=np.arange(A.min(),A.max(),1.);b=np.arange(B.min(),B.max(),1.);print('       '+' '.join('%4.0f'%x for x in a))
        for y in b:
            row=[]
            for x in a:
                m=(np.abs(r.A-x-.5)<.5)&(np.abs(r.B-y-.5)<.5);row.append('%4.1f'%(np.median(r.z[m])-base) if m.any() else '   .')
            print('%6.1f'%y,' '.join(row))
