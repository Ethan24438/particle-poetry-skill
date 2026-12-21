// One draw call for the whole field of beads. Coordinates are in viewport heights.
function pointRenderer(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:true});
  if(!gl) return paintFallback(canvas);
  function program(v,f){
    const prog=gl.createProgram();
    for(const [type,str] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+str);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(prog,shader);
    }
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
    return prog;
  }
  const sky=program(`
    out vec2 uv;
    void main(){
      vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(p,0.,1.);
      uv=p*vec2(.5,-.5)+.5;
    }`,`
    in vec2 uv;
    uniform vec4 phase;
    uniform vec3 view;
    out vec4 color;
    void main(){
      float moon=phase.x, pull=phase.y, horizon=phase.z, impact=phase.w;
      vec2 p=vec2((uv.x-.5)*view.x,uv.y);
      float d=abs(p.y-horizon), x=abs(p.x);
      float r=length(p-vec2(0.,view.y))/view.z;
      vec3 base=mix(vec3(2,7,19),vec3(5,19,40),moon);
      vec3 c=base+vec3(3,15,24)*exp(-d*5.)*(.53+.47*moon);
      c+=vec3(5,13,19)*exp(-d*38.);
      c*=1.-.39*smoothstep(.48,1.,p.y);
      c+=vec3(25,19,9)*moon*exp(-max(r-.85,0.)*2.5);
      c+=vec3(30,21,9)*moon*exp(-x*8.-d*27.);
      c+=vec3(30,16,5)*pull*exp(-x*10.-abs(p.y-.47)*8.);
      c+=vec3(22,12,3)*impact*exp(-d*6.-x*4.);
      float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      color=vec4((c+1.65*(noise-.5))/255.,1.);
    }`);
  const dots=program(`
    layout(location=0) in vec4 pos;
    layout(location=1) in vec3 ink;
    uniform vec2 res;
    out vec3 rgb;
    out vec3 bead;
    void main(){
      gl_Position=vec4(2.*pos.x*res.y/res.x,1.-2.*pos.y,0.,1.);
      float d=pos.z*res.y;
      gl_PointSize=max(2.,ceil(d+1.3));
      bead=vec3(d,gl_PointSize,pos.w);
      rgb=ink/255.;
    }`,`
    in vec3 rgb;
    in vec3 bead;
    out vec4 color;
    void main(){
      float r=length(gl_PointCoord-.5)*bead.y, a=.5*bead.x;
      float opacity=smoothstep(-.53,.53,a-r);
      if(bead.z>0.5){
        float hole=max(.0,a-max(1.,.31*a));
        float inner=smoothstep(-.5,.5,r-hole);
        if(bead.z>1.5) inner=max(inner,smoothstep(-.5,.5,.27*a-r));
        opacity*=mix(1.,inner,smoothstep(1.3,2.25,a));
      }
      color=vec4(rgb,opacity);
    }`);
  const buf=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,28,0);
  gl.vertexAttribPointer(1,3,gl.FLOAT,false,28,16);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  const phase=gl.getUniformLocation(sky,'phase'),view=gl.getUniformLocation(sky,'view'),res=gl.getUniformLocation(dots,'res');
  return (data,count,lift,burst,light,horizon,cy,R)=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.bindVertexArray(null);gl.useProgram(sky);
    gl.uniform4f(phase,light,lift,horizon,burst);
    gl.uniform3f(view,canvas.width/canvas.height,cy,R);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindVertexArray(vao);gl.useProgram(dots);
    gl.uniform2f(res,canvas.width,canvas.height);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW,0,count);
    gl.enable(gl.BLEND);
    gl.drawArrays(gl.POINTS,0,count/7);
  };
}

// Browsers without WebGL still show the same projection and support dragging.
function paintFallback(canvas){
  const ctx=canvas.getContext('2d',{alpha:false});
  return (data,n,lift,burst,light,horizon)=>{
    const {width:w,height:h}=canvas;
    const grad=ctx.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'#030d1d');grad.addColorStop(horizon,light>.4?'#123252':'#0a223a');grad.addColorStop(1,'#020918');
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    for(let i=0;i<n;i+=7){
      const x=data[i]*h+w/2,y=data[i+1]*h,r=data[i+2]*h/2;
      ctx.fillStyle='rgb('+Math.round(data[i+4])+','+Math.round(data[i+5])+','+Math.round(data[i+6])+')';
      if(r<1){ctx.fillRect(x-r,y-r,2*r,2*r);continue}
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
      if(data[i+3]&&r>2){
        ctx.moveTo(x+.66*r,y);ctx.arc(x,y,.66*r,0,Math.PI*2,true);
        if(data[i+3]===2){ctx.moveTo(x+.25*r,y);ctx.arc(x,y,.25*r,0,Math.PI*2)}
      }
      ctx.fill();
    }
  };
}
