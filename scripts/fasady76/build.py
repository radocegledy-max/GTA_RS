"""Prevod zápisu stien (steny.txt) na src/data/facades76.json.

Každý riadok: KĽÚČ_STENY a prvky v metroch (u od prvého rohu steny, y nad
úrovňou ulice budovy), ako ich ukazuje pohľad z ulice narovnaný do roviny steny:
  -                 stena bez okien
  l,b,r,t           okno            S…  výklad          ~…  slepé okno
  Du[,w[,h]][^y0]   dvere           G l,r,t,#hex  brána
  Ll,b,r,t,#hex|n   lodžia          Bl,r,y[,#hex] balkón  Rl,r,y  zábradlie okna
  F l,b,r,t,[brick]#hex  farebné pole     C#hex celá stena    M brick#hex obklad celej steny
  T#hex  šambrány okien     V[a]l,r,odkvap,hrebeň#stena/#strecha  vikier v líci steny (a = oblúkový štít)
  K[brick]#hex      štít nad odkvapom     nod  na stene nie sú dvere    ! neisté, vynechať
  low  okná nad príliš nízkou stenou hry posunúť pod odkvap
Použitie: build.py steny.txt steny-plan.json [výstup]
steny-plan.json: {kľúč: {a:[x,z], L, h, cat, src, sel}} – roh a dĺžka steny, podľa ktorých ju hra nájde.
"""
import json,re,sys
HEX=r'#[0-9a-fA-F]{6}'
def bright(h):
    # tmavšia farba by sa v hre vykreslila čierna
    v=[int(h[i:i+2],16) for i in (1,3,5)];m=max(v)
    if m<112:v=[round(c*112/max(1,m)) for c in v]
    return '#%02x%02x%02x'%tuple(v)
def nums(s):return [float(x) for x in s.split(',') if x!='']
def parse(tokens):
    w={}
    add=lambda k,v:w.setdefault(k,[]).append(v)
    for t in tokens:
        if t=='-':w['blank']=1;continue
        if t=='nod':w['nod']=1;continue
        if t=='low':w['low']=1;continue
        if t=='!':w['skip']=1;continue
        if t[0]=='V':
            q,c1,c2=re.fullmatch('Va?([^#]+)('+HEX+')/('+HEX+')',t).groups()
            add('dormer',nums(q)+[bright(c1),bright(c2)]+(['arc'] if t[1]=='a' else []));continue
        m=re.search('(brick|b)?('+HEX+')$',t);hx=bright(m[2]) if m else None;br=bool(m and m[1])
        body=t[:m.start()] if m else t
        k=body[:1]
        if k in 'SDGLBRFCMKT~' and k:body=body[1:]
        else:k='w'
        if k=='K' and body.startswith('b'):br=True;body=''
        if k=='F' and body.startswith('b'):br=True;body=body[1:]
        if k=='w' or k=='S' or k=='~':
            l,b,r,tt=nums(body);assert r>l and tt>b,t
            add({'w':'win','S':'shop','~':'blind'}[k],[l,b,r,tt])
        elif k=='D':
            y0=None
            if '^' in body:body,y0=body.split('^');y0=float(y0)
            q=nums(body);u=q[0];ww=q[1] if len(q)>1 else 1;h=q[2] if len(q)>2 else 2.1
            add('door',[u,min(ww,2.4),min(h,2.7)]+([y0] if y0 else []));w['nod']=1
        elif k=='G':q=nums(body);assert len(q)==3,t;add('gate',q+[hx or '#8a8a88'])
        elif k=='L':
            none=body.rstrip(',').endswith('n');q=nums(body.replace(',n','').rstrip(','));assert len(q)==4,t
            add('loggia',q+[0 if none else (hx or 1)])
        elif k=='B':q=nums(body);assert len(q)==3,t;add('balcony',q+([hx] if hx else []))
        elif k=='R':q=nums(body);assert len(q)==3,t;add('rail',q)
        elif k=='F':q=nums(body);assert len(q)==4,t;add('field',q+[hx]+(['brick53'] if br else []))
        elif k=='C':w['coat']=[hx]
        elif k=='T':w['trim']=hx
        elif k=='M':w['coat']=[hx,'brick53']
        elif k=='K':w['gable']=[hx]+(['brick53'] if br else [])
    return w
def main():
    src,plan,out=sys.argv[1],json.load(open(sys.argv[2])),sys.argv[3] if len(sys.argv)>3 else 'src/data/facades76.json'
    walls={};bad=[]
    for line in open(src):
        line=line.split('//')[0].split()
        if not line:continue
        k,*tok=line
        try:w=parse(tok)
        except Exception as e:bad.append((k,repr(e)));continue
        p=plan.get(k)
        if not p:bad.append((k,'bez steny'));continue
        if w.pop('skip',0):continue
        w.pop('blank',0)
        # Pole končiace tesne pred nárožím siaha až po roh.
        for q in w.get('field',[]):
            if q[0]<.45:q[0]=0
            if q[2]>p['L']-.45:q[2]=round(p['L'],2)
        walls[k]={'a':p['a'],'L':p['L'],'src':p['src'],**w}
    for b in bad:print('CHYBA',*b)
    # Šambrány zo zameranej steny aj na ostatné steny domu (odhad), ak sú na všetkých prečítaných.
    est={}
    for k,v in walls.items():est.setdefault(k.split('_')[0],[]).append((len(v.get('win',[])),v.get('trim')))
    est={h:{'trim':max(t for t in q if t[1])[1]} for h,q in sorted(est.items(),key=lambda t:int(t[0])) if all(t for n,t in q if n)and any(t for n,t in q)}
    body=',\n'.join(f'  "{k}":'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in sorted(walls.items(),key=lambda q:tuple(map(int,q[0].split('_')))))
    open(out,'w').write('{"note":"v76: fasády prečítané z pohľadov z ulice; scripts/fasady76/build.py","walls":{\n'+body+'\n},"est":'+json.dumps(est,separators=(',',':'))+'}\n')
    print(len(est),'domov s odhadom šambrán');print(len(walls),'stien',len({k.split('_')[0] for k in walls}),'budov')
if __name__=='__main__':main()
