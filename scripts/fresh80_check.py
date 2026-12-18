"""Cross-check rendered paired solar inclinations and coloured returns of 1968."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,read,DATA,sources

def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('fresh80_test.mjs')),'--report'],text=True)
    faces=json.loads(report.splitlines()[-1])
    row=next(r for r in read(DATA/'rs-city-audit.json')['buildings'] if r['id']==1379)
    q=sources([row])[0]
    x,y,z,r,g,b=q.T
    x=x+1142
    z=z-599.4
    y=y-row['baseY']
    u=.8*x+.6*z
    v=-.6*x+.8*z
    panels=(u>.4)&(u<14.4)&(v>4.5)&(v<10.96)&(y>4.12)&(y<4.79)
    err=np.full(len(q),np.inf)
    for a,c,d,e in np.asarray(faces):
        left,right=(c-a)[[0,2]],(e-a)[[0,2]]
        du=(q[:,[0,2]]-a[[0,2]])@left/np.dot(left,left)
        dv=(q[:,[0,2]]-a[[0,2]])@right/np.dot(right,right)
        face=(du>-.1)&(du<1.1)&(dv>-.065)&(dv<1.065)
        ymodel=a[1]+du*(c[1]-a[1])+dv*(e[1]-a[1])
        err[face]=np.minimum(err[face],abs(y[face]-ymodel[face]))
    matched=panels&(err<.21)
    rows=np.histogram(u[matched],np.linspace(0,14.55,6))[0]
    print('Solar rows',rows,'matched',matched.sum(),'of',panels.sum(),'P90',np.percentile(err[panels],90))
    assert matched.sum()>=655 and rows.min()>=94
    assert np.percentile(err[panels],90)<.16
    front=(abs(v)<.45)&(u>.4)&(u<14.5)
    assert (front&(abs(y-4.85)<.1)).sum()>40
    assert ((abs(v-12.14)<.32)&(u>1)&(u<14)&(abs(y-4.19)<.1)).sum()>25
    assert ((abs(u-15.09)<.58)&(abs(v-9.82)<.6)&(y>5.2)&(y<6.7)).sum()>=75
    red=(r>1.45*g)&(r>1.32*b)
    left=(abs(u+.38)<.55)&(y>1)&(y<3.08)
    counts=[]
    for lo,hi in [(1.41,3.42),(3.84,5.86),(6.29,8.16)]:
        section=left&(v>lo)&(v<hi)
        counts.append([int((section&red).sum()),int(section.sum())])
    print('Red panels, wall 2',counts)
    for n,total in counts:assert n>95 and n>.7*total
    assert (front&red&(u>1.1)&(u<9.5)&(y>.6)&(y<2.5)).sum()>270
    assert ((v<-.65)&(v>-1.2)&(u>8)&(u<12)&(abs(y-3.41)<.2)).sum()>40

if __name__=='__main__':main()
