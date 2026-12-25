# Hand-digitised parking lots (see build.py). Frame: c = centre [x,z], ang = degrees;
# u = (cos, sin), v = (-sin, cos). r = (u0,u1,v0,v1). Row: axis = direction the row
# runs along, front = side of the aisle ('lo'/'hi' of the other axis).
def dbl(u0,u1,v0,v1,axis='v',**k):
    # two rows back to back, one line down the middle
    if axis=='v':
        m=(u0+u1)/2;return [dict(r=(u0,m,v0,v1),axis='v',front='lo',back=True,**k),dict(r=(m,u1,v0,v1),axis='v',front='hi',**k)]
    m=(v0+v1)/2;return [dict(r=(u0,u1,v0,m),axis='u',front='lo',back=True,**k),dict(r=(u0,u1,m,v1),axis='u',front='hi',**k)]
def isl(u0,u1,v0,v1,rnd=1.5,**k):return dict(r=(u0,u1,v0,v1),round=rnd,**k)
PV=dict(surf='pavers')
LOTS=[]
LOTS.append(dict(id='kaufland-n',name='Kaufland, severné parkovisko',c=[-160,790],ang=24.8,surface='asphalt',
 evidence='ortofoto 2024: asfaltové uličky 5,5-6,5 m, medzi nimi 4 svetlé dláždené dvojrady 10-10,5 m (rozstup osí 16 m), živé ploty na koncoch, priečny chodník; SZ roh pod chýbajúcou dlaždicou ortofota - obrys tam vedený rovno (neoverené)',
 outline=[(-30,-44.5),(24,-44.5),(31,-41),(36.5,-33),(36.5,-2),(39.8,-2),(39.8,55.5),(17.5,55.5),(14.5,51),(14.5,23),(-38.3,23),(-38.3,-36),(-31,-38)],
 rows=[dict(r=(-38.3,-33.8,-16,11),axis='v',front='hi',note='severná časť radu pod chýbajúcou dlaždicou ortofota, nekreslená',**PV)]
  +dbl(-28.3,-17.8,-34.5,-6,**PV)+dbl(-28.3,-17.8,-2,13.5,**PV)
  +dbl(-12.3,-1.8,-35,-6,**PV)+dbl(-12.3,-1.8,-2,14,**PV)
  +dbl(4.2,13.7,-34.5,-6,**PV)+dbl(4.2,13.7,-2,14.5,**PV)
  +[dict(r=(20.1,25.1,-33,-19),axis='v',front='lo',back=True,**PV),dict(r=(20.1,25.1,-13.5,-6),axis='v',front='lo',back=True,note='medzi radmi prístrešok na vozíky',**PV),dict(r=(25.1,30.1,-33,-6),axis='v',front='hi',**PV)]
  +dbl(20.1,30.1,-2,47,**PV)
  +[dict(r=(9,14.5,26,46),axis='v',front='hi',**PV)],
 islands=[isl(-28.3,-17.8,-38.5,-34.5),isl(-28.6,-18.2,13.5,17.5),isl(-12.3,-1.8,-38.5,-35),isl(-12.6,-2.2,14,17.5),isl(4.2,13.7,-38.5,-34.5),isl(4,13.7,14.5,17.5),
          isl(20.1,30.1,-37,-33),isl(20.1,30.1,47,51),isl(-38.3,-33.8,11,15,1)],
 patches=[dict(r=(-38.3,36.5,-5.6,-2.2),surf='pavers',tint=[1,.93,.9],note='priečny dláždený chodník'),
          dict(r=(20.1,25.1,-19,-13.5),surf='pavers',note='plocha pod prístreškom na vozíky'),
          dict(r=(35.5,39.8,12,55),surf='pavers',note='svetlý pás pri stene budovy; biele značky po ~4 m, účel neoverený - bez čiar')]))
