"""Reproject visible shutter panels and chimney caps on registered SRF1 returns."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,read,DATA,sources,roof_height
def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('corner_hips83_test.mjs')),'--report'],text=True)
    data=json.loads(report.splitlines()[-1])
    rows=[dict(id=b['i'],p=b['p'],baseY=b['yg']+.14)for b in read(DATA/'rs-buildings-3d.json') if b['i']in (2772,2841)]
    for row,q in zip(rows,sources(rows)):
        i=row['id']
        a=data[str(i)]
        x,y,z,r,g,b=q.T
        count=[]
        for glass in a['hits']:
            p=np.asarray(glass)
            u=p[1,[0,2]]-p[0,[0,2]]
            w=np.linalg.norm(u)
            u/=w
            dx,dz=(q[:,[0,2]]-p[0,[0,2]]).T
            along=dx*u[0]+dz*u[1]
            depth=dz*u[0]-dx*u[1]
            sel=(along>=-.05)&(along<w+.05)&(y>=p[:,1].min())&(y<=p[:,1].max())&(abs(depth)<.30)
            count.append(int(np.sum(sel&((g>105) if i==2772 else (g<80)))))
        print(i,'window samples',count)
        assert min(count)>=15
        if i!=2772:continue
        model=np.asarray(a['roof'])
        elevation=roof_height(q,model)
        surface=sh.contains_xy(sh.Polygon(row['p']),x,z)&(y>row['baseY']+4.10)
        contacts=surface&(abs(y-elevation)<.25)
        print('Roof contacts',contacts.sum(),'of',surface.sum())
        assert contacts.sum()>2400
        for plate in a['caps']:
            p=np.asarray(plate)
            on=sh.contains_xy(sh.Polygon(p[:,[0,2]]).buffer(.12),x,z)&(abs(y-p[0,1])<.28)
            print('Cap samples',on.sum())
            assert on.sum()>=12
if __name__=='__main__':main()
