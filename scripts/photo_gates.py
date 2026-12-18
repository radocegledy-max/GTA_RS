"""Read the visible steel panels of Rimavská Sobota garages.

python3 scripts/photo_gates.py [--apply] [--proof /tmp/gates]
Requires Pillow and numpy. The input is the rectified camera atlas in public/,
not its scan-only pages. Review source patches again if a facade is replaced.
A colour is an estimate in the illumination of the photo, not an albedo.
"""
import argparse
from collections import defaultdict
import json
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'public/data'
SRC=ROOT/'src/data'
TARGET=SRC/'photo-gates.json'

# Manual image registration. Patches use the upper left image origin.
# Each centre x,y and width,height is a percentage of the atlas rectangle.
# Many crops contain a concrete pier or even parts of two neighbours.
# Only allow reviewed patches, in physical gate order on multi-gate walls.
patches=defaultdict(list)
def panel(x,y,keys,w=31,h=22):
    for k in keys.split():
        patches[k].append((x,y,w,h))

# Západ, the sloping garage court and the run of white overhead gates.
panel(50,60,'''808_0 811_0 814_3 817_0 948_0 962_2 1308_1 1539_3
  1938_1 1939_1 1965_2 1995_2 1996_2 2004_1 2055_2''')
panel(64,65,'560_1 993_2 1297_3 1447_2 2001_0 2012_0 2018_0 2093_1 2102_0 2110_0 2111_0 2123_0 2127_0 2131_0')
panel(40,55,'979_3 1012_1 1294_3 1301_1',26)
panel(51,46,'1969_1')
panel(32,55,'''1913_1 1914_1 1915_1 1916_1 1917_1 1918_1 1919_1 1920_1 1921_1
  1922_1 1923_1 1924_1 1927_1 1928_1 1930_1 1931_1 1932_1''')
panel(76,67,'2054_1 2079_1 2086_1 2092_1 2113_1 2116_1 2121_0 2139_1',25)
panel(67,63,'2081_2 2137_3 2074_1',25)
panel(14,61,'2061_1',19)

# Across the lane behind the centre. Images of blank rear plaster on the
# opposite edge are specifically excluded.
panel(46,68,'2206_0 2209_2 2212_2 2216_2')
panel(31,80,'2211_2',24,16)
panel(34,83,'2213_2',22,14)
panel(69,83,'2215_1',27,12)
panel(44,63,'2520_1 2578_2 2582_1 2584_2 2589_3 2590_2 2591_2')
panel(63,68,'2579_2 2581_0 2586_1 2588_2 2628_1')
panel(50,62,'''2615_2 2620_0 2622_0 2624_0 2625_2 2626_0 2627_2 2630_0
  2631_2 2632_3 2633_0 2635_0 2636_3 2857_2 2951_1 2952_1 2962_1
  2965_1 2967_1 2968_3 2981_1 2983_2 2996_2 3087_0 3089_3 3098_0''')
panel(24,59,'2948_1',18,24)
panel(51,77,'2637_2 2753_1',32,17)
panel(36,38,'2870_2',32,19)
panel(64,63,'2982_1 2986_1 3084_2')
panel(41,58,'3100_1',25,24)
panel(52,47,'2987_2',30,14)
panel(71,44,'3093_3',21,15)
panel(62,60,'2992_1',22,21)

# East. Rows with a distinct lateral offset in the projection. Sample the
# visible leaf on the correct side of the light-coloured vertical mullion.
panel(50,61,'''3175_0 3187_0 3188_0 3192_3 3245_1 3498_1 3499_1 3501_1 3502_1
  3505_4 3508_1 3512_1 3515_1 3516_3 3517_1 3518_1 3522_3 3523_1 3526_3
  3529_1 3530_1 3532_3 3533_1 3534_1 3536_1 3537_1 3538_3 3539_1 3540_1
  3541_3 3542_1 3543_1 3546_1 3547_1''')
panel(32,64,'''3170_3 3217_1 3223_2 3225_3 3227_1 3228_1 3229_2 3234_2 3235_1 3236_2
  3239_2 3241_1 3250_1 3254_1 3257_2 3265_1 3270_1 3274_2 3281_1 3282_1
  3283_2 3285_2 3288_2 3293_2 3299_2 3316_1 3317_2 3318_2 3320_1 3321_1
  3503_1 3507_3''',28,20)
panel(69,66,'3496_1 3500_3 3511_1',26,19)
panel(51,63,'''3549_3 3552_1 3553_1 3554_3 3555_1 3558_1 3560_1 3563_1
  3564_3 3567_1 3568_3 3571_1 3574_1 3575_3 3576_1 3577_2 3578_3 3579_1
  3582_3 3583_1 3584_1 3675_1 3679_1 3691_3 3693_1 3694_0
  3700_1 3708_3 3711_2 3713_1 3715_1 3719_3 3721_3 3728_3 3729_3 3730_1
  3732_2 3734_3 3735_1 3736_3 3738_2 3739_1 3741_3 3742_2 3744_3 3747_1
  3749_1 3751_1 3752_1 3753_3 3755_3 3758_3 3759_1 3760_3 3765_1 3767_1''')
