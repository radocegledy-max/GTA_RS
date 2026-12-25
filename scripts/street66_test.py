"""v66: geometry of the street views and the list of buildings.

    python3 scripts/street66_test.py

No panorama is needed: the projection is checked on synthetic pictures and
against the way `detail` (sample()) reads a panorama.
"""
import json
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'scripts'))
sys.path.insert(0, str(ROOT/'scripts/street66'))
import photo_facades as pf
import build_list66 as bl

checks = 0


def ok(cond, text):
    global checks
    assert cond, text
    checks += 1


# 1. A point on the optical axis falls into the middle of the picture.
cam = np.array([10., 2., -30.])
for yaw, pitch in ((0, 0), (37, 9), (200, -8), (311, 25)):
    f, r, u = pf.street_axes(yaw, pitch)
    ok(abs(np.linalg.norm(f)-1) < 1e-12 and abs(f @ r) < 1e-12 and abs(r[1]) < 1e-12 and u[1] > 0, 'axes are level and upright')
    px, depth = pf.street_project(cam, yaw, pitch, 60, cam+25*f)
    ok(np.allclose(px, [640, 400]) and abs(depth-25) < 1e-9, 'axis -> centre')
    # The horizon: two points at the height of a level camera lie on one row.
    if pitch == 0:
        px, _ = pf.street_project(cam, yaw, 0, 60, [cam+20*f+9*r, cam+20*f-9*r])
        ok(abs(px[0, 1]-400) < 1e-9 and abs(px[1, 1]-400) < 1e-9 and px[0, 0] > px[1, 0], 'level horizon, right is right')
# yaw 0 looks north (-z), yaw 90 east (+x); the right of a camera looking north is east.
ok(np.allclose(pf.street_axes(0, 0)[0], [0, 0, -1]) and np.allclose(pf.street_axes(90, 0)[0], [1, 0, 0]), 'yaw from north over east')
ok(np.allclose(pf.street_axes(0, 0)[1], [1, 0, 0]), 'no mirror')

# 2. The field of view: the edge of the frame is hfov/2 from the axis, the top vfov/2.
for hfov in (32, 54.3, 78):
    f, r, u = pf.street_axes(120, 0)
    a = np.radians(hfov)/2
    px, _ = pf.street_project(cam, 120, 0, hfov, cam+np.cos(a)*f+np.sin(a)*r)
    ok(abs(px[0]-1280) < 1e-6 and abs(px[1]-400) < 1e-6, 'hfov at the right edge')
    b = np.radians(pf.street_vfov(hfov))/2
    px, _ = pf.street_project(cam, 120, 0, hfov, cam+np.cos(b)*f+np.sin(b)*u)
    ok(abs(px[1]) < 1e-6 and abs(px[0]-640) < 1e-6, 'vfov at the top edge')
ok(abs(pf.street_vfov(78)-53.7) < .1, '78 degrees across is what the game shows at 54 upright')
ok(pf.FOV[1] <= 78.4, 'never wider than the game can render at 16:10')

# 3. Rays and projection are inverse to each other.
rays = pf.street_rays(73, 11, 66)
for j, i in ((0, 0), (799, 1279), (123, 987), (400, 640)):
    px, _ = pf.street_project(cam, 73, 11, 66, cam+7*rays[j, i])
    ok(np.allclose(px, [i+.5, j+.5]), 'rays <-> project')

# 4. A synthetic panorama: a coloured dot painted where a world direction falls
# is found at the pixel street_project() names, for a tilted panorama too.
from scipy.spatial.transform import Rotation
W, H = 4000, 2000
for seed, (yaw, pitch, hfov) in enumerate(((15, 5, 70), (250, 12, 48), (130, -6, 78))):
    R = Rotation.from_euler('xyz', [20+seed*31, -35+seed*50, 80*seed+7], degrees=True).as_matrix()
    pano = np.zeros((H, W, 3), np.uint8)
    f, r, u = pf.street_axes(yaw, pitch)
    targets = [cam+30*f, cam+30*f+8*r+3*u, cam+30*f-11*r-5*u, cam+30*f+4*r+6*u]
    for t in targets:
        i, j = pf.pano_pixels((t-cam) @ np.linalg.inv(R).T, W, H)
        cv2.circle(pano, (int(round(float(i))), int(round(float(j)))), 9, (255, 255, 255), -1)
    img = pf.street_render(pano, R, yaw, pitch, hfov)
    ok(img.shape == (800, 1280, 3), 'size of the view')
    n, _, stats, cent = cv2.connectedComponentsWithStats((img[..., 0] > 128).astype(np.uint8))
    ok(n-1 == len(targets), f'all dots in the frame ({n-1})')
    for t in targets:
        px, _ = pf.street_project(cam, yaw, pitch, hfov, t)
        ok(np.hypot(*(cent[1:]-px).T).min() < 1.5, f'dot at the projected pixel {px}')

