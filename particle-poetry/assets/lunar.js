const Scene = (() => {
  const {sin, cos, PI, sqrt, exp, hypot, abs, pow, floor, round, min, max} = Math;
  const TAU = PI*2;
  const clamp = v => min(1,max(0,v));
  const mix = (a,b,t) => a+(b-a)*t;
  function smooth(a,b,x) {
    const v=clamp((x-a)/(b-a)); return v*v*(3-2*v);
  }
  let seed=783;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296;}
  const noiseGrid=Float32Array.from({length:65536},rand);
  function noise(x,y) {
    const a=floor(x),b=floor(y),u=smooth(0,1,x-a),v=smooth(0,1,y-b);
    const i=(a+256*b)&65535;
    return mix(mix(noiseGrid[i],noiseGrid[(i+1)&65535],u),
      mix(noiseGrid[(i+256)&65535],noiseGrid[(i+257)&65535],u),v);
  }

  // Geological features live on the sphere, independent of its terminator.
  const seas=[
    [-.53,-.33,.40,.31],[-.74,.04,.29,.38],[-.22,-.40,.25,.26],
    [.22,-.32,.20,.20],[.39,-.10,.24,.18],[.61,.09,.16,.21],
    [.78,-.36,.14,.14],[-.15,.11,.20,.12],[-.52,.29,.16,.13],
    [-.20,.65,.09,.08],[.28,.35,.12,.08]
  ];
  const craters=Array.from({length:86},()=>[rand()*TAU,rand()*2-1,.044+rand()**2*.16]);
  craters.push([-.26,.54,.101],[.51,-.53,.112],[.84,.43,.145],[-.87,-.28,.148]);
  const moon=[];
  for(let i=0;i<3100;i++){
      const y=(i+.5)/1550-1, belt=sqrt(1-y*y);
      const lon=i*2.399963229728653, x=belt*sin(lon), z=belt*cos(lon);
      const u=x+z*.64+3,v=y+z*.2+3;
      const fx=x+.16*(noise(u*7,v*7)-.5),fy=y+.15*(noise(v*9,u*9)-.5);
      let basin=0;
      if(z>0) for (const [a,b,w,h] of seas)
        basin=max(basin,smooth(1.2,.68,hypot((fx-a)/w,(fy-b)/h)));
      let depth=0;
      for (const [a,b,r] of craters){
        const d=hypot(2*sin((lon-a)/2)*belt,y-b)/r;
        depth+=.34*smooth(.38,0,abs(1-d))-.39*smooth(.94,.53,d);
      }
      const terrain=.56*noise(4*u,4*v)+.28*noise(12*u,12*v)+.16*rand();
      const albedo=clamp(.22+terrain-.48*basin+depth);
      moon.push({x,y,z,albedo,phase:rand()*TAU});
  }
  const plume=Array.from({length:12500},()=>({a:rand()*TAU,f:rand(),q:rand(),k:rand(),e:rand(),p:rand()}));
  const radius=aspect=>min(.100,.147*aspect);
  const center=.225;
  function renderer(canvas) {
    const present=pointRenderer(canvas);
    let data=new Float32Array(140000*7),count=0;
    function dot(u,y,d,shape,r,g,b){
      if(d<.00021||y>1.012||y<-.01)return;
      if(count>=data.length){
        const bigger=new Float32Array(data.length*2);bigger.set(data);data=bigger;
      }
      data[count++]=u;data[count++]=y;data[count++]=d;data[count++]=shape;
      data[count++]=r;data[count++]=g;data[count++]=b;
    }
    function draw(seconds,drift=0) {
      count=0;
      const s=(seconds%32+32)%32,t=s*TAU/32,st=sin(t),ct=cos(t);
      const A=canvas.width/canvas.height,R=radius(A);
      const light=(1-ct)*.5,tide=.2+.8*ct*ct;
      const build=smooth(11.65,15.94,s),fall=smooth(16.78,18.32,s);
      const lift=build*(1-fall*fall),hover=smooth(15.13,16.08,s)*smooth(17.83,16.83,s);
      const burst=smooth(17.99,18.37,s)*smooth(21.68,18.55,s);
      const horizon=.472-.013*tide*cos(4*t);
      // The virtual camera is one unit above sea level. Project (x, height, z)
      // to (x/z, horizon + (1-height)/z), sampling more sparsely in the distance.
      const focus=5.85, swell=.022+.049*tide;
      const peak=horizon+1/focus-center-R-.027;
      const gravity=smooth(11.7,15.92,s)*(1-smooth(17.08,18.26,s));
      const widthScale=clamp((A-.55)/1.1);
      const stretch=1+widthScale*.79;
      const detachment=smooth(14.69,16.16,s)*smooth(18.20,17.01,s);
      const sharp=smooth(18.04,18.4,s)*smooth(21.09,19.62,s);
      const tw=t+drift, glimmer=pow(light,.69);
      const wavefront=(s-18.04)*2.36;
      // Wrap the breaking wave around the cut, so its position and velocity
      // advance continuously from 31.99 s to 0 s. This is a stylized swell.
      const night=s>16?s-32:s;
      const dark=smooth(-4.9,-.65,night)*smooth(5.1,1.15,night);
      const breaker=dark*smooth(2.24,.32,night);
      const rush=.48+night*.225;
      const wake=.12+night*.22;
      function advance(u){
        return .049*sin(8*u+night*.93)+.013*sin(23*u-1.6*night)-.048*u;
      }
      function ridge(u){
        return .84+.18*sin(7.8*u-1.33*night+1.8)+.069*cos(19*u+night*2.4)
          +.016*sin(51*u-3.1*night);
      }
      for(let v=.016,j=0;v<1.69;v+=.0028+.014*v,j++){
        const z=2/v, step=.00126+.0095*v;
        const half= Math.ceil((A*.5+.046)/step);
        const waveFade=smooth(.015,.22,v), wide=.025*sin(1.3*z+5*tw);
        const ripple=.011*sin(4.1*z+9*tw)+.009*sin(6.5*z-6*tw);
        const fade=smooth(.013,.12,v);
        const depth=clamp(v*.8);
        const dy=z-focus;
        for(let i=-half;i<=half;i++){
          const u=step*(i+.37*(j%2)),x=u*z;
          const phase=2.9*x+3.9*z+4*tw+.61*sin(2.19*z-1.4*x+3*tw);
          const second=-4.31*x+5.77*z+6*tw+1.62;
          const fine=10.6*x+9.5*z+9*tw+.61*cos(3.4*x-2*tw);
          const west=sin(phase),east=sin(second),chop=sin(fine);
          const h=.63*west+.41*east+.19*chop+.09*sin(17*z-11*x+11*tw);
          const slope=.63*cos(phase)+.54*cos(second)+.36*cos(fine);
          const crest=clamp(.46+.42*h+.22*slope);
          const r=sqrt(x*x/(stretch*stretch)+dy*dy);
          const front=sqrt(x*x+dy*dy);
          const eddy=(gravity>0||lift>0) ? .45*sin(1.3*x+.83*dy+3*tw)+.55*cos(1.44*dy-1.84*x+6*tw):0;
          let up=0,reach=0,ring=0,lip=0;
          if(lift>.001&&r<5){
            const f=exp(-r*r*.145)*smooth(5,4,r);
            reach=lift*f;
            up=reach*(.37+.63*exp(-r*r*1.87));
            up+=reach*(.088*eddy+.03*sin(5*x+6*dy+6*tw))*smooth(.1,1.36,r);
            up+=reach*(.019*sin(10*r+5*tw)+.014*sin(14*x+3*dy-7*tw))*smooth(0,.73,r);
          }
          if(sharp>.001){
            const dist=front-wavefront;
            lip=sharp*exp(-dist*dist*4.2);
            ring=lip-.66*sharp*exp(-5*(dist+.55)**2)+.51*sharp*exp(-4*(dist+1.11)**2);
          }
          const offset=step*(.14*sin(21*u+3*j+7*tw)+.18*cos(phase))+.012*v*(cos(phase)-cos(second)*.6);
          const random=noiseGrid[(i*39+j*173)&65535],flick=sin(random*51+tw*9+i*.7);
          const fleck=noiseGrid[(i*137+j*41)&65535]-.5;
          const free=detachment*(.013+.89*reach)*smooth(.26,.87,random);
          const X=u*(1-.14*reach)+offset*(1-reach)+.036*up*sin(10*up+tw*6)*smooth(1,.6,up)
            +free*fleck*.047+gravity*.018*sin(8*u+2*z+3*tw);
          const seaLift=gravity*(.023+.029*h+.016*eddy)*smooth(.025,.64,v);
          const loft=free*(.16*random**4+.026*fleck)*(.32+.68*smooth(1,.44,up));
          let Y=horizon+v*.5-v*swell*h*waveFade*(1-.87*reach)-up*peak
             -v*.234*ring+.012*v*reach*sin(9*x+5*tw)-seaLift-loft;
          let foam=0,shadow=0,wall=0,occlusion=0;
          if(dark>0){
            const head=rush+advance(u), d=v-head, tail=v-wake+.051*cos(u*11-night);
            const edge=breaker*smooth(.03,.29,v)*exp(-d*d/(d<0?.005:.025));
            const back=dark*smooth(.02,.24,v)*exp(-tail*tail/.012);
            const shape=ridge(u);
            const swellHeight=(.19+.21*v)*shape;
            Y-=swellHeight*edge+.172*back*(1+.29*sin(u*13+night));
            Y+=dark*.061*exp(-60*(d-.26)**2);
            foam=edge*smooth(.13,0,abs(d+.01))+.62*back;
            shadow=edge*smooth(.005,.067,d);
            occlusion=breaker*smooth(.06,.29,head)*smooth(-.035,-.11,d);
            wall=breaker*smooth(.06,.29,head)*smooth(.008,.095,d)*smooth(.30,.16,d);
          }
          if(Y>1.02||abs(X)>A*.5+.02)continue;
          const w=.019+.116*v+.017*crest;
          const path=(u-.045*st+wide*waveFade+ripple)/w;
          const spec=exp(-path*path)*clamp(.49+.39*slope+.23*h+.14*flick+.19*sin(z*15+12*tw+x*8));
          const gold=glimmer*(spec*1.38+.07*crest+.51*reach+1.26*lip+gravity*(.52*crest+.20*random+.15*flick-.08)+.22*sharp*crest+.15*(random-.5));
          const shine=smooth(.27,.94,gold);
          const blue=(.33+.64*crest*crest+.12*flick)*(.8+.2*fade);
          const energy=.82+.18*glimmer;
          const size=step*(.29+.43*crest+.08*flick+.20*shine+.04*lip+.06*(1-fade)+.24*foam)*(1-.12*sharp-.08*gravity);
          const dotKind=shine>.55||crest>.77||random<.16||foam>.51?0:random>.66?2:1;
          const cold=clamp(.96*foam+.43*dark*crest*crest+.11*dark*flick)*(1-.9*occlusion);
          const shadeSea=energy*(1-.32*shadow)*(1-.82*occlusion);
          dot(X,Y,size,dotKind,
            mix(mix(10+blue*79,255,shine)*shadeSea,128+60*blue,cold),
            mix(mix(30+blue*136,137+83*shine,shine)*shadeSea,211+39*blue,cold),
            mix(mix(56+blue*157,48+96*shine,shine)*shadeSea,255,cold));
          // More beads become visible on the steep face of the rising water.
          if(wall>.03){
            const shear=sin(22*u+2*night)+.5*cos(17*u-3*night);
            const line=wall*(.48+.44*crest+.08*flick);
            for(let l=1;l<=2;l++){
              const dy=.014*l*(1+.28*shear);
              dot(X+(.28*l+.1*shear)*step,Y+dy,step*(.22+.34*line)*wall,1,
                12+39*line,32+92*line,76+116*line);
            }
          }
          // Spray follows the tips of breaking waves.
          if((crest>.81||lip>.32)&&random>.67&&waveFade>.15){
            const arc=.5+.5*sin(tw*13+43*random);
            const spray=arc*arc*clamp((crest-.81)*6+lip)*waveFade;
            dot(X+spray*.016*depth,Y-spray*v*(.029+.13*lip),step*spray*.52,0,
              100+shine*155,162+shine*68,206-shine*53);
          }
        }
      }
      // Wind trails parallel to the breaking lip. Launch points are fixed
      // in phase space, so dragging backwards retraces the same paths.
      if(breaker>0){
        for(const {f,q,k,e,p} of plume){
          const u=(q-.5)*(A+.28), v=rush+advance(u);
          const force=breaker*smooth(.03,.29,v);
          if(force<.01)continue;
          const h=ridge(u);
          const lipY=horizon+.5*v-force*(.19+.21*v)*h;
          const life=(night*.7+f+5)%1;
          const arc=4*life*(1-life);
          const x=u+life*(.058+.097*e)*force;
          const y=lipY-arc*(.014+.086*k**3)*force+.046*(e-.45)+.026*sin(11*u-1.75*night);
          const strength=(.54+.46*p)*(.7+.3*h);
          const clear=smooth(R,R+.028,hypot(x,y-center));
          dot(x,y,(.00082+.0033*p**3)*arc*force*clear,e<.36?1:0,
            173*strength,226*strength,255*strength);
        }
      }
      // Lift spindrift off concentric rings. Each mark keeps its original
      // position throughout rise, suspension and ballistic return.
      if(s>12.1&&s<20.9){
        for(const m of plume){
          const {a,f,q,k,e,p}=m;
          const liftIn=smooth(12.1+2.7*q,15.78+.6*e,s);
          const down=clamp((s-16.82-.52*q)/(1.04+.44*k));
          const travel=liftIn*(1-down*down);
          if(travel>.01){
            const h=(.05+.96*f)*travel;
            const angle=a+h*3.5+.34*sin(a*3+tw*4)+.18*hover*sin(p*13+tw*5);
            const width=(2.12*(1-h)**2+.12+.30*h*h+.36*hover*p)*stretch;
            const rr=width*(.44+.56*k)+(.62*hover+.09)*p**5;
            const braid=sin(h*9.8+tw*4+PI*(k>.52));
            const zz=focus+rr*cos(angle);
            const X=rr*sin(angle)/zz+(.4-h)*.069*braid+.037*h*sin(h*9+tw*5);
            const Y=horizon+1/zz-h*(peak+(1/zz-1/focus))+.012*sin(3*angle-4*tw)*travel
              -hover*.052*(e-.42)*sin(3*tw+31*k)
              -hover*pow(p,8)*.071*(1-h*.4);
            const d=(.00057+.0031*e**3)*smooth(0,.35,travel)*focus/zz;
            const strength=.6+.39*k;
            dot(X,Y,d,p>.8?1:0,276*strength,(165+75*e)*strength,(78+94*e)*strength);
          }
          const life=(s-18.01-.31*k)/(.64+1.48*e);
          if(life>0&&life<1){
            const rr=.25+life*(1.4+4*q);
            const zz=focus+rr*cos(a);
            const arc=4*life*(1-life);
            const y=horizon+(1-arc*(.32+1.18*f*f))/zz;
            dot(rr*sin(a)/zz,y,arc*(.001+.003*p)*focus/zz,q>.65?1:0,
              195+64*k,137+71*f,68+68*e);
          }
        }
      }
      // Curling foam in the foreground breaks free until the first impact.
      if(s>12.6&&s<18.55){
        for(const m of plume){
          const {a,f,q,k,e,p}=m;
          const from=smooth(12.6+2.47*k,15.86+.55*f,s);
          const drop=clamp((s-16.84-.41*k)/(1+.26*e));
          const rise=from*(1-drop*drop);
          if(rise<.01)continue;
          const band=floor(p*9)/9;
          const side=a<PI?-1:1;
          const startX=side*(.069+.54*q)*stretch;
          const startY=.59+.51*e;
          const h=rise*(.15+.685*(1-band)**1.6+.071*f);
          const goal=side*(.03+.04*q)*stretch;
          const x=mix(startX,goal,h)+side*(.036+.08*k)*sin(h*4.3)*stretch
              +.05*sin(band*18+4*tw+h*6)+.065*(q-.5)*hover;
          const y=mix(startY,center+.03,h)+.028*cos(q*8+3*tw)*h+.035*sin(11*x+6*tw)
            -.048*hover*(f-.5);
          if(abs(x)>A*.5+.01)continue;
          const strength=.47+.53*k;
          dot(x,y,(.00061+.0042*k**5)*smooth(0,.46,rise),p>.53?1:0,
            268*strength,(158+69*e)*strength,(62+71*e)*strength);
        }
      }
      // Slender sheets peel off the crest and curve toward the lower limb.
      if(detachment>0){
        for(let j=0;j<26;j++){
          const side=j%2?1:-1, w=noiseGrid[j+40];
          const drift=sin(4*tw+j*2.1);
          for(let i=0;i<149;i++){
            const rand=noiseGrid[13*i+j*317];
            const f=(i+rand)/149;
            const height=f*lift*(.81+.20*w);
            const wave=sin(6*f+tw*4+w*7);
            const x=side*(.03*height+(.09+.4*w)*(1-height)**2*stretch)
              +.034*wave+.016*drift+.011*(rand-.5)*f;
            const y=mix(.573+.085*drift,center+R-.008,height)
              +.035*(1-f)*wave+.005*(rand-.5);
            const scale=(.00185+.0018*w)*sin(PI*f)**.35;
            dot(x,y,scale*detachment,0,254,185+50*rand,92+78*rand);
          }
        }
      }
      // Earth-facing hemisphere. Small periodic libration approximates the
      // apparent rocking of the disc; only the light makes a full revolution.
      const yaw=.071*st, pitch=.034*sin(2*t);
      const sy=sin(yaw),cy=cos(yaw),sp=sin(pitch),cp=cos(pitch);
      for(const m of moon){
        const depth=m.z*cy-m.x*sy;
        const z=depth*cp-m.y*sp;
        if(z<=0) continue;
        const a=m.x*cy+m.z*sy,b=m.y*cp+depth*sp;
        const x=a*.985585+b*.169182,y=b*.985585-a*.169182;
        const incidence=x*st-z*ct, lit=smooth(-.026,.063,incidence);
        const al=m.albedo,pulse=sin(3*t+m.phase);
        const d=R*(.064+.002*pulse)*(.2+.8*pow(z,.67));
        const u=x*R,v=center+y*R,shade=clamp(.88*al+.17*incidence+.02*pulse);
        const limb=smooth(.53,.05,z);
        const warm=(.65+.35*light)*(.72+.37*shade);
        const cool=.38+.47*limb+.16*al;
        const shape=lit<.02?1:shade>.61?0:shade>.44?2:1;
        dot(u,v,d*mix(.40+.37*limb+.13*al,.86+.19*shade,lit),shape,
          mix(35*cool,274*warm,lit),mix(72*cool,(176+57*shade)*warm,lit),mix(109*cool,(72+93*shade)*warm,lit));
      }

      present(data,count,lift,burst,light,horizon,center,R);
    }
    return draw;
  }
  return {renderer,center,radius};
})();
