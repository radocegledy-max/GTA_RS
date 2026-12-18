"""Reproject the markusaMast74 members onto registered SRF1 returns."""
import json
from pathlib import Path
import subprocess
from house_evidence72 import np,read,DATA,sources

def verify(q,rods):
    p=q[(q[:,1]>9.21)&(q[:,1]<21.49)]
    members=0
    for index,(left,right,width) in enumerate(rods):
        a,b=np.array(left),np.array(right)
        axis=b-a
        length=np.linalg.norm(axis)
        if length<.5:continue  # mount or clamp
        members+=1
        axis/=length
        along=(p-a)@axis
        residual=np.linalg.norm(p-a-along[:,None]*axis,axis=1)
        radius=np.hypot(p[:,0]+456.09,p[:,2]+1001.49)
        mask=(residual<.235)&(along>-.12)&(along<length+.12)
        if index:mask&=radius>.30
        assert mask.sum()>=4,(index,mask.sum())
        span=np.ptp(along[mask])/length
        p90=np.percentile(residual[mask],90)
        if not index:
            levels=np.unique(p[mask,1].round(2))
            assert len(levels)>=68 and abs(levels[-1]-21.31)<.02
            assert np.diff(levels).max()<.18 and span>.85
            print('Shaft samples',mask.sum(),'levels',len(levels),'tip',levels[-1])
        elif length>8:
            assert mask.sum()>=30 and span>.44 and p90<.16,(index,span,p90)
            print('Guy samples',mask.sum(),'span %.2f residual P90 %.2f m'%(span,p90))
        else:
            assert span>.47 and p90<.235,(index,span,p90)
            if length>1.3:assert span>.8,(index,span)
    assert members==31,members
    print(members,'members checked against registered samples')

def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('markusa_mast74_test.mjs')),'--report'],text=True)
    rods=json.loads(report.splitlines()[-1])
    row=next(r for r in read(DATA/'rs-city-audit.json')['buildings'] if r['id']==4332)
    q=sources([row])[0][:,:3].copy()
    q[:,1]-=row['baseY']
    verify(q,rods)

if __name__=='__main__':main()
