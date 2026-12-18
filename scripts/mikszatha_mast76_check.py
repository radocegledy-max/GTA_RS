"""Reproject the flue and the long arm onto SRF1, optionally also runs 31 and 32."""
import argparse,json,subprocess
from pathlib import Path
from house_evidence72 import np,read,DATA,sources

def verify(q,endpoints):
    x,y,z=q.T
    angle=np.radians(-35)
    d=(x+245.79)*np.cos(angle)+(z+633.95)*np.sin(angle)
    f=-(x+245.79)*np.sin(angle)+(z+633.95)*np.cos(angle)
    m=(abs(d)<.82)&(abs(f)<.43)&(y>9.38)&(y<10.05)
    assert m.sum()>=16 and np.ptp(d[m])>=1.05 and np.ptp(f[m])>=.45
    second=(abs(x+246.61)<.27)&(abs(z+633.73)<.27)&(y>10.9)&(y<11.46)
    assert second.sum()>=8 and abs(y[second].max()-11.36)<.16
    a,b=endpoints
    axis=(b-a)/np.linalg.norm(b-a)
    along=(q-a)@axis
    across=abs((x-a[0])*axis[2]-(z-a[2])*axis[0])
    arm=(along>-.12)&(along<3.18)&(across<.24)&(abs(y-10.61)<.2)
    assert arm.sum()>=30 and np.ptp(along[arm])>2.9
    print('Flue',m.sum(),'upright',second.sum(),'arm',arm.sum(),'span %.2f m'%np.ptp(along[arm]))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--units',type=Path)
    units=parser.parse_args().units
    report=subprocess.check_output(['node',str(Path(__file__).with_name('mikszatha_mast76_test.mjs')),'--report'],text=True)
    endpoints=np.asarray(json.loads(report.splitlines()[-1]))
    row=next(r for r in read(DATA/'rs-city-audit.json')['buildings'] if r['id']==5016)
    q=sources([row])[0][:,:3].copy()
    q[:,1]-=row['baseY']
    verify(q,endpoints)
    if units:
        for i in [31,32]:
            run=units/str(i)
            assert (run/'done').exists()
            with np.load(run/'t_-4_-8.npz') as data:
                raw=data['p'].astype(float)
            raw[:,1]-=row['baseY']
            verify(raw,endpoints)

if __name__=='__main__':main()
