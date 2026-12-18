"""Reproducible negative controls and optional full-report integrity checks."""
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
import numpy as np
from scan_layers import camera_control, diagnose, facade_matches, ground_modes, read, review_data, TILES, HEADER, hold, fingerprints, exterior, solve, residual
import gzip

def pair(gradient=.24,delta=4.4,tilt=0,constant_x=False):
    x,z=np.meshgrid(np.arange(-3,3,.3),np.arange(-4,4,.3))
    x,z=x.ravel(),z.ravel()
    if constant_x:x*=.02
    low=7+gradient*x+.04*z
    high=low+delta+tilt*x
    n=len(x)
    data=np.zeros((n*2,8))
    data[:n,:3]=np.column_stack([x,z,low])
    data[n:,:3]=np.column_stack([x,z,high])
    data[:,7]=np.arange(n*2)
    return data

def study(data):
    return diagnose(data,dict(id=7000,flags=['higher_points'],highCells=32,top=8.2,baseY=0))

class NegativeControls(unittest.TestCase):
    def test_sloping_copy(self):
        r=study(pair())
        self.assertEqual(r['status'],'inclined')
        t=r['planes'][0]
        self.assertAlmostEqual(t['offset'],4.4)
        self.assertGreater(t['validation'],150)
        self.assertGreater(t['validationCells'],10)
        self.assertEqual(t['gradientGap'],0)
        self.assertEqual(t['validationP90'],0)
        for k in (1,3):self.assertEqual(len(t['pairs']),len(set(p[k] for p in t['pairs'])))
    def test_fit_cannot_certify_itself(self):
        points=pair()
        self.assertEqual(study(points[~hold(points)])['status'],'sparse')
    def test_bridge_decks_excluded(self):
        x,z=np.meshgrid(np.arange(20.),np.arange(6.))
        g=np.zeros((x.size,7))
        g[:,:2]=np.column_stack([x.ravel(),z.ravel()])
        second=g.copy()
        second[:,2]+=3.
        raw=np.vstack((g,second))
        self.assertTrue(ground_modes(raw)[0]['roadControl'])
        roads={'roads':[{'bridge':True,'p':[[0.,0.],[20.,0.]]}]}
        with patch('scan_layers.read',side_effect=[roads,{'adjustments':[],'roads':[]}] ):
            kept,*_=exterior(raw,np.empty((0,5)),[0.,0.])
        self.assertFalse(len(kept))
    def test_natural_second_deck(self):
        self.assertEqual(study(pair(0))['status'],'flat')
    def test_crossed_slopes(self):
        self.assertNotEqual(study(pair(tilt=.25))['status'],'inclined')
    def test_wall_strip(self):
        self.assertNotEqual(study(pair(constant_x=True))['status'],'inclined')
    def test_no_second_layer(self):
        self.assertEqual(study(pair()[:540])['status'],'sparse')
    def test_height_only_entry(self):
        d=pair()
        r=diagnose(d,dict(id=1,flags=['height'],highCells=0,top=14,baseY=0))
        self.assertEqual(r['search'],'upper_band')
        self.assertEqual(r['status'],'inclined')
    def test_exterior_and_wall(self):
        x,z=np.meshgrid(np.arange(0.,15.,1.25),np.arange(0.,12.,1.25))
        x,z=x.ravel(),z.ravel()
        ground=np.zeros((len(x),7))
        ground[:,:2]=np.column_stack([x,z])
        ground[:,2]=ground[:,3]=x*.01
        high=ground.copy();high[:,2]+=4.4
        g=np.vstack((ground,high))
        mode=ground_modes(g)[0]
        self.assertAlmostEqual(mode['offset'],4.4)
        self.assertTrue(mode['roadControl'])
        g[:,6]=15.
        self.assertFalse(ground_modes(g)[0]['roadControl'])
        a=np.array([[x,0.,.16,3.8,20] for x in range(12)])
        w=np.vstack((a,a+[0,0,4.4,4.4,0]))
        self.assertEqual(facade_matches(w,g,4.4)['tied'],12)
        self.assertEqual(facade_matches(w,g,2.1)['wallColumns'],0)
        self.assertEqual(facade_matches(w,ground,4.4)['tied'],0)
        w[12:,3]+=1.
        self.assertEqual(facade_matches(w,g,4.4)['wallColumns'],0)
    def test_route_consistency(self):
        x=np.arange(20)*1.25
        lo=np.zeros((len(x),7));lo[:,0]=x
        hi=lo.copy();hi[:,2]=5.12
        near=np.column_stack([x,np.zeros(len(x)),np.full(len(x),2.44),np.full(len(x),2.44)])
        far=near.copy();far[:,0]=x*5+100
        lower=camera_control(near,far,lo,hi)
        self.assertAlmostEqual(lower['aboveLow'],2.44)
        self.assertAlmostEqual(lower['aboveHigh'],-2.68)
        self.assertEqual(lower['consistentWith'],'lower')
        near[:,2]+=5.12
        self.assertEqual(camera_control(near,far,lo,hi)['consistentWith'],'upper')
        # A stationary camera does not contribute multiple independent cells.
        one=camera_control(near[[0]*20],far,lo,hi)
        self.assertEqual(one['cells'],1)
        self.assertIsNone(one['consistentWith'])
        self.assertIsNone(camera_control(near,far[:5],lo,hi)['consistentWith'])
        far[::2,3]+=3.
        self.assertIsNone(camera_control(near,far,lo,hi)['consistentWith'])
    def test_no_upper_street(self):
        self.assertEqual(ground_modes(np.zeros((1,7))),[])
    def test_flat_decks_not_tied_to_terrain(self):
        x,z=np.meshgrid(np.arange(15.),np.arange(10.))
        a=np.zeros((x.size,7))
        a[:,:2]=np.column_stack([x.ravel(),z.ravel()])
        a[:,2]=7
        b=a.copy();b[:,2]+=4
        self.assertFalse(ground_modes(np.vstack((a,b)))[0]['roadControl'])