panel(35,67,'3550_1 3572_1 3580_2 3585_1',24,19)
panel(72,66,'3566_3 3570_3 3591_3 3673_1 3683_1 3706_1 3714_1 3726_2',24,20)
panel(53,63,'3682_3 3685_3')
panel(52,60,'''3768_3 3769_3 3770_2 3771_3 3772_1 3774_1 3775_2 3776_3 3777_3
  3778_2 3779_1 3781_3 3782_1 3785_2 3815_1 3932_2 3952_0 4339_3 4408_0
  4429_0 4435_3 4446_1 4488_1 4455_3''')
panel(68,62,'''3788_3 3789_3 3793_3 3794_3 3795_3 3796_3 3797_1 3798_3 3800_2
  3801_3 3804_1 3807_1 3808_1 3809_1 3810_1 3811_1 3814_1''',28,20)
panel(38,63,'''4277_0 4285_3 4292_1 4309_3 4311_1 4315_1 4338_1 4341_1
  4350_1 4357_1 4365_1 4367_3 4379_1 4401_3 4404_1 4419_1 4430_1 4439_1
  4453_1 4459_1 4463_1 4484_1 4369_0 4384_1 4395_1 4438_1''',28,21)
panel(69,41,'4319_1',21,19)
panel(14,55,'4331_1',18,19)
panel(34,65,'4471_1',20,18)
panel(22,50,'4469_1',21,20)
panel(70,62,'3688_1 3690_1',20,18)
panel(28,59,'3561_1',25,17)
panel(27,65,'4464_1',16,19)
panel(24,60,'4713_2 4714_2 4715_2 4717_2 4718_2 4720_2 4722_2 4723_2 4725_2 4727_2 4729_2',24,22)
panel(65,62,'4726_1 4728_0')
panel(51,58,'''4847_1 4851_1 4852_1 4853_1 4861_4 4864_0 4865_0 4866_0 4867_0
  4868_0 4870_0 4872_0 4874_0 4875_0 4877_0 4878_0 4881_2 4882_0 4883_0 4884_0
  4886_0 4888_0 4889_0 4892_2 4893_0 4896_0 4897_0 4899_0 4902_0 4903_3
  4909_3 4910_0 4912_0 4913_2''')
panel(30,65,'4894_0',22)

# Irregular or wide frontages. Observed columns, centre and clear width
# in metres along the wall. The two sides of 1447 both have an entrance.
spans={
    '989_2':[[4.94,2.38]], '1387_1':[[3.41,3.47]],
    '1447_1':[[1.65,2.31],[4.63,2.40]], '1447_2':[[2.91,2.71]],
    '1878_3':[[3.63,2.28]], '2049_1':[[3.54,2.48]],
    '2978_0':[[2.79,2.85]], '2995_3':[[4.68,2.88]],
    '3095_2':[[1.95,2.35],[4.64,2.41]],
}
# The white row is a continuous run. Its piers measure 0.70–0.85 m
# across successive overlapping rectifications. The crops drift along
# the road, so anchor the repeated units to the surveyed party walls.
# Only use edges with a direct panel view, leaving three units untouched.
for i,length in {
    1913:3.26,1914:3.32,1915:3.26,1916:3.18,1917:3.26,1918:3.26,
    1919:3.26,1920:3.18,1921:3.32,1922:3.26,1923:3.26,1924:3.18,
    1927:3.26,1928:3.18,1930:3.26,1931:3.26,1932:3.18,
}.items():
    spans[f'{i}_1']=[[length/2,2.44]]
# Retain a wider solid pier at the observed cabinet, jamb or vent.
spans.update({
    '2012_0':[[1.83,2.22]],'2102_0':[[1.79,2.26]],
    '2123_0':[[1.96,2.30]],'2137_3':[[1.78,2.52]],
    '2632_3':[[1.36,2.40]],'2753_1':[[2.16,2.46]],
    '3089_3':[[1.64,2.32]],'3245_1':[[1.55,2.68]],
    '4338_1':[[1.36,2.34]],'4365_1':[[1.34,2.31]],
    '4367_3':[[1.32,2.26]],'4401_3':[[1.31,2.29]],
    '4404_1':[[1.36,2.36]],'4726_1':[[2.14,2.34]],
    '4874_0':[[1.29,2.27]],
})
panel(76,55,'989_2',20)
panel(53,55,'1387_1')
panel(26,36,'1447_1',23,15)
panel(73,34,'1447_1',25,15)
panel(36,56,'1878_3',16,30)
panel(66,55,'2049_1')
panel(61,44,'2978_0',20,19)
panel(56,58,'2995_3',21,31)
panel(31,62,'3095_2',25)
panel(78,62,'3095_2',25)

# These rear pictures show only continuous plaster. The other end of the
# same footprint is on the uninterrupted garage court shared with the
# paired observations 2206, 2209, 2211, 2212, 2213, 2215 and 2216.
# Correct the access axis, never borrow the neighbour's colour.
reverse={2205:2,2207:2,2208:0,2210:2,2214:1}