# 5. The same reading of a panorama as `detail`: sample() and street_render()
# give one colour for one wall point seen by one camera.
rng = np.random.default_rng(5)
pano = cv2.GaussianBlur(rng.integers(0, 255, (1000, 2000, 3), np.uint8), (0, 0), 6)
R = Rotation.from_euler('xyz', [95, 12, -140], degrees=True).as_matrix()
w = pf.wall_of(dict(key='t', g=[0, 0, 12, 5, 1, 8]))
eye = (5., 14., 1.2)                                      # along, out, over the base
c = np.array([w['x0']+eye[0]*w['tx']+eye[1]*w['nx'], w['y0']+eye[2], w['z0']+eye[0]*w['tz']+eye[1]*w['nz']])
u, v = np.meshgrid(np.linspace(1, 12, 6), np.linspace(.5, 6, 5))
rgb, _ = pf.sample(lambda name: pano, 'x', R, w, (0., 0.), eye, u, v)
world = np.stack([w['x0']+u*w['tx'], w['y0']+v, w['z0']+u*w['tz']], -1)
yaw, pitch, hfov, fits, need = pf.street_frame(c, world.reshape(-1, 3))
ok(fits and 20 < need < 78, 'the wall fits the frame')
img = pf.street_render(pano, R, yaw, pitch, hfov).astype('f')
px, depth = pf.street_project(c, yaw, pitch, hfov, world)
got = cv2.remap(img, (px[..., 0]-.5).astype('f'), (px[..., 1]-.5).astype('f'), cv2.INTER_LINEAR)
ok(np.abs(got-rgb).max() < 6, f'detail and street read the same pixel ({np.abs(got-rgb).max():.1f})')

# 6. street_frame() holds every point within FILL of the frame and centres them.
pts = np.array([[0, 0, 0], [14, 0, 3], [14, 9, 3], [0, 9, 0], [5, 12, 1]], float)
for c in ([7, 1.9, 30], [-20, 1.9, 22], [40, 2.5, -15]):
    yaw, pitch, hfov, fits, need = pf.street_frame(np.array(c, float), pts)
    px, depth = pf.street_project(c, yaw, pitch, hfov, pts)
    ok(fits and (depth > 0).all(), 'fits')
    x, y = (px[:, 0]-640)/640, (px[:, 1]-400)/400
    ok(max(abs(x).max(), abs(y).max()) <= pf.FILL+.01 or hfov == pf.FOV[0], f'inside the frame {abs(x).max():.2f} {abs(y).max():.2f}')
    ok(abs(x.max()+x.min()) < .03, f'centred across {x.max()+x.min():.3f}')
yaw, pitch, hfov, fits, need = pf.street_frame(np.array([7, 1.9, 6.]), pts)
ok(not fits and hfov == pf.FOV[1], 'too near: the widest field and fits = False')

