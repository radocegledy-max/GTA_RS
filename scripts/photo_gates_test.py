"""Re-read the gate samples, exercise the rejection conditions and check approaches.
Run with python3 scripts/photo_gates_test.py (Pillow, NumPy, Shapely 2).
"""
import numpy as np
import shapely as sh
from photo_gates import compile_gates, measure, read, DATA, TARGET

# Synthetic surfaces have a known colour. A painted metal panel can have
# seams and a dark lock. A crop split between wall and door is ambiguous.
a=np.full((22,20,3),[111,48,63],dtype=np.uint8)
a[:,10]=[41,37,35]
a[10:12,7:13]=[200,184,177]
assert measure(a)==[111,48,63]
assert measure(a[:3]) is None
assert measure(np.full_like(a,255)) is None
assert measure(np.zeros_like(a)) is None
a[:,11:]=[213,211,194]
assert measure(a) is None
assert measure(a.transpose(1,0,2)) is None

result,proof=compile_gates()
assert result==read(TARGET)
deltas=[]
for k,(image,boxes) in proof.items():
    for rgb,box in boxes:
        if rgb is None:continue
        crop=np.array(image.crop(box),dtype=np.int16)
        # Reconstruct each paint independently from alternating rows.
        odd,even=[np.median(crop[j::2],axis=(0,1)) for j in (0,1)]
        deltas.append(np.max(np.abs(odd-even)))
        sample=np.array(rgb)
        assert np.mean(np.all(np.abs(crop-sample)<=28,axis=2))>=.70,k
assert np.percentile(deltas,95)<10
assert len(deltas)>350

# An indicated gate must lead away from the mapped footprint. On every
# changed edge check a car-width corridor for four metres out from the
# threshold. This concerns building clearance, not public road access.
models=read(DATA/'rs-buildings-3d.json')
outlines={b['i']:sh.Polygon(b['p']) for b in models}
tree=sh.STRtree(list(outlines.values()))
cars=0
for id,edges in result['entries'].items():
    b=next(b for b in models if b['i']==int(id))
    for edge in edges:
        p=np.asarray(b['p'])
        a=p[edge]
        u=p[(edge+1)%len(p)]-a
        length=np.linalg.norm(u)
        u/=length
        n=np.array([-u[1],u[0]])
        for centre,width in result['spans'].get(f'{id}_{edge}',[(length/2,length-.34)]):
            assert width>1.92
            approach=sh.Polygon([a+u*(centre+d)+n*r for d,r in
                [(-.93,.02),(.93,.02),(.93,4),(-.93,4)]])
            assert not len(tree.query(approach,predicate='intersects')), (id,edge)
            cars+=1
print(f'{len(deltas)} measured panels, p95 alternating-row RGB difference '
      f'{np.percentile(deltas,95):.1f}/255, {cars} clear approaches on changed fronts')
