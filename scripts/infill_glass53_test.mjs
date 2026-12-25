// v53: infilled walls take the glass their own building's surveyed walls show.
import assert from 'node:assert/strict';
import {infillGlass53,UPPER53} from '../src/engine/infillGlass53.js';
import {wallInfill} from '../src/engine/wallInfill.js';
import glass from '../src/data/infill-glass53.json' with {type:'json'};
import infill from '../src/data/wall-infill.json' with {type:'json'};
const shop={n:0,pushBox(){this.n++;}},win={n:0,pushBox(){this.n++;}};
let n=0;
for(const [id,[g,u,gw,gs,uw,us]] of Object.entries(glass)){
  // Every entry has an infilled wall and was read from surveyed panes of that building.
  assert.ok(infill[id],id);
  assert.ok(g||u,id);
  assert.ok(gw+gs+uw+us>0,id);
  if(u)assert.ok(uw>us||(uw+us===0&&gw>0&&gs===0),id);
  if(g)assert.ok(gw>gs||(gw+gs===0&&uw>0&&us===0),id);
  n++;
}
assert.ok(n>150);
// A building that is not listed keeps what it had; ordinary glass stays ordinary.
assert.equal(infillGlass53({i:-1},shop,win),shop);
assert.equal(infillGlass53({i:+Object.keys(glass)[0]},win,win),win);
// Upper floors of a listed building with ordinary upper windows get ordinary glass.
const [id,f]=Object.entries(glass).find(([,f])=>f[1]&&!f[0]);
const pick=infillGlass53({i:+id},shop,win);
assert.equal(pick(UPPER53+1),win);assert.equal(pick(1.5),shop);
const pool=()=>({n:0,pushBox(){this.n++;}});
const made=wallInfill({i:+id,yg:0,h:40},{surfaceAt:()=>0},y=>y>UPPER53?win:shop,pool(),pool());
assert.equal(made,win.n+shop.n);
console.log('Infill glass:',n,'buildings');
