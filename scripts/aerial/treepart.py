from rough import *
from oimg import ortho
def green(poly):
    p=np.array(poly,float);m=p.min(0)-1;s=float((p.max(0)-m).max()+1);n=max(16,int(s*4));a=np.asarray(ortho(m[0],m[1],s,n)).astype(float)
    I=Image.new('L',(n,n));ImageDraw.Draw(I).polygon([tuple((q-m)/s*n) for q in p],fill=1);M=np.array(I)>0
    if not M.any():return 0
    r,g,b=a[M].T;return float(((2*g-r-b)/(r+g+b+1)>.05).mean())
if __name__=='__main__':
    o={}
    for k,a in A.items():
        b=MOD[int(k)];Q=a.get('q')
        if not Q:
            if a['d']>1:
                r=rough(b['p'])
                if r>.35:
                    g=green(b['p'])
                    if g>.25:o[k]=[(0,round(r,2),round(g,2),a['d'],0)]
            continue
        for j,q in enumerate(Q):
            r=rough(q['p'])
            if r<.45:continue
            g=green(q['p'])
            low=min([z['h'] for z in Q if z is not q],default=b['h'])
            if g>.25 and q['h']-low>1.2:o.setdefault(k,[]).append((j,round(r,2),round(g,2),round(q['h']-low,1),round(Polygon(q['p']).area)))
    json.dump(o,open(W+'/treeparts.json','w'));print(len(o),o)
    from mini import mini
    import sheet
    mini([int(k) for k in o][:120],W+'/tp.jpg',cols=8,n=112,pad=5)
