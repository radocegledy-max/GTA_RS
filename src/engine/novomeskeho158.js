import {localFacade47} from './retail47.js';

// L. Novomeského 1752. A single frame from the six rooftop rooms.
// SRF1 places the long wall at v=16.22, the two loggia faces at
// v=17.45 and the right gable at u=103.68. The map outline expands
// by >2 m and includes the low cover of the first courtyard entrance.
const axis=j=>14.66+3.611*j;
const projecting=[5,9],access=[1,5,9,14,18,22];
const decks=[3,5,9,11,12,14,18,20,22];
const sections={1:[0],3:[1],5:[2,3,4],7:[5],9:[6,7,8],11:[9],13:Array.from({length:15},(_,j)=>j+10)};
const red=[.395,.054,.078],stone=[.44,.425,.416],metal=[.221,.092,.093];
export function courtShell158(b){
  const frame=b.blockRoof?.frame;
  if(!frame||Math.abs(frame[0]+1661.777)>.01||Math.abs(frame[1]-267.578)>.01||
    b.blockRoof.rooms.length!==6||b.rf?.m!=='flat'||b.f?.length!==58)return b;
  const [x,z,a,c]=frame;
  const at=(u,v)=>[x+a*u-c*v,z+c*u+a*v];
  // The spur meets Svobodu 1751 at p27/28. On the other side the
  // plaster steps back to u=3.12 between 15.8 and 18.9, with another
  // measured column of windows inside. Move the party flag with the join.
  const p=b.p.slice(),f=b.f.slice(),v=16.22;
  p[0]=at(13.522,19.518);p[1]=at(13.522,v);
  p[2]=at(16.34,v);p[3]=at(16.48,v);p[4]=at(20.07,v);p[5]=at(20.21,v);
  for(const [i,j] of [[7,5],[11,9]]){
    const l=axis(j)-1.81,r=axis(j)+1.81;
    p[i-1]=at(l,v);p[i]=at(l,17.45);p[i+1]=at(r,17.45);p[i+2]=at(r,v);
  }
  p[14]=at(103.68,v);p[15]=at(103.68,4.49);
  p[54]=at(1.95,4.45);p[55]=at(1.95,15.82);p[56]=at(3.12,15.82);
  p[57]=at(3.12,18.91);p.push(at(1.95,18.91),at(1.952,19.488));
  f.splice(57,0,0,0);
  const edges={...b.series.edges},entrances=b.series.entrances.slice(),court158={};
  const u=i=>(p[i][0]-x)*a+(p[i][1]-z)*c;
  const set=(i,windows,balconies=[])=>{edges[i]={...edges[i],windows,balconies};};
  for(const [key,slots] of Object.entries(sections)){
    const i=+key,windows=[],balconies=[],doors=[];
    for(const j of slots){
      const x=axis(j)-u(i),deck=decks.includes(j);
      if(deck)balconies.push(windows.length);
      windows.push([x,deck?2.10:[2,7,16,24].includes(j)?2.04:1.47]);
      if(access.includes(j)){
        // The first entrance has its own low cover. The other five
        // sit under the loggias, two projecting and three recessed.
        const first=j===1,front=projecting.includes(j);
        const t=first?3.47:2.70,reach=first?1.47:front?.24:.08;
        doors.push({x,l:x-1.48,r:x+1.48,b:.36,t,reach,d:first?-.33:front?-1.57:-1.55});
        entrances.push({edge:i,x,confirmed:true});
      }
    }
    set(i,windows,balconies);
    if(doors.length){
      const end=u(i+1)-u(i),plinth=doors.map(({l},j)=>[j?doors[j-1].r:0,l]);
      plinth.push([doors.at(-1).r,end]);
      court158[i]={doors,plinth};
    }
  }
  set(0,[[1.99,1.47]]);set(14,[[7.33,1.47]]);
  set(15,[[2.17,1.47],[5.68,1.47]]);
  set(54,[[2.16,1.47],[5.85,2.1],[9.46,2.1]],[1,2]);set(56,[[1.64,1.47]]);
  set(57,[]);set(58,[]);
  return {...b,p,f,court158,series:{...b.series,edges,entrances}};
}

export function renderCourt158(b,dem,builder,grid,addDoor){
  const base=b.yg+.14;
  for(const [key,{doors}] of Object.entries(b.court158)){
    const f=localFacade47(b,+key,builder,base);
    for(const {x,l,r,d,t,reach} of doors){
      // Independent pavement bands are displaced in absolute elevation.
      // Within each pass the landing lies a single 0.22 m sample higher.
      const level=dem.surfaceAt(...f.at(x,reach+.53))-base+.22;
      const front=reach+.28;
      f.box(l,r,level-.60,level,d-.08,front,stone);
      f.face(l,r,level,t,d,red);
      f.box(l-.11,l,level-.45,t,d-.045,reach,red);
      f.box(r,r+.11,level-.45,t,d-.045,reach,red);
      f.box(l-.11,r+.11,t,t+.15,d-.03,reach+.025,red);
      f.face(l-.11,r+.11,t+.11,t+.15,reach+.034,metal);
      const [X,Z]=f.at(x,d);
      addDoor(X,base+level,Z,f.n[0],f.n[2],f.a,f.c,Math.atan2(-f.c,f.a),1.63,Math.min(2.12,t-level-.17));
      grid.addPolygon([f.at(l-.11,0),f.at(l-.11,front),f.at(r+.11,front),f.at(r+.11,0)]);
    }
  }
}
