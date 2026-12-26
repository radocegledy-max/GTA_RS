# 2869: hip roof with a gabled dormer to the street and one to the side (scan), flat strip over the low link
import roofs71 as r7,numpy as np,json,subprocess
from scipy.optimize import least_squares
fit67=r7.fit67;base=r7.M[2869]['yg']+.14
body=[[250.06,811.41],[250.7,815.14],[255.1,820.21],[266.4,810.4],[259.9,802.8]]
r=fit67.Roof(body,r7.dsm,r7.dtm,r7.green,(0.,0.));u,v=r.u,r.v;z=r.z-base;k=r.keep
A,B=r.A,r.B    # A along u (to the street), B along v (to the south-east)
def hip(P):y,b0,s1,s2,sh,a0,half=P;return np.minimum(np.minimum(y-s1*(b0-B),y-s2*(B-b0)),y+sh*(half-np.abs(A-a0)))
def D1(P):y,b0,s,a1=P;return np.where(A>a1,y-s*np.abs(B-b0),-9)   # street
def D2(P):y,a0,s,b1=P;return np.where(B>b1,y-s*np.abs(A-a0),-9)
o,_=fit67.fit(body,r7.dsm,r7.dtm,r7.green,(0.,0.));h0=o['parts'][0]['P'];amax=(np.array([[266.4,810.4],[259.9,802.8]])@u).mean();bmax=(np.array([[266.4,810.4],[255.1,820.21]])@v).mean()
a0=float(np.dot((263,807),u));b0=float(np.dot((263,807),v));a2=float(np.dot((261.2,814.6),u));b2=float(np.dot((261.2,814.6),v))
x0=np.r_[8.76,h0[1],h0[2],h0[3],h0[4],h0[5],h0[6], 6.35,b0,.8, 6.55,a2,.8]
f=lambda x:(np.maximum(np.maximum(hip(x[:7]),D1(np.r_[x[7:10],amax-3.6])),D2(np.r_[x[10:13],bmax-3.6]))-z)[k]
s=least_squares(f,x0,loss='soft_l1',f_scale=.1);x=s.x;e=np.abs(f(x));print(np.round(x,3),'fit',e.mean(),np.percentile(e,90))
pt=lambda a,b:[float(t) for t in np.round(a*u+b*v,3)]
# roofPlanes53: v=(-uz,ux) of the ridge direction; s[0] falls on the +v side
def part(t,o,a,y,s,**q):return dict(t=t,o=o,a=[float(a[0]),float(a[1])],y=float(y),s=[float(c) for c in s],**q)
vv=np.array([-u[1],u[0]]);sg=1 if vv@v>0 else -1
main=part('h',pt(x[5],x[1]),u,x[0],[x[3],x[2]] if sg>0 else [x[2],x[3]],hip=[float(x[4]),float(x[6])])
# main body ends at the wall 2-3 of the plan (south-west)
aw=float(np.dot((255.1,820.21),u)+np.dot((250.79,815.25),u))/2
main['cut']=[[-float(u[0]),-float(u[1]),float(x[5]-aw)]]
d1=part('g',pt(amax,x[8]),u,x[7],[x[9]]*2,cut=[[-float(u[0]),-float(u[1]),3.6]])
d2=part('g',pt(x[11],bmax),v,x[10],[x[12]]*2,cut=[[-float(v[0]),-float(v[1]),3.6]])
flat=dict(t='f',o=pt(aw,x[1]),a=[1,0],y=4.54)
p=[[247.1,813.9],[249.4,816.5],[250.79,815.25],[255.1,820.21],[266.4,810.4],[259.9,802.8]]
js="""import {roofMesh53} from '%ssrc/engine/roofFixes53.js';const m=roofMesh53(%s,%s);const o=m.t.map((t,i)=>[t,m.steep[i]]).sort((a,b)=>a[1]-b[1]);
console.log(JSON.stringify({v:m.v.flat(),t:o.map(q=>q[0]).flat(),n:o.filter(q=>q[1]).length}))"""%(r7.A,json.dumps([main,d1,d2,flat]),json.dumps(p))
open(r7.O+'h.mjs','w').write(js);m=json.loads(subprocess.check_output(['node',r7.O+'h.mjs']))
ys=m['v'][2::3];print(len(m['t'])//3,m['n'],min(ys),max(ys))
ks=np.flatnonzero(k);ks=ks[np.linspace(0,len(ks)-1,6).astype(int)]
m.update(h=min(ys),keep=1,lidar=dict(n=int(k.sum()),fit=int(round(e.mean()*100)),p90=int(round(np.percentile(e,90)*100)),planes=8,s=[[round(float(r.x[i]),2),round(float(r.y[i]),2),round(float(z[i]),2)] for i in ks]))
json.dump({'2869':m},open(r7.O+'hand71.json','w'))
