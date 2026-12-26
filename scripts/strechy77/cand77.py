# python3 cand77.py DIR – cand.json: buildings to refit: steps on the roof (steps.json) or a patch of 3 m2 and more that is
# 0.7 m off the scan (cut corners, holes). Hand-made buildings and those of other renderers with walls of their own stay out.
import sys,json,os,re,collections,numpy as np
sys.path.insert(0,os.path.abspath(__file__).rsplit('/',1)[0]);import fit77,lib67,fit67
D=sys.argv[1];R=os.path.abspath(__file__).rsplit('/',3)[0];J=lambda n:json.load(open(R+'/src/data/'+n+'.json'))
fit77.init(D);G=fit77.G;st=json.load(open(D+'/steps.json'));sh={}
for n in ('roof-fixes53','roof-fixes67','roof-fixes67b'):
    for i,f in J(n)['roofs'].items():
        s=f.get('lidar',{}).get('shift')
        if s:sh[i]=s
json.dump({i:s for i,s in sh.items()},open(D+'/shift.json','w'));print('posun',len(sh))
known={'i','c','h','groundShift','l','originalRoof','r','referenceHeight','rf','use','w','estimate','rise','surveyRidge','calibrated','sectionEave','sectionWindows','roof46','floors73','buFootprint','roofFinish44','zbgis','aerialShift','ho','west','houseEntry','orthoRoofRgb','cloudRoof90','roofFix58','photoRoof','homeDoors','sectionPaint','roofFix53','roofFix67','garageEntry','roofMesh44','roofMesh45','airborneRoof','garageGable','garageEntries','garageSlope','westRise','roofMesh53','outline71','body73','was73','measuredEave47','attic73','noEaves73','surveyGates','photoGates','photoGateSpans','gateCounts','wallTint71','estimate73','surveyOpenings','shared','blockHeight','sobotkaAccess','westGates','x','n','noEntry','roof53','hallFinish53','front62','hand56','streetSurvey55'}
hand={int(i) for i in re.findall(r'\d{2,4}',' '.join(J('houses74').get('houses',J('houses74')).keys()))}|{4050}
out={};why=collections.Counter();skip=collections.Counter()
for i,b in G['M'].items():
    if b['c'] not in ('house','garage','ancillary','commercial','historic','civic') or b.get('wings') or i in hand:continue
    if b['c'] in ('commercial','historic','civic') and not b.get('mesh'):continue
    s=st.get(str(i),{}).get('area',0);extra=[k for k in b['k'].split(',') if k not in known]
    if not b.get('mesh') and extra:
        if s>.3:skip.update(extra)
        continue
    pt=0
    if s<=.3:
        try:r=fit67.Roof(fit77.dd(b['p']),G['dsm'],G['dtm'],G['green'],tuple(sh.get(str(i),(0,0))))
        except Exception:continue
        if not r.ok or r.istree.mean()>.35:continue
        pt=fit77.patches(r,r.z-lib67.model_cells(G['T'],r),r.keep&~r.isgreen,.7)
    if s>.3 or pt>=12:out[i]=[s,pt];why['schod' if s>.3 else 'plocha',bool(b.get('mesh'))]+=1
json.dump([int(i) for i in out],open(D+'/cand.json','w'));json.dump(out,open(D+'/candwhy.json','w'));print(len(out),why,skip)
