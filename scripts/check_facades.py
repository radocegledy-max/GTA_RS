"""Audit the textures assigned to actual walls and the two corrected views."""
import json
from pathlib import Path
import cv2
from bake_lidar_facades import EXCLUDED_PANORAMAS, scanner_in_foreground


def audit(base):
    manifest = json.loads((base/'data/rs-scan-facades.json').read_text())
    plan = json.loads(Path(__file__).with_name('selected_views.json').read_text())
    assert all(manifest['surveyViews'].get(k)==v for k,v in plan.items())
    added=manifest.get('extensions',{})
    assert set(manifest['surveyViews']) == set(plan) | set(added.get('photos',[]))
    assert set(manifest['surveyViews']) <= set(manifest['photoKeys'])
    assert set(manifest['photoKeys']) <= set(manifest['facades'])
    assert not EXCLUDED_PANORAMAS.intersection(n for names in manifest['surveyViews'].values() for n in names)
    assert not EXCLUDED_PANORAMAS.intersection(n for names in plan.values() for n in names)
    assert plan['2802_11'] == ['1776946924.210076.jpg']
    assert plan['2802_9'] == ['1776946934.203855.jpg']
    size = manifest['atlasSize']
    flagged = []
    checked = set()
    for i, name in enumerate(manifest['atlases']):
        atlas = cv2.imread(str(base/'textures/scan-atlases'/name))
        assert atlas.shape == (size,size,3), name
        for key,(idx,u0,v0,u1,v1) in manifest['facades'].items():
            if idx != i:
                continue
            assert 0 <= u0 < u1 <= 1 and 0 <= v0 < v1 <= 1, key
            assert (key in plan) == name.startswith('detail_'), key
            assert (key in added.get('replaced',{})) == name.startswith('survey_'), key
            wall = atlas[int((1-v1)*size):int((1-v0)*size)+1,int(u0*size):int(u1*size)+1]
            if scanner_in_foreground(wall[:,:,::-1]):
                flagged.append(key)
            checked.add(key)
    assert checked == set(manifest['facades'])
    assert set(plan) <= checked
    print(len(checked), 'atlas views checked, flagged for review:', flagged)
    assert not set(manifest['surveyViews']).intersection(flagged)


if __name__ == '__main__':
    audit(Path(__file__).resolve().parents[1]/'public')
