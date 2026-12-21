(()=>{
  const canvas=document.querySelector('canvas');
  let paint=Scene.renderer(canvas);
  let phase=11,goal=phase,hold=0,drag=null,paused=false;
  let last=performance.now(),redraw=true,lost=false;
  const now=()=>performance.now()*.001;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  paused=reduced;
  function fit(){
    const ratio=Math.min(devicePixelRatio||1,3,Math.sqrt(3300000/(innerWidth*innerHeight)));
    canvas.width=Math.round(innerWidth*ratio);
    canvas.height=Math.round(innerHeight*ratio);
    redraw=true;
  }
  function near(x,y){
    const r=innerHeight*Scene.radius(innerWidth/innerHeight);
    return Math.hypot(x-innerWidth/2,y-innerHeight*Scene.center)<r+Math.max(15,.24*r);
  }
  function up(e){
    if(drag?.id!==e.pointerId)return;
    drag=null;
    if(canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    canvas.style.cursor=near(e.clientX,e.clientY)?'grab':'';
    hold=now()+1.5;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(drag||!e.isPrimary||e.button!==0)return;
    e.preventDefault();
    // Also accept gestures starting in the negative space around the subject.
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor='grabbing';
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:phase,axis:null,
      span:Math.min(innerWidth,innerHeight)*.83};
    goal=phase;
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag){
      if(e.pointerType==='mouse')canvas.style.cursor=near(e.clientX,e.clientY)?'grab':'';
      return;
    }
    if(e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=drag.y-e.clientY;
    if(!drag.axis&&Math.max(Math.abs(dx),Math.abs(dy))>2)
      drag.axis=Math.abs(dx)>=Math.abs(dy)?'x':'y';
    if(drag.axis)goal=drag.start+32*(drag.axis==='x'?dx:dy)/drag.span;
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,up);
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('keydown',e=>{
    if(drag)return;
    if(e.code==='Space'){paused=!paused;hold=0}
    else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      goal+=e.code==='ArrowLeft'?-.5:.5;hold=now()+1.5;
    }else return;
    e.preventDefault();
  });
  addEventListener('resize',fit);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true});
  canvas.addEventListener('webglcontextrestored',()=>{paint=Scene.renderer(canvas);lost=false;redraw=true});
  function frame(time){
    const dt=Math.max(0,Math.min(.067,(time-last)*.001));last=time;
    const before=phase;
    if(!drag&&!paused&&time*.001>hold){
      const speed=Math.min(1,(time*.001-hold)/.42);
      goal+=dt*speed;
      phase+=dt*speed;
    }
    // Filter pointer jitter without skipping the rise on an abrupt flick.
    const left=goal-phase;
    phase+=Math.abs(left)<.0001?left:Math.sign(left)*Math.min(Math.abs(left)*(1-Math.exp(-dt*25)),dt*36);
    if(!lost&&(redraw||phase!==before)){paint(phase);redraw=false}
    requestAnimationFrame(frame);
  }
  fit();requestAnimationFrame(frame);
})();