AS=dict(phase=True,lines=True)   # painted lines visible on the photo
LOTS.append(dict(id='tesco-main',name='Tesco, hlavné parkovisko',c=[-1470,-490],ang=35.25,surface='asphalt',
 evidence='ortofoto 2024: asfalt, biele čiary státí zreteľné; 4 dvojrady medzi ostrovčekmi, rad pri severnom, západnom a južnom okraji, šikmé vyhradené státia pri budove',
 outline=[(-7.5,0.5),(57,0.5),(57,25),(59.5,27),(59.5,40),(65,40),(65,65),(61,74),(62.5,81.3),(-5.5,81.3),(-5.5,74.5),(-9,70),(-9,62),(-10.5,59.5),(-15,59.5),(-15,6.5),(-12,6.5),(-7.5,3)],
 rows=[dict(r=(-7,43.5,0.5,5.5),axis='u',front='hi',**AS),dict(r=(-15,-9.5,7.5,58.5),axis='v',front='hi',**AS)]
  +dbl(3,45.5,12.5,22.5,'u',**AS)+dbl(0.5,48,27.5,37.5,'u',**AS)+dbl(0.5,50,43.5,53.5,'u',**AS)+dbl(27,52.5,59.5,69.5,'u',**AS)
  +[dict(r=(-3,62,75.5,81.2),axis='u',front='lo',**AS),
    dict(r=(59.5,65,40,64.5),axis='v',front='lo',lines=True,pitch=3.5,stalls=7,start=0,skew=-2,how='7 šikmých vyhradených státí spočítaných na fotke (modré značky po 3,5 m)')],
 islands=[isl(-3.5,3,12.5,22.5,2.6),isl(45.5,51,12.5,22.5,2.6,paved=True),isl(-3.2,0.5,27.5,37.5,1.8),isl(48,54,27.5,37.5,2.6,paved=True),
          isl(-3.5,0.5,43.5,53.5,1.8),isl(50,56,43.5,53.5,2.6,paved=True),isl(-3.5,0,59.5,69.5,1.7),isl(52.5,58.5,59.5,69.5,2.6,paved=True),isl(43.5,47.5,1.5,7,1.8,paved=True)]))
LOTS.append(dict(id='tesco-north',name='Tesco, parkovisko pri severnej stene',c=[-1470,-490],ang=35.25,surface='asphalt',
 evidence='ortofoto 2024: asfalt s bielymi čiarami, dvojrad v strede, rad pri stene budovy, krátky rad na južnom konci',
 outline=[(30.5,-88),(56.5,-88),(56.5,-25),(47,-25),(47,-12.5),(31,-12.5),(30.5,-20)],
 rows=dbl(36.5,46.5,-87,-27.5,'v',**AS)+[dict(r=(52,56.5,-82,-28),axis='v',front='lo',**AS),dict(r=(32,42.5,-19,-13.5),axis='u',front='lo',**AS)],
 islands=[isl(36.5,46.5,-27.5,-25,1,paved=True),isl(43,47,-20,-12.5,1.8,paved=True)]))
LOTS.append(dict(id='tesco-nw',name='Predajňa pri Tescu (sever), parkovisko',c=[-1457,-560],ang=3.5,surface='asphalt',
 evidence='ortofoto 2024: asfaltové uličky, státia na svetlej dlažbe: rad pri budove, dvojrad v strede, rad pri južnom okraji; rytmus zaparkovaných áut',
 outline=[(-30,-25.5),(41,-25.5),(41,-11),(37,-8),(35,-0.5),(28,4.5),(27.5,10),(-37,10),(-38,-8),(-36,-10.5),(-38,-11),(-38,-19),(-30,-19)],
 rows=[dict(r=(-29,40,-25,-19.5),axis='u',front='hi',**PV)]+dbl(-36,34,-10.5,-0.5,'u',**PV)+[dict(r=(-36,27,4.5,9.8),axis='u',front='lo',**PV)]))
