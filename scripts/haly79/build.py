"""Prevod zápisu stien (steny.txt) na src/data/halls79.json.

Riadok: KĽÚČ_STENY (alebo viac stien ID_1,2,5; ID_* = zvyšok budovy, odhad) a prvky v metroch
(u od prvého rohu steny, y nad úrovňou ulice budovy). Okná, S výklady, D dvere, G brány, F polia,
L lodžie, B balkóny, K štít, T šambrány ako v scripts/fasady76/build.py, navyše:
  m:druh#hex      obklad celej steny (plaster sheet sheetH cassette panel worn brick stone)
  p:#hex,výška    hladký sokel        r:#hex,výška  pás pod hranou strechy
  c:l,r,y,hĺbka,#hex   strieška       a:l,r,y,hĺbka,výška,#hex   škridlová strieška   f:w|d         biele / tmavé rámy
  s:u,y,šírka,výška,#písmo,#tabuľa,TEXT_S_PODČIARKNIKMI
  n:u0,šírka,krok,počet,dolu,hore     rad rovnakých okien (N: výklady)
  h:l,b,r,t,druh#hex   pole s obkladom   R:u0,w,step,počet,b,t,#hex   rad rovnakých polí   k:druh#hex   obklad štítu
  u:l,r,vrch      poschodia nad stenou hry (kreslí ich modul strechy), U: okná v nich ako n:, P: pole ako h:
  keep            stena hry ostáva, len sa doplní     src:popis   zdroj    est  odhad
Použitie: build.py steny.txt steny-plan.json [výstup]
steny-plan.json: {kľúč: {a:[x,z], L, h}} – mimo repozitára, vzniká z pôdorysov hry.
"""
import json,re,sys,os,importlib.util
here=os.path.dirname(os.path.abspath(__file__))
sp=importlib.util.spec_from_file_location('b76',os.path.join(here,'../fasady76/build.py'));b76=importlib.util.module_from_spec(sp);sp.loader.exec_module(b76)
MATS={'plaster','sheet','sheetH','cassette','panel','worn','brick','stone'}
def parse(tok):
    w={};rest=[]
    for t in tok:
        k,_,v=t.partition(':')
        if t=='keep':w['keep']=1
        elif t=='est':w['est']=1
        elif k=='m':
            m,c=v.split('#');assert m in MATS,t;w['mat']=m;w['c']=b76.bright('#'+c)
        elif k in 'pr' and _:
            c,h=v.split(',');w['plinth' if k=='p' else 'rim']=[b76.bright(c),float(h)]
        elif k=='c':
            *q,c=v.split(',');w.setdefault('canopy',[]).append([*map(float,q),b76.bright(c)])
        elif k=='a':
            *q,c=v.split(',');w.setdefault('awning',[]).append([*map(float,q),b76.bright(c)])
        elif k=='u':w['up']=[*map(float,v.split(','))]
        elif k=='U' and _:
            u,bw,st,n,b,tt=map(float,v.split(','));w.setdefault('hole',[]).extend([[round(u+j*st,2),b,round(u+j*st+bw,2),tt] for j in range(int(n))])
        elif k=='P' and _:
            c,q=v.split('#')[1],v.split('#')[0].split(',');m=q.pop();assert m in MATS,t
            w.setdefault('patch',[]).append([*map(float,q),b76.bright('#'+c),m])
        elif k=='R' and _:
            q,c=v.split('#');u,ww,st,n,b,t2=map(float,q.strip(',').split(','))
            for j in range(int(n)):w.setdefault('field',[]).append([round(u+j*st,2),b,round(u+j*st+ww,2),t2,b76.bright('#'+c)])
        elif k in 'hk' and _:
            c,q=v.split('#')[1],v.split('#')[0].split(',');m=q.pop();assert m in MATS,t
            if k=='k':w['gable']=[b76.bright('#'+c),m]
            else:w.setdefault('field',[]).append([*map(float,q),b76.bright('#'+c),m])
        elif k=='f':assert v in 'wd';w['frame']=v
        elif k=='s':
            *q,ink,board,text=v.split(',',6);w.setdefault('sign',[]).append([*map(float,q),text.replace('_',' '),ink,board])
        elif k in 'nN' and _:
            u,bw,st,n,b,tt=map(float,v.split(','))
            w.setdefault('win' if k=='n' else 'shop',[]).extend([[round(u+j*st,2),b,round(u+j*st+bw,2),tt] for j in range(int(n))])
        elif k=='src':w['src']=re.sub(r'(?<=\d) (?=\d)','_',v.replace('_',' '))
        else:rest.append(t)
    q=b76.parse(rest);q.pop('blank',0);q.pop('skip',0)
    for a in ('win','shop','field'):
        if a in q and a in w:q[a]=w.pop(a)+q[a]
    return {**w,**q}
def main():
    src,plan,out=sys.argv[1],json.load(open(sys.argv[2])),sys.argv[3] if len(sys.argv)>3 else 'src/data/halls79.json'
    walls={};rest={};bad=0
    for line in open(src):
        line=line.split('//')[0].split()
        if not line:continue
        key,*tok=line;hid,edges=key.split('_')
        try:w=parse(tok)
        except Exception as e:print('CHYBA',key,repr(e));bad+=1;continue
        if not w.get('keep') and 'mat' not in w:print('CHYBA',key,'bez m:');bad+=1;continue
        if edges=='*':
            assert 'src' in w,key;rest[hid]={**w,'est':1};continue
        for e in edges.split(','):
            k=hid+'_'+e;p=plan.get(k)
            if not p:print('CHYBA',k,'bez steny');bad+=1;continue
            assert 'src' in w,k
            v=json.loads(json.dumps(w))
            for q in v.get('field',[]):
                if q[0]<.3:q[0]=0
                if q[2]>p['L']-.3:q[2]=round(p['L'],2)
            for g in 'win','shop':
                for q in v.get(g,[]):
                    if q[2]>p['L']+.1:print('POZOR mimo steny',k,q,p['L'])
            walls[k]={'a':p['a'],'L':p['L'],**v}
    o=lambda d:',\n'.join(f'  "{k}":'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in sorted(d.items(),key=lambda q:tuple(map(int,q[0].split('_')))))
    open(out,'w').write('{"note":"v79: haly, obchody a bytovky prečítané z pohľadov z ulice; scripts/haly79/build.py","walls":{\n'+o(walls)+'\n},"rest":{\n'+o(rest)+'\n}}\n')
    print(len(walls),'stien,',len(rest),'budov s odhadom,',len({k.split('_')[0] for k in walls}|set(rest)),'budov,',bad,'chýb')
if __name__=='__main__':main()
