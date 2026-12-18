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
      queue.push({time:Math.max(time,queue.at(-1)?.time??time),state});
    },
    step(now,dt,current,apply){
      let t=now-1000*dt;
      let state=last??current;
      // Input may have waited on a long WebGL frame. Clamping both
      // edges of an old key press to t would make the tap disappear.
      // Fit the ordered transitions into the existing physics budget.
      const start=t, first=queue[0]?.time;
      const late=first<start;
      const span=late?queue.at(-1).time-first:0;
      const scale=span>1000*dt?1000*dt/span:1;
      for(const event of queue){
        const time=late?start+(event.time-first)*scale:event.time;
        const edge=Math.max(t,Math.min(time,now));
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
