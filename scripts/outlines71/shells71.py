# plain bodies of aerial-structures.json that stand where a new plan now reaches: dropped, or cut back to what is left
import json,numpy as np,shapely
from shapely.geometry import Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
A='/tmp/claude-0/s/895844480482/scratchpad/ag/obrysy/'
F=A+'src/data/outlines71.json';J=json.load(open(F));P=J['plans']
S=json.load(open(A+'src/data/aerial-structures.json'))['shells']
N=[Polygon(e['p']).buffer(0) for e in P.values()];T=STRtree(N);out={};drop=cut=0;left=0
parts=lambda g:[q for q in getattr(g,'geoms',[g]) if q.geom_type=='Polygon' and q.area>.01]
for j,s in enumerate(S):
    G=Polygon(s['p']).buffer(0);h=[int(i) for i in T.query(G)];a=sum(G.intersection(N[i]).area for i in h)
    if a<.5:continue
    R=G.difference(unary_union([N[i] for i in h]).buffer(.03,join_style=2))
    keep=[q for q in parts(R.buffer(-.6,join_style=2).buffer(.6,join_style=2).intersection(R)) if q.area>4]
    o0=[s['p'][0][0],s['p'][0][1]]
    if not keep:out[j]=dict(o=o0,b=[]);drop+=1;continue
    B=[]
    for q in keep:
        q=q.simplify(.05);q=Polygon(q.exterior);p=[[round(x,2),round(z,2)] for x,z in q.exterior.coords[:-1]];q=Polygon(p);left+=q.area
        n=dict(p=p,h=s['h'])
        if 'v' in s:
            V=[];I={};t=[]
            def at(x,z,y):
                k=(round(x,2),round(z,2))
                if k not in I:I[k]=len(V);V.append([k[0],k[1],round(float(y),2)])
                return I[k]
            for tr in s['t']:
                c=[s['v'][i] for i in tr];m=np.linalg.solve(np.array([[x,z,1] for x,z,_ in c]),[y for *_,y in c]) if abs(Polygon([x[:2] for x in c]).area)>1e-3 else None
                if m is None:continue
                w=Polygon([x[:2] for x in c]).intersection(q)
                for u in parts(w):
                    for d in shapely.constrained_delaunay_triangles(u).geoms:
                        k=[at(x,z,m@[x,z,1]) for x,z in d.exterior.coords[:-1]]
                        if len(set(k))==3 and d.area>.002:
                            e=[V[i] for i in k];sg=lambda e:np.sign((e[1][0]-e[0][0])*(e[2][1]-e[0][1])-(e[1][1]-e[0][1])*(e[2][0]-e[0][0]))
                            t.append(k if sg(e)==sg(c) else k[::-1])
            n.update(v=V,t=t)
            ar=sum(Polygon([V[i][:2] for i in k]).area for k in t)
            if abs(ar-q.area)>.15:print('!',j,ar,q.area)
        B.append(n)
    out[j]=dict(o=o0,b=B);cut+=1
from shapely.geometry import Point
t=json.load(open(A+'src/data/aerial-trees.json'))['trees']
J['trees']=[[t[i],t[i+1]] for i in range(0,len(t),4) if any(N[j].contains(Point(t[i]/10,t[i+1]/10)) for j in T.query(Point(t[i]/10,t[i+1]/10)))];print('stromy v strechách',J['trees'])
J['shells']=out;json.dump(J,open(F,'w'),ensure_ascii=False,separators=(',',':'))
print('telesá zrušené',drop,'orezané',cut,'zvyšok m²',round(left))
