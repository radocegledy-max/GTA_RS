import {band} from './sobotkaUtilities.js';

// C 3803/13, /65, /66. The two metal roofs retain the registered ZBGIS
// heights. On both successive GKÚ/NLC orthophotos, the north arm of
// Building.2064507 and the east end of Building.1398393 lie in gardens.
// Preserve the full BU geometry in the register. Use only the portions
// corroborated by imagery for the visible walls and collision polygons.
// The aerial views do not resolve openings or small differences in pitch.
const common={c:'garage',category:'ancillary',source:'zbgis',flag:'ortho_bu',render:yard};
export const gardenRoofs={
  5940:{...common,h:1.95,zbgis:'B925CC5F-5B27-4C55-ABC2-5C6F845FD84D',
    evidence:'C 3803/13 · v severnom krídle ZBGIS Building.2064507 vidno záhradu. Strecha na juhozápade zostáva. Výška podľa ZBGIS je 2 m.',
    ring:[[1635.5368,1673.6182],[1632.131,1672.2371],[1634.1051,1667.338],
      [1629.7861,1665.583],[1626.098,1674.7426],[1633.9766,1677.9395]],
    visible:[[1626.098,1674.7426],[1631.11273,1676.77743],[1632.83313,1672.52182],[1627.81204,1670.4857]]},
  5965:{...common,h:2.97,zbgis:'C648A1C2-E884-4ED4-AFE3-E5FAF94E011C',
    evidence:'C 3803/65 a 3803/66 · vo východnej časti ZBGIS Building.1398393 vidno záhradu. Dvojfarebná strecha na západe zostáva. Výška podľa ZBGIS je 3 m.',
    ring:[[1625.2034,1686.2047],[1628.3253,1687.5234],[1630.3429,1682.6818],
      [1637.2429,1685.5791],[1638.7042,1682.0766],[1628.6829,1677.8706]],
    visible:[[1625.2034,1686.2047],[1628.3253,1687.5234],[1630.3429,1682.6818],
      [1634.0206,1684.22606],[1635.49738,1680.73068],[1628.6829,1677.8706]]},
};
const at=([x,z],[a,c],s)=>[x+(a-x)*s,z+(c-z)*s];
function yard(b,builder,dem,grid){
  const {visible:p}=gardenRoofs[b.i];
  const north=b.i===5940,top=b.y0+.14+(north?2:3);
  grid.addPolygon(p);
  band(builder,p,Math.min(...p.map(v=>dem.surfaceAt(...v)))-.45,top,'plasterClean',[.50,.48,.45]);
  const panel=(a,c,d,e,key='plasterClean')=>(l,r,s,t,tint)=>{
    const point=(u,v)=>{
      const [x,z]=at(at(a,c,u),at(e,d,u),v);
      return [x,key==='grass'?dem.surfaceAt(x,z):top,z];
    };
    builder.addQuad(key,point(l,s),point(r,s),point(r,t),point(l,t),
      [2*l,2*s],[2*r,2*s],[2*r,2*t],[2*l,2*t],[0,1,0],tint);
  };
  const lawn=(a,c,d,e)=>{
    const tile=panel(a,c,d,e,'grass');
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)
      tile(i/4,(i+1)/4,j/4,(j+1)/4,[.96,1,.92]);
  };
  // Sampled silver and weathered bands. These fill one layer with no
  // duplicate roof faces or additional box on top of the original model.
  if(north){
    const sheet=panel(...p);
    const silver=[.54,.70,.76],grey=[.19,.22,.21];
    sheet(0,1,0,.45,[.36,.42,.41]);
    sheet(0,1,.45,.744,grey);
    sheet(0,.46,.744,1,silver);
    sheet(.46,1,.95,1,silver);
    for(let j=0;j<8;j++)
      sheet(.46+j*.0675,.46+(j+1)*.0675,.744,.95,j%2?[.35,.42,.43]:grey);
    lawn(p[3],b.p[1],b.p[2],b.p[3]);
  }else{
    const [a,c,d,e,f,g]=p,k=at(a,g,.57997839);
    const west=panel(a,c,d,k);
    west(0,.19,0,1,[.28,.21,.17]);
    west(.19,.42,0,1,[.61,.52,.39]);
    west(.42,.60,0,1,[.78,.70,.55]);
    west(.60,1,0,1,[.56,.46,.34]);
    const east=panel(k,e,f,g);
    let s=0;
    for(const [t,col] of [[.26,[.38,.35,.29]],[.44,[.23,.20,.16]],
                         [.68,[.31,.31,.26]],[.83,[.47,.53,.49]],[1,[.31,.35,.32]]]){
      east(0,1,s,t,col);
      s=t;
    }
    lawn(e,b.p[3],b.p[4],f);
  }
}
