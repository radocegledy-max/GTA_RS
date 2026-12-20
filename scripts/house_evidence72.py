"""Explain elevated registered samples without writing to audit state.

Run from the root of GTA_RS. Requires the same Python packages as audit_returns.py.
python3 -B scripts/house_evidence72.py --output /tmp/house-evidence.json
Optional --sheets /tmp/house-checks --ortho ../scratch/rs-zbgis.png renders
private diagnostic contact sheets. The imagery is never included in the JSON.
"""
from pathlib import Path
import argparse, gzip, json, subprocess, sys
import numpy as np
import shapely as sh
sys.path.insert(0,str(Path.cwd()/'scripts'))
from audit_returns import DATA,TILES,ROOT,HEADER,read,registration_offsets,Dem

def sources(rows):
    bias=read(DATA/'rs-wall-alignment.json')['registration']['bias']
    index=read(TILES/'index.json')
    registration=read(ROOT/'src/data/scan-registration.json')['tiles']
    extents=[sh.Polygon(r['p'],r.get('ho')).buffer(6.5).envelope for r in rows]
    tree=sh.STRtree(extents)
    parts=[[] for _ in rows]
    for tile in index['tiles']:
        with gzip.open(TILES/tile['file'],'rb') as f:
            header=f.read(HEADER.size)
            magic,n,x0,y0,z0,sx,sy,sz,_=HEADER.unpack(header)
            if magic!=b'SRF1' or n!=tile['n']:raise ValueError(tile['file'])
            x0-=bias[0];z0-=bias[1]
            hits=tree.query(sh.box(x0,z0,x0+sx,z0+sz))
            if not len(hits):continue
            payload=f.read()
        if len(payload)!=n*10:raise ValueError(tile['file'])
        deltas=np.frombuffer(payload,'<u2',3*n).reshape(3,n)
        x,y,z=[lo+np.cumsum(delta,dtype=np.uint16)*(size/65535.)
               for delta,lo,size in zip(deltas,(x0,y0,z0),(sx,sy,sz))]
        rgb=np.frombuffer(payload,'u1',3*n,6*n).reshape(3,n)
        entry=registration.get(tile['file'])
        if entry:
            if n!=entry['n']:raise ValueError(tile['file'])
            y-=registration_offsets(entry,header+payload)/100.
        for j in hits:
            l,d,r,u=extents[j].bounds
            m=(x>l)&(x<r)&(z>d)&(z<u)
            if m.any():parts[j].append(np.c_[x[m],y[m],z[m],rgb[:,m].T])
    return [np.vstack(chunks) if chunks else np.empty((0,6))for chunks in parts]

def support(row,q,dem):
    poly=sh.Polygon(row['p'],row.get('ho'))
    top=row.get('structureTop',row['top'])+row['baseY']
    x,y,z,r,g,b=q.T
    inside=sh.contains_xy(poly,x,z)&(y>dem.height(x,z)+.48)
    near=inside&(y<=top+5)
    above=near&(y>top+1.5)&~((g>1.08*r)&(g>1.10*b))
    ix=np.flatnonzero(above)
    ix=ix[~sh.dwithin(poly.boundary,sh.points(x[ix],z[ix]),.60)]
    keys,inverse,counts=np.unique(np.floor(q[ix][:,[0,2]]).astype(int),axis=0,
                                  return_inverse=True,return_counts=True)
    mask=counts[inverse]>=2
    pts=ix[mask];cells=keys[inverse[mask]]
    n=int(np.sum(counts>=2))
    if n!=row['highCells'] or near.sum()!=row['count']:
        raise ValueError(f"{row['id']} needs a fresh city audit ({n} vs {row['highCells']})")
    return inside,pts,cells

def roof_height(q,triangles):
    out=np.full(len(q),-np.inf)
    for t in triangles:
        p,a,b=np.array(t)
        A=np.array([a-p,b-p])[:,[0,2]]
        if abs(np.linalg.det(A))<1e-8:continue
        u,v=((q[:,[0,2]]-p[[0,2]])@np.linalg.inv(A)).T
        m=(u>=-.00001)&(v>=-.00001)&(u+v<=1.00001)
        out[m]=np.maximum(out[m],p[1]+u[m]*(a[1]-p[1])+v[m]*(b[1]-p[1]))
    return out

