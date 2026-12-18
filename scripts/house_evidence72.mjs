// Orthographic tests against the live building meshes, without WebGL.
// Input is restricted to local, registered sample coordinates.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const root=process.cwd();
const load=n=>import(pathToFileURL(root+'/src/engine/'+n+'.js'));
const {Triangle,Vector3}=createRequire(root+'/package.json')('three');
const {DemField}=await load('dem');
const {addOutbuildings}=await load('outbuildings');
const {useMeasuredHeights}=await load('surveyHeights');
const {fitFronts}=await load('photoGeometry');
const {buildLoD3Buildings}=await load('buildings3d');
const read=name=>JSON.parse(readFileSync(root+'/public/data/'+name+'.json'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{});
const mats=new Proxy({},{get:(_,name)=>({name})});
const grid={addPolygon(){},addOrientedBox(){},addCeiling(){}};
const requested=JSON.parse(readFileSync(0,'utf8')),report={};
for(const [id,pts] of Object.entries(requested)){
  const b=models.find(m=>m.i===+id),roof=[],arms=[];
  if(!b)throw Error('Missing house '+id);
  let on=false;
  const tri=(key,a,c,d)=>{
    if(on)arms.push(new Triangle(...[a,c,d].map(p=>new Vector3(...p))));
    else if(/^(rs_)?roof/.test(key)&&key!=='roofSoffit')roof.push([a,c,d]);
  };
  buildLoD3Buildings([{...b,s:null}],dem,mats,{
    antennaPass(flag){on=flag;},
    addQuad(k,a,c,d,e){tri(k,a,c,d);tri(k,a,d,e);},
    addTri(k,a,c,d){tri(k,a,c,d);},
    addPanel(k,v,uv,indices){for(let j=0;j<indices.length;j+=3)tri(k,...indices.slice(j,j+3).map(i=>v[i]));}
  },grid,scan);
  const target=new Vector3(),p=new Vector3(),matched=[];
  if(arms.length)for(const [index,xyz] of pts.entries()){
    p.fromArray(xyz);
    if(arms.some(t=>t.closestPointToPoint(p,target).distanceToSquared(p)<=.36))matched.push(index);
  }
  report[id]={roof,matched,antennas:arms.length>0};
}
process.stdout.write(JSON.stringify(report));