RED=[1.28,1.02,.94]
LOTS.append(dict(id='kaufland-s',name='Obchodné centrum južne od Kauflandu, parkovisko',c=[-200,900],ang=24.25,surface='asphalt',
 evidence='ortofoto 2024: asfaltové uličky so šípkami, státia na svetlej dlažbe v dvojradoch 9,5-10 m, ostrovčeky so stromami na koncoch radov, červené dláždené chodníky medzi radmi',
 outline=[(-56,-41),(-8,-41),(-8,-36),(8.5,-36),(8.5,-7.5),(39,-7.5),(39,-13),(73,-13),(73,24.5),(-34,24.5),(-34,19.5),(-56,19.5)],
 rows=dbl(-43,-21,-33,-23.5,'u',**PV)+dbl(-43,-21,-17,-7,'u',**PV)
  +[dict(r=(-43,-20,0.5,5.5),axis='u',front='lo',**PV),dict(r=(-43,-20,7.5,12.5),axis='u',front='hi',**PV),
    dict(r=(-3,65,0.5,5.5),axis='u',front='lo',**PV),dict(r=(-3,65,7.5,12.5),axis='u',front='hi',**PV),
    dict(r=(-34,70,19.5,24.5),axis='u',front='lo',**PV),dict(r=(39.5,71,-13,-7.5),axis='u',front='hi',**PV)]
  +dbl(-5.5,4,-24,-12,'v',**PV),
 islands=[isl(-50,-44,-33,-23.5,2.5),isl(-20.5,-14,-33,-23.5,2.5),isl(-50,-44,-17,-7,2.5),isl(-20.5,-15,-17,-7,2.5),isl(-50,-45,0.5,12.5,2.3),isl(-20,-14.5,0.5,12.5,2.5),
          isl(-9,-3,0.5,12.5,2.5),isl(65,71,0.5,12.5,2.5),isl(-7,4.5,-35,-24,3),isl(-5.5,4,-12,-7,2)],
 patches=[dict(r=(-45,-20,5.5,7.5),surf='pavers',tint=RED,note='červený chodník medzi radmi'),dict(r=(-3,65,5.5,7.5),surf='pavers',tint=RED,note='červený chodník medzi radmi')]))
PR=dict(surf='pavers',tint=RED)
LOTS.append(dict(id='zapad-kruhac',name='Predajňa pri kruhovom objazde (Sídlisko Západ), parkovisko',c=[-846,-232],ang=34.2,surface='asphalt',
 evidence='ortofoto 2024: asfaltové uličky, státia na červenej dlažbe v dvoch dvojradoch a v rade pri južnom okraji a pri budove, rad na asfalte pri západnom okraji; rytmus áut',
 outline=[(-33,-24),(20,-24),(20,-28.5),(36,-28.5),(37,-4),(31,-1),(22,2),(20,8),(19,13),(17,18.5),(17,24),(-25,24),(-25,18),(-33,18)],
 rows=[dict(r=(-21,30,-15,-10),axis='u',front='lo',back=True,**PR),dict(r=(-21,22,-10,-5),axis='u',front='hi',**PR),
       dict(r=(-21,17,1.5,6.5),axis='u',front='lo',back=True,**PR),dict(r=(-20,9,6.5,11.5),axis='u',front='hi',**PR),
       dict(r=(-23,17,18.5,24),axis='u',front='lo',**PR),dict(r=(-33,-27,-17,18),axis='v',front='hi'),dict(r=(20,35,-28.5,-23),axis='u',front='hi',**PR)]))
LOTS.append(dict(id='betonka-480-600',name='Betónová plocha pri halách (-480, 600)',c=[-480,600],ang=13.25,surface='concrete',
 evidence='ortofoto 2024: svetlá betónová panelová plocha 65 x 41 m, v škárach nálety; státia ani čiary nevidno - len plocha',
 outline=[(-30,-41),(34,-41),(35.5,0.5),(-30,0.5)],rows=[]))
NL=dict()   # cars only, no painted lines visible
LOTS.append(dict(id='panely-640-930',name='Panelové parkovisko pri hale (640, 930)',c=[640,930],ang=45.25,surface='concrete',
 evidence='ortofoto 2024: betónové panely 3 x 3 m, autá stoja v stĺpcoch po jednom na panel; maľované čiary nie sú - rady sú zapísané kvôli počtu, nekreslia sa',
 outline=[(-36,-44),(19.5,-44),(19.5,2.5),(-39.5,2.5),(-39.5,-38)],
 rows=[dict(r=(-30,-25,-36,-8),axis='v',front='hi'),dict(r=(-18.5,-13.5,-43,-5),axis='v',front='lo'),dict(r=(-13.5,-8.5,-43,-5),axis='v',front='hi'),
       dict(r=(2.5,7.5,-43,1),axis='v',front='lo'),dict(r=(-30,-4,-1.5,2.5),axis='u',front='lo')]))
