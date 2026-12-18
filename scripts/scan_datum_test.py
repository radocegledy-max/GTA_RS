"""Synthetic verification, no files written. Run from the project root."""
from copy import deepcopy
import numpy as np
from scan_datum import CELL, diagnose, surfaces, verticals, wall_tie, check_registration, terrain_trial

def patch(d):
    x,z=np.mgrid[:8,:8].reshape(2,-1)*CELL+.61
    ref=(x-z)*.025
    return np.column_stack((x,z,ref+d,ref,ref,np.full(64,10.),np.where(x<4.2,1.3,3.8)))

def run():
    # A thin vertical facade has no horizontal extent. Two horizontal
    # levels do not collapse into one false mean even at the same XZ.
    x,z=np.mgrid[:4,:4].reshape(2,-1)*.27
    y=x*.05
    xx=np.tile(x,2);zz=np.tile(z,2);yy=np.r_[y,y+1.1]
    green=np.zeros_like(xx,dtype=bool);c=np.zeros_like(xx)
    flat=surfaces(xx,yy,zz,green,c,c)
    assert len(flat)==2
    assert np.allclose(flat[:,2],[.02025,1.12025])
    assert not len(surfaces(xx,yy,c,green,c,c))
    assert not len(surfaces(xx,yy,zz,~green,c,c))
    assert not len(verticals(xx,yy,zz,green,c,c))
    assert len(verticals(xx,np.arange(len(xx))*.15,zz,green,c,c))==1

    # Overlapping strata, disjoint ground levels, sparse controls.
    a=patch(1.3)
    assert diagnose(np.vstack((a,patch(0))))['status']=='layered'
    assert diagnose(np.vstack((a[:32],patch(0)[32:])))['status']=='split'
    assert diagnose(a[:8])['status']=='sparse'
    assert diagnose(patch(.04))['status']=='aligned'
    assert diagnose(patch(-1.6))['status']=='shifted'
    assert diagnose(np.vstack((a,np.repeat(a[:1],300,axis=0))))['cells']==64
    varying=patch(0)
    varying[:,2]+=np.linspace(0,1.6,64)
    assert diagnose(varying)['status']=='variable'

    # Ground only, mixed wall layers, or a separately displaced facade
    # must not trigger registration. Neither is a roof tie optional.
    wall=np.column_stack((np.arange(12),np.zeros(12),np.full(12,1.39),np.full(12,6.),np.zeros(12)))
    shifted=diagnose(a)
    assert check_registration(shifted)=='no_continuous_wall_tie'
    wrong=deepcopy(shifted)
    wall_tie(wrong,wall-[0,0,1.3,1.3,0])
    assert check_registration(wrong)=='no_continuous_wall_tie'
    mixed=deepcopy(shifted)
    wall_tie(mixed,np.vstack((wall,wall-[0,0,1.3,1.3,0])))
    assert check_registration(mixed)=='no_continuous_wall_tie'
    right_ground=diagnose(patch(.02))
    wall_tie(right_ground,wall)
    assert check_registration(right_ground)=='ground_not_displaced_or_uncertain'
    wall_tie(shifted,wall)
    assert check_registration(shifted)=='no_elevated_control'
    shifted.update(airCells=16,airBlocks=9,upperMultiCells=0,airP90=.2,airDelta=.02)
    assert check_registration(shifted)=='elevated_control_disagrees'
    shifted['airDelta']=1.36
    assert check_registration({**shifted,'dmrMinusGame':.96})=='terrain_bias_possible'
    assert check_registration({**shifted,'upperMultiCells':1})=='elevated_control_disagrees'
    assert check_registration(shifted)=='local_trial_only'
    assert shifted['testOffsetY']==-1.3  # fit only the street sample
    assert abs(shifted['testOffsetY']+shifted['airDelta'])<.08
    # A shift relative to independent bare earth is diagnostic only.
    # It remains measurable even where the game's ground is sloping.
    v=np.vstack((patch(-1.25),patch(-1.25)+[10,0,0,0,0,0,0]))
    w=wall.copy()
    w[:,2]=-1.22
    w[:,3]=8.85
    ref={'iou':.94,'h':10}
    ground=lambda x,z:np.zeros_like(x)
    trial=terrain_trial(v,w,ref,ground)
    assert trial['result']=='bpv_trial_only'
    assert trial['trialOffsetBpv']==1.25
    assert trial['holdoutP90']==0 and trial['tiedColumns']==12
    assert terrain_trial(v,w,{'iou':.62,'h':10},ground) is None
    clipped=w.copy()
    clipped[:,3]-=3
    assert terrain_trial(v,clipped,ref,ground)['result']=='insufficient_upper_control'
    inconsistent=np.vstack((w,w-[0,0,1.2,1.2,0]))
    assert terrain_trial(v,inconsistent,ref,ground)['result']=='conflicting_columns'
    # No DMR shift should be suggested where the DEM alone is wrong.
    v[:,2]=v[:,4]
    v[:,3]+=2.8
    assert terrain_trial(v,w,ref,ground) is None
    print('Passed horizontal/vertical, split and duplicate layers, false controls, and independent offset recovery.')

if __name__=='__main__':run()
