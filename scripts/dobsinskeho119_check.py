"""Check P. Dobšinského against SRF1, independent of atlas colours."""
import json,subprocess,sys
from pathlib import Path
from house_evidence72 import np,sources
script=Path(__file__).with_name('dobsinskeho119_test.mjs')
models=json.loads(subprocess.check_output(['node',str(script),'--report']))
def compare(r,q,raw=False):
    p=np.asarray(r['p'])
    y=q[:,1]-r['base']
    for e in [0,2]:
        d=p[e+1]-p[e]
        L=np.linalg.norm(d)
        dx,dz=d/L
        u,v=((q[:,[0,2]]-p[e])@np.array([[dx,-dz],[dz,dx]])).T
        head=(u>.27)&(u<L-.27)&(abs(v)<.26)&(abs(y-r['h'])<.095)
        print(r['id'],'edge',e,'head',head.sum())
        # Minimum of eight distinct visible edge stations in the
        # reduced cloud. The complete pass sees at least 30.
        assert head.sum()>=(30 if raw else 8)
        assert np.ptp(u[head])>L*.55
        if r['id']==3086:
            for a,b in ([(.75,4.83),(5.4,9.34)] if e==0 else [(1.02,2.84),(4.16,5.79)]):
                band=(u>a)&(u<b)&(abs(v)<.65)
                wall=band&(y>3.74)&(y<4.53)
                cut=band&(y>(.46 if e==0 else 2.58))&(y<(2.16 if e==0 else 3.14))
                depth=np.median(v[wall])-np.median(v[cut])
                print('reveal',a,b,wall.sum(),cut.sum(),round(depth,3))
                assert min(cut.sum(),wall.sum())>14 and abs(depth-(.48 if e==0 else .16))<.06
        elif e==0:
            cabinet=(u>3.58)&(u<4.84)&(abs(v)<.6)&(y>.52)&(y<2.74)
            wall=(u>3.58)&(u<4.84)&(abs(v)<.6)&(y>3.68)&(y<4.46)
            print('cabinet',cabinet.sum(),wall.sum(),round(np.median(v[cabinet])-np.median(v[wall]),3))
            assert abs(np.median(v[cabinet])-np.median(v[wall])-.16)<.04

for model,points in zip(models,sources(models)):
    compare(model,points)
if len(sys.argv)>1:
    data=Path(__file__).resolve().parents[1]/'public/data'
    bias=np.asarray(json.loads((data/'rs-wall-alignment.json').read_text())['registration']['bias'])
    low,high=np.floor((np.array([[-324,616],[-305,626]])+bias)/80).astype(int)
    tiles=[]
    for i in range(low[0],high[0]+1):
        for j in range(low[1],high[1]+1):
            path=Path(sys.argv[1])/'39'/f't_{i}_{j}.npz'
            if path.exists():
                with np.load(path,allow_pickle=False) as t:
                    tiles.append(t['p'].astype(float))
    points=np.concatenate(tiles)
    print('Run 39')
    for model in models:
        compare(model,points,True)