# 7. Sight: a higher building between hides the wall, a lower one and none do not.
cams, eyes = np.array([[0., 30.]]), np.array([1.9])
wallpt = np.array([[0., 0.]])
skip = np.array([-1.])
ok(not pf.street_block(cams, eyes, wallpt, np.empty((0, 5)), skip, 6., 0.)[0, 0], 'open')
ok(pf.street_block(cams, eyes, wallpt, np.array([[-5., 15, 5, 15, 9.]]), skip, 6., 0.)[0, 0], 'hidden by a higher house')
ok(not pf.street_block(cams, eyes, wallpt, np.array([[-5., 15, 5, 15, 2.]]), skip, 6., 0.)[0, 0], 'a low shed does not hide')
ok(not pf.street_block(cams, eyes, wallpt, np.array([[3., 15, 9, 15, 9.]]), skip, 6., 0.)[0, 0], 'a house beside does not hide')
# The laser: a hedge of returns before the wall hides it.
wall3 = np.array([[x, y, 0.] for x in np.linspace(-4, 4, 9) for y in (2., 4.)])
hedge = np.array([[x, y, 12.] for x in np.arange(-8, 8, .05) for y in np.arange(.5, 6, .05)], 'f')
ok(pf.street_laser(np.array([0, 1.9, 30.]), wall3, np.empty((0, 3), 'f')) == 0, 'no returns, all clear')
ok(pf.street_laser(np.array([0, 1.9, 30.]), wall3, hedge) > .95, 'a hedge hides the wall')
ok(pf.street_laser(np.array([0, 1.9, 30.]), wall3, hedge[hedge[:, 0] > 30]) == 0, 'returns elsewhere do not')

# 8. Study of one building on an invented street: the frontal position wins and
# the result is a camera that holds the building.
b = dict(i=1, seg=np.array([[0, 0, 10, 0], [10, 0, 10, -8], [10, -8, 0, -8], [0, -8, 0, 0.]]), base=0., eave=6., top=8., own=0)
b['c'], b['r'] = np.array([5., -4.]), float(np.hypot(5, 4))
route = [(f'{1700000000+k}.000000.jpg', float(x), 1.9, 18.) for k, x in enumerate(np.arange(-40, 50, 2.))]
got = pf.street_study((b, route, np.empty((0, 5))))
ok(1 <= len(got['views']) <= 3, 'one to three views')
first = got['views'][0]
ok(abs(first['cam'][0]-5) < 9 and first['fits'] and first['clear'] == 1, f"the frontal position first ({first['cam']})")
ok(abs((first['yaw']+180) % 360-180) < 25, 'looking north at the house')
box = np.array([[x, y, z] for x in (0, 10) for y in (0, 8) for z in (0, -8)], float)
px, depth = pf.street_project(first['cam'], first['yaw'], first['pitch'], first['hfov'], box)
ok((depth > 0).all() and (px[:, 0] > 0).all() and (px[:, 0] < 1280).all() and (px[:, 1] > 0).all() and (px[:, 1] < 800).all(), 'the whole house and its roof in the frame')
ok(pf.street_study((b, [], np.empty((0, 5))))['views'] == [], 'no positions, no views')
ok(pf.street_study((b, [('1700000000.000000.jpg', 5., 1.9, 400.)], np.empty((0, 5))))['views'] == [], 'too far')
blocked = pf.street_study((b, route, np.array([[-60., 9, 70, 9, 12.]])))
ok(blocked['views'] == [], 'a terrace of higher houses between hides it')

