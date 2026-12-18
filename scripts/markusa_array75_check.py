"""Measure the upper strip at A. Markuša 32 against registered SRF1 points."""
import json
from pathlib import Path
import subprocess
from house_evidence72 import np,read,DATA,sources

def main():
    report=subprocess.check_output(['node',str(Path(__file__).with_name('markusa_array75_test.mjs')),'--report'],text=True)
    a,b,c,d=np.asarray(json.loads(report.splitlines()[-1]))
    row=next(r for r in read(DATA/'rs-city-audit.json')['buildings'] if r['id']==5077)
    q=sources([row])[0][:,:3].copy()
    q[:,1]-=row['baseY']
    A,B=(b-a)[[0,2]],(d-a)[[0,2]]
    width,depth=np.linalg.norm(A),np.linalg.norm(B)
    u=(q-a)[:,[0,2]]@A/width
    inward=(q-a)[:,[0,2]]@B/depth
    y=q[:,1]
    err=abs(y-a[1]-inward*((d[1]-a[1])/depth))
    area=(u>=-.11)&(u<=width+.11)&(inward>=-.13)&(inward<=depth+.16)
    band=area&(y>6.8)&(y<8.39)
    support=band&(err<.24)
    assert support.sum()>=240
    assert np.percentile(err[support],90)<.14
    assert np.histogram(u[support],np.linspace(0,width,9))[0].min()>=6
    assert np.ptp(u[support])>7.9 and np.ptp(inward[support])>1.3
    assert np.sum(support&(y>8.25))>=45
    print('5077 support',support.sum(),'median and P90',np.round(np.percentile(err[support],[50,90]),3))

if __name__=='__main__':main()
