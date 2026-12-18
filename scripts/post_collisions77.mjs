import assert from 'node:assert/strict';

export function checkPostCollisions(b,outlines){
  assert.equal(b.i,2198);
  assert.equal(outlines.length,4);
  assert.deepEqual(outlines[0],b.p);
  const [x,z]=b.p[1],[a,c]=b.p[2],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const expected=[
    [6.38,11.78,0,2.182],
    [5.935,6.145,1.755,2.025],
    [12.125,12.335,1.755,2.025],
  ];
  for(const [j,[l,r,back,out]] of expected.entries()){
    const points=outlines[j+1];
    assert.equal(points.length,4);
    for(const [i,[u,v]] of [[l,back],[r,back],[r,out],[l,out]].entries()){
      const [X,Z]=points[i];
      assert.ok(Math.hypot(X-x-u*dx+v*dz,Z-z-u*dz-v*dx)<.001,'Pošta obstacle '+j);
    }
  }
}
