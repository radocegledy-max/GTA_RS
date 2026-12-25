import json,collections,numpy as np
O='/tmp/claude-0/s/895844480482/scratchpad/ag/strechy.out'
B=json.load(open(O+'/m0.json'));COL=json.load(open(O+'/col.json'));ALB=json.load(open('/tmp/claude-0/s/895844480482/scratchpad/ag/strechy/src/data/roof-albedo.json'))
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
enc=lambda l:np.where(l<.0031308,12.92*l,1.055*np.clip(l,0,None)**(1/2.4)-.055)
def cls(c,pitched):
    r,g,b=c;lum=(r+g+b)/3
    if r>1.22*b and r>1.06*g and r>85:return 'roofTerra' if lum>=92 else 'roofBrownTile'
    if lum>=150:return 'roofFlatWhite'
    return 'roofSlate' if pitched else 'roofBitumen'
def model_rgb(b):
    if b.get('r') not in ALB:return None
    t=np.array(b['tint']) if b.get('tint') else np.ones(3)
    return enc(np.clip(np.array(ALB[b['r']])*t/.62,0,1))*255
def tint(m,rgb):
    l=lin(np.array(rgb,float)/255)*.62
    return [int(round(min(20000,t/a*1000))) for t,a in zip(l,ALB[m])]
if __name__=='__main__':
    D=[];pair=collections.Counter()
    for b in B:
        c=COL.get(str(b['i']));m=model_rgb(b)
        if not c or 'rgb' not in c or b.get('wings') or m is None:continue
        o=np.array(c['rgb'],float);d=np.abs(m-o).max();D.append(d);pair[(b['r'],cls(o,b.get('m')!='flat'),bool(d>50))]+=1
        if b['i'] in(2355,4276,13,3434,5758):print(b['i'],b['r'],b.get('tint'),np.round(m),o)
    D=np.array(D);print(len(D),np.percentile(D,[25,50,75,90]),(D>50).sum(),(D>70).sum())
    for k,v in pair.most_common(40):print(k,v)