# 9. The list: priority, groups and the stable parts of a run.
known = {i: (x, 0.) for i, x in ((4050, -650.), (-7, -330.), (-8, 900.), (-9, -100.), (1635, -1400.))}
rows = bl.order({**known, **{i: (0., 0.) for i in bl.reported()}, **{i: (0., 0.) for i in bl.changed()}})
groups = ''.join(r[1] for r in rows)
ok(groups == ''.join(sorted(groups)), 'a before b before c before d')
ok(rows[0][0] == bl.REPORTED[0] and {4050, 4270, 1635, 4801, 6535} <= {r[0] for r in rows if r[1] == 'a'}, 'reported first')
ok(len({r[0] for r in rows}) == len(rows), 'every building once')
ok(dict((r[0], r[1]) for r in rows)[-7] == 'c' and dict((r[0], r[1]) for r in rows)[-8] == 'd', 'centre and rest')
ch = bl.changed()
ok(all(i < 10**6 for i in ch) and 6535 in ch and 4050 in ch and 'windows64' in ch[4050], 'changed buildings by their file')
view = dict(name='1.jpg', cam=[1., 2., 3.], above=1.9, yaw=10., pitch=2., hfov=50., fits=True, dist=20., seen=.3, frame=.2, clear=1., lit=None, glare=False)
plan = {4050: [view, view], -7: [view], -8: [], -9: None, 1635: [view, view, view]}
out, unseen, tally = bl.build(plan, {**known, **{i: (0., 0.) for i in bl.reported()}})
ok([b['i'] for b in out][-1] == -7 and {b['i'] for b in out} == {4050, -7, 1635}, 'only seen buildings are listed')
ok(-8 in unseen['d'] and -9 in unseen['c'] and 565 in unseen['a'], 'the unseen are named')
ok(pf.street_view(out[0]['v'][0])['x'] == 1. and pf.street_view(out[0]['v'][0])['hfov'] == 50. and len(out[0]['v'][0]) == len(bl.COLS), 'columns of a view')
spec = dict(buildings=[dict(i=k, g='a' if k < 5 else 'b' if k < 30 else 'c', why=[], v=[out[0]['v'][0]]*(1+k % 3)) for k in range(60)])
allp = pf.street_parts(spec)
ok(all(len(q) <= pf.STREET_PART for _, q in allp) and sum(len(q) for _, q in allp) == sum(len(b['v']) for b in spec['buildings']), 'parts hold every view')
some = pf.street_parts(spec, first=20)
ok(some == allp[:len(some)] and {r[1] for _, q in some for r in q} >= set(range(20)) and len(some) < len(allp), 'a short run is the beginning of the long one')
ab = pf.street_parts(spec, groups='ab')
ok(ab == allp[:len(ab)] and {r[1] for _, q in ab for r in q} >= set(range(30)), 'groups a and b')
ok(pf.street_parts(spec, first=0) == [] and pf.street_parts(spec, groups='c') == [], 'nothing asked, nothing cut')
ok(len({r[0] for _, q in allp for r in q}) == sum(len(q) for _, q in allp), 'keys are unique')

# 10. The committed list agrees with its own counts and holds no picture.
listing = ROOT/'scripts/street-views66.json'
if listing.exists():
    d = json.loads(listing.read_text(encoding='utf-8'))
    ok(d['cols'] == bl.COLS and d['counts']['seen'] == len(d['buildings']), 'counts')
    ok(d['counts']['seen']+d['counts']['unseen'] == d['counts']['buildings'], 'seen + unseen = all')
    ok(''.join(b['g'] for b in d['buildings']) == ''.join(sorted(b['g'] for b in d['buildings'])), 'priority order')
    ok(all(1 <= len(b['v']) <= 3 for b in d['buildings']), 'one to three views each')
    for b in d['buildings'][::37]:
        for row in b['v']:
            v = pf.street_view(row)
            ok((pf.FOV[0] if b['g'] != 'a' else pf.FAR_SMALL*1.6) <= v['hfov'] <= pf.FOV[1] and -12 <= v['pitch'] <= 30 and 0 <= v['yaw'] < 360 and v['name'].endswith('.jpg'), 'a sane camera')

# 11. A run on an empty source ends without a crash and writes nothing.
with tempfile.TemporaryDirectory() as t:
    t = Path(t)
    (t/'src').mkdir()
    (t/'list.json').write_text(json.dumps(dict(size=[1280, 800], buildings=[dict(i=1, g='a', why=[], v=[out[0]['v'][0]])])))
    ok(pf.street(t/'src', t/'list.json', t/'out') is False and not list((t/'out').glob('*.zip')), 'no panoramas, no result')
    (t/'none.json').write_text(json.dumps(dict(buildings=[])))
    ok(pf.street(t/'src', t/'none.json', t/'out') is False, 'an empty list')

