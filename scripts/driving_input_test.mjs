import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bindTouchControls,movementCode,steeringAt} from '../src/engine/drivingInput.js';

test('Arrow centres reach full lock and the gap gives smooth fine control',()=>{
  for(const [button,gap] of [[53,7],[60,7],[62,10],[68,10]]){
    const rect={left:16,width:2*button+gap};
    const turn=x=>steeringAt(rect.left+rect.width/2+x,rect);
    const center=(button+gap)/2;
    assert.equal(turn(-center),1);
    assert.equal(turn(center),-1);
    assert.equal(turn(0),0);
    assert.equal(turn(3),0);
    assert.ok(turn(-6)>0 && turn(-6)<.12);
    for(let i=1;i<=center;i++){
      assert.ok(Math.abs(turn(-i)+turn(i))<1e-8);
      assert.ok(turn(i)<=turn(i-1));
    }
  }
});

test('Keyboard supports physical WASD, arrows and key-only events',()=>{
  for(const key of 'wasd'){
    const code='Key'+key.toUpperCase();
    assert.equal(movementCode({key}),code);
    assert.equal(movementCode({key:'?',code}),code);
  }
  for(const key of ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']){
    assert.equal(movementCode({key}),key);
    assert.equal(movementCode({code:key}),key);
  }
  assert.equal(movementCode({key:'d',code:'KeyE'}),undefined);
});

test('Independent fingers can steer, accelerate and recover from capture loss or reset',()=>{
  const win=new EventTarget(),state={};
  const elements={};
  for(const id of ['tc-gas','tc-brake','tc-left','tc-right','touch-steer-pad']){
    elements['#'+id]=Object.assign(new EventTarget(),{
      classList:{toggle(){}},
      getBoundingClientRect:()=>({left:0,width:140}),
      setPointerCapture(){throw new Error('Simulate unavailable capture');}
    });
  }
  const pad=elements['#touch-steer-pad'],gas=elements['#tc-gas'];
  const emit=(el,type,pointerId,clientX)=>el.dispatchEvent(Object.assign(new Event(type),{pointerId,clientX,button:0}));
  const reset=bindTouchControls({ownerDocument:{defaultView:win},querySelector:id=>elements[id]},state,()=>{});
  emit(gas,'pointerdown',1);
  emit(pad,'pointerdown',2,35);
  assert.deepEqual(state,{gas:1,steer:1});
  emit(win,'pointermove',2,105);
  assert.deepEqual(state,{gas:1,steer:-1});
  emit(pad,'lostpointercapture',2);
  assert.deepEqual(state,{gas:1,steer:0});
  emit(pad,'pointerdown',3,35);
  reset();
  emit(win,'pointermove',3,105);
  assert.deepEqual(state,{gas:0,steer:0});
  emit(gas,'pointerdown',4);
  emit(pad,'pointerdown',5,105);
  emit(win,'pointerup',1);
  emit(win,'pointercancel',3);
  assert.deepEqual(state,{gas:1,steer:-1});
  emit(win,'pointerup',4);
  emit(win,'pointercancel',5);
  assert.deepEqual(state,{gas:0,steer:0});
});
