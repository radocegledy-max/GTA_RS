"""Check the roof attachments and service lines around Sedliacka 10 with SRF1."""
import json,subprocess
from pathlib import Path
from house_evidence72 import np,sh,sources,roof_height
from scipy.spatial import cKDTree

def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('sedliacka105_test.mjs')),'--report'],text=True)
    data=json.loads(report.splitlines()[-1])
    lines=np.asarray(data['lines'])
    roofs=json.loads(subprocess.check_output(['node','scripts/house_evidence72.mjs'],
              input=json.dumps({i:[]for i in [1059,1060]}),text=True))
    for j,key in [(0,'1059'),(-1,'1060')]:
        h=roof_height(lines[1],roofs[key]['roof'])[j]
        assert -.05<lines[1,j,1]-h<=0
    h=roof_height(lines[2],roofs['1059']['roof'])[0]
    assert -.05<lines[2,0,1]-h<=0
    h=roof_height(lines[0],roofs['1059']['roof'])
    assert np.min(lines[0,:,1]-h)>.2 and 5.31<h[0]+3.48<6.67
    poly=sh.MultiPoint(lines.reshape(-1,3)[:,[0,2]]).envelope
    q=sources([dict(p=list(poly.exterior.coords)[:-1])])[0]
    cloud=cKDTree(q[:,:3])
    for n,line in enumerate(lines):
        distances=cloud.query(line)[0]
        cover=int((distances<.24).sum())
        print('span',n,'samples within 24cm / 241',cover,'median',round(np.median(distances),3))
        assert cover>=205 and np.median(distances)<.135
    x,y,z=q[:,:3].T
    for (a,b),levels in zip(data['posts'],[8,7]):
        select=(np.hypot(x-a,z-b)<.35)&(y+3.48>.3)
        hs=y[select]+3.48
        print('post',a,b,len(hs),'levels',len(np.unique(np.floor(hs))))
        assert len(np.unique(np.floor(hs)))>=levels
    dx,dz=.731353702,.681998360
    u=dx*(x+1173.5375)+dz*(z-262.3625)
    v=dx*(z-262.3625)-dz*(x+1173.5375)
    flue=(abs(u-4.935)<.348)&(abs(v+.45)<.378)&(y+3.48>6.36)&(y+3.48<7.25)
    mast=(np.hypot(u-3.36,v+2.294)<.26)&(y+3.48>5.87)&(y+3.48<7.2)
    print('flue / mast',flue.sum(),mast.sum())
    assert flue.sum()>=30 and np.ptp(y[flue])>.58 and abs(np.max(y[flue])+3.48-7.105)<.09
    assert mast.sum()>=8 and np.ptp(y[mast])>.75 and abs(np.max(y[mast])+3.48-6.93)<.09

if __name__=='__main__':main()
