"""Refit the school oval and verify paint against both current and older aerials.

python3 scripts/dobsinskeho108_check.py /path/to/ortho
GKÚ Bratislava / NLC Ortofotomozaika SR tiles, 528 px across 88 m,
top left local (-890,316). Images are not stored in the repository.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
from scipy.optimize import least_squares

def tile(cycle):
    image = np.array(Image.open(Path(sys.argv[1])/f'Ortofoto_{cycle}--890-316-528.jpg'),dtype=float)
    assert image.shape==(528,528,3)
    return image

def rotation(a):
    t = np.deg2rad(a)
    return np.array([[np.cos(t),np.sin(t)],[-np.sin(t),np.cos(t)]])

def residual(k,p):
    x,z,a,length,radius = k
    u,v = ((p-[x,z])@rotation(a).T).T
    return np.hypot(np.maximum(abs(u)-length/2,0),v)-radius

image = tile('hres')
r,g,b = image.transpose(2,0,1)
rows,cols = np.where((r>155)&(r-g>10)&(g-b>15)&(r>1.17*b))
origin = np.array([-890,316])
points = np.c_[cols+.5,rows+.5]/6+origin
initial = [-846,360,-56,46,19]
target = [-845.931,360.029,-55.589,46.17,19.33]
ok = abs(residual(initial,points))<4
train = (cols+3*rows)%5!=0
fit = least_squares(residual,initial,args=(points[train&ok],),loss='soft_l1').x
print('Fitted x, z, angle, straight and radius',fit)
assert np.all(abs(fit-target)<[.08,.08,.08,.15,.06])
test = residual(fit,points[~train&ok])
assert len(test)>5800 and abs(np.median(test))<.09
assert np.mean(abs(test)<2.08)>.955
print('Held out',len(test),'clay pixels. Within 2.08 m of the fitted centreline',round(np.mean(abs(test)<2.08),4))

def sample(array,u,v):
    x,z = ((np.stack([u,v],axis=-1)@rotation(target[2])+target[:2]-origin)*6-.5).T
    return map_coordinates(array.mean(2),[z,x],order=1).T

# A visible stripe should be brighter than the adjacent pavement.
# Compare the same seven axes in two independent image cycles.
for aerial,min_v,min_u in ((image,3,11),(tile('2cyklus'),6,20)):
    u,v = np.meshgrid(np.arange(-15,15,.10),[-11.04,-8.08,9.88,12.80])
    cross = (sample(aerial,u,v)-.5*(sample(aerial,u,v-.37)+sample(aerial,u,v+.37))).mean(1)
    u,v = np.meshgrid([-9.66,-.68,8.38],np.arange(-6,8,.10))
    along = (sample(aerial,u,v)-.5*(sample(aerial,u-.37,v)+sample(aerial,u+.37,v))).mean(0)
    print('Paint contrast',cross.round(2),along.round(2))
    assert np.min(cross)>min_v and np.min(along)>min_u
