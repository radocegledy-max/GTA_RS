from conf import *
dtm=np.load(W+'/dtm.npy',mmap_mode='r');nh=np.load(W+'/ndsm.npy',mmap_mode='r');res={}
for i,r in F.items():
    sl,E,jj,ii,x,z=cells(i,2);b=MOD[i];s=np.asarray(top[sl])[jj,ii];k=s>-50
    if k.sum()<4:continue
    a=50;S=np.s_[max(sl[0].start-a,0):sl[0].stop+a,max(sl[1].start-a,0):sl[1].stop+a];g=np.asarray(top[S]);t=np.asarray(dtm[S])-OFF;q=g>-50;low=q&(np.asarray(nh[S])<.25);d=(t-g)[low];d=d[abs(d)<8]
    if len(d)<60:continue
    # ground cells: the dominant offset (vehicles and walls only lie above ground)
    h,e=np.histogram(d,np.arange(-8,8.1,.1));m=h.argmax();dy=float(np.median(d[abs(d-(e[m]+.05))<.35]))
    f=fitat(r,x[k],z[k])+b['yg']+.14;y=s[k]+dy;ok=~np.isnan(f);y,f=y[ok],f[ok];D=y-f;roof=y>b['yg']+1.9;res[i]=dict(n=int(roof.sum()),hi=int((D>.9).sum()),near=int((abs(D)<.5).sum()),med=float(np.median(D[roof])) if roof.any() else None,dy=dy)
json.dump(res,open(W+'/conf2.json','w'))
ok=[i for i,r in F.items() if r['cur']>.45 and i not in REM and CC.get(i,{}).get('low',0)<.7 and r['fit']<.3 and r['in3']>.6 and r['cur']-r['fit']>.3]
q=[i for i in ok if i in res and res[i]['n']>=8];print(len(q),'agree>40%',sum(res[i]['near']/res[i]['n']>.4 for i in q))
c=[i for i in q if res[i]['hi']>=8 and res[i]['hi']/res[i]['n']>.3];c.sort(key=lambda i:-res[i]['hi']);print(len(c),[(i,MM[i]['c'][:4],MM[i].get('est'),res[i]['n'],res[i]['hi'],res[i]['near'],round(F[i]['cur'],1),round(res[i]['med'],1),round(res[i]['dy'],1)) for i in c[:60]]);json.dump(c,open(W+'/conflict.json','w'))
