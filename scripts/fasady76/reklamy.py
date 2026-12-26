"""Otvory z facades76.json, ktoré by zasiahli do reklamnej plochy (rs-ad-surfaces90.json).
Použitie: reklamy.py steny-plan.json – vypíše kolízie; výška plochy je nad terénom, rezerva 0.6 m."""
import json,math,sys
D=json.load(open('src/data/facades76.json'))['walls'];P=json.load(open(sys.argv[1]));A=json.load(open('public/data/rs-ad-surfaces90.json'))
byb={}
for k in P:byb.setdefault(k.split('_')[0],[]).append(k)
near=0
for k,w in D.items():
    a=P[k]['a'];b=P[k].get('b')
    if not b:
        # druhý roh je prvý roh nasledujúcej steny
        i=int(k.split('_')[1]);ks=sorted(byb[k.split('_')[0]],key=lambda q:int(q.split('_')[1]))
        c=[q for q in ks if abs(math.dist(P[q]['a'],a)-w['L'])<.1]
        if not c:print('?',k);continue
        n=[q for q in c if int(q.split('_')[1])==i+1] or c;b=P[n[0]]['a']
    L=math.dist(a,b);t=((b[0]-a[0])/L,(b[1]-a[1])/L)
    for s in A:
        dx,dz=s['x']-a[0],s['z']-a[1];u=dx*t[0]+dz*t[1];o=abs(dx*t[1]-dz*t[0])
        if o>1.2 or u<-s['w']/2 or u>L+s['w']/2:continue
        nx,nz=math.sin(s['rotY']),math.cos(s['rotY'])
        if abs(nx*t[0]+nz*t[1])>.3:continue
        near+=1;r=(u-s['w']/2,s['yOff']-s['h']/2-.6,u+s['w']/2,s['yOff']+s['h']/2+.6)
        R=[('win',q[:4]) for q in w.get('win',[])+w.get('shop',[])+w.get('loggia',[])+w.get('field',[])]+[('gate',[g[0],0,g[1],g[2]]) for g in w.get('gate',[])]+[('balk',[q[0],q[2],q[1],q[2]+1]) for q in w.get('balcony',[])]+[('door',[q[0]-q[1]/2,0,q[0]+q[1]/2,q[2]]) for q in w.get('door',[])]
        hit=[x for x in R if x[1][0]<r[2] and x[1][2]>r[0] and x[1][1]<r[3] and x[1][3]>r[1]]
        print(k,s['id'],'plocha',[round(v,1) for v in r],'KOLIZIA' if hit else 'ok',hit)
print('plochy na stenách zo zoznamu:',near)
