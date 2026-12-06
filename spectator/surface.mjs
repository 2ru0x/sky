import {ATMOSPHERE_GLSL,atmosphereCover} from './atmosphere.mjs';
// Shared cosmetic surface standard based on Material Lab V2; no geometry or simulation effects.
const finish=(base,rough,metal,wear,detail,skin=1)=>({base,rough,metal,wear,detail,skin});
export const SURFACES=Object.freeze({
 olive:finish([.25,.28,.22],.54,0,.44,.70),
 aluminium:finish([.61,.65,.66],.34,.90,.38,.78),
 graphite:finish([.13,.16,.17],.43,0,.35,.64),
 fabric:finish([.43,.41,.32],.83,0,.20,.52,0),
 "blue-grey":finish([.28,.36,.4],.40,0,.34,.68),
 body:finish([.28,.36,.4],.40,0,.34,.68),
 trim:finish([.13,.16,.17],.43,0,.35,.64),
 accent:finish([.43,.37,.24],.54,0,.44,.70),
 glass:finish([.09,.21,.25],.25,.05,0,0,0),
 dark:finish([.065,.08,.085],.50,0,.35,.64)
});
const SURFACE_VS=`attribute vec3 position,local,normal,localNormal;varying vec3 p,n,ln;
void main(){p=local;n=normal;ln=localNormal;gl_Position=vec4(position,1.);}`;
const SURFACE_FS=`precision highp float;
varying vec3 p,n,ln;
uniform vec3 base;uniform float rough,metal,wear,detail,skin,fabric,alpha,ambientCover,airVeil;
${ATMOSPHERE_GLSL}
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){return .55*noise2(p)+.27*noise2(p*2.07)+.12*noise2(p*4.11)+.06*noise2(p*8.3);}
vec3 sky(vec3 r){return pow(max(atmosphereColor(r,ambientCover),vec3(0.)),vec3(2.2));}
vec4 finishSample(vec2 q){
 float pix=max(length(dFdx(q)),length(dFdy(q))),vis=1.-smoothstep(.025,.14,pix);
 float panelVis=1.-smoothstep(.20,.70,pix),grainVis=1.-smoothstep(.012,.045,pix),fineVis=1.-smoothstep(.002,.012,pix);
 float row=floor(q.y*.74);vec2 panel=vec2(q.x*.64+h(vec2(row,17.))*1.8,q.y*.74),f=fract(panel);
 float seam=min(min(f.x,1.-f.x),min(f.y,1.-f.y));
 float tone=(h(floor(panel))-.5)*panelVis,cloud=fb(q*.65)-.5,grit=(fb(q*22.)-.5)*grainVis,fine=(fb(q*95.)-.5)*fineVis;
 float oxide=smoothstep(.43,.75,fb(q*2.7)),stain=smoothstep(.52,.76,fb(vec2(q.x*12.,q.y*.85)))*mix(.5,smoothstep(.15,.9,f.y),skin)*panelVis;
 float line=(1.-smoothstep(.002,.012+pix*.32,seam))*skin*panelVis;
 float a0=1.-smoothstep(0.,.048,f.y),a1=1.-smoothstep(0.,.048,1.-f.y),b0=1.-smoothstep(0.,.035,f.x),b1=1.-smoothstep(0.,.035,1.-f.x);
 float rim=((a0-a1)*.09+(b0-b1)*.06)*skin*panelVis;
 float billow=sin(f.x*3.14159)*sin(f.y*3.14159)*(h(floor(panel)+vec2(7.,5.))-.28)*skin*panelVis;
 float chip=(1.-smoothstep(.01,.055,seam))*smoothstep(.69,.86,fb(q*40.))*wear*vis*skin;
 vec2 rv=vec2((fract(panel.x*7.)-.5)/7.,abs(f.y-.064));
 float rivet=(1.-smoothstep(.009,.024+pix*.16,length(rv)))*vis*skin*step(.19,h(vec2(floor(panel.x*7.),row)));
 float rimDot=(1.-smoothstep(.010,.025+pix*.12,length(rv+vec2(.006,-.006))))*vis*skin*step(.19,h(vec2(floor(panel.x*7.),row)));
 float value=(1.+detail*(tone*.15*skin+cloud*.21+grit*.08+billow*.06+fine*.032))*(1.-wear*(oxide*.19+stain*.23))*(1.-line*detail*.22)*(1.+rim*detail)*(1.-rivet*.19*detail)+rimDot*.023*detail;
 float r=clamp(rough+cloud*.11+grit*.06*detail+wear*oxide*.10+tone*.095*skin*detail,.15,.95);
 float weaveVis=1.-smoothstep(.001,.005,pix);
 float relief=detail*(rim+billow*.04+(fabric>.5?sin(q.x*570.)*sin(q.y*570.)*.024*weaveVis:fine*.027));
 return vec4(value,r,relief,chip);
}
void main(){
 vec3 N=normalize(n),w=pow(abs(normalize(ln)),vec3(6.));w/=max(dot(w,vec3(1.)),.001);
 // Blend object-local planar projections, keeping the texture attached to authored parts during articulation.
 vec4 a=finishSample(p.yz*5.6),b=finishSample(p.xz*5.6),c=finishSample(p.xy*5.6),v=a*w.x+b*w.y+c*w.z;
 // Face normals remain authored; only the optical micro-relief is perturbed.
 vec2 slope=clamp(vec2(dFdx(v.z),dFdy(v.z))*3.15,vec2(-.12),vec2(.12));
 N=normalize(N+vec3(-slope.x,-slope.y,0.));
 float chip=clamp(v.w*.85,0.,.45);
 vec3 C=mix(base*v.x,vec3(.59,.61,.59),chip);
 float R=mix(v.y,.38,chip),M=mix(metal,1.,chip);
 M*=1.-metal*wear*clamp(1.-v.x,0.,.35)*.8;
 vec3 V=vec3(0.,0.,1.),L=sunDirection();if(dot(N,V)<0.)N=-N;
 float nl=max(dot(N,L),0.),nv=max(dot(N,V),.001);vec3 H=normalize(V+L);
 float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.),rr=R*R,a2=rr*rr;
 float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.)),k=pow(R+1.,2.)/8.;
 float G=nl/(nl*(1.-k)+k)*nv/(nv*(1.-k)+k);
 vec3 F0=mix(vec3(.04),C,M),F=F0+(1.-F0)*pow(1.-vh,5.),spec=D*G*F/max(4.*nl*nv,.001);
 vec3 light=directColor(ambientCover)*directStrength(ambientCover),reflection=mix(sky(reflect(-V,N)),vec3(.32,.35,.35),R*R*.75),fres=F0+(1.-F0)*pow(1.-nv,5.);
 float reflectGain=mix(1.02,.85,fabric);
 vec3 col=C*(1.-M)*(sky(N)*.58+light*nl*.67)+spec*light*nl*1.06+reflection*fres*(reflectGain-.22*R);
 // Soft highlight shoulder, leaving midtones largely intact instead of hard clipping.
 col=max(col,0.);col=col/(1.+.18*max(col-vec3(.55),vec3(0.)));
 gl_FragColor=vec4(mix(pow(clamp(col,0.,1.),vec3(.4545)),horizonColor(ambientCover),airVeil),alpha);
}`;
let surfaceGPU;
function getSurfaceGPU(){
 if(surfaceGPU!==undefined)return surfaceGPU;
 try{
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:true,preserveDrawingBuffer:true});
  if(!gl||!gl.getExtension('OES_standard_derivatives'))return surfaceGPU=null;
  const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;};
  const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,SURFACE_VS));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,'#extension GL_OES_standard_derivatives : enable\n'+SURFACE_FS));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const attrs={},uniforms={};for(const k of ['position','local','normal','localNormal'])attrs[k]=gl.getAttribLocation(program,k);for(const k of ['base','rough','metal','wear','detail','skin','fabric','alpha','ambientCover','airVeil'])uniforms[k]=gl.getUniformLocation(program,k);
  return surfaceGPU={canvas,gl,program,attrs,uniforms,buffer:gl.createBuffer()};
 }catch(e){console.warn('Surface renderer fallback:',e.message);return surfaceGPU=null;}
}
export function drawSurface(ctx,groups,cx,cy,scale,lighting={}){
 const gpu=getSurfaceGPU();if(!gpu)return false;
 const {canvas,gl,program,attrs,uniforms,buffer}=gpu,w=ctx.canvas.width,h=ctx.canvas.height;
 if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
 let min=Infinity,max=-Infinity;for(const g of groups)for(const v of g.data){min=Math.min(min,v[0][2]);max=Math.max(max,v[0][2]);}
 if(!Number.isFinite(min))return true;
 gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.uniform1f(uniforms.ambientCover,atmosphereCover(lighting.weather??0));gl.uniform1f(uniforms.airVeil,Math.min(.28,Math.max(0,lighting.veil??0)));
 for(const [i,k] of ['position','local','normal','localNormal'].entries()){gl.enableVertexAttribArray(attrs[k]);gl.vertexAttribPointer(attrs[k],3,gl.FLOAT,false,48,i*12);}
 for(const g of groups){
  const arr=new Float32Array(g.data.length*12);let i=0;
  for(const [p,local,n,ln] of g.data){arr.set([2*(cx+p[0]*scale)/w-1,1-2*(cy+p[1]*scale)/h,.98-1.96*(p[2]-min)/Math.max(1e-6,max-min),...local,...n,...ln],i);i+=12;}
  const f=SURFACES[g.material];gl.uniform3fv(uniforms.base,f.base);for(const k of ['rough','metal','wear','detail','skin'])gl.uniform1f(uniforms[k],f[k]);gl.uniform1f(uniforms.fabric,g.material==='fabric'?1:0);gl.uniform1f(uniforms.alpha,1);
  gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STREAM_DRAW);gl.drawArrays(gl.TRIANGLES,0,g.data.length);
 }
 ctx.drawImage(canvas,0,0);return true;
}