def gather(ids=()):
    rows=[r for r in read(DATA/'rs-city-audit.json')['buildings']
        if r['category']=='house' and {'height','higher_points'}.intersection(r.get('flags', ()))
        and (not ids or r['id'] in ids)]
    dem=Dem(read(DATA/'rimavska-sobota-dem.json'))
    allq=sources(rows)
    masks=[support(row,q,dem)for row,q in zip(rows,allq)]
    high={r['id']:q[m[1],:3].tolist() for r,q,m in zip(rows,allq,masks)}
    meshes=json.loads(subprocess.check_output(
        ['node',str(Path(__file__).with_suffix('.mjs'))],input=json.dumps(high).encode(),cwd=ROOT))
    return [(r,q,*m,meshes[str(r['id'])]) for r,q,m in zip(rows,allq,masks)]

def panels(cases,path,ortho=None):
    """Diagnostic measurement plots only. Left to right, the input
    orthophoto, the top SRF1 returns, the vertical section and mesh edges."""
    from PIL import Image,ImageDraw
    path.mkdir(parents=True,exist_ok=True)
    source=Image.open(ortho or ROOT/'public/textures/RS_Orthophoto_2048.jpg').convert('RGB')
    span=read(DATA/'rimavska-sobota-dem.json')['span'] if ortho else 4000
    size=source.width;R=240
    for start in range(0,len(cases),6):
        page=Image.new('RGB',(1080,6*182),'#111b29')
        draw=ImageDraw.Draw(page)
        for k,(row,q,inside,ix,cells,mesh) in enumerate(cases[start:start+6]):
            top=k*182
            a=np.array(row['p']);origin=(a.min(0)+a.max(0))/2;bounds=np.r_[a.min(0)-4,a.max(0)+4]
            scale=min(235/np.ptp(bounds[[0,2]]),152/np.ptp(bounds[[1,3]]))
            width,height=R/scale,156/scale
            rect=tuple(np.rint(((np.r_[origin,origin]+np.array([-width,-height,width,height])/2)/span+.5)*size).astype(int))
            page.paste(source.crop(rect).resize((R,156)),(0,top+18))
            x,y,z=q[:,:3].T
            px=np.rint((x-origin[0])*scale+R/2).astype(int);pz=np.rint((z-origin[1])*scale+78).astype(int)
            c=q[:,3:6].clip(0,255).astype('uint8')
            selected=np.zeros(len(q),bool);selected[ix]=True
            annotated=c.copy();annotated[selected]=[255,133,35]
            keep=(px>=0)&(px<R)&(pz>=0)&(pz<156)
            ids=np.flatnonzero(keep);order=ids[np.argsort(y[ids])]
            arr=np.zeros((156,R,3),'uint8');arr[:]=[16,30,44]
            arr[pz[order],px[order]]=c[order]
            page.paste(Image.fromarray(arr),(R+5,top+18))
            for shift in [0,R+5]:
                pts=[(int((u-origin[0])*scale+R/2)+shift,int((w-origin[1])*scale+78)+top+18)for u,w in a]
                draw.line(pts+pts[:1],fill='#ffff9a')
            for n in ix:
                draw.point((int(px[n])+R+5,int(pz[n])+top+18),fill='#ff8728')
            base=row['baseY'];h=row.get('structureTop',row['top']);dh=y-base
            for j,axis in enumerate([0,2]):
                w=290;xp=490+j*294
                s=(w-8)/(np.ptp(a[:,axis//2])+11)
                hscale=147/(h+6.6)
                def coord(X,Y):return ((X-origin[axis//2])*s+w/2,150-(Y-base)*hscale)
                U,V=[np.rint(p).astype(int)for p in coord(q[:,axis],y)]
                mask=(U>=0)&(U<w)&(V>=0)&(V<156)&inside
                arr=np.zeros((156,w,3),'uint8');arr[:]=[16,30,44]
                arr[V[mask],U[mask]]=annotated[mask]
                page.paste(Image.fromarray(arr),(xp,top+18))
                for face in mesh['roof']:
                    edge=[coord(p[axis],p[1]) for p in face]
                    draw.line([(xp+int(u),top+18+int(v))for u,v in edge+edge[:1]],fill='#69c1e0')
            draw.text((4,top),f"{row['id']}  model {h:.2f}m    cells {row['highCells']}    samples {len(ix)}    near aerial {len(mesh['matched'])}",fill='#ffffff')
        page.save(path/f"{start//6:02d}.jpg",quality=90)

# These ID lists index manually reviewed ortho/vertical cuts. Geometric checks
# below are repeated from the registered points and current meshes on each run.
LINEAR={1339,1341,1346,1613,1694,1863,1949,2634,2757,2990,4907,5084}
CROWNS={16,66,1059,1061,1162,1172,1428,1448,1503,1602,1638,1828,
        1946,2070,2095,2151,2160,2473,2817,2820,2902,3046,3079,3086,
        3174,3207,3959,3981,4209,4272,4619,4637,5053,5346,5390,5391,
        5434,5497,5558,5759}
NEIGHBOURS={2601:2598,3338:3339,4540:4529,4858:4744,4929:4934,4936:4929,5348:4529}

def rounded(x):
    return round(float(x),2)

def band(y):
    return [rounded(x) for x in np.percentile(y,[5,95])] if len(y) else None

def line_evidence(q,ix,inside,base):
    """Measure the best continuous strand crossing the interior and exterior.
    A single strand is reported for multiple parallel bundles. Deterministic
    pairs of distant high samples seed a straight horizontal axis, then the
    sag of a strand is estimated using a second degree vertical fit."""
    if len(ix)<8:return None
    h=q[ix,:3]
    if len(h)>300:h=h[np.linspace(0,len(h)-1,300,dtype=int)]
    a,b=np.triu_indices(len(h),k=1)
    delta=h[b]-h[a]
    length=np.linalg.norm(delta[:,[0,2]],axis=1)
    valid=np.flatnonzero((length>=3)&(abs(delta[:,1])<=length*.65))
    if not len(valid):return None
    selected=valid[np.linspace(0,len(valid)-1,min(len(valid),1200),dtype=int)]
    pairs=delta[selected]/length[selected,None]
    x,y,z=h.T
    ux,uy,uz=pairs.T
    rx=x[:,None]-x[a[selected]];rz=z[:,None]-z[a[selected]]
    along=ux*rx+uz*rz
    across=uz*rx-ux*rz
    residual=y[:,None]-y[a[selected]]-along*uy
    ok=(abs(across)<.25)&(abs(residual)<.34)
    score=ok.sum(0)+.5*np.ptp(np.where(ok,along,0),axis=0)
    support=ok[:,np.argmax(score)]
    if support.sum()<6:return None
    points=h[support][:,[0,2]]
    origin=points.mean(0)
    axis=np.linalg.svd(points-origin,full_matrices=False)[2][0]
    dist=(q[:,[0,2]]-origin)@axis
    offset=(q[:,[0,2]]-origin)@np.array([axis[1],-axis[0]])
    j=(ix if len(ix)<=300 else ix[np.linspace(0,len(ix)-1,300,dtype=int)])[support]
    par=np.polyfit(dist[j],q[j,1],2)
    if abs(par[0])>.018:par[0]=0;par[1:]=np.polyfit(dist[j],q[j,1],1)
    err=q[:,1]-np.polyval(par,dist)
    same=(abs(offset)<.25)&(abs(err)<.34)
    found=ix[same[ix]]
    if len(found)<5:return None
    lo,hi=np.min(dist[found]),np.max(dist[found])
    near=same&(dist>=lo-7)&(dist<=hi+7)
    outside=near&~inside&((dist<lo)|(dist>hi))
    return dict(samples=int(len(found)),span=rounded(hi-lo),
                horizontalP90=rounded(np.percentile(abs(offset[found]),90)),
                verticalP90=rounded(np.percentile(abs(err[found]),90)),
                outside=int(outside.sum()),outsideMetres=int(len(np.unique(np.floor(dist[outside])))),
                totalSpan=rounded(np.ptp(dist[near])),
                height=band(q[found,1]-base))

def short_crossing(q,ix,inside,base):
    """#5084: high interior points span only 2.73 m. Fit the extended
    trace in a corridor read from the section, then verify both sides.
    The initial axis and grade are a search window only. Median residuals
    per metre prevent the many returns on a nearby wall dominating the fit.
    """
    if len(ix)<12:return None
    centre=q[ix][:,[0,2]].mean(0)
    angle=np.radians(151.4)
    axis=np.array([np.cos(angle),np.sin(angle)])
    d=(q[:,[0,2]]-centre)@axis
    transverse=(q[:,[0,2]]-centre)@np.array([-axis[1],axis[0]])
    h=q[:,1]-base
    scan=(d>-5.25)&(d<9.5)&(abs(transverse)<.4)&(abs(h-7.8+.17*d)<.4)
    centres=[]
    for metre in range(-5,10):
        use=scan&(abs(d-metre)<.5)
        if use.sum()>=4:
            centres.append([np.median(v[use]) for v in (d,transverse,h)])
    if len(centres)<11:return None
    station,x,y=np.asarray(centres).T
    lateral=np.polyfit(station,x,1)
    curve=np.polyfit(station,y,2)
    if abs(lateral[0])>.05 or abs(curve[0])>.018:return None
    horizontal=abs(transverse-np.polyval(lateral,d))
    vertical=abs(h-np.polyval(curve,d))
    same=(horizontal<=.25)&(vertical<=.34)&(d>=station.min())&(d<=station.max())
    support=ix[same[ix]]
    if len(support)<len(ix)*.45:return None
    lo,hi=np.min(d[support]),np.max(d[support])
    if hi-lo<2:return None
    outside=same&~inside&((d<lo)|(d>hi))
    if (outside&(d<lo)).sum()<10 or (outside&(d>hi)).sum()<10:return None
    if np.ptp(d[same])<10 or np.max(np.diff(np.sort(d[same])))>.85:return None
    return dict(samples=int(len(support)),span=rounded(hi-lo),
                horizontalP90=rounded(np.percentile(horizontal[support],90)),
                verticalP90=rounded(np.percentile(vertical[support],90)),
                outside=int(outside.sum()),outsideMetres=int(len(np.unique(np.floor(d[outside])))),
                totalSpan=rounded(np.ptp(d[same])),height=band(h[support]),
                gap=rounded(np.max(np.diff(np.sort(d[same])))))

def roof_evidence(row,q,inside,ix,mesh):
    """Report support for roof *surfaces* separately from the top height.
    Shallow grazing hits near the wall/eave are not taken as evidence."""
    poly=sh.Polygon(row['p'],row.get('ho'))
    base=row['baseY']
    top=base+row.get('structureTop',row['top'])
    p=q[inside]
    pred=roof_height(p,mesh['roof'])
    valid=pred>=base+2.
    valid&=~sh.dwithin(poly.boundary,sh.points(p[:,0],p[:,2]),.40)
    def count(mask):
        return int(len(np.unique(np.floor(p[mask][:,[0,2]]),axis=0)))
    near=valid&(abs(p[:,1]-pred)<=.30)
    roofTop=max((p[1] for t in mesh["roof"] for p in t),default=base)
    ridge=near&(pred>=roofTop-.70)
    overlap=roof_height(q[ix],mesh['roof'])
    present=np.isfinite(overlap)
    return dict(samples=int(near.sum()),cells=count(near),crestCells=count(ridge),
                roofTop=rounded(roofTop-base),footprintArea=rounded(poly.area),highOverRoof=int(present.sum()),
                highDelta=band(q[ix[present],1]-overlap[present]))

def canopy_evidence(row,q,inside,ix):
    """Check vertical spread across the footprint and near its exterior.
    Use all returns, not just colors or the clipped high-point subset."""
    base=row['baseY'];top=row.get('structureTop',row['top'])+base
    above=inside&(q[:,1]>top+1.50)
    p=q[above]
    if not len(p):return None
    cols,j=np.unique(np.floor(p[:,[0,2]]).astype(int),axis=0,return_inverse=True)
    lo=np.full(len(cols),np.inf);hi=np.full(len(cols),-np.inf)
    np.minimum.at(lo,j,p[:,1]);np.maximum.at(hi,j,p[:,1])
    tall=hi-lo>=1.
    ext=q[(~inside)&(q[:,1]>top+1.50)]
    rim=sh.dwithin(sh.points(ext[:,0],ext[:,2]),sh.multipoints(q[ix][:,[0,2]]),2.50)
    return dict(samples=int(len(p)),cells=int(len(cols)),deepCells=int(tall.sum()),
                outside=int(rim.sum()),height=band(p[:,1]-base))

def shifted_evidence(row,q,inside,ix,mesh):
    """Test a *second* surface parallel to an observed sloped roof.
    Even a matching second surface is not sufficient to change registration."""
    pred=roof_height(q[ix],mesh['roof'])
    residual=q[ix,1]-pred
    offsets=np.arange(1.75,7.51,.05)
    counts=np.sum(abs(residual-offsets[:,None])<=.3,axis=1)
    delta=offsets[np.argmax(counts)]
    match=abs(residual-delta)<=.3
    if match.sum()<10:return None
    ids=ix[match]
    low=q[inside]
    near=abs(roof_height(low,mesh['roof'])-low[:,1])<=.3
    lowcells=set(map(tuple,np.floor(low[near][:,[0,2]]).astype(int)))
    cells=set(map(tuple,np.floor(q[ids][:,[0,2]]).astype(int)))
    z=pred[match]
    return dict(samples=int(len(ids)),offset=rounded(delta),
                modelSpan=rounded(np.ptp(z)),cells=int(len(cells)),
                doubleCells=int(len(cells&lowcells)))

def neighbour_evidence(row,q,ix,other):
    g=sh.Polygon(row['p'],row.get('ho'))
    p=sh.Polygon(other['p'],other.get('ho'))
    shared=g.boundary.intersection(p.boundary)
    exact=shared.length>=2
    distance=sh.distance(sh.points(q[ix,0],q[ix,2]),shared if exact else p.boundary)
    limit=1.05 if row['id']==5348 else 1.5
    k=int((distance<=limit).sum())
    return dict(id=other['id'],sharedMetres=rounded(shared.length),onShared=bool(exact),
        within=limit,samples=k,median=rounded(np.median(distance)),
        p95=rounded(np.percentile(distance,95)),
        adjacentTop=rounded(other.get('structureTop',other['top'])+other['baseY']-row['baseY']))

def antenna_evidence(cells,matched):
    idx=np.asarray(matched,int)
    _,n=np.unique(cells[idx],axis=0,return_counts=True)
    return dict(samples=int(len(idx)),cells=int((n>=2).sum()),within=.60)

def metres(x):
    return f"{x:.2f}".replace('.',',')+' m'

def explain(case,rows):
    row,q,inside,ix,cells,mesh=case
    i=row['id'];base=row['baseY'];top=row.get('structureTop',row['top'])
    roof=roof_evidence(row,q,inside,ix,mesh)
    n=len(ix)
    out=dict(id=i,structureTop=top,referenceTop=row.get('referenceTop'),
             highCells=row['highCells'],samples=n,height=band(q[ix,1]-base),roof=roof)
    reason='unresolved'
    note=(f"Počet vysokých odrazov je {n} v {row['highCells']} bunkách. "
          "Ich pôvod zostáva nejasný.")
    if 'height' in row['flags']:
        reason='height'
        reference=row.get('referenceTop')
        out['difference']=rounded(top-reference)
        note=(f"Referenčná výška je {metres(reference)}, vrchol konštrukcie {metres(top)}. "
              f"Najvyšší bod krytiny v modeli je {metres(roof['roofTop'])}. "
              "Treba preveriť, či referencia zahŕňa celý krov.")
    if len(mesh['matched']):
        ant=antenna_evidence(cells,mesh['matched']);out['antenna']=ant
        text=(f"Do 0,60 m od stožiara alebo ramena antény v modeli leží "
              f"{ant['samples']} z {n} vysokých odrazov.")
        if reason=='height':
            note+=' '+text
        else:
            reason='antenna'
            note=text
        if ant['samples']<n:
            note+=f" Zostáva preveriť ďalšie odrazy ({n-ant['samples']})."
    elif n and i in NEIGHBOURS and NEIGHBOURS[i] in rows:
        other=rows[NEIGHBOURS[i]]
        adj=neighbour_evidence(row,q,ix,other)
        if adj['samples']>=.5*n and adj['adjacentTop']>top:
            out['neighbour']=adj
            reason='neighbour'
            side=(f"spoločnej hrany s dĺžkou {metres(adj['sharedMetres'])}"
                  if adj['onShared'] else 'hranice pôdorysu')
            note=(f"Vo vzdialenosti do {metres(adj['within'])} od {side} "
                  f"vyššieho objektu č. {adj['id']} je {adj['samples']} z {n} vysokých odrazov. "
                  "Môžu patriť susednej stavbe.")
    elif n and i in LINEAR:
        if i==5084:
            line=short_crossing(q,ix,inside,base)
        else:
            line=line_evidence(q,ix,inside,base)
        if (line and line['span']>=(2 if i==5084 else 3) and line['samples']>=n*.4 and line['outsideMetres']>=3
                and line['outside']>=6 and line['totalSpan']>=line['span']+2):
            out['line']=line
            reason='line'
            note=(f"Úzka línia dlhá {metres(line['totalSpan'])} prechádza cez pôdorys "
                  f"aj mimo neho. Zahŕňa {line['samples']} z {n} vysokých odrazov "
                  f"a ďalšie body mimo domu ({line['outside']}). Pravdepodobne ide o vedenie.")
    elif n and i in CROWNS:
        tree=canopy_evidence(row,q,inside,ix)
        if tree and tree['deepCells']>=3 and tree['outside']>=20:
            out['canopy']=tree
            reason='canopy'
            note=(f"Počet metrových buniek s výškovým rozptylom nad strechou "
                  f"aspoň 1 m je {tree['deepCells']} z {tree['cells']}. "
                  "Zhluk pokračuje mimo obrysu domu a v reze pripomína korunu stromu.")
    elif n and i in {2413,2571,2813,6064,6385}:
        shifted=shifted_evidence(row,q,inside,ix,mesh)
        if (shifted and shifted['doubleCells']>=5 and shifted['modelSpan']>.6
                and shifted['samples']>.5*n):
            out['parallel']=shifted
            reason='parallel'
            note=(f"Časť bodov ({shifted['samples']} z {n}) sleduje sklon krytiny "
                  f"s posunom približne {metres(shifted['offset'])} nahor. "
                  f"Počet buniek s odrazmi pri oboch úrovniach je {shifted['doubleCells']}. "
                  "Treba preveriť výškové zarovnanie jázd.")
    if roof['cells']>=10:
        note+=(f" Počet buniek 1 × 1 m s bodmi do 0,30 m od krytiny je {roof['cells']}, "
               f"pri vrchole {roof['crestCells']}.")
    else:
        note+=(f" Pri krytine je málo podkladov ({roof['cells']} buniek do 0,30 m). "
               "Výšku strechy nemožno spoľahlivo potvrdiť.")
    out.update(reason=reason,note=note)
    return out

def report(cases):
    rows={r['id']:r for r in read(DATA/'rs-city-audit.json')['buildings']}
    return dict(schema=1,source='SRF1',cellMetres=1,crestBand=.70,
        roofTolerance=.30,roofInset=.40,heightPercentiles=[5,95],
        buildings=[explain(c,rows) for c in sorted(cases,key=lambda t:t[0]['id'])])

def main():
    from collections import Counter
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--ids',type=int,nargs='+')
    p.add_argument('--sheets',type=Path)
    p.add_argument('--ortho',type=Path)
    group=p.add_mutually_exclusive_group()
    group.add_argument('--output',type=Path)
    group.add_argument('--check',type=Path)
    a=p.parse_args()
    cases=gather(a.ids)
    output=report(cases)
    if a.sheets:panels(cases,a.sheets,a.ortho)
    if a.check:
        if read(a.check)!=output:raise SystemExit(f'Outdated evidence: {a.check}')
    elif a.output:
        a.output.write_text(json.dumps(output,ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n',encoding='utf-8')
    else:
        print(json.dumps(output,ensure_ascii=False,allow_nan=False,indent=2))
    print(len(cases),dict(Counter(r['reason'] for r in output['buildings'])),file=sys.stderr)

if __name__=='__main__':main()