LOTS.append(dict(id='billa-48-258',skip='vrátené: plochu už kreslí staršia textúra rs-ground-2795 (čiary z ortofota premietnuté v materiáli); nový povrch pod ňou nebol na porovnaní lepší',name='Parkovisko (48, 258)',c=[48,258],ang=30.25,surface='asphalt',
 evidence='ortofoto 2024: asfalt, biele čiary; tri dvojrady so šrafovanými koncami a pásom stromčekov v osi, rad pri stene budovy na východe',
 outline=[(-30,-21.5),(40,-21.5),(40,-8),(47.5,-8),(47.5,32),(40,34.5),(-30,34.5)],
 rows=dbl(-18.5,31.5,-14.5,-4.5,'u',**AS)+dbl(-19,31.5,2.5,13,'u',**AS)+dbl(-18.5,32.5,20,30.5,'u',**AS)+[dict(r=(41,47,-8,31),axis='v',front='lo',**AS)]))
LOTS.append(dict(id='centrum-15-36',name='Parkovisko medzi obchodmi (-15, 36)',c=[-15,36],ang=48.25,surface='asphalt',
 evidence='ortofoto 2024: asfalt, biele čiary; západný blok 5 dvojradov + 2 rady, východný blok 2 dvojrady + 2 rady, stĺpce pri budovách',
 outline=[(-34.5,-15.5),(-7.5,-15.5),(-7.5,-33),(35,-33),(41,-27),(41,11),(37,18.5),(6,18.5),(6,82.5),(-35.5,82.5),(-35.5,42.5),(-41,42.5),(-41,-9.5),(-34.5,-9.5)],
 rows=[dict(r=(-34,-8.5,-15,-10),axis='u',front='hi',**AS)]+dbl(-28,-15.5,-4,7,'u',**AS)+dbl(-28,-8.5,12,23,'u',**AS)+dbl(-28,-8.5,28,38.5,'u',**AS)
  +dbl(-27.5,-8.5,44,54,'u',**AS)+dbl(-27.5,-8.5,59.5,69.5,'u',**AS)+[dict(r=(-27.5,-8.5,76,81.5),axis='u',front='lo',**AS),
   dict(r=(-41,-35.5,-9,11.5),axis='v',front='hi',**AS),dict(r=(-41,-35.5,17.5,27),axis='v',front='hi',**AS),
   dict(r=(3,34,-31,-26),axis='u',front='hi',**AS)]+dbl(0.5,27,-20,-10,'u',**AS)+dbl(0,28,-4,6.5,'u',**AS)
  +[dict(r=(0,36,12,17.5),axis='u',front='lo',**AS),dict(r=(35.5,40.5,-27,10),axis='v',front='lo',**AS),dict(r=(0.5,5.5,22,76),axis='v',front='lo',**AS)],
 patches=[dict(r=(-15.5,-8.5,0,5.5),surf='asphalt',note='prístrešok na vozíky - bez státí')]))
LOTS.append(dict(id='trojuholnik-114-138',name='Parkovisko (-114, 138)',c=[-114,138],ang=50,surface='asphalt',
 evidence='ortofoto 2024: asfaltová plocha, dva ostrovčeky, autá v rade pri severnom okraji a v dvojrade; čiary na fotke nevidno - nekreslia sa',
 outline=[(-9.5,-8),(-8,-15.5),(21,-14),(30,-8),(38,-5),(32,1),(3,33),(-3,33),(-9.5,27)],
 rows=[dict(r=(0,20,-13.5,-8),axis='u',front='hi')]+dbl(-2,14,-1,9,'u'),
 islands=[isl(14,19,-1,9,2.4),isl(0,4.5,14.5,22.5,2.2)]))
