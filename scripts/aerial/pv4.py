from load import *
from scipy import ndimage as nd
from PIL import Image,ImageDraw
dsm=np.load(W+'/dsm.npy',mmap_mode='r');dtm=np.load(W+'/dtm.npy',mmap_mode='r');OFF=252.217
ims=[];allp=[]
for (xa,za,xb,zb) in((-1470,960,-1080,1560),(930,840,1230,1130)):
    a,b,c,d=(int((v-o)/P) for v,o in((xa,X0),(za,Z0),(xb,X0),(zb,Z0)));s=np.s_[b:d,a:c];h=np.asarray(dsm[s])-np.asarray(dtm[s]);out=[]
    for th in(.9,1.4,1.9):
        L,n=nd.label((h>th)&(h<4.2))
        for k,sl in enumerate(nd.find_objects(L),1):
            q=L[sl]==k
            if max(q.shape)*P<9:continue
            jj,ii=np.nonzero(q);xy=np.c_[xa+(sl[1].start+ii+.5)*P,za+(sl[0].start+jj+.5)*P];cc=xy.mean(0);t=np.linalg.svd(xy-cc,full_matrices=False)[2][0];nn=np.array([-t[1],t[0]]);u=(xy-cc)@t;v=(xy-cc)@nn;hh=h[sl][q]
            co=np.linalg.lstsq(np.c_[v,np.ones(len(v))],hh,rcond=None)[0]
            if co[0]>0:nn=-nn;v=-v;co[0]=-co[0]
            v0,v1=np.percentile(v,[1.5,98.5])+[-.25,.25];u0,u1=u.min()-.25,u.max()+.25;fill=q.sum()*P*P/((u1-u0)*(v1-v0))
            if fill<.8 or v1-v0>6.5 or v1-v0<2 or u1-u0<8 or (u1-u0)/(v1-v0)<2.5:continue
            if any(abs((cc-o[0])@np.array([-o[1][1],o[1][0]]))<2.5 and abs((cc-o[0])@o[1])<o[2]/2+2 for o in out):continue
            q4=[cc+t*A+nn*B for A,B in((u0,v0),(u1,v0),(u1,v1),(u0,v1))];yy=[float(dtm[int((w[1]-Z0)/P),int((w[0]-X0)/P)])-OFF for w in q4]
            out.append((cc,t,u1-u0,[[round(float(w[0]),2),round(float(w[1]),2),round(y+float(co[1]+co[0]*B),2)] for w,y,B in zip(q4,yy,(v0,v0,v1,v1))],v1-v0,co[0],co[1],abs(t[0])))
    # a field has one orientation; sheds and trees in the same window do not
    al=np.array([o[7] for o in out]);md=np.median(al);out=[o for o in out if abs(o[7]-md)<.05]
    print(len(out),'dep',np.percentile([o[4] for o in out],[5,50,95]).round(2),'slope',np.percentile([o[5] for o in out],[5,50,95]).round(2),'mid',np.percentile([o[6] for o in out],[5,50,95]).round(2));allp+=[o[3] for o in out]
    im=Image.fromarray((np.clip(h,0,4)/4*255).astype('uint8')).convert('RGB');D=ImageDraw.Draw(im)
    for o in out:D.polygon([((w[0]-xa)/P,(w[1]-za)/P) for w in o[3]],outline=(255,60,60))
    ims.append(im)
S=Image.new('RGB',(ims[0].width+ims[1].width,max(i.height for i in ims)));S.paste(ims[0],(0,0));S.paste(ims[1],(ims[0].width,0));S.save('pv4.jpg');json.dump(allp,open(W+'/pvq2.json','w'))
M=json.load(open(W+'/mods.json'));print('garages near',sum(np.hypot(*(np.mean(b['p'],0)-[-313,1657]))<110 for b in M))
