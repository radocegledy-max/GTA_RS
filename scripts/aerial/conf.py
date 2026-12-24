from fit import *
from sel import F,M as MM,C as CC,V as VV,REM
top=np.load(W+'/srftop.npy',mmap_mode='r');res={}
def cells(i,er):
    b=MOD[i];p=np.array(b['p'],float);a0=np.floor((p.min(0)-[X0,Z0])/P).astype(int)-1;a1=np.ceil((p.max(0)-[X0,Z0])/P).astype(int)+2;w,h=a1-a0
    I=Image.new('L',(int(w),int(h)));ImageDraw.Draw(I).polygon([tuple(q) for q in((p-[X0,Z0])/P-a0)],fill=1);E=binary_erosion(np.array(I)>0,iterations=er) if er else np.array(I)>0
    sl=np.s_[a0[1]:a1[1],a0[0]:a1[0]];jj,ii=np.nonzero(E);return sl,E,jj,ii,(ii+a0[0]+.5)*P+X0,(jj+a0[1]+.5)*P+Z0
def fitat(r,x,z):
    cs,sn=math.cos(r['th']),math.sin(r['th']);dx,dz=x-r['c'][0],z-r['c'][1];u=dx*cs+dz*sn;v=-dx*sn+dz*cs;f=np.full(len(u),np.nan)
    for q in r['parts']:
        k=sh.contains_xy(sh.buffer(Polygon(q['p'],q['ho']),.05),u,v)&np.isnan(f);f[k]=pred(q['k'],q['a'],u[k],v[k])
    return f
if __name__=='__main__':
    for i,r in F.items():
        sl,E,jj,ii,x,z=cells(i,2)
        b=MOD[i];s=np.asarray(top[sl])[jj,ii]-(b['yg']-b.get('groundShift',0)+.14);k=s>-50
        if k.sum()<4:res[i]=None;continue
        f=fitat(r,x[k],z[k]);s=s[k];ok=~np.isnan(f);s,f=s[ok],f[ok];roof=s>max(1.8,.0);d=s-f
        res[i]=dict(n=int(roof.sum()),hi=int((d>.9).sum()),near=int((abs(d)<.5).sum()),med=float(np.median(d[roof])) if roof.any() else None)
    json.dump(res,open(W+'/conf.json','w'))
    ok=[i for i,r in F.items() if r['cur']>.45 and i not in REM and CC.get(i,{}).get('low',0)<.7 and r['fit']<.3 and r['in3']>.6 and r['cur']-r['fit']>.3]
    q=[i for i in ok if res[i] and res[i]['n']>=8];print('with scan',len(q),'agree',sum(res[i]['near']/res[i]['n']>.4 for i in q))
    c=[i for i in q if res[i]['hi']>=6 and res[i]['hi']/res[i]['n']>.25];print('conflict',len(c));print([(i,MM[i]['c'][:4],MM[i].get('est'),res[i]['n'],res[i]['hi'],res[i]['near'],round(F[i]['cur'],1),round(res[i]['med'],1)) for i in sorted(c,key=lambda i:-res[i]['hi'])[:70]])
    json.dump(c,open(W+'/conflict.json','w'))