LOTS.append(dict(id='posta-472-38',name='Parkovisko (-472, -38)',c=[-472,-38],ang=51.25,surface='asphalt',
 evidence='ortofoto 2024: asfalt, biele čiary; tri pásy státí s ostrovčekmi na koncoch, rad pri južnom okraji',
 outline=[(-10,-17),(27.5,-17),(27.5,37.5),(22,37.5),(22,42.5),(-8,42.5),(-10,38)],
 rows=[dict(r=(-3,22,-10,-5),axis='u',front='lo',back=True,**AS),dict(r=(-3,22,-4.5,0.5),axis='u',front='hi',**AS)]+dbl(-3,20,6.5,16.5,'u',**AS)+dbl(-3,21,23,33,'u',**AS)
  +[dict(r=(-1,13,37.5,42.5),axis='u',front='lo',**AS)],
 islands=[isl(-8.5,-3,-10,0.5,2.5),isl(20.5,25,-12,-3,2),isl(-9,-3.5,6.5,16.5,2.5),isl(21,26,6.5,16.5,2.3),isl(-8.5,-3.5,23,33,2.4),isl(22,26,23,33,2)]))
LOTS.append(dict(id='haly-452-670',name='Parkovisko medzi halami (-452, 670)',c=[-452,670],ang=13.25,surface='asphalt',
 evidence='ortofoto 2024: asfaltová ulička medzi dvoma halami, po oboch stranách rad státí na svetlej dlažbe; rytmus áut',
 outline=[(-45.5,-5),(29,-5),(29,12),(-43,12),(-43,6),(-48,6),(-48,1),(-45.5,1)],
 rows=[dict(r=(-45,23.5,-5,1),axis='u',front='hi',**PV),dict(r=(-42,23.5,6,11.5),axis='u',front='lo',**PV)]))
LOTS.append(dict(id='sidlisko-1675-239',name='Parkovisko (-1675, -239)',c=[-1675,-239],ang=43.75,surface='asphalt',
 evidence='ortofoto 2024: asfalt, biele čiary zreteľné; dvojrad s deliacim pásom, rad pri južnom okraji, príjazd zo západu (v modeli cesta chýbala)',
 outline=[(-23,-17.5),(19,-17.5),(24,-11.5),(24.5,-5.5),(39.5,-5.5),(39.5,12),(-23,12),(-23,0.5),(-26,0.5),(-30,3),(-32,8),(-32,19.5),(-39.5,19.5),(-39.5,8),(-37.5,0),(-33,-5),(-27,-7.5),(-23,-9)],
 rows=[dict(r=(-14,24,-11,-6),axis='u',front='lo',**AS),dict(r=(-14,37,-5,0),axis='u',front='hi',**AS),dict(r=(-14,38,6.5,11.5),axis='u',front='lo',**AS)],
 islands=[isl(-17,-14.5,-11,0,1.2)],
 patches=[dict(r=(-14,24,-6,-5),surf='pavers',note='deliaci pás medzi radmi')]))
LOTS.append(dict(id='dvor-1698-66',name='Parkovisko vo dvore (-1698, 66)',c=[-1698,66],ang=43.25,surface='asphalt',
 evidence='ortofoto 2024: spevnená plocha medzi ulicou a budovou, stĺpec áut pri západnom okraji; čiary nevidno - nekreslia sa',
 outline=[(-8,-52),(18,-52),(18,-38),(11,-38),(11,17),(-8,17)],
 rows=[dict(r=(-6.5,-1.5,-41,16.5),axis='v',front='hi')]))
LOTS.append(dict(id='stvorec-538-89',name='Parkovisko (-538, -89)',c=[-538,-89],ang=50.75,surface='asphalt',
 evidence='ortofoto 2024: asfaltová plocha 49 x 34 m, autá v rade pri severnom a južnom okraji, v dvojrade v strede a v stĺpci na západe; čiary nevidno - nekreslia sa',
 outline=[(-25,-10.5),(23.5,-10.5),(23.5,23.5),(-21,23.5),(-21,18),(-26.5,18),(-26.5,-0.5),(-25,-0.5)],
 rows=[dict(r=(-17,23,-9.5,-4.5),axis='u',front='hi')]+dbl(-12,18,2,12,'u')+[dict(r=(-21,21,18.5,23.5),axis='u',front='lo'),dict(r=(-26.5,-21,-0.5,17.5),axis='v',front='hi')]))
