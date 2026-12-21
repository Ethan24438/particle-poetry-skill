// A second subject: wind peeling the lee side of a dune into rising ribbons.
const Scene = (() => {
  const {sin,cos,PI,exp,pow,min,max}=Math;
  const tau=2*PI;
  let state=71;
  function rng(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
  const sand=Array.from({length:18500},()=>[rng(),rng(),rng(),rng()]);
  function renderer(canvas){
    const paint=pointRenderer(canvas);
    let data=new Float32Array(100000*7);
    return seconds=>{
      const t=((seconds%32)+32)%32*tau/32,A=canvas.width/canvas.height;
      const gust=pow(.5-.5*cos(t),3);
      let n=0;
      function dot(x,y,size,kind,heat){
        if(y>1.02||y<0||Math.abs(x)>A/2+.01||size<.00025)return;
        if(n===data.length){const more=new Float32Array(2*n);more.set(data);data=more}
        data[n++]=x;data[n++]=y;data[n++]=size;data[n++]=kind;
        data[n++]=22+heat*244;data[n++]=48+heat*161;data[n++]=76+heat*49;
      }
      const crest=(x,layer)=>.456+.115*layer+
        (.083+.012*layer)*sin(7*x+2.31*layer+.55*sin(t+layer))+
        .024*sin(13*x+layer+.95*cos(2*t))+.035*gust*cos(8*x+t*2);
      for(let layer=0;layer<6;layer++){
        const pitch=.0026+.00136*layer;
        for(let i=-Math.ceil(A*.5/pitch);i<=Math.ceil(A*.5/pitch);i++){
          const x=i*pitch;
          const top=crest(x,layer);
          let stop=1.02;
          for(let k=layer+1;k<6;k++)stop=min(stop,crest(x,k));
          for(let j=0;j<90;j++){
            const v=j*pitch;
            const y=top+v*(.68+.32*cos(8*x+t*2+layer+v*9))+1.4*v*v;
            if(y>stop)continue;
            const ridge=exp(-v*28), ripple=.5+.5*cos(12*x-2*t+layer*5+v*23);
            const hot=min(1,.06+.72*ridge+.22*ripple+.27*gust*ripple);
            dot(x+.25*pitch*sin(j+t*2),y,pitch*(.31+.37*hot+.19*ripple),hot>.64?0:j%3?1:2,hot);
          }
        }
      }
      for(const [u,q,r,b] of sand){
        const band=Math.floor(b*7);
        const flight=(u+t*2/tau)%1, arc=sin(PI*flight);
        const from=(q-.5)*min(A+.32,1.4);
        const x=from+flight*(.11+.36*gust)+.019*arc*sin(6*flight+t+band);
        const height=(.05+.34*gust)*(.19+.12*band)*arc;
        const y=crest(from,0)-height+.023*(r-.5)+arc*.04*sin(15*x+band+3*t);
        dot(x,y,(.0004+.0028*r**3)*arc*(.5+.76*gust),r>.81?2:0,.29+.69*r);
      }
      paint(data,n,0,0,.65+.26*gust,.47,-2,.01);
    };
  }
  return {renderer,center:.45,radius:()=>.23};
})();
