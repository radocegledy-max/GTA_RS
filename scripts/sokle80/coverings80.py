# The covering of a roof as it was read on the street views (words) into
# src/data/coverings80.json: id -> class of COLOURS in src/engine/coverings80.js.
# Usage: python3 -I coverings80.py READING.jsonl...
import json,sys,re,unicodedata
from collections import Counter
R={}
for f in sys.argv[1:]:
    for l in open(f):
        x=json.loads(l)
        if x['q']<1 or not x['krytina']:continue
        k=unicodedata.normalize('NFKD',x['krytina']).encode('ascii','ignore').decode().lower()
        if re.search(r'lem|presah|zlab|plachta|svetlik|debnenie|vybled|polykarb|obluk|sklon',k):continue
        kind='s' if re.search('skridla|sindel|bobrovka|sablon',k) and not re.search('plech|eternit',k) else 'p' if re.search('plech|vlnit|eternit',k) else 's'
        for w,c in (('tmavocervenohneda|tmavocerven','tmavocervena'),('hnedocerven|cervenohned','hnedocervena'),('oranzov','oranzova'),
            ('cerven','cervena'),('tmavosivohned','tmavosivohneda'),('sivohned|hnedosiv','sivohneda'),('tmavohned','tmavohneda'),('svetlohned','sivohneda'),
            ('hned','hneda'),('antracit|cierna','antracit'),('tmavosiv','tmavosiva'),('svetlosiv','svetlosiva'),('siv','siva'),('tmava','tmavosiva')):
            if re.search(w,k):R[x['id']]=kind+' '+c;break
R[1532]='s hnedocervena' # the reading said orange, the view 1532_0 shows brown red
json.dump({'note':'Roof coverings read on the street views of 2026 (s tiles, p sheet or corrugated).','roofs':dict(sorted(R.items()))},open('src/data/coverings80.json','w'),separators=(',',':'),ensure_ascii=False)
print(len(R),Counter(R.values()))
