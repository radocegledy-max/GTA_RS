import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
import requests,threading,queue,os,math,json,time
W=AERIAL+'/ot';H='https://ofmozaika.tiles.freemap.sk'
n=2**19;ml=111320*math.cos(math.radians(48.3827))
def t(x,z):
    la,lo=48.3827-z/111320,20.0222+x/ml
    return int((lo+180)/360*n),int((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n)
S=set()
for b in json.load(open(AERIAL+'/models.json')):
    xs=[p[0] for p in b['p']];zs=[p[1] for p in b['p']]
    a=t(min(xs)-18,min(zs)-18);c=t(max(xs)+18,max(zs)+18)
    S|={(x,y) for x in range(a[0],c[0]+1) for y in range(a[1],c[1]+1)}
q=queue.Queue();[q.put(k) for k in sorted(S) if not os.path.exists(f'{W}/{k[0]}_{k[1]}.jpg')];print(len(S),q.qsize(),flush=True)
def w():
    s=requests.Session();s.headers['User-Agent']='tile-client/1.0'
    while 1:
        try:x,y=q.get_nowait()
        except queue.Empty:return
        for a in range(4):
            try:
                r=s.get(f'{H}/19/{x}/{y}.jpg',timeout=40)
                if r.status_code==200 and r.content[:2]==b'\xff\xd8':open(f'{W}/{x}_{y}.jpg','wb').write(r.content);break
                if r.status_code==404:break
            except requests.RequestException:pass
            time.sleep(1.5*(a+1))
        time.sleep(.12)
th=[threading.Thread(target=w) for _ in range(4)];[a.start() for a in th];[a.join() for a in th];print('done',flush=True)