# 12. A whole run on an invented survey archive: one synthetic panorama with a
# white dot where the camera of the list looks. The dot is in the middle of the
# written picture, the manifest repeats the camera, a second run skips the part.
from zipfile import ZipFile
with tempfile.TemporaryDirectory() as t:
    t = Path(t)
    (t/'src').mkdir()
    name = '1700000000.000000.jpg'
    table = f'#timestamp imgname x y z qx qy qz qw\n1700000000.000000 pano/{name} -355899.839620 -1272371.415613 208.214249 0.281868 -0.610361 0.642885 -0.367027\n'
    (t/'poses').mkdir()
    (t/'poses/panoramicPoses.csv').write_text(table)
    c, R, _ = pf.read_poses(t/'poses')[name]
    yaw, pitch, hfov = 143., 7., 58.
    pano = np.full((1500, 3000, 3), 30, np.uint8)
    i, j = pf.pano_pixels(pf.street_axes(yaw, pitch)[0] @ np.linalg.inv(R).T, 3000, 1500)
    cv2.circle(pano, (int(round(float(i))), int(round(float(j)))), 12, (255, 255, 255), -1)
    with ZipFile(t/'src/survey.zip', 'w') as z:
        z.writestr('rec/panoramicPoses.csv', table)
        z.writestr(f'rec/pano/{name}', cv2.imencode('.jpg', pano)[1].tobytes())
    row = [name, round(float(c[0]), 3), 1.5, round(float(c[2]), 3), 1.9, yaw, pitch, hfov, True, 20., .4, .2, 1., None, False]
    lost = ['1600000000.000000.jpg']+row[1:]
    more = [dict(i=20+k, g='b', why=[], v=[row]*3) for k in range(10)]
    (t/'list.json').write_text(json.dumps(dict(size=[1280, 800], cols=bl.COLS, buildings=[dict(i=11, g='a', why=['reported'], v=[row, lost]),
                                                                                         dict(i=12, g='b', why=[], v=[row])]+more)))
    ok(pf.street(t/'src', t/'list.json', t/'out', groups='a') is True, 'the run ends well')
    done = json.loads((t/'out/HOTOVO.json').read_text())
    ok(done['views'] == 29 and done['planned'] == 30 and done['missingPanoramas'] == 1 and done['parts'] == 1, f'HOTOVO {done}')
    man = json.loads((t/'out/manifest.json').read_text())['views']
    ok(list(man)[:2] == ['11_0', '12_0'] and '11_1' not in man and man['11_0']['yaw'] == yaw and man['11_0']['hfov'] == hfov and man['11_0']['moved'] < .01
       and man['11_0']['size'] == [1280, 800] and abs(man['11_0']['vfov']-pf.street_vfov(hfov)) < .01, 'the manifest holds the camera')
    with ZipFile(t/'out/street_000.zip') as z:
        ok(len(z.namelist()) == 31 and {'lost.json', 'result.json', 'views/11_0.webp', 'views/12_0.webp'} <= set(z.namelist()), 'contents of a part')
        img = cv2.imdecode(np.frombuffer(z.read('views/11_0.webp'), np.uint8), cv2.IMREAD_COLOR)
    ok(img.shape == (800, 1280, 3), 'the picture is 1280 x 800')
    ys, xs = np.nonzero(img[..., 1] > 150)
    ok(len(xs) > 50 and abs(xs.mean()-640) < 2 and abs(ys.mean()-400) < 2, f'the dot is in the middle ({xs.mean():.1f}, {ys.mean():.1f})')
    stamp = (t/'out/street_000.zip').stat().st_mtime_ns
    ok(pf.street(t/'src', t/'list.json', t/'out') is True and (t/'out/street_000.zip').stat().st_mtime_ns == stamp, 'a finished part is kept')
    ok((t/'out/street_001.zip').exists() and json.loads((t/'out/HOTOVO.json').read_text())['views'] == 32, 'a longer run adds parts')
    # pair.py reads the same manifest and the pictures of the run.
    import pair
    cams = pair.cameras(t/'out/manifest.json')
    ok(cams['12_0']['cam'] == row[1:4] and {'11_0', '12_0', '29_2'} <= set(pair.photos(t/'out')), 'pair.py reads the run')
    ok(pair.cameras(t/'list.json')['11_1']['hfov'] == hfov and abs(pair.cameras(t/'list.json')['11_0']['vfov']-man['11_0']['vfov']) < .01, 'and the list alone')
    wide = np.zeros((800, 1280, 3), np.uint8)
    cv2.circle(wide, (640+200, 400-100), 5, (255, 255, 255), -1)
    v = dict(cams['11_0'])
    k = np.tan(np.radians(v['vfov'])/2)/np.tan(np.radians(54)/2)
    cut = pair.crop_game(wide, v, 54.)
    ys, xs = np.nonzero(cut[..., 0] > 100)
    ok(abs(xs.mean()-(640+200/k)) < 1.5 and abs(ys.mean()-(400-100/k)) < 1.5, 'the middle of a 54 degree render is the narrower view')

print('street66_test ok,', checks, 'checks')
