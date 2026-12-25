# Entries measured by hand on single buildings (owner's reports); writes manual54.json for select54.py
import sys,json,numpy as np,os
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE);sys.path.insert(0,HERE+'/..')
import rf54,rf3,select54
from hoff import Hoff
O=select54.O
B={str(b['i']):b for b in json.load(open(O+'/m0.json'))};C=json.load(open(O+'/C0.json'))
roofs={};drop={}
def body(i,ring,maxleaves=1,flat=None,rail=None,colour=True):
    b=B[str(i)];base=b['yg']+.14
    if flat is None:
        r=rf54.fit(ring,Hoff(),None,maxleaves=maxleaves);parts=[select54.part(f,base) for q in r['bodies'] for f in q['parts']];mae=r['mae'];n=r['n']
    else:
        x,y,z,a=rf3.sample(ring,Hoff(),1);parts=[dict(t='f',o=select54.r3(np.mean(ring,0),2),y=flat)];mae=float(np.mean(np.abs(z-base-flat)));n=len(z)
    e=dict(p=[select54.r3(q,3) for q in ring],e=rf54.edges(ring,b['p']),q=parts)
    if rail:e['rail']=rail
    k=select54.photo(ring,flat is None) if colour else None
    if k:e.update(k)
    return e,mae,n
def building(i,bodies):
    b=B[str(i)];c=C[str(i)];es=[];s=0;n=0;base=b['yg']+.14
    for kw in bodies:
        e,mae,k=body(i,**kw);es.append(e);s+=mae*k;n+=k
    roofs[str(i)]=dict(b=es,lidar=dict(n=n,fit=int(round(s/n*100)),was=int(round(c['was']*100)),hand=1))
    print(i,'fit',round(s/n,2),'was',round(c['was'],2),[(q['e'],[f['t'] for f in q['q']],[f['y'] for f in q['q']]) for q in es])
# 4224 Cukrovarská 57/12 (owner: "the balcony is wrong, the left part is higher").
# Scan: hip roof of the main block, eave 9.2 m and ridge 12.7 m above the street; east of the corner p1 a deck
# at 1.0–1.3 m above datum (3.9–4.1 m above the street) that ends 3.5 m from the block; the rest of the plan
# is at ground level in the scan and paved on the 2024 photo, where the deck has a white railing.
p=B['4224']['p'];P=np.array(p);d=(P[4]-P[3])/np.hypot(*(P[4]-P[3]));q=P[3]+((P[1]-P[3])@d)*d;w=3.5
building(4224,[dict(ring=[p[0],p[1],list(q),p[4],p[5]],colour=False),dict(ring=[p[1],list(P[1]-w*d),list(q-w*d),list(q)],flat=4.0,rail=[1.0,[0,1,2]])])
# deck: pale concrete on the 2024 photo (median rgb of the strip), no roofing class fits the 3.5 m strip automatically
import oimg;_c=os.getcwd();os.chdir(select54.W);_m=(P[1]+q-w*d)/2;_a=np.asarray(oimg.ortho(float(_m[0]-1.2),float(_m[1]-1.2),2.4,24)).reshape(-1,3);os.chdir(_c)
_rgb=np.median(_a,0);roofs['4224']['b'][1].update(m='roofFlatWhite',c=select54.tint('roofFlatWhite',_rgb),rgb=[int(t) for t in _rgb]);print('deck rgb',_rgb)
if os.path.exists(HERE+'/manual_extra.py'):exec(open(HERE+'/manual_extra.py').read())
# Dropped after looking at the ortho 2024 / scan sheets (sh/acc*.jpg):
drop.update({'585':'ortho 2024 shows bare ground, the scan catches a tree','1330':'garage under a tree crown (scan 10 m)',
 '3955':'plan lies inside a larger roof','4684':'plan lies inside a larger roof'})
# 3667: stored street base 4.50 m, terrain of the scan around the walls 1.5–2.8 m (2.4–2.7 m on the yard side).
levels={'3667':dict(yg=2.45,was=4.5,terrain=[1.5,2.8])}
# Hand-modelled volumes whose height the scan contradicts (percentiles inside the plan, metres above the street).
heights={
 # three identical tower blocks, heights 40/39/36 m came from the rounded BU attribute
 '2311':dict(h=34.3,was=39.27,scan=dict(deck=34.2,parapet=34.3,liftRoom=37.7)),
 '2234':dict(h=34.3,was=37.92,scan=dict(deck=34.2,parapet=34.3,liftRoom=37.6)),
 '2236':dict(h=34.1,was=35.11,scan=dict(deck=34.0,liftRoom=37.4)),
 # Kuzmányho 626/5-7: eave 11.0-11.8 and ridge 14.1 in the scan, model 13.49 and 15.9
 '2467':dict(d=-1.9,was=13.49,scan=dict(eave=11.4,ridge=14.1)),
}
# Sections of small-roofs53 measured against the ground before its correction (groundShift 2.67 m): the scan gives
# eaves 4.0-4.4 m and ridge 9.2 m, the model had 5.84 and 12.6 m.
force={k:dict(key='roof53',why='section stood 2.7 m too high after the ground correction') for k in ('5154','5160')}
json.dump(dict(roofs=roofs,drop=drop,levels=levels,heights=heights,force=force),open(HERE+'/manual54.json','w'),ensure_ascii=False,indent=0)
