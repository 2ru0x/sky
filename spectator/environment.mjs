import {ATMOSPHERE_GLSL,atmosphereCover} from './atmosphere.mjs';
// Decorative seascape, entirely separate from the referee and its scalar route.
// All distances are illustrative shader coordinates, not a navigable world.
const ENV_VERTEX=`attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const ENV_FRAGMENT=`precision highp float;
uniform vec2 resolution;uniform float time,cloudiness;
float hashE(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noiseE(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hashE(i),hashE(i+vec2(1,0)),f.x),mix(hashE(i+vec2(0,1)),hashE(i+vec2(1,1)),f.x),f.y);}
float fbE(vec2 p){float n=0.,a=.53;mat2 r=mat2(.83,.55,-.55,.83);for(int i=0;i<5;i++){n+=a*noiseE(p);p=r*p*2.03+vec2(4.7,9.2);a*=.48;}return n;}
${ATMOSPHERE_GLSL}
float cloudField(vec2 q){vec2 warp=vec2(fbE(q*.48),fbE(q*.48+13.2));return fbE(q+warp*1.25);}
vec3 skyE(vec3 d){
 float height=max(d.y,0.);vec3 col=atmosphereColor(d,cloudiness);
 // Two distinct cloud strata: broad cumulus-like masses and a softer distant veil.
 vec2 q=d.xz/(height+.27)*1.05+vec2(time*.009,-time*.003);
 float threshold=mix(.53,.38,cloudiness),field=cloudField(q);
 float mass=smoothstep(threshold-.035,threshold+.095,field);
 float lightField=cloudField(q+vec2(-.19,.13));
 float edge=clamp((field-lightField)*4.0+.45,0.,1.);
 float thickness=smoothstep(threshold,threshold+.24,field);
 vec3 shadow=mix(vec3(.43,.51,.59),vec3(.39,.45,.50),cloudiness);
 vec3 lit=vec3(.94,.93,.87);
 vec3 cloud=mix(shadow,lit,clamp(edge*.65+(1.-thickness)*.28,0.,1.));
 vec2 highQ=d.xz/(height+.38)*2.2+vec2(19.,time*.004);
 float veil=smoothstep(.51,.73,fbE(highQ*vec2(.8,1.45)))*.31;
 col=mix(col,vec3(.79,.83,.83),veil*smoothstep(.03,.18,height));
 col=mix(col,cloud,mass*smoothstep(.015,.17,height)*.96);
 return col;
}
float waveE(vec2 p,float t){
 vec2 q=p+vec2(noiseE(p*.24),noiseE(p*.24+12.))*1.3;
 return .43*sin(dot(q,vec2(.71,.39))+t*.69)+.23*sin(dot(q,vec2(-1.22,.88))-t*.83)+.12*sin(dot(q,vec2(2.37,1.69))+t*1.09)+.06*sin(dot(q,vec2(-4.21,2.80))-t*1.38);
}
void main(){
 vec2 uv=(gl_FragCoord.xy-resolution*.5)/resolution.y;
 // Fixed illustrative horizon at 64% of the view from the top.
 vec3 d=normalize(vec3(uv.x,uv.y+.14,1.22));vec3 col;
 if(d.y>=0.){col=skyE(d);}
 else{
  float depth=1.25/max(-d.y,.001),fog=1.-exp(-depth*.022);
  vec2 p=d.xz*depth;
  float foot=max(length(dFdx(p)),length(dFdy(p)));
  float eps=.075;
  float gx=(waveE(p+vec2(eps,0),time)-waveE(p-vec2(eps,0),time))/(2.*eps);
  float gz=(waveE(p+vec2(0,eps),time)-waveE(p-vec2(0,eps),time))/(2.*eps);
  float ripples=(noiseE(p*2.8+time*.06)-.5)*(1.-smoothstep(.12,.7,foot));
  float fade=1.-smoothstep(.18,1.2,foot);vec3 N=normalize(vec3((-gx*.12-ripples*.035)*fade,1.,(-gz*.12+ripples*.035)*fade));
  vec3 reflected=reflect(d,N);reflected.y=max(reflected.y,.015);
  vec3 reflection=skyE(reflected);
  float fres=.035+.83*pow(1.-clamp(dot(N,-d),0.,1.),4.);
  vec3 water=mix(vec3(.085,.20,.25),vec3(.19,.32,.37),.48+.35*waveE(p,time)*fade+.16*(noiseE(p*.18)-.5));
  col=mix(water,reflection,fres);
  float glint=pow(max(dot(reflected,sunDirection()),0.),36.)*(1.-fog)*directStrength(cloudiness);
  col+=vec3(.22,.19,.13)*glint;
  col=mix(col,horizonColor(cloudiness),fog);
 }
 // Soft horizon veil, no visible hard seam.
 col=mix(col,horizonColor(cloudiness),exp(-abs(d.y)*95.)*.70);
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
  const time=Math.floor(t*8)/8,cloud=atmosphereCover(weather);
  const key=[rw,rh,time,cloud].join(':');
  if(gpu.key!==key){const {gl,canvas}=gpu;if(canvas.width!==rw)canvas.width=rw;if(canvas.height!==rh)canvas.height=rh;gl.viewport(0,0,rw,rh);gl.uniform2f(gpu.res,rw,rh);gl.uniform1f(gpu.time,time);gl.uniform1f(gpu.cloud,cloud);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gpu.key=key;}
  ctx.drawImage(gpu.canvas,0,0,w,h);ctx.canvas.dataset.environmentRenderer='webgl';return;
 }
 const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#526d80');g.addColorStop(.64,'#bac4bf');g.addColorStop(.645,'#b7c2bf');g.addColorStop(1,'#244b57');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.canvas.dataset.environmentRenderer='gradient-fallback';
}