def read(path):
    return json.loads(path.read_bytes())

def measure(a):
    """Require a coherent painted region on both sides and both heights."""
    a=np.asarray(a,dtype='i2')
    h,w=a.shape[:2]
    if min(w,h)<7 or w*h<85:return None
    median=np.median(a,axis=(0,1))
    if not 14<=median.mean()<=248:return None
    support=np.max(abs(a-median),axis=2)<=27
    if support.mean()<.70:return None
    halves=(a[:h//2],a[h//2:],a[:,:w//2],a[:,w//2:])
    medians=[np.median(part,axis=(0,1)) for part in halves]
    if np.max(np.ptp(medians,axis=0))>22:return None
    return np.rint(median).astype(int).tolist()

def sample(image,roi):
    x,y,w,h=roi
    # Prefer the largest patch. Thin rust lines, locks, jambs and roof
    # shadows can split a patch. Try the central area then inset quadrants.
    fallback=None
    for scale,dx,dy in [(1,0,0),(.8,0,0),(.71,-.14,-.14),(.71,.14,-.14),(.71,-.14,.14),(.71,.14,.14)]:
        l,r=[round(image.width*(x+w*(dx+s*scale))/100) for s in (-.5,.5)]
        t,b=[round(image.height*(y+h*(dy+s*scale))/100) for s in (-.5,.5)]
        assert 0<=l<r<=image.width and 0<=t<b<=image.height
        rgb=measure(image.crop((l,t,r,b)))
        if rgb:return rgb,(l,t,r,b)
        if not fallback:fallback=(l,t,r,b)
    return None,fallback

def compile_gates():
    atlas=read(DATA/'rs-scan-facades.json')
    sizes=atlas['atlasSize']
    photos=set(atlas['photoKeys'])
    entries=read(SRC/'rs-wall-details.json')['entrances']
    protected=read(SRC/'west-gates.json')
    by_page=defaultdict(list)
    for k in patches:
        assert k in photos and k not in protected and len(patches[k])==len(spans.get(k,[None])),k
        page,u,v,r,t=atlas['facades'][k]
        by_page[page].append((k,(int(u*sizes),int((1-t)*sizes),1+int(r*sizes),1+int((1-v)*sizes))))
    proof={}
    colors={}
    sides={str(i):[edge] for i,edge in reverse.items()}
    for page,records in sorted(by_page.items()):
        with Image.open(ROOT/'public/textures/scan-atlases'/atlas['atlases'][page]) as src:
            for k,rect in records:
                image=src.crop(rect).convert('RGB')
                i,edge=k.split('_')
                edge=int(edge)
                if i=='1447':sides[i]=[2,1]
                # garageSurvey.js already registers the 947–1023 sloping court.
                elif not 947<=int(i)<=1023 and entries.get(i)!=edge:
                    assert i not in sides,k
                    sides[i]=[edge]
                values=[sample(image,r) for r in patches[k]]
                proof[k]=(image,values)
                if any(c for c,_ in values):colors[k]=[c for c,_ in values]
    return {'colors':colors,'entries':sides,'spans':spans},proof

def contact(proof,path):
    path.mkdir(parents=True,exist_ok=True)
    for status in (True,False):
        keys=sorted([k for k,(_,vs) in proof.items() if bool(all(c for c,_ in vs))==status],key=lambda k:int(k.split('_')[0]))
        for start in range(0,len(keys),80):
            target=Image.new('RGB',(1400,950),'#13171c');d=ImageDraw.Draw(target)
            for n,k in enumerate(keys[start:start+80]):
                image,values=proof[k]
                image=image.copy()
                x=(n%8)*175;y=(n//8)*95
                d.text((x+1,y+1),k,fill='white')
                for j,(rgb,box) in enumerate(values):
                    ImageDraw.Draw(image).rectangle(box,outline='cyan' if rgb else 'red')
                    d.rectangle((x+90+j*36,y+2,x+124+j*36,y+20),fill=tuple(rgb) if rgb else '#151515',outline='#444444')
                image.thumbnail((168,70));target.paste(image,(x+2,y+22))
            target.save(path/(('pass' if status else 'review')+str(start//80)+'.png'))

def run():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply',action='store_true')
    parser.add_argument('--proof',type=Path)
    opt=parser.parse_args()
    result,proof=compile_gates()
    if opt.proof:contact(proof,opt.proof)
    samples=result['colors']
    print(len(proof),'reviewed gate walls,',len(samples),'accepted walls,',
          len({k.split('_')[0] for k in samples}),'buildings,',
          sum(bool(c) for group in samples.values() for c in group),'colours,',
          len(result['entries']),'frontage corrections')
    encoded=json.dumps(result,sort_keys=True,separators=(',',':'))+'\n'
    if opt.apply:TARGET.write_text(encoded)
    elif not TARGET.exists() or TARGET.read_text()!=encoded:
        raise SystemExit('Results differ from checked-in data. Review --proof before using --apply.')

if __name__=='__main__':run()