LOTS.append(dict(id='skola-797-1120',name='Parkovisko (-797, 1120)',c=[-797,1120],ang=21.75,surface='pavers',
 evidence='ortofoto 2024: svetlá dláždená plocha 33 x 25 m, biele čiary zreteľné; rad pri severnom okraji, dvojrad v strede, úzke ostrovčeky',
 outline=[(-11,-12),(22,-12),(22,13.5),(-2,13.5),(-11,9)],
 rows=[dict(r=(-8.5,19.5,-12,-7),axis='u',front='hi',**AS)]+dbl(-8.5,16.5,-1.5,8,'u',**AS),
 islands=[isl(-13,-11,-14,-6.5,.8),isl(-13,-11,-1.5,8,.8),isl(16.5,18,-1,8,.6)]))
LOTS.append(dict(id='dlazba-416-312',name='Parkovisko (-416, -312)',c=[-416,-312],ang=52.25,surface='pavers',
 evidence='ortofoto 2024: svetlá dláždená plocha 46 x 29 m, biele čiary zreteľné; rad pri severnom a južnom okraji, dvojrad so zeleným pásom v osi a ostrovčekmi na koncoch',
 outline=[(-23,-10.5),(-17,-10.5),(-17,-16.5),(29,-16.5),(29,12.5),(-23,12.5)],
 rows=[dict(r=(-16,28,-16.5,-11.5),axis='u',front='hi',**AS),dict(r=(-8,18,-6.5,-2),axis='u',front='lo',**AS),dict(r=(-8,18,-1,3.5),axis='u',front='hi',**AS),dict(r=(-8,28,8.5,12.5),axis='u',front='lo',**AS)],
 islands=[isl(-12,-9,-6.5,3.5,1.4),isl(19,22,-6.5,3.5,1.4),isl(-9,19,-2,-1,.3)]))
LOTS.append(dict(id='beton-268-367',name='Parkovisko (268, 367)',c=[268,367],ang=33.25,surface='concrete',tint=[1.3,1.27,1.2],
 evidence='ortofoto 2024: svetlá betónová plocha, biele čiary; rad pri ulici, dvojrad v strede',
 outline=[(-22,1),(16,1),(16,23),(9,23),(9,32),(-3,35.5),(-31,35.5),(-31,17),(-22,17)],
 rows=[dict(r=(-21,10,1.5,7),axis='u',front='hi',**AS)]+dbl(-15.5,7,14,23.5,'u',**AS)))
LOTS.append(dict(id='sidlisko-1612-343',name='Odstavný pás pred bytovým domom (-1612, 343)',c=[-1612,343],ang=43.6,surface='asphalt',
 evidence='ortofoto 2024: obslužná komunikácia rovnobežná s ulicou, na južnej strane kolmé státia s bielymi čiarami a šrafovaním, na severnej šikmo stojace autá (čiary nevidno)',
 outline=[(-72,-16),(63,-16),(67,-10),(67,1.5),(-28,1.5),(-28,-3.5),(-72,-3.5)],
 rows=[dict(r=(-27,66,-3.5,1.5),axis='u',front='lo',**AS),dict(r=(-70,62,-15.5,-10.5),axis='u',front='hi')]))

# Looked at on the orthophoto and left alone, with the reason.
NOT_FIXED=[
 dict(id='dvor-557-459',c=[557,-459],reason='ortofoto 2024: asfaltový dvor predajne s 9 státiami pri stene, spolu asi 750 m2 - pod hranicou 800 m2, nekreslené'),
 dict(id='tesco-juh-1505-412',c=[-1505,-412],reason='južný rad Tesca je súčasťou tesco-main'),
 dict(id='dvor-483-845',c=[483,845],reason='priemyselný dvor s paletami, nie parkovisko'),
 dict(id='depo-2000-452',c=[-2000,-452],reason='autobusové depo, státia pre osobné autá na fotke nevidno - neoverené'),
 dict(id='parkovisko-678-222',c=[-678,-222],reason='ortofoto 2024: parkovisko s dvoma radmi a čiarami, asi 45 x 25 m; pri hľadaní plôch nezachytené, obrys nezmeraný - neopravené (jeden rad 16 státí kreslí parking54)'),
 dict(id='tesco-nw-dlazba',c=[-1440,-560],reason='dláždený blok SV od tesco-nw: obrys nezmeraný, nekreslené'),
]
