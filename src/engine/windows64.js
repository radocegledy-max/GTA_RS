// v64: windows of houses on which the game drew a wrong number of storeys.
// windows64.json holds one entry per building with the rows measured in the
// 2026 ground scan and on the cut-outs of its walls; nothing is a rule for
// a class of buildings. Doors and gates of the game stay.
import data from '../data/windows64.json' with {type:'json'};

const houses=new Map(Object.entries(data.houses).map(([id,q])=>[+id,q]));

// An entry holds only while the plan it was measured on is the one drawn.
const entry=b=>{
  const q=houses.get(b.i);
  return q&&b.p.length===q.n&&Math.hypot(b.p[0][0]-q.p0[0],b.p[0][1]-q.p0[1])<.35?q:null;
};

export const has64=b=>!!entry(b);

// Bays of one wall: [{l,r,b,t}] along the edge and above the street datum.
export function bays64(b,i,bays,seg){
  const q=entry(b);
  if(!q||!bays)return bays;
  const kept=bays.filter(c=>c.kind&&c.kind!=='window');
  const e=q.edges[i];
  if(!e)return kept;
  const out=[...kept];
  for(const [row,[s,t]] of Object.entries(q.rows))for(const u of e[row]??[]){
    const l=u-q.w/2,r=u+q.w/2;
    if(l<.08||r>seg-.08||t>b.h-.3)continue;
    if(kept.some(c=>l<c.r+.1&&r>c.l-.1&&s<c.t+.1&&t>c.b-.1))continue;
    out.push({l,r,b:s,t});
  }
  return out;
}
