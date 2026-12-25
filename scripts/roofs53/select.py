import json,collections,numpy as np,sys
O='/tmp/claude-0/s/895844480482/scratchpad/ag/strechy.out';A='/tmp/claude-0/s/895844480482/scratchpad/ag/strechy'
L=json.load(open(O+'/L3.json'));C=json.load(open(O+'/C0.json'));B={str(b['i']):b for b in json.load(open(O+'/m0.json'))}
COL=json.load(open(O+'/col.json'));CODE=set(json.load(open(O+'/codeids.json')))
WL=set('originalRoof referenceHeight use groundShift l r w rf estimate calibrated rise surveyRidge aerialShift ho west zbgis orthoRoofRgb houseEntry garageEntry sobotkaAccess photoGates photoGateSpans gateCounts surveyGates homeDoors sectionWindows sectionPaint buFootprint outbuilding laterFix52 roofFinish44 westGates'.split())
import os
DROP=set(json.load(open(O+'/drop.json'))) if os.path.exists(O+'/drop.json') else set()
def r3(v,n=3):return [round(float(x),n) for x in v]
roofs={};why=collections.Counter();rep={}
import colcmp
FORCE={'4276'}
def colour(i,b,pitched,always):
    c=COL.get(i);m=colcmp.model_rgb(b)
    if not c or 'rgb' not in c or m is None or c['green']>.1 or c['dark']>.5 or c.get('sp',99)>35 or MET.get(i,{}).get('noortho',1)>0:return None
    o=np.array(c['rgb'],float);d=float(np.abs(m-o).max())
    if not always and d<=50:return None
    k=colcmp.cls(o,pitched);return dict(m=k,c=colcmp.tint(k,o),rgb=c['rgb'])
MET=json.load(open(O+'/met.json'))
for i,b in B.items():
    f=L.get(i);c=C.get(i)
    if b.get('wings') or b.get('partOf') is not None:why['aerial parts']+=1;continue
    if not f or not c or 'was' not in c or b.get('yg') is None:why['no lidar']+=1;continue
    custom=not set(b['k'].split(','))<=WL
    gain=c['was']-f['maeAll'];rep[i]=dict(custom=custom,was=c['was'],fit=f['mae'],fitAll=f['maeAll'],t=f['t'],m=b.get('m'),c=b['c'],bias=c['bias'],code=int(i) in CODE)
    if custom:why['custom']+=1;continue
    col=COL.get(i,{})
    if not((c['was']>=.45 and gain>=.25) or (f['mae']<=.18 and c['was']>=.28 and c['was']>=1.6*f['maeAll']) or i in FORCE):
        why['already close']+=1
        k=colour(i,b,b.get('m')!='flat',False)
        if k:roofs[i]=k;why['colour only']+=1;rep[i]['colour']=1
        continue
    bad=None;base=b['yg']+.14;two='+' in f['t']
    P=np.array(b['p'],float)
    def sides(q):
        if q['t'] not in 'gh':return None
        v=np.array([-q['a'][1],q['a'][0]]);s=(P-np.array(q['o']))@v
        return q['s'][0]*max(s.max(),0),q['s'][1]*max(-s.min(),0)
    if f['mae']>(.22 if two else .28):bad='complex roof'
    elif f['out']>.25 or f['hi']>.12 or f['maeAll']>.42:bad='outliers'
    elif col.get('green',0)>.25:bad='tree over roof'
    elif f['n']<30:bad='few cells'
    elif (f.get('inside') or 1)<.93 or np.hypot(*f['shift'])>3:bad='plan does not match the scan'
    elif f['eave']-base<1.8:bad='low'
    elif f['ridge']-f['eave']>min(9,.9*f['W']+1):bad='rise'
    elif any(max(q.get('s',[0]))>1.3 for q in f['parts']):bad='steep'
    elif any(q['t']=='s' and q['s'][0]>.25 and not(q['s'][0]<=.6 and f['mae']<=.12 and b['c'] in('garage','ancillary','shed','industrial','hall')) for q in f['parts']):bad='steep single pitch'
    elif not two and sides(f['parts'][0]) and (abs(np.subtract(*sides(f['parts'][0])))>1.2 or min(sides(f['parts'][0]))<.25*max(sides(f['parts'][0]))):bad='lopsided gable'
    elif b.get('swTop') and f['eave']-base<b['swTop']+.1:bad='surveyed windows above the scanned eave'
    elif int(i) in CODE and c['was']<.8 and i not in FORCE:bad='code-referenced, small error'
    if bad and i in FORCE:bad=None
    if bad:
        why[bad]+=1;rep[i]['skip']=bad
        k=colour(i,b,b.get('m')!='flat',False)
        if k:roofs[i]=k;why['colour only']+=1;rep[i]['colour']=1
        continue
    q=[]
    for part in f['parts']:
        d=dict(t=part['t'],o=r3(part['o'],2),y=round(part['y']-base,2))
        if 'a' in part:d['a']=r3(part['a'],4)
        if 's' in part:d['s']=r3(part['s'],3)
        if 'hip' in part:d['hip']=r3(part['hip'],2)
        if 'w' in part:d['w']=round(part['w'],2)
        if 'cut' in part:d['cut']=[r3(k,4)[:2]+[round(k[2],2)] for k in part['cut']];d['top']=round(part['top']-base,2)
        q.append(d)
    if i in DROP:why['other renderer']+=1;rep[i]['skip']='other renderer';continue
    roofs[i]=dict(q=q,lidar=dict(n=f['n'],fit=int(round(f['maeAll']*100)),was=int(round(c['was']*100)),eave=round(f['eave']-f['g'],2),ridge=round(f['ridge']-f['g'],2)))
    k=colour(i,b,f['t']!='f',True)
    if k:roofs[i].update(k);rep[i]['colour']=1
    why['fix '+('flat' if f['t']=='f' else 'pitched' if '+' not in f['t'] else 'two parts')]+=1
    rep[i]['fix']=1
print(why);print(len(roofs))
src="ÚGKK SR, DMP 1.0 a DMR 5.0 (letecké laserové skenovanie), CC BY 4.0; Ortofotomozaika SR 2024, GKÚ Bratislava a NLC. Heights in metres above the street datum of each building."
json.dump(dict(source=src,roofs=roofs),open(A+'/src/data/roof-fixes53.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(rep,open(O+'/rep.json','w'))