def check_report(report,audit):
    """Check all stored pair IDs directly against the unmodified tile bytes."""
    from audit_returns import DATA
    results=read(report)
    rows,_,review,version=review_data(audit)
    assert version==results['auditSha256']
    assert fingerprints()==results['inputSha256']
    assert sum(rows[j]['count'] for j in review)==results['summary']['sampleCount']
    assert [r['id'] for r in results['buildings']]==[rows[i]['id'] for i in review]
    assert len(review)==results['summary']['review']
    requests={}
    for b in results['buildings']:
        for t in b['planes']:
            if t['failed']:
                assert 'pairs' not in t
                continue
            assert len(t['pairs'])==t['fit']+t['validation']
            for side in [0,2]:
                refs={(a[side],a[side+1]) for a in t['pairs']}
                assert len(refs)==len(t['pairs'])
                for i,j in refs:requests.setdefault(i,set()).add(j)
    xyz={}
    bx,bz=read(DATA/'rs-wall-alignment.json')['registration']['bias']
    for i,ids in requests.items():
        raw=gzip.decompress((TILES/results['files'][str(i)]).read_bytes())
        magic,n,x,y,z,sx,sy,sz,_=HEADER.unpack_from(raw)
        assert magic==b'SRF1' and max(ids)<n
        d=np.frombuffer(raw,'<u2',3*n,HEADER.size).reshape(3,n)
        a=np.array([x-bx,z-bz,y])+np.cumsum(d[[0,2,1]],axis=1,dtype=np.uint16).T*(np.array([sx,sz,sy])/65535.)
        for j in ids:xyz[(i,j)]=a[j]
    for b in results['buildings']:
        for t in b['planes']:
            if t['failed']:continue
            u,v=[np.array([xyz[tuple(a[k:k+2])] for a in t['pairs']]) for k in (0,2)]
            assert np.array_equal(hold(u),hold(v))
            assert hold(u).sum()==t['validation']
            assert np.linalg.norm(u[:,:2]-v[:,:2],axis=1).max()<=.21501
            assert np.all(u[:,2]>v[:,2])
            test=hold(u)
            a,c=solve(u[~test]),solve(v[~test])
            assert np.allclose(a,t['highPlane'],rtol=0,atol=.000051)
            assert np.allclose(c,t['lowPlane'],rtol=0,atol=.000051)
            diff=u[~test,:2].mean(0)@(a[:2]-c[:2])+a[2]-c[2]
            assert abs(diff-t['offset'])<.000051
            assert np.max(abs(residual(u[test],a)))<=.16
            assert np.max(abs(residual(v[test],c)))<=.16
            gap=u[test,2]-v[test,2]-(u[test,:2]-v[test,:2])@((a[:2]+c[:2])*.5)
            assert np.max(abs(gap-diff))<=.16
    print('Verified',len(review),'buildings and',len(xyz),'distinct SRF1 records')

if __name__=='__main__':
    if len(sys.argv)==3:
        check_report(Path(sys.argv[1]),Path(sys.argv[2]))
    else:unittest.main()
