# v53: rebuilds public/data/rs-photo-walls.json from the v52 file and scripts/photo-walls-review53.json.
# OLD.json is the v52 file (git show <v52>:public/data/rs-photo-walls.json).
# usage: python3 scripts/photo_walls53.py OLD.json NEW.json scripts/photo-walls-review53.json
import json,sys
SRC,OUT,REV=sys.argv[1:4]
pw=json.load(open(SRC));rev=json.load(open(REV))
for k in rev['removeWalls']:pw['walls'].pop(k,None)
house=lambda k:int(k) if int(k)<1e6 else (int(k)-10**6)//100
for h,qs in rev['housePaint'].items():
    qs=[q for q in qs if q['wall'] in pw['walls']]
    if not qs:continue
    for k in [k for k in pw['looks'] if house(k)==int(h)]:del pw['looks'][k]
    for q in qs:pw['looks'].setdefault(str(q['idx']),[]).append(dict(n=q['n'],a=q['a'],c=q['c'],w=[]))
pw['v']=rev['v']
json.dump(pw,open(OUT,'w'),separators=(',',':'))
print('walls',len(pw['walls']),'looks',len(pw['looks']))
