import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
import math,os,urllib.request,concurrent.futures as C
D=AERIAL+'/ot17';H='https://ofmozaika.tiles.freemap.sk'
K=111320*math.cos(math.radians(48.3827));n=2**17
def T(x,z):
    lon=20.0222+x/K;la=math.radians(48.3827-z/111320);return (lon+180)/360*n,(1-math.asinh(math.tan(la))/math.pi)/2*n
a=T(-3330,-2070);b=T(2070,4960)
L=[(x,y) for x in range(int(a[0]),int(b[0])+1) for y in range(int(a[1]),int(b[1])+1)]
def g(t):
    f=f'{D}/{t[0]}_{t[1]}.jpg'
    if os.path.exists(f):return 0
    for k in range(3):
        try:
            d=urllib.request.urlopen(urllib.request.Request(f'{H}/17/{t[0]}/{t[1]}.jpg',headers={'User-Agent':'Mozilla/5.0'}),timeout=30).read();open(f,'wb').write(d);return len(d)
        except Exception as e:er=e
    return str(er)
with C.ThreadPoolExecutor(6) as ex:r=list(ex.map(g,L))
print(len(L),sum(isinstance(q,int) for q in r),[q for q in r if isinstance(q,str)][:3],sum(q for q in r if isinstance(q,int))/1e6)
