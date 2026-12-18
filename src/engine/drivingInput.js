// Left is positive, as in the vehicle and pedestrian control loops.
// Arrow centres are just outside the quarter points of the whole pad.
// Leave a narrow neutral band and blend continuously into full lock.
export function steeringAt(clientX,{left,width}) {
  if(!(width>0))return 0;
  const offset=.5-(clientX-left)/width;
  const amount=Math.max(0,Math.min(1,(Math.abs(offset)-.035)/.21));
  return amount ? Math.sign(offset)*amount : 0;
}

// Keep physical WASD on alternate layouts. Some virtual keyboards and
// embedded browsers supply only KeyboardEvent.key.
const movement=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight']);
export function movementCode({code,key}) {
  if(movement.has(code))return code;
  if(key?.startsWith('Arrow') && movement.has(key))return key;
  if(code && code!=='Unidentified')return;
  if(key===' ')return 'Space';
  if(key==='Shift')return 'ShiftLeft';
  if(/^[wasd]$/i.test(key))return 'Key'+key.toUpperCase();
}

export function bindTouchControls(root,input,manual,changed=()=>{}) {
  if(!root)return ()=>{};
  const win=root.ownerDocument.defaultView;
  const find=id=>root.querySelector('#'+id);
  const active=new Map();

  // A pointer owns just one control. Window capture also covers releases
  // outside the pad if the browser declined setPointerCapture. Keep the
  // most recent finger on a pad when a second finger takes over.
  function release({pointerId,timeStamp}){
    const held=active.get(pointerId);
    if(!held)return;
    active.delete(pointerId);
    held.end();
    changed(timeStamp);
    if(held.el.hasPointerCapture?.(pointerId))held.el.releasePointerCapture(pointerId);
  }
  function bind(el,update,end){
    if(!el)return;
    el.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      event.preventDefault();
      event.stopPropagation();
      for(const [pointerId,h] of active)if(h.el===el)release({pointerId,timeStamp:event.timeStamp});
      active.set(event.pointerId,{el,update,end});
      try{el.setPointerCapture(event.pointerId);}catch{}
      manual();
      update(event);
      changed(event.timeStamp);
    });
    el.addEventListener('lostpointercapture',event=>{
      if(event.target===el && active.get(event.pointerId)?.el===el)release(event);
    });
  }
  win.addEventListener('pointermove',event=>{
    const held=active.get(event.pointerId);
    if(!held)return;
    if(event.pointerType==='mouse' && !(event.buttons&1)){release(event);return;}
    held.update(event);
    changed(event.timeStamp);
  },true);
  win.addEventListener('pointerup',release,true);
  win.addEventListener('pointercancel',release,true);

  const pad=find('touch-steer-pad'),left=find('tc-left'),right=find('tc-right');
  function turn(value){
    input.steer=value;
    left.classList.toggle('active',value>0);
    right.classList.toggle('active',value<0);
  }
  bind(pad,e=>turn(steeringAt(e.clientX,pad.getBoundingClientRect())),()=>turn(0));

  const joy=find('touch-joy-zone'),knob=find('touch-joy-knob');
  bind(joy,e=>{
    const rect=joy.getBoundingClientRect();
    const x=e.clientX-rect.left-rect.width*.5,y=e.clientY-rect.top-rect.height*.5;
    const max=Math.max(24,rect.width*.36),scale=Math.max(max,Math.hypot(x,y));
    const neutral=Math.hypot(x,y)<max*.1;
    input.joyX=neutral?0:x/scale;
    input.joyY=neutral?0:-y/scale;
    knob.style.transform=`translate3d(${x*max/scale}px, ${y*max/scale}px, 0)`;
  },()=>{
    input.joyX=input.joyY=0;
    knob.style.transform='';
  });

  for(const name of ['gas','brake','handbrake','jump','sprint']){
    const el=find('tc-'+name);
    const set=down=>{
      el.classList.toggle('active',down);
      input[name]=name==='gas'||name==='brake'?Number(down):down;
    };
    bind(el,()=>set(true),()=>set(false));
  }
  return ()=>{
    for(const pointerId of active.keys())release({pointerId});
  };
}
