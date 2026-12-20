"""Reproduce the garage measurements from registered SRF1 tiles.

Only generates the secondary inspection panel. Never writes the audit or
alters building status, estimated height, photo count or fitted geometry.
Run after city_audit.py and audit_returns.py with --write or --check.
"""
import argparse
from collections import Counter
import json

from house_evidence72 import (DATA, ROOT, Dem, read, sources, support, band,
                              canopy_evidence, line_evidence, metres)

DEST = DATA / 'rs-garage-evidence114.json'


def explain(row, cloud, dem, trees):
    top = row.get('structureTop', row['top'])
    record = dict(id=row['id'], highCells=row['highCells'], structureTop=top,
                  referenceTop=row.get('referenceTop'), count=row['count'],
                  baseY=row['baseY'], outline=row['p'])
    if 'higher_points' not in row['flags']:
        if 'height' in row['flags'] and record['referenceTop'] is not None:
            return dict(record, reason='height', note=(
                f"Výška modelu je {metres(top)}, referenčná výška je "
                f"{metres(record['referenceTop'])}. Treba porovnať vrchol strechy "
                "aj výšku terénu na oboch koncoch garáže."))
        if 'ortho_shift' in row['flags']:
            return dict(record, reason='outline', note=(
                "Poloha strechy na ortofotomape nesedí s pôdorysom. "
                "Na rozlíšenie posunu strechy a pôdorysu treba zamerať päty stien."))
        raise ValueError(f"Unclassified garage {row['id']}")
    inside, ix, _ = support(row, cloud, dem)
    assert len(ix) >= 2 * row['highCells'] > 0
    base = row['baseY']
    y = band(cloud[ix, 1]-base)
    v = canopy_evidence(row, cloud, inside, ix)
    line = line_evidence(cloud, ix, inside, base)
    record.update(samples=len(ix), height=y, vertical=v)
    note = (f"Vysoké odrazy vnútri obrysu po odfiltrovaní okrajov a zelenej farby "
            f"majú v {row['highCells']} bunkách spolu {len(ix)} bodov. "
            f"Stredných 90 % je vo výške {metres(y[0])} až {metres(y[1])} nad základňou. ")
    if (line and line['outsideMetres'] >= 4 and line['totalSpan'] > 9
            and line['samples'] > .42*len(ix) and line['horizontalP90'] <= .16
            and line['verticalP90'] <= .21):
        reason = 'line'
        record['strand'] = line
        note += (f"Úzka línia spája {line['samples']} z nich s ďalšími bodmi mimo obrysu. "
                 f"Rozpätie je {metres(line['totalSpan'])}. Na odlíšenie vedenia od "
                 "hrany ďalšej stavby chýba bočný záber.")
    elif (v['deepCells'] >= 3 and v['deepCells'] > .35*v['cells'] and v['outside'] >= 50):
        reason = 'spread'
        note += (f"Pri započítaní všetkých farieb je v {v['deepCells']} z {v['cells']} "
                 "metrových polí výškový rozptyl aspoň meter. "
                 f"Do 2,5 m od vysokých odrazov je mimo garáže ďalších {v['outside']} bodov. ")
        if row['id'] in trees:
            reason = 'tree'
            note += ("Pri tejto garáži zodpovedá poloha stromov kmeňom v skene aj korunám "
                     "na ortofotomape. Nie je isté, že vysvetľujú všetky odrazy.")
        else:
            note += ("Treba odlíšiť konáre, steny vedľajších objektov a prípadný posun "
                     "medzi prejazdmi. Samotný rozptyl nedokladá vyššiu strechu.")
    else:
        reason = 'unclear'
        note += ("Na určenie pôvodu chýba jednoznačný priečny pohľad na strechu "
                 "a nadväzujúce objekty.")
    return dict(record, reason=reason, note=note)


def report():
    trees = {i for i,*_ in read(ROOT/'src/data/garage-trees112.json')}
    rows = [r for r in read(DATA/'rs-city-audit.json')['buildings']
            if r['category']=='garage' and r['status']=='review']
    dem = Dem(read(DATA/'rimavska-sobota-dem.json'))
    results = []
    # Bound peak allocations in the densely scanned centre.
    for j in range(0,len(rows),12):
        batch = rows[j:j+12]
        for row,q in zip(batch,sources(batch)):
            results.append(explain(row,q,dem,trees))
    assert len(rows)==len(set(r['id'] for r in results))
    print(len(results),dict(Counter(r['reason'] for r in results)))
    return dict(schema=1,source='SRF1',cellMetres=1,buildings=results)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check',action='store_true')
    mode.add_argument('--write',action='store_true')
    args = parser.parse_args()
    data = report()
    if args.check:
        if data!=read(DEST):
            raise SystemExit('Recompute garage evidence after the city audit.')
    else:
        DEST.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n')
