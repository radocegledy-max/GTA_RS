import assert from 'node:assert/strict';
export function portalCollision(b,p){
  assert.equal(b.i,2020);
  assert.equal(p.length,4);
  const [[x,z],[a,c]]=b.p, L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  for(const [j,[u,v]] of [[.285,0],[2.19,0],[2.19,.652],[.285,.652]].entries()){
    const [X,Z]=p[j];
    assert.ok(Math.hypot(X-x-u*dx+v*dz,Z-z-u*dz-v*dx)<.001);
  }
}
