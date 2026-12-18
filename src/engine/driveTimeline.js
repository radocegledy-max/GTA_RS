// A key can go down and up between renders. Integrate each part of the
// frame with the controls actually held then. Discard history on pause.
export function driveTimeline(clock=()=>performance.now()){
  let last=null;
  const queue=[];
  return {
    reset(){last=null;queue.length=0;},
    push(time,state){
      const now=clock();
      if(!Number.isFinite(time) || time<=0 || time>now+5)time=now;
      queue.push({time,state});
    },
    step(now,dt,current,apply){
      let t=now-1000*dt;
      let state=last??current;
      for(const event of queue){
        const edge=Math.max(t,Math.min(event.time,now));
        if(edge>t)apply(state,(edge-t)/1000);
        state=event.state;
        t=edge;
      }
      if(now>t)apply(current,(now-t)/1000);
      queue.length=0;
      last=current;
    }
  };
}
