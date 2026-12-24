import os;AERIAL=os.environ['RS_AERIAL'];REPO=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/../..')
import json,numpy as np,collections
W=AERIAL
F={int(k):v for k,v in json.load(open(W+'/fitall.json')).items()};M={b['i']:b for b in json.load(open(W+'/mods.json'))};C={c['i']:c for c in json.load(open(W+'/cmp_2.json'))};V=json.load(open(W+'/veg.json'))
REM=set(map(int,'''6477 5672 3648 1111 5939 5927 842 23 6321 4213 519 3460 3183 6494 3458 1595 3967 6023 5145 4317 5970 1388 5370 3598 4281 1655 6268 5975 6504 6483 6484 5126 5587 5670 5815 1972 5304 4198 5874 4478 1110 4823 1494 1136 644 763 779 1752 3783 2106 2600 3303 2548 3986 5944 2439 5911 5442 3928 5677 5737 499 5418 1801 5637 1716 5852 5457 76 591 2052 2129 3954 53 5632 593 4859 75 3292 1488 3895 2543 2545 1345 1429 3838 662 4118 5868 5720 2595 5007 5820 1196 5750 2639 5582 4956 4618 5786 1802 5129 6342 5688 2743 1672 5891 4146'''.split()))
if __name__=='__main__':
    print('fit ok',sum(r['fit']<.35 for r in F.values()),'cur>0.5',sum(r['cur']>.5 for r in F.values()),'cur>1',sum(r['cur']>1 for r in F.values()))
    g=[i for i,r in F.items() if r['cur']>.45 and i not in REM and C.get(i,{}).get('low',0)<.7]
    ok=[i for i in g if F[i]['fit']<.3 and F[i]['in3']>.6 and F[i]['cur']-F[i]['fit']>.3];bad=[i for i in g if i not in set(ok)]
    print(len(g),'ok',len(ok),'bad',len(bad),'multi',sum(len(F[i]['parts'])>1 for i in ok),'cats',collections.Counter(M[i]['c'] for i in ok),collections.Counter(M[i].get('est') for i in ok))
    print('flags on ok',collections.Counter(k for i in ok for k in M[i].get('flags',[])).most_common(25))
    print('bad sizes',[(i,M[i]['c'][:4],round(F[i]['cur'],1),round(F[i]['fit'],1),round(C[i]['area']),round((V.get(str(i)) or {}).get('green',0),1)) for i in sorted(bad,key=lambda i:-C[i]['area'])[:60]])
