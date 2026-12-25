# v54. Every place where a stream of the model crosses a carriageway that is
# not a bridge, measured on the airborne lidar terrain (DTM 0.5 m): height of
# the road at the crossing and of the stream bed 4-9 m up- and downstream.
# A bed at least 0.5 m under the road on both sides is drawn as a culvert
# with head walls; anything shallower is left alone and listed as unverified.
import json,math,numpy as np
from shapely.geometry import LineString
A='/tmp/claude-0/s/895844480482/scratchpad/ag/cesty2/';W='/tmp/claude-0/s/895844480482/scratchpad/work/'
D=json.load(open('sw1.json'));dtm=np.load(W+'dtm.npy',mmap_mode='r')
def h(x,z):
    r=int(round((z+2060)/.5));c=int(round((x+3300)/.5))
    if not(0<=r<dtm.shape[0] and 0<=c<dtm.shape[1]):return float('nan')
    return float(dtm[r,c])-252.217
def bed(x,z,nx,nz):   # lowest point across the channel
    v=[h(x+nx*o,z+nz*o) for o in np.arange(-3,3.01,.5)];v=[q for q in v if q==q]
    return min(v) if v else float('nan')
out={'note':'v54: priepusty pod cestami. Každý záznam = kríženie potoka s vozovkou bez mosta; road_y, bed_up, bed_down = výšky z lidaru DTM (m, model), depth = o koľko je dno pod vozovkou (menšia z oboch strán). draw=true: nakreslené čelá priepustu; false: lidar koryto nepotvrdil (neoverené).','culverts':[]}
for r in D['roads']:
    if len(r['p'])<2 or not r['prof'][4] or r['bridge']:continue
    rl=LineString(r['p'])
    for wi,w in enumerate(D['waterways']):
        if len(w['p'])<2 or w.get('t')=='river':continue
        wl=LineString([q[:2] for q in w['p']])
        if not rl.intersects(wl):continue
        x=rl.intersection(wl)
        for g in (x.geoms if hasattr(x,'geoms') else [x]):
            c=g.representative_point();s=wl.project(c);hw=r['prof'][1]/2
            a=wl.interpolate(max(0,s-1));b=wl.interpolate(min(wl.length,s+1));dx,dz=b.x-a.x,b.y-a.y;L=math.hypot(dx,dz) or 1;dx/=L;dz/=L
            sr=rl.project(c);ra=rl.interpolate(max(0,sr-1));rb=rl.interpolate(min(rl.length,sr+1));rx,rz=rb.x-ra.x,rb.y-ra.y;RL=math.hypot(rx,rz) or 1;rx/=RL;rz/=RL
            sin=abs(dx*rz-dz*rx) or .2
            reach=hw/sin   # distance along the stream from the axis to the road edge
            up=[bed(c.x-dx*(reach+d),c.y-dz*(reach+d),-dz,dx) for d in(2,3.5,5)];dn=[bed(c.x+dx*(reach+d),c.y+dz*(reach+d),-dz,dx) for d in(2,3.5,5)]
            ry=np.nanmedian([h(c.x+rx*o,c.y+rz*o) for o in(-1,0,1)])
            bu=float(np.nanmin(up));bd=float(np.nanmin(dn));depth=min(ry-bu,ry-bd)
            e={'road':r['i'],'road_name':r['n'],'stream':wi,'s':round(s,1),'stream_x':w['p'][0][0],'stream_z':w['p'][0][1],'x':round(c.x,1),'z':round(c.y,1),'dir':[round(dx,3),round(dz,3)],'road_dir':[round(rx,3),round(rz,3)],'half':hw,'reach':round(reach,2),
               'road_y':round(float(ry),2),'bed_up':round(bu,2),'bed_down':round(bd,2),'depth':round(float(depth),2),'draw':bool(depth>=.5 and sin>.35)}
            out['culverts'].append(e);print(e)
json.dump(out,open(A+'src/data/culverts54.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(out['culverts']),'drawn',sum(e['draw'] for e in out['culverts']))
