// Decorative seascape, entirely separate from the referee and its scalar route.
// All distances are illustrative shader coordinates, not a navigable world.
const ENV_VERTEX=`attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const ENV_FRAGMENT=`precision highp float;
uniform vec2 resolution;uniform float time,cloudiness;
float hashE(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noiseE(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hashE(i),hashE(i+vec2(1,0)),f.x),mix(hashE(i+vec2(0,1)),hashE(i+vec2(1,1)),f.x),f.y);}
float fbE(vec2 p){float n=0.,a=.53;mat2 r=mat2(.83,.55,-.55,.83);for(int i=0;i<5;i++){n+=a*noiseE(p);p=r*p*2.03+vec2(4.7,9.2);a*=.48;}return n;}
vec3 sunE=vec3(-.56,.32,.76);
vec3 skyE(vec3 d){
 float height=max(d.y,0.),haze=exp(-height*7.5);
 vec3 col=mix(vec3(.27,.40,.49),vec3(.73,.77,.75),haze);
 float sun=max(dot(d,normalize(sunE)),0.);
 col+=vec3(.13,.105,.065)*pow(sun,11.);
 // A perspective cloud sheet with domain warping and lit edges.
 vec2 q=d.xz/(max(height,0.)+.13)*1.12+vec2(time*.012,-time*.003);
 vec2 warp=vec2(fbE(q*.65),fbE(q*.65+13.2));
 float field=fbE(q+warp*1.75),threshold=mix(.51,.39,cloudiness);
 float cover=smoothstep(threshold,threshold+.15,field);
 float lighting=smoothstep(-.10,.12,field-fbE(q+warp*1.75+vec2(-.16,.09)));
 vec3 cloud=mix(vec3(.43,.49,.54),vec3(.88,.88,.82),lighting*.73+height*.15);
 col=mix(col,cloud,cover*smoothstep(.012,.13,height)*.92);
 return col;
}
float waveE(vec2 p,float t){
 return .46*sin(dot(p,vec2(.71,.39))+t*.69)+.23*sin(dot(p,vec2(-1.22,.88))-t*.83)+.12*sin(dot(p,vec2(2.37,1.69))+t*1.09)+.08*sin(dot(p,vec2(-4.21,2.80))-t*1.38);
}
void main(){
 vec2 uv=(gl_FragCoord.xy-resolution*.5)/resolution.y;
 // Fixed illustrative horizon at 64% of the view from the top.
 vec3 d=normalize(vec3(uv.x,uv.y+.14,1.22));vec3 col;
 if(d.y>=0.){col=skyE(d);}
 else{
  float depth=1.25/max(-d.y,.001),fog=1.-exp(-depth*.028);
  vec2 p=d.xz*depth;
  float foot=max(length(dFdx(p)),length(dFdy(p)));
  float eps=.075;
  float gx=(waveE(p+vec2(eps,0),time)-waveE(p-vec2(eps,0),time))/(2.*eps);
  float gz=(waveE(p+vec2(0,eps),time)-waveE(p-vec2(0,eps),time))/(2.*eps);
  float ripples=(noiseE(p*2.8+time*.06)-.5)*(1.-smoothstep(.12,.7,foot));
  vec3 N=normalize(vec3(-gx*.18-ripples*.06,1.,-gz*.18+ripples*.06));
  vec3 reflected=reflect(d,N);reflected.y=max(reflected.y,.015);
  vec3 reflection=skyE(reflected);
  float fres=.08+.74*pow(1.-clamp(dot(N,-d),0.,1.),4.);
  vec3 water=mix(vec3(.075,.17,.21),vec3(.18,.32,.35),.5+.5*waveE(p,time));
  col=mix(water,reflection,fres);
  float glint=pow(max(dot(reflected,normalize(sunE)),0.),42.)*(1.-fog);
  col+=vec3(.22,.19,.13)*glint;
  col=mix(col,vec3(.72,.76,.75),fog);
 }
 // Soft horizon veil, no visible hard seam.
 col=mix(col,vec3(.73,.77,.75),exp(-abs(d.y)*95.)*.70);
 gl_FragColor=vec4(clamp(col,0.,1.),1.);
}`;
let envGPU;
function environmentGPU(){
 if(envGPU!==undefined)return envGPU;
 try{
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true});
  if(!gl||!gl.getExtension('OES_standard_derivatives'))return envGPU=null;
  const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,ENV_VERTEX));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,'#extension GL_OES_standard_derivatives : enable\n'+ENV_FRAGMENT));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const a=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  return envGPU={canvas,gl,res:gl.getUniformLocation(program,'resolution'),time:gl.getUniformLocation(program,'time'),cloud:gl.getUniformLocation(program,'cloudiness'),key:null};
 }catch(e){console.warn('Seascape fallback:',e.message);return envGPU=null;}
}
export function drawEnvironment(ctx,w,h,t=0,weather=0){
 const gpu=environmentGPU();
 if(gpu&&!gpu.gl.isContextLost()){
  // Bound fill cost independently of model resolution. Same replay time gives the same background.
  const ratio=Math.min(1,720/w,420/h),rw=Math.max(1,Math.round(w*ratio)),rh=Math.max(1,Math.round(h*ratio));
  const time=Math.floor(t*8)/8,cloud=Math.min(1,Math.abs(weather)*.7+.25);
  const key=[rw,rh,time,cloud].join(':');
  if(gpu.key!==key){const {gl,canvas}=gpu;if(canvas.width!==rw)canvas.width=rw;if(canvas.height!==rh)canvas.height=rh;gl.viewport(0,0,rw,rh);gl.uniform2f(gpu.res,rw,rh);gl.uniform1f(gpu.time,time);gl.uniform1f(gpu.cloud,cloud);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gpu.key=key;}
  ctx.drawImage(gpu.canvas,0,0,w,h);ctx.canvas.dataset.environmentRenderer='webgl';return;
 }
 const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#526d80');g.addColorStop(.64,'#bac4bf');g.addColorStop(.645,'#b7c2bf');g.addColorStop(1,'#244b57');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.canvas.dataset.environmentRenderer='gradient-fallback';
}
