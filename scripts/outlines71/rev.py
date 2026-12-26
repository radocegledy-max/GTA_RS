import json,sys,sheet71 as s
from multiprocessing import Pool
A='/tmp/claude-0/s/895844480482/scratchpad/ag/obrysy/'
P=json.load(open(A+'src/data/outlines71.json'))['plans'];C=json.load(open(s.O+'check71.json'))
def f(k):
    e=P[k];r=C.get(k,{});return s.tilei(int(k),S=186,new=[e['p']],txt='%.0f>%.0f %.2f>%.2f'%(*e['lidar'],r.get('e0',0),r.get('e',0)))
if __name__=='__main__':
    ids=sys.argv[2:] or sorted(P,key=lambda k:(C.get(k,{}).get('c','z')!='house',int(k)))
    with Pool(3) as p:T=p.map(f,ids,2)
    for n in range(0,len(T),30):s.sheet(T[n:n+30],5,s.O+sys.argv[1]+'_%02d.jpg'%(n//30))
