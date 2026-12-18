"""Reproject the two wings and canopy of 4170 and the gate wall of 3536."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,read,DATA,sources,roof_height
def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('courtyards82_test.mjs')),'--report'],text=True)
    data=json.loads(report.splitlines()[-1])
    a,b,c,d=data['cover']
    rows=[r for r in read(DATA/'rs-city-audit.json')['buildings'] if r['id'] in (2877,2082)]
    assert len(rows)==2
    for row,q in zip(rows,sources(rows)):
        i=row['id']
        p=np.array([row['p'][-1]]+row['p'][:-1])
        edge=0 if i==2877 else 2
        t=p[edge+1]-p[edge];t/=np.linalg.norm(t)
        u,v=((q[:,[0,2]]-p[edge])@np.array([t,[-t[1],t[0]]]).T).T
        y=q[:,1]-row['baseY']
        if i==2877:
            h=roof_height(q,data['roofs'])
            m=(u>.4)&(u<8)&(v>-1.67)&(v<-.03)&(y>3.32)&(y<4.96)
            err=abs(h[m]-y[m])
            print(i,'pitch',m.sum(),'P90',np.percentile(err,90))
            assert m.sum()>=365 and np.percentile(err,90)<.21
            m=(u>.4)&(u<8)&(v>.35)&(v<2.39)&(y>2.66)&(y<3.36)
            err=abs(roof_height(q[m],[[a,b,c],[a,c,d]])-y[m])
            print(i,'canopy',m.sum(),'P90',np.percentile(err,90))
            assert m.sum()>400 and np.percentile(err,90)<.19
            for l,r in [(1.89,2.84),(3.77,5.48),(6.02,6.98)]:
                m=(u>l)&(u<r)&(abs(v)<.35)&(y>1.3)&(y<2.88)
                assert np.sum(m&(q[:,3]<88))>12
            assert np.sum((u>10.2)&(u<16)&(abs(v-2)<.55)&(abs(y-5.85)<.15))>25
            assert np.sum((u>12.85)&(u<15.65)&(abs(v-3.2)<.4)&(abs(y-3.03)<.49))>26
        else:
            assert np.sum((u>3.65)&(u<6.57)&(abs(v-1.11)<.25)&(abs(y-2.77)<.15))>=18
            for l,r in [(.09,2.63),(3.36,4.23)]:
                m=(u>l)&(u<r)&(abs(v)<.38)&(y>1.1)&(y<1.78)
                assert m.sum()>=(52 if l<1 else 8) and np.median(q[m,3:6])<65
if __name__=='__main__':main()
