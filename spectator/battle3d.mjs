import {replayDisplayEvents,replayRecentEvents,replayMissionDisplay,replayVisualReceipt,replayModuleBindings,replayModuleTint} from './replay-display.mjs';
import {cosmeticPoseState,visualPartFrames,visualDynamicParts} from './visual-pose.mjs';
import {buildCoastMesh,coastHeight} from './coast.mjs';
// SKY-BAT real-time 3D spectator. Presentation only: everything drawn here is derived from the
// deterministic replay (frames, shot table, events) produced by engine/battle.mjs. Nothing feeds back.
// World frame of the replay: x/y horizontal, z up (metres). GL frame here: x, y up, -z = world y.
import {simulateBattle, sampleBattle, shotPosition, aimState, BATTLE} from '../engine/battle.mjs';
import {parseNation, validateNation} from '../sdk/validate.mjs';
import {checkSizeClass} from '../engine/battle.mjs';
import {createLeague} from './league.mjs';
import {expandedSpectatorRoster} from './roster.mjs';
import {poseVisual} from '../sdk/visual.mjs';
import {toHullFrame} from '../engine/arms.mjs';
import {ATMOSPHERE_GLSL, atmosphereCover} from './atmosphere.mjs';
import {SURFACES} from './surface.mjs';
import {fxIndex, fxWreck, fxEventUnit} from './effects.mjs';

(async function battle3d() {
  const $ = id => document.getElementById(id);
  const TEAM_COL = ['#8fc2e0', '#f0b27a'];
  // ------------------------------------------------------------------ math (column-major mat4)
  const M4 = {
    id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
    look(e, t, u) { const z = norm(sub(e, t)), x = norm(cross(u, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); },
    from3(R, t = [0, 0, 0]) { return new Float32Array([R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, t[0], t[1], t[2], 1]); }
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const gl3 = w => [w[0], w[2], -w[1]];                                      // world (z up) -> GL (y up)
  // rotation matrices (3x3 column-major) in GL frame for a hull attitude: yaw about +z(world), climb, bank
  function rotAxis(ax, deg) {   // Rodrigues, same convention as sdk/visual.mjs rotate()
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), [x, y, z] = ax, t = 1 - c;
    return [c + x * x * t, y * x * t + z * s, z * x * t - y * s, x * y * t - z * s, c + y * y * t, z * y * t + x * s, x * z * t + y * s, y * z * t - x * s, c + z * z * t];
  }
  const m3 = (a, b) => { const o = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o; };
  const ap3 = (R, v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]];
  const W2G = [1, 0, 0, 0, 0, -1, 0, 1, 0];                                   // columns: x->x, y->-z, z->y
  function attitude(h) {   // hull frame -> world (z up): yaw psi, climb gamma, bank (display)
    return m3(rotAxis([0, 0, 1], h.psi * 180 / Math.PI), m3(rotAxis([0, 1, 0], -h.gamma * 180 / Math.PI), rotAxis([1, 0, 0], -(h.roll ?? 0) * 180 / Math.PI)));
  }
  const rotOut = (h, v) => ap3(attitude(h), v);

  // ------------------------------------------------------------------ data
  const params = new URLSearchParams(location.search);
  const defaults = typeof EMBEDDED !== 'undefined' ? EMBEDDED : await Promise.all(['arken', 'fronsen'].map(async id => {const response=await fetch('../nations/' + id + '/nation.json');if(!response.ok)throw Error('Cannot load registered nation');return parseNation(await response.text());}));
  let nations=[], activePair=null, busy=false;
  const escapeName = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let match, T = 0, playing = true, speed = 8;
  let displayEvents=[],drawSamples=[],lastVisualReceipt=null,pendingCapture=false,feedKey='';
  const hullOf = u => nations.find(n => n.id === u.team).hulls.find(h => h.id === u.id);
  const teamIdx = id => nations.findIndex(n => n.id === id);

  // ------------------------------------------------------------------ GL setup
  const canvas = $('gl'), gl = canvas.getContext('webgl', {antialias: true, alpha: false, powerPreference: 'high-performance'});
  if (!gl || !gl.getExtension('OES_standard_derivatives')) { $('loading').innerHTML = 'WebGL을 쓸 수 없는 환경이야. <a href="battle-lite.html" style="color:#fff">2D 판정 화면</a>으로 보기'; return; }
  function program(vs, fs) {
    const c = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); return h; };
    const p = gl.createProgram(); gl.attachShader(p, c(gl.VERTEX_SHADER, vs)); gl.attachShader(p, c(gl.FRAGMENT_SHADER, '#extension GL_OES_standard_derivatives : enable\nprecision highp float;\n' + fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS), u = {}, a = {};
    for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); }
    const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (let i = 0; i < na; i++) { const k = gl.getActiveAttrib(p, i).name; a[k] = gl.getAttribLocation(p, k); }
    return {p, u, a};
  }
  const NOISE = `float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*nn(p);p=mat2(.8,.6,-.6,.8)*p*2.03+3.1;a*=.5;}return s;}`;
  const FOG = `vec3 fogged(vec3 col,vec3 wp,vec3 cam,float cover){vec3 d=wp-cam;float dist=length(d);vec3 r=d/max(dist,1.);float f=1.-exp(-dist*mix(.000045,.00008,cover));vec3 hz=mix(horizonColor(cover),atmosphereColor(normalize(vec3(r.x,max(r.y,.02),r.z)),cover),.5);return mix(col,hz,clamp(f,0.,.92));}`;

  // sky: full-screen ray-marched dome (atmosphere model shared with the race spectator) + sun + cirrus veil
  const skyP = program(`attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,.9999,1.);}`,
    `varying vec2 v;uniform vec3 cr,cu,cf;uniform float tanf,asp,cover,time;${ATMOSPHERE_GLSL}${NOISE}
void main(){vec3 d=normalize(cf+v.x*asp*tanf*cr+v.y*tanf*cu);vec3 c=atmosphereColor(d,cover);float s=max(dot(d,sunDirection()),0.);
c+=vec3(1.,.93,.78)*(pow(s,900.)*2.2+pow(s,60.)*.18)*(1.-cover*.7);
float y=max(d.y,0.);vec2 q=d.xz/(y+.2)*1.6+vec2(time*.002,0.);float veil=smoothstep(.55,.82,fbm(q*vec2(.7,1.6)))*.35*smoothstep(.02,.2,y);c=mix(c,vec3(.86,.88,.88),veil);
if(d.y<0.)c=mix(horizonColor(cover),vec3(.13,.2,.23),smoothstep(0.,.3,-d.y));gl_FragColor=vec4(pow(c,vec3(1.)),1.);}`);
  // ocean: one large plane, analytic swell, sky reflection, sun glint, distance fog
  const seaP = program(`attribute vec2 a;uniform mat4 vp;uniform vec3 cam;varying vec3 wp;void main(){wp=vec3(a.x+cam.x,0.,a.y+cam.z);gl_Position=vp*vec4(wp,1.);}`,
    `varying vec3 wp;uniform vec3 cam;uniform float cover,time;${ATMOSPHERE_GLSL}${NOISE}${FOG}
float wave(vec2 p){return .5*sin(dot(p,vec2(.021,.013))+time*.9)+.3*sin(dot(p,vec2(-.034,.028))-time*1.1)+.18*sin(dot(p,vec2(.071,-.052))+time*1.6)+.12*(nn(p*.09+time*.05)-.5)*2.;}
void main(){vec3 d=wp-cam;float dist=length(d);vec3 V=-d/dist;float e=1.5,fade=exp(-dist*.00012);
float h0=wave(wp.xz),hx=wave(wp.xz+vec2(e,0.)),hz=wave(wp.xz+vec2(0.,e));vec3 N=normalize(vec3(-(hx-h0)/e*fade*1.4,1.,-(hz-h0)/e*fade*1.4));
vec3 R=reflect(-V,N);R.y=abs(R.y);float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.);
vec3 deep=mix(vec3(.035,.085,.10),vec3(.06,.10,.12),cover),col=mix(deep,atmosphereColor(R,cover),fr*.85);
float sp=pow(max(dot(R,sunDirection()),0.),220.)*(1.-cover*.8)*fade;col+=vec3(1.,.92,.75)*sp*1.4;
gl_FragColor=vec4(fogged(col,wp,cam,cover),1.);}`);
  // hull surfaces: Material Lab V2 finish (shared standard) lit by the shared sun/sky, with real view vectors
  const shipP = program(`attribute vec3 pos,nrm;uniform mat4 vp,model;uniform float texScale;varying vec3 lp,ln,wn,wp;
void main(){vec4 w=model*vec4(pos,1.);wp=w.xyz;wn=(model*vec4(nrm,0.)).xyz;lp=pos*texScale;ln=nrm;gl_Position=vp*w;}`,
    `varying vec3 lp,ln,wn,wp;uniform vec3 base,cam;uniform vec4 fxLight[3];uniform vec4 fxColor[3];uniform float rough,metal,wear,detail,skin,cover,damage,alpha,flash;${ATMOSPHERE_GLSL}${NOISE}${FOG}
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 panel(vec2 q){float pix=max(length(dFdx(q)),length(dFdy(q))),vis=1.-smoothstep(.2,.7,pix);
 float row=floor(q.y*.74);vec2 pq=vec2(q.x*.64+h1(vec2(row,17.))*1.8,q.y*.74),f=fract(pq);float seam=min(min(f.x,1.-f.x),min(f.y,1.-f.y));
 float tone=(h1(floor(pq))-.5)*vis,line=(1.-smoothstep(.003,.02+pix*.3,seam))*vis;float grit=(fbm(q*3.)-.5);
 return vec3(1.+detail*skin*(tone*.16+grit*.12)-line*detail*skin*.28,clamp(rough+grit*.1+tone*.08,.15,.95),line);}
void main(){vec3 w=pow(abs(normalize(ln)),vec3(6.));w/=max(dot(w,vec3(1.)),.001);
 vec3 s=panel(lp.yz)*w.x+panel(lp.xz)*w.y+panel(lp.xy)*w.z;
 vec3 N=normalize(wn),V=normalize(cam-wp);if(dot(N,V)<0.)N=-N;vec3 L=sunDirection();
 float soot=damage*smoothstep(.35,.75,fbm(lp.xy*.9+lp.z*.3));vec3 C=base*s.x*(1.-soot*.75);float R=mix(s.y,.9,soot),M=metal*(1.-soot);
 float nl=max(dot(N,L),0.),nv=max(dot(N,V),.001);vec3 H=normalize(V+L);float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.),rr=R*R,a2=rr*rr;
 float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.)),k=pow(R+1.,2.)/8.,G=nl/(nl*(1.-k)+k)*nv/(nv*(1.-k)+k);
 vec3 F0=mix(vec3(.04),C,M),F=F0+(1.-F0)*pow(1.-vh,5.),spec=D*G*F/max(4.*nl*nv,.001);
 vec3 light=directColor(cover)*directStrength(cover),refl=pow(atmosphereColor(reflect(-V,N),cover),vec3(2.2)),fres=F0+(1.-F0)*pow(1.-nv,5.);
 vec3 col=C*(1.-M)*(pow(atmosphereColor(N,cover),vec3(2.2))*.58+light*nl*.67)+spec*light*nl*1.06+refl*fres*(.8-.22*R);
 for(int i=0;i<3;i++){
  vec3 delta=fxLight[i].xyz-wp;float dist=length(delta),radius=fxLight[i].w;
  vec3 D=delta/max(dist,.01), Hf=normalize(D+V);
  float x=dist/max(radius,.01), fall=pow(max(1.-x*x,0.),2.)/(1.+4.*x*x)*fxColor[i].a;
  float diff=max(dot(N,D),0.),sh=pow(max(dot(N,Hf),0.),mix(6.,80.,1.-R));
  col+=fxColor[i].rgb*fall*(C*(1.-M)*diff*.92+mix(vec3(.12),F0,M)*sh*.75);
 }
 col+=vec3(1.,.45,.12)*flash;col=max(col,0.);col=col/(1.+.38*max(col-vec3(.65),vec3(0.)));
 gl_FragColor=vec4(fogged(pow(clamp(col,0.,1.),vec3(.4545)),wp,cam,cover),alpha);}`);
  // billboards: glow (additive) / smoke and cloud (alpha), kind in attribute
  const sprP = program(`attribute vec3 c;attribute vec2 k;attribute vec4 col;attribute vec2 sz;uniform mat4 vp;uniform vec3 cr,cu;varying vec2 uv;varying vec4 vc;varying float seed,kind;varying vec3 wp;
void main(){uv=k;vc=col;seed=sz.y;kind=floor(sz.y/1000.);vec3 p=c+(cr*k.x+cu*k.y)*sz.x;wp=p;gl_Position=vp*vec4(p,1.);}`,
    `varying vec2 uv;varying vec4 vc;varying float seed,kind;varying vec3 wp;uniform vec3 cam,cr,cu;uniform float cover,fxTime;uniform vec4 fxLight[3],fxColor[3];${ATMOSPHERE_GLSL}${NOISE}${FOG}
vec3 localScatter(vec3 N){
 vec3 c=vec3(0.);
 for(int i=0;i<3;i++){
  vec3 d=fxLight[i].xyz-wp;float r=length(d)/max(fxLight[i].w,.01);
  float att=pow(max(1.-r*r,0.),2.)/(1.+4.*r*r);
  c+=fxColor[i].rgb*fxColor[i].a*att*(.24+.76*max(dot(N,normalize(d+vec3(.0001))),0.));
 }
 return c;
}
void main(){
 float r=length(uv);if(r>1.)discard;float sd=mod(seed,1000.);
 if(kind>4.5){
  vec2 q=uv;float a=sd*.031;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
  float edge=max(abs(q.x)*.8+abs(q.y)*.55,abs(q.y)*1.4);float m=1.-smoothstep(.52,.72,edge);
  vec3 normal=normalize(cr*.25+cu*.8+normalize(cam-wp)*.5);
  float lam=max(dot(normal,sunDirection()),0.);
  vec3 chip=mix(vec3(.075,.082,.09),vec3(.42,.36,.30),lam*.65+smoothstep(-.4,.5,q.y)*.35)+localScatter(normal)*.18;
  gl_FragColor=vec4(fogged(chip,wp,cam,cover),vc.a*m);return;
 }
 if(kind>3.5){
  float tt=fxTime*.8+sd*.071;vec2 p=uv*vec2(2.8,2.2);
  vec2 flow=vec2(fbm(p+vec2(1.7,tt)),fbm(p+vec2(8.1,tt*.8)))-.5;
  float n=fbm(p+flow*2.0+vec2(0.,-tt*1.3));
  float f=length(vec2(uv.x*1.34,(uv.y+.08)*.92))+(n-.5)*.38;
  float outer=1.-smoothstep(.30,.97,f),core=1.-smoothstep(.06,.52,f+(1.-n)*.11);
  float fine=smoothstep(.26,.78,n);
  vec3 c=mix(vec3(.88,.105,.014),vec3(1.,.50,.09),fine);
  c=mix(c,vec3(1.,.94,.71),core*.92);
  float haze=exp(-r*r*4.8)*.16;
  gl_FragColor=vec4((c*outer*.78+vec3(1.,.23,.035)*haze)*vc.a,1.);return;
 }
 if(kind<.5){
  float g=exp(-r*r*10.)*(1.-smoothstep(.68,1.,r));
  gl_FragColor=vec4(vc.rgb*vc.a*g,1.);return;
 }
 if(kind<1.5){
  float ring=exp(-pow((r-.8)*12.,2.))*(.64+.36*fbm(uv*5.+sd));
  gl_FragColor=vec4(vc.rgb*vc.a*ring*.55,1.);return;
 }
 float isCloud=step(2.5,kind);
 vec2 p=uv*2.2+sd*.137;
 float n=fbm(p+vec2(.04*fxTime,-.06*fxTime));
 float detail=fbm(p*2.4+vec2(3.1,7.2));
 float edge=r+(n-.5)*.55+(detail-.5)*.14;
 float density=1.-smoothstep(.10,1.,edge);
 float thickness=sqrt(max(1.-r*r,0.))*density;
 vec3 facing=normalize(cam-wp),N=normalize(cr*uv.x+cu*uv.y+facing*sqrt(max(1.-r*r,.02)));
 float lit=.24+.76*max(dot(N,sunDirection()),0.);
 float cavity=mix(.45,1.,smoothstep(.20,.72,n));
 vec3 tint=mix(vc.rgb,vec3(.84,.86,.88),isCloud);
 vec3 c=tint*(.30+lit*.96)*cavity+localScatter(N)*(.44*(1.-isCloud));
 c+=vec3(.23,.26,.29)*lit*isCloud;
 float opacity=1.-exp(-thickness*vc.a*2.35);
 gl_FragColor=vec4(fogged(clamp(c,0.,1.),wp,cam,cover),opacity);
}`);
  // tracer ribbons (additive)
  const lineP = program(`attribute vec3 p;attribute vec4 col;attribute float side;uniform mat4 vp;varying vec4 vc;varying float s;void main(){vc=col;s=side;gl_Position=vp*vec4(p,1.);}`,
    `varying vec4 vc;varying float s;void main(){float g=1.-abs(s);gl_FragColor=vec4(vc.rgb*vc.a*g*g,1.);}`);

  // Coastal terrain is actual depth-tested geometry, independent of referee decisions.
  const coastP=program(`attribute vec3 pos,nrm;uniform mat4 vp;varying vec3 wp,N;void main(){wp=pos;N=nrm;gl_Position=vp*vec4(pos,1.);}`,
    `varying vec3 wp,N;uniform vec3 cam,cueColor;uniform vec2 center;uniform float cover,pulse; ${ATMOSPHERE_GLSL}${NOISE}${FOG}
void main(){
 vec3 n=normalize(N);float slope=1.-max(0.,n.y),h=wp.y;
 if(h<0.)discard;
 float mottled=fbm(wp.xz*.0035),fine=nn(wp.xz*.18);
 vec3 sand=mix(vec3(.52,.47,.34),vec3(.70,.65,.49),mottled);
 vec3 grass=mix(vec3(.16,.24,.16),vec3(.37,.40,.25),mottled);
 vec3 rock=mix(vec3(.28,.29,.27),vec3(.48,.46,.40),mottled);
 vec3 c=mix(sand,grass,smoothstep(12.,85.,h));
 c=mix(c,rock,smoothstep(.10,.43,slope)*.85+smoothstep(550.,850.,h)*.15);
 c*=.77+.23*max(dot(n,sunDirection()),0.)+.06*(fine-.5);
 float local=exp(-length(wp.xz-center)*.0018)*pulse;
 c+=cueColor*local*.70;
 gl_FragColor=vec4(fogged(c,wp,cam,cover),1.);
}`);
  let coastBuffers=[];
  function buildCoasts(){
    for(const item of coastBuffers)gl.deleteBuffer(item.buf);
    coastBuffers=(match.delivery?.stations??[]).map((entry,i)=>{
      const vertices=buildCoastMesh(entry.station,match.seed>>>0);
      const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      return {buf,count:vertices.length/6,entry};
    });
  }
  function drawCoasts(f,VP,T,e,cover){
    if(!coastBuffers.length)return;
    gl.useProgram(coastP.p);gl.uniformMatrix4fv(coastP.u.vp,false,VP);gl.uniform3fv(coastP.u.cam,e);gl.uniform1f(coastP.u.cover,cover);
    for(const [i,item] of coastBuffers.entries()){
      const m=f.delivery?.[i],phase=m?.received??0;
      const pulse=m?.service?(m.status==='complete'?.7:m.status==='transferring'?.35+.15*Math.sin(T*2):0):m?.status==='transferring'?Math.pow(Math.max(0,Math.cos(phase*2.2)),8)*.75:m?.status==='complete'?Math.max(0,1-(T-m.completedAt)/3):0;
      gl.uniform2fv(coastP.u.center,[item.entry.station[0],-item.entry.station[1]]);
      gl.uniform1f(coastP.u.pulse,pulse);
      gl.uniform3fv(coastP.u.cueColor,m?.service?(m.status==='complete'?[.28,.85,.53]:m.service.tasks.some(t=>t.module?.state==='offline')?[.35,.37,.39]:[.25,.63,.9]):[1,.4,.09]);
      gl.bindBuffer(gl.ARRAY_BUFFER,item.buf);disableAll();bindAttr(coastP,'pos',3,24,0);bindAttr(coastP,'nrm',3,24,12);gl.drawArrays(gl.TRIANGLES,0,item.count);
    }
    window.__coastAudit={meshes:coastBuffers.length,triangles:coastBuffers.reduce((a,b)=>a+b.count/3,0)};
  }
  // Stylized, nonphysical ground-event feedback on uninhabited fictional scenery.
  // The renderer does not infer weapon trajectories, targeting or damage.
  function coastEventFX(f,T,glow,smoke,lights){
    if(!match.delivery)return;
    for(const [i,entry] of match.delivery.stations.entries()){
      const m=f.delivery?.[i];if(!m||m.service||m.received<=0)continue;
      const recent=m.status==='transferring'||(m.status==='complete'&&T-m.completedAt<6);
      if(!recent)continue;
      const phase=m.status==='complete'?T-m.completedAt:m.received%3;
      const [x,y]=entry.station,z=coastHeight(0,0,match.seed>>>0);
      const pos=[x,y,z+25],fade=Math.max(0,1-phase/3);
      if(fade>0){
        glow.push({p:pos,size:220+phase*80,col:[1,.65,.24,fade*.9],kind:0});
        lights.push({p:pos,radius:900,color:[1,.48,.18],strength:fade*.65});
      }
      for(let k=0;k<6;k++){
        const a=k*2.39996,spread=50+phase*42;
        smoke.push({p:[x+Math.cos(a)*spread,y+Math.sin(a)*spread,z+65+phase*95+k*16],size:85+phase*37,col:[.46,.42,.35,Math.max(0,.42-phase*.045)],kind:2,seed:(i*37+k*19)%997});
      }
    }
  }
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const seaBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, seaBuf); const S = 90000; gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-S, -S, S, -S, S, S, -S, -S, S, S, -S, S]), gl.STATIC_DRAW);
  const dynBuf = gl.createBuffer();

  // ------------------------------------------------------------------ hull meshes (built once per match)
  let ships = [];
  function faceArrays(tris) {   // tris: [[a,b,c]...] in some frame -> interleaved pos+normal (flat)
    const out = new Float32Array(tris.length * 18); let o = 0;
    for (const [a, b, c] of tris) { const n = norm(cross(sub(b, a), sub(c, a))); for (const v of [a, b, c]) { out.set(v, o); out.set(n, o + 3); o += 6; } }
    return out;
  }
  function upload(arr) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); return {b, n: arr.length / 6}; }
  function buildShips() {
    for (const s of ships) for (const g of s.groups) gl.deleteBuffer(g.buf.b);
    ships = match.units.map(u => {
      const hull = hullOf(u), sc = hull.scale ?? 1, fw = hull.forward ?? '+x', vis = hull.visual;
      const groups = [];
      // Keep static batches; articulated descendants retain authored local geometry.
      const byMat=new Map(),dynamic=visualDynamicParts(vis),rest=poseVisual(vis,{phase:'course'});
      const moduleBindings=match.delivery?.rules.id==='SKY-SERVICE 1.1'&&u.role==='flagship'?replayModuleBindings(vis):new Map();
      const isolated=new Set([...dynamic,...moduleBindings.keys()]);
      for(const p of rest){if(isolated.has(p.id))continue;const L=byMat.get(p.material)??[];for(const t of p.triangles)L.push(t.map(i=>p.vertices[i]));byMat.set(p.material,L);}
      for(const [mat,tris] of byMat)groups.push({mat,part:null,buf:upload(faceArrays(tris))});
      for(const p of vis.parts)if(isolated.has(p.id))groups.push({mat:p.material,part:p.id,buf:upload(faceArrays(p.triangles.map(t=>t.map(i=>p.vertices[i]))))});
      const hb = toHullFrameMatrix(fw, sc);
      return {u, hull, groups, hb, dynamic, isolated, moduleBindings, radius: Math.max(...u.hit.semi), texScale: 0.42 / sc};
    });
  }
  function toHullFrameMatrix(fw, sc) {   // 3x3 applying toHullFrame() then scale
    const cols = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(e => toHullFrame(e, fw).map(x => x * sc));
    return [...cols[0], ...cols[1], ...cols[2]];
  }

  // ------------------------------------------------------------------ deterministic scenery
  let clouds = [];
  function buildClouds() {
    let r = (match.seed * 2654435761) >>> 0; const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
    clouds = [];
    for (let i = 0; i < 520; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 26000, cl = match.clouds;
      const z = cl.base + rnd() * (cl.top - cl.base), size = 260 + rnd() * 620 + (rnd() < 0.15 ? 600 : 0);
      clouds.push({w: [Math.cos(a) * d, Math.sin(a) * d, z], size, thr: rnd(), seed: Math.floor(rnd() * 999)});
    }
    for (let i = 0; i < 160; i++) {   // high scattered cumulus far away, for horizon depth
      const a = rnd() * Math.PI * 2, d = 18000 + rnd() * 30000;
      clouds.push({w: [Math.cos(a) * d, Math.sin(a) * d, 2600 + rnd() * 1600], size: 900 + rnd() * 1500, thr: rnd() * 0.6, seed: Math.floor(rnd() * 999)});
    }
  }

  // ------------------------------------------------------------------ effects -> sprites (world z-up)
  const hash = (a, b) => { let h = Math.imul(a * 374761393 + b * 668265263, 1274126177) >>> 0; h = Math.imul(h ^ (h >>> 13), 1103515245) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };
  function effectSprites(T, glow, smoke, rings, lights) {
    const fx = fxIndex(match);
    const samples = new Map();
    const sample = time => {if(!samples.has(time))samples.set(time,sampleBattle(match,time));return samples.get(time);};
    for (const u of match.units) {
      const R = Math.max(...u.hit.semi), td = fx.deaths.get(u.index) ?? Infinity, life = u.role === 'flagship' ? 30 : 14, step = u.role === 'flagship' ? 0.5 : 0.35;
      for (let tau = Math.max(0, Math.floor((T - life) / step) * step); tau <= T; tau += step) {
        const st = sample(tau), h = fxWreck(match, u.index, tau, st.hulls[u.index]), frac = h.hp / u.hpMax, dead = tau > td;
        if (!dead && frac > 0.6) continue; if (dead && (tau > td + 60)) continue;
        const age = T - tau, n = Math.round(tau / step), j = hash(u.index, n);
        const src = add(h.p, rotOut(h, [-u.hit.semi[0] * (0.5 + 0.4 * j) + u.hit.centre[0], (hash(n, u.index) - 0.5) * u.hit.semi[1] * 1.2, u.hit.centre[2]]));
        const p = [src[0] + 6 * age, src[1] + 2 * age, Math.max(2, src[2] + (3 + 4 * j) * age)];
        const heavy = dead ? 1 : clamp((0.6 - frac) / 0.5, 0.15, 1), shade = 0.1 + 0.18 * (1 - heavy) + 0.06 * j;
        smoke.push({p, size: (R * 0.1 + age * (2 + R * 0.04)) * (0.7 + 0.6 * j), col: [shade, shade, shade * 1.03, 0.55 * heavy * (1 - age / life)], kind: 2, seed: n % 997});
      }
      const st = sample(T), h = fxWreck(match, u.index, T, st.hulls[u.index]), frac = h.hp / u.hpMax;
      if ((h.alive && frac < 0.3) || (td !== Infinity && T > td && T < td + 40 && h.p[2] > 1)) {
        const tick = Math.floor(T * 14);
        for (let s = 0; s < (u.role === 'flagship' ? 7 : 2); s++) {
          const a = hash(u.index * 31 + s, 7), b = hash(u.index * 31 + s, 11), fl = .72+.17*Math.sin(T*11+a*14)+.11*Math.sin(T*19+b*31);
          const p = add(h.p, rotOut(h, [u.hit.centre[0] + (a - 0.6) * u.hit.semi[0] * 1.3, u.hit.centre[1] + (b - 0.5) * u.hit.semi[1] * 1.3, u.hit.centre[2] + u.hit.semi[2] * 0.4]));
          const phase = T * 2.7 + a * 6.283;
          const size = R * 0.09 * fl + 2;
          lights.push({p,radius:size*5.5,color:[1,.32,.075],strength:fl*.95});
          glow.push({p, size: size * 2.6, col: [1, 0.29, 0.055, 0.19 * fl]});
          for(let l=0;l<3;l++){
            const a2=T*3.4+l*2.1+a*5, shift=size*(.12+l*.21);
            glow.push({p:add(p,[Math.sin(a2)*shift,Math.cos(a2)*shift*.6,size*(.2+l*.38)]),size:size*(.82-l*.17),col:[1,.7,.3,fl*(.76-l*.14)],kind:4,seed:(u.index*71+s*19+l*53)%997});
          }
          glow.push({p: add(p, [Math.sin(phase) * size * .12, 0, size * .35]), size, col: [1, .7, .3, .85 * fl], kind: 4, seed: (u.index * 71 + s * 19) % 997});
          glow.push({p: add(p, [0, 0, size * .1]), size: size * .38, col: [1, .88, .52, .48 * fl]});
        }
      }
      if (td !== Infinity) {   // splash when the wreck reaches the sea
        const tw = td + Math.sqrt(2 * Math.max(0, sampleBattle(match, td).hulls[u.index].p[2]) / (9.81 * 0.55));
        const age = T - tw; if (age > 0 && age < 12) for (let s = 0; s < 6; s++) { const a = s / 6 * 6.283; smoke.push({p: [h.p[0] + Math.cos(a) * R * 0.5 * (1 + age * 0.2), h.p[1] + Math.sin(a) * R * 0.5 * (1 + age * 0.2), 4 + age * 6], size: R * (0.25 + age * 0.05), col: [0.85, 0.88, 0.9, 0.5 * (1 - age / 12)], kind: 2, seed: s * 7}); }
      }
    }
    for (const s of match.shots) {
      if (s.t > T || T > s.end + 1.2) continue;
      const heavy = match.units[s.u].weapons[s.w].class === 'battery', since = T - s.t;
      if (since < (heavy ? 0.25 : 0.08)) glow.push({p: s.p, size: heavy ? 9 : 2.2, col: [1, 0.85, 0.55, 1 - since * (heavy ? 4 : 12)]});
      if (heavy && since < 3) smoke.push({p: [s.p[0] + since * 3, s.p[1], s.p[2] + since * 2], size: 6 + since * 6, col: [0.55, 0.55, 0.56, 0.35 * (1 - since / 3)], kind: 2, seed: s.u * 13 + s.w});
      if (s.hit >= 0 && T >= s.end) {
        const age = (T - s.end) / (heavy ? 1.1 : 0.45); if (age > 1) continue;
        const p = shotPosition(s, s.end); if (!p) continue;
        glow.push({p, size: (heavy ? 16 : 4) * (0.5 + age), col: [1, 0.7, 0.35, 1 - age]});
        for (let n = 0; n < (heavy ? 8 : 3); n++) { const az = hash(s.u * 7919 + n, Math.round(s.t * 10)) * 6.283, el = hash(n, s.w) - 0.3, d = (heavy ? 30 : 10) * age; glow.push({p: [p[0] + Math.cos(az) * d, p[1] + Math.sin(az) * d, p[2] + el * d - 6 * age * age], size: 0.9, col: [1, 0.85, 0.5, 1 - age]}); }
        if (heavy) smoke.push({p: [p[0], p[1], p[2] + age * 6], size: 10 + age * 18, col: [0.25, 0.24, 0.23, 0.5 * (1 - age)], kind: 2, seed: s.w * 31});
      }
    }
    for (const b of fx.blasts) {
      const age = (T - b.t) / (b.big ? 2.4 : 1.5); if (age < 0 || age > 1) continue;
      const u = match.units[b.i], h = sampleBattle(match, b.t).hulls[b.i], w = b.weapon ? u.weapons.find(x => x.id === b.weapon) : null;
      const p = add(h.p, rotOut(h, w ? w.at : u.hit.centre));
      glow.push({p, size: (b.big ? 45 : 14) * (0.4 + age), col: [1, 0.6, 0.25, 1 - age]});
      smoke.push({p: [p[0], p[1], p[2] + age * 10], size: (b.big ? 50 : 16) * (0.6 + age), col: [0.18, 0.17, 0.16, 0.6 * (1 - age)], kind: 2, seed: b.i * 17});
    }
    for (const [i, td] of fx.deaths) {
      const dt = T - td; if (dt < 0 || dt > 9) continue;
      const u = match.units[i], h = sampleBattle(match, td).hulls[i], R = Math.max(...u.hit.semi), c = add(h.p, rotOut(h, u.hit.centre));
      const big = u.role === 'flagship' ? 1.4 : 2.2;
      const envelope = R * big * (0.35 + 0.9 * Math.sqrt(Math.min(dt, 2.5) / 2.5));
      const fade = clamp(1 - dt / 4.5, 0, 1);
      lights.push({p:c,radius:envelope*2.8,color:[1,.49,.13],strength:2.1*Math.exp(-dt*1.15)+fade*.35});
      glow.push({p:c,size:envelope*2.15,col:[1,.31,.055,fade*.20]});
      glow.push({p:c,size:envelope*.60,col:[1,.88,.61,.82*Math.exp(-dt*2.5)]});
      for (let j = 0; j < 7; j++) {
        const a = j * 2.39996 + hash(i, j) + dt*.22, spread = envelope * (.12 + .28 * hash(j, i));
        const p = add(c, [Math.cos(a) * spread, Math.sin(a) * spread, envelope * (hash(i + 13, j) - .35) * .5]);
        glow.push({p, size: envelope * (.28 + .24 * hash(i + 5, j)), col: [1, .65, .2, fade * .78], kind: 4, seed: (i * 71 + j * 23) % 997});
        smoke.push({p: add(p, [0, 0, envelope * .1]), size: envelope * (.24 + dt * .07), col: [.23, .22, .21, .42 * clamp(1 - dt / 9, 0, 1)], kind: 2, seed: (i * 97 + j * 31) % 997});
      }
      if (dt < 2) rings.push({p: c, size: R * big * (0.5 + dt * 2.2), col: [1, 0.95, 0.85, 0.6 * (1 - dt / 2)]});
      if (u.role === 'flagship') for (let n = 0; n < 5; n++) { const t0 = 0.3 + n * 0.6 + hash(i, n) * 0.4, a = (dt - t0) / 1.3; if (a < 0 || a > 1) continue;
        glow.push({p: add(c, rotOut(h, [(hash(i + n, 17) - 0.5) * u.hit.semi[0] * 1.6, (hash(i + n, 19) - 0.5) * u.hit.semi[1] * 1.6, 0])), size: R * 0.5 * (0.5 + a), col: [1, 0.6, 0.25, 1 - a]}); }
      for (let n = 0; n < (u.role === 'flagship' ? 40 : 14); n++) {
        const az = hash(i * 101 + n, 3) * 6.283, el = hash(i * 101 + n, 5) * 1.2 - 0.2, sp = R * (0.6 + hash(n, i)) * 0.8;
        const p = [c[0] + Math.cos(az) * Math.cos(el) * sp * dt, c[1] + Math.sin(az) * Math.cos(el) * sp * dt, c[2] + Math.sin(el) * sp * dt - 4.9 * dt * dt];
        const hot = clamp(1 - dt / 3, 0, 1); glow.push({p, size: 1.6 + R * 0.01, col: [1, 0.5 + 0.4 * hot, 0.2 * hot, 0.9 * (1 - dt / 9)]});
        if (n % 3 === 0) smoke.push({p, size: Math.max(1.8, R * .025) * (.6 + hash(i, n)), col: [.22, .21, .19, .85 * (1 - dt / 9)], kind: 5, seed: (n * 37 + i * 17 + Math.floor(dt * 20)) % 997});
        if (n % 4 === 0) smoke.push({p, size: 4 + dt * 3, col: [0.15, 0.14, 0.14, 0.5 * (1 - dt / 9)], kind: 2, seed: n});
      }
    }
  }

  // ------------------------------------------------------------------ camera
  const cam = {pos: [0, 0, 0], tgt: [0, 0, 0], mode: 'director', focus: 0, orbit: {yaw: 0.8, pitch: 0.25, dist: 3.2}, lastSeg: -1, fly: null};
  function unitState(i, t) { const st = sampleBattle(match, t), x = fxWreck(match, i, t, st.hulls[i]); return x; }
  function basis(h) { const f = rotOut(h, [1, 0, 0]), r = rotOut(h, [0, -1, 0]), u = rotOut(h, [0, 0, 1]); return {f, r, u}; }
  function directorShot(T) {
    const seg = Math.floor(T / 9), fx = fxIndex(match);
    const de=[...match.events].reverse().find(e=>e.t<=T&&e.t>T-7&&/^delivery (transferring|complete)$/.test(e.type));
    if(de){const focus=match.units.findIndex(u=>u.team===de.team&&u.role==='flagship');if(focus>=0)return {seg:'delivery'+de.t,focus,kind:'delivery'};}
    // dramatic override: most recent kill / mount loss / collision within 7 s
    const ev = [...match.events].reverse().find(e => e.t <= T && e.t > T - 7 && /destroyed|weapon disabled|collision/.test(e.type));
    let focus, kind;
    if (ev) { focus = fxEventUnit(match,ev)?.index??0; kind = ev.type === 'destroyed' ? 'orbit' : 'side'; }
    else {
      const alive = match.units.filter(u => fxWreck(match, u.index, T, sampleBattle(match, T).hulls[u.index]).alive);
      const flags = alive.filter(u => u.role === 'flagship'), pool = seg % 3 === 2 && alive.length > flags.length ? alive.filter(u => u.role !== 'flagship') : flags;
      focus = (pool[seg % Math.max(1, pool.length)] ?? match.units[0]).index;
      kind = ['chase', 'side', 'wide', 'low', 'flyby', 'wide'][seg % 6];
    }
    return {seg: ev ? 'e' + ev.t : seg, focus, kind};
  }
  function framing(kind, i, T) {
    const h = unitState(i, T), u = match.units[i], R = Math.max(...u.hit.semi), {f, r, up} = (() => { const b = basis(h); return {f: b.f, r: b.r, up: b.u}; })();
    const c = add(h.p, rotOut(h, u.hit.centre)), Z = [0, 0, 1];
    if(kind==='delivery'&&match.delivery){
      const station=match.delivery.stations.find(x=>x.team===u.team)?.station;
      if(station){const radius=match.delivery.rules.radius,mid=mul(add(c,station),.5);return {pos:add(mid,[radius*4.8,radius*2.8,radius*2.2]),tgt:mid};}
    }
    if (kind === 'chase') return {pos: add(add(c, mul(f, -R * 2.6)), mul(Z, R * 0.55)), tgt: add(c, mul(f, R * 1.2))};
    if (kind === 'side') return {pos: add(add(c, mul(r, R * 2.4)), mul(Z, R * 0.25)), tgt: c};
    if (kind === 'low') return {pos: add(add(add(c, mul(Z, -R * 0.9)), mul(f, R * 1.6)), mul(r, R * 0.9)), tgt: add(c, mul(Z, R * 0.1))};
    if (kind === 'orbit') { const a = T * 0.12; return {pos: add(c, [Math.cos(a) * R * 3.4, Math.sin(a) * R * 3.4, R * 0.9]), tgt: c}; }
    if (kind === 'wide') {
      const enemies = match.units.filter(e => e.team !== u.team), st = sampleBattle(match, T);
      const tgtU = enemies.map(e => ({e, h: fxWreck(match, e.index, T, st.hulls[e.index])})).filter(x => x.h.alive).sort((a, b) => len(sub(a.h.p, h.p)) - len(sub(b.h.p, h.p)))[0];
      if (!tgtU) return framing('side', i, T);
      const mid = mul(add(h.p, tgtU.h.p), 0.5), sep = len(sub(tgtU.h.p, h.p)), dir = norm(sub(tgtU.h.p, h.p)), side = norm(cross(dir, Z));
      return {pos: add(add(add(h.p, mul(dir, -R * 2)), mul(side, sep * 0.35 + R * 2)), mul(Z, sep * 0.12 + R)), tgt: mid};
    }
    if (kind === 'flyby') { if (!cam.fly || cam.fly.i !== i || cam.fly.seg !== cam.lastSeg) cam.fly = {i, seg: cam.lastSeg, p: add(add(add(c, mul(f, h.speed * 4 + R * 2)), mul(r, R * 1.4)), mul(Z, R * 0.3))}; return {pos: cam.fly.p, tgt: c}; }
    return {pos: add(c, [R * 3, 0, R]), tgt: c};
  }
  function liveFocus(i, T) {
    const fx = fxIndex(match), td = fx.deaths.get(i);
    if (td === undefined || T < td + 12) return i;
    const st = sampleBattle(match, T), alive = match.units.filter(u => fxWreck(match, u.index, T, st.hulls[u.index]).alive), me = match.units[i];
    const pick = alive.filter(u => u.team === me.team).sort((a, b) => (a.role === 'flagship' ? -1 : 1) - (b.role === 'flagship' ? -1 : 1))[0] ?? alive[0];
    if (pick) { $('focus').value = pick.index; return pick.index; }
    return i;
  }
  function updateCamera(T, dt) {
    let want;
    if (cam.mode !== 'director') cam.focus = liveFocus(cam.focus, T);
    if (cam.mode === 'director') {
      const s = directorShot(T); if (String(s.seg) !== String(cam.lastSeg)) { cam.lastSeg = s.seg; cam.cut = true; cam.fly = null; }
      cam.focus = s.focus; want = framing(s.kind, s.focus, T);
    } else if (cam.mode === 'chase') want = framing('chase', cam.focus, T);
    else if (cam.mode === 'orbit') {
      const h = unitState(cam.focus, T), u = match.units[cam.focus], R = Math.max(...u.hit.semi), c = add(h.p, rotOut(h, u.hit.centre)), o = cam.orbit;
      want = {pos: add(c, mul([Math.cos(o.yaw) * Math.cos(o.pitch), Math.sin(o.yaw) * Math.cos(o.pitch), Math.sin(o.pitch)], R * o.dist)), tgt: c};
    } else {
      // frame both flagships (the verdict is about them); escorts stay visible through their markers
      const st = sampleBattle(match, T), fl = match.units.filter(u => u.role === 'flagship').map(u => fxWreck(match, u.index, T, st.hulls[u.index]).p);
      const c = mul(add(fl[0], fl[1]), 0.5), half = len(sub(fl[0], fl[1])) / 2 + 900, dir = norm(sub(fl[1], fl[0])), side = norm(cross(dir, [0, 0, 1]));
      want = {pos: add(add(c, mul(side, -half * 1.05)), [0, 0, half * 0.55 + 400]), tgt: c};
    }
    if (want.pos[2] < 8) want.pos[2] = 8;
    if (cam.cut || dt <= 0) { cam.pos = want.pos; cam.tgt = want.tgt; cam.cut = false; }
    else { const k = 1 - Math.exp(-dt * (cam.mode === 'orbit' ? 12 : 3.2)); cam.pos = cam.pos.map((x, j) => lerp(x, want.pos[j], k)); cam.tgt = cam.tgt.map((x, j) => lerp(x, want.tgt[j], Math.min(1, k * 1.6))); }
  }

  // ------------------------------------------------------------------ render
  let W = 1, Hh = 1;
  function resize() { const d = Math.min(window.devicePixelRatio || 1, 1.75), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } W = w; Hh = h; }
  function bindAttr(prog, name, size, stride, off) { const l = prog.a[name]; if (l === undefined || l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, off); }
  function disableAll() { for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i); }
  function draw(T, wallTime) {
    const drawStart=performance.now();
    resize(); gl.viewport(0, 0, W, Hh);
    const f = sampleBattle(match, T), cover = atmosphereCover(0) * 0.4 + (f.cover ?? 0.5) * 0.6;
    const e = gl3(cam.pos), t = gl3(cam.tgt), fov = 0.82, asp = W / Hh, dist = len(sub(cam.pos, cam.tgt));
    const near = clamp(dist * 0.01, 0.4, 30), V = M4.look(e, t, [0, 1, 0]), P = M4.persp(fov, asp, near, 160000), VP = M4.mul(P, V);
    const cf = norm(sub(t, e)), cr = norm(cross(cf, [0, 1, 0])), cu = cross(cr, cf);
    gl.clearColor(0.6, 0.66, 0.68, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // sky
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.useProgram(skyP.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); disableAll(); bindAttr(skyP, 'a', 2, 8, 0);
    gl.uniform3fv(skyP.u.cr, cr); gl.uniform3fv(skyP.u.cu, cu); gl.uniform3fv(skyP.u.cf, cf); gl.uniform1f(skyP.u.tanf, Math.tan(fov / 2)); gl.uniform1f(skyP.u.asp, asp); gl.uniform1f(skyP.u.cover, cover); gl.uniform1f(skyP.u.time, T);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // sea
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.useProgram(seaP.p); gl.bindBuffer(gl.ARRAY_BUFFER, seaBuf); disableAll(); bindAttr(seaP, 'a', 2, 8, 0);
    gl.uniformMatrix4fv(seaP.u.vp, false, VP); gl.uniform3fv(seaP.u.cam, e); gl.uniform1f(seaP.u.cover, cover); gl.uniform1f(seaP.u.time, T * 0.8);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    drawCoasts(f,VP,T,e,cover);
    // Collect purely visual lights before shading surfaces.
    const glow = [], smoke = [], rings = [], lights = [];
    effectSprites(T, glow, smoke, rings, lights);
    coastEventFX(f,T,glow,smoke,lights);
    function uploadLights(p, origin) {
      const selected = lights.map(l=>({l,score:l.strength/(1+Math.pow(len(sub(l.p,origin))/Math.max(l.radius,1),2)*6)})).sort((a,b)=>b.score-a.score).slice(0,3);
      const positions=new Float32Array(12),colors=new Float32Array(12);
      selected.forEach(({l},i)=>{positions.set([...gl3(l.p),l.radius],i*4);colors.set([...l.color,l.strength],i*4);});
      gl.uniform4fv(p.u.fxLight,positions);gl.uniform4fv(p.u.fxColor,colors);
    }
    // ships
    gl.useProgram(shipP.p); gl.uniformMatrix4fv(shipP.u.vp, false, VP); gl.uniform3fv(shipP.u.cam, e); gl.uniform1f(shipP.u.cover, cover);
    const fx = fxIndex(match), labels = [];
    for (const s of ships) {
      const i = s.u.index, h = fxWreck(match, i, T, f.hulls[i]), td = fx.deaths.get(i);
      if (!h.alive && h.p[2] <= 0.5) continue;
      uploadLights(shipP,h.p);
      const Rw = m3(W2G, attitude(h)), model = M4.from3(m3(Rw, s.hb), gl3(h.p)), pose=cosmeticPoseState(f.hulls[i],T,aimState(s.u,f.hulls[i]).aim), frames=s.isolated.size?visualPartFrames(s.hull.visual,pose):null;
      const moduleMission=s.moduleBindings.size?replayMissionDisplay(f.delivery?.find(m=>m.team===s.u.team)):null;
      gl.uniform1f(shipP.u.damage, h.alive ? clamp(1 - h.hp / s.u.hpMax, 0, 1) * 0.9 : 1); gl.uniform1f(shipP.u.alpha, 1); gl.uniform1f(shipP.u.flash, 0); gl.uniform1f(shipP.u.texScale, s.texScale);
      for (const g of s.groups) {
        let M = model;
        if(g.part){const J=frames.get(g.part);M=M4.mul(model,M4.from3(J.R,J.t));}
        const fin = SURFACES[g.mat] ?? SURFACES.body;
        gl.uniformMatrix4fv(shipP.u.model, false, M); gl.uniform3fv(shipP.u.base,replayModuleTint(fin.base,moduleMission?.tasks.find(task=>task.id===s.moduleBindings.get(g.part))?.module,T)); for (const k of ['rough', 'metal', 'wear', 'detail', 'skin']) gl.uniform1f(shipP.u[k], fin[k]);
        gl.bindBuffer(gl.ARRAY_BUFFER, g.buf.b); disableAll(); bindAttr(shipP, 'pos', 3, 24, 0); bindAttr(shipP, 'nrm', 3, 24, 12); gl.drawArrays(gl.TRIANGLES, 0, g.buf.n);
      }
      labels.push({s, h});
    }
    const pxPerM = (Hh / 2) / Math.tan(fov / 2);
    // sprites
    const ec = cam.pos;
    for (const {s, h} of labels) { const d = len(sub(h.p, ec)), px = s.radius / d * pxPerM; if (px > 7 || !h.alive) continue; const k = d / pxPerM, ti = teamIdx(s.u.team); glow.push({p: h.p, size: 5 * k, col: ti ? [0.95, 0.55, 0.25, 0.9] : [0.4, 0.7, 0.95, 0.9]}); }
    const cloudVeil = cam.mode === 'tactical' ? 0.3 : 1;
    for (const c of clouds) { const vis = clamp((cover - c.thr * 0.9) * 3, 0, 1); if (vis <= 0.01) continue; const d = len(sub(c.w, ec)); const nearFade = clamp((d - c.size * 0.6) / (c.size * 0.8), 0, 1); if (nearFade <= 0.01) continue; smoke.push({p: c.w, size: c.size, col: [1, 1, 1, 0.8 * vis * nearFade * cloudVeil], kind: 3, seed: c.seed}); }
    // tracers (additive ribbons)
    const tr = [];
    for (const s of match.shots) {
      if (s.t > T || T > s.end) continue;
      const heavy = match.units[s.u].weapons[s.w].class === 'battery', p1 = shotPosition(s, T), p0 = shotPosition(s, Math.max(s.t, T - (heavy ? 0.35 : 0.12)));
      if (!p1 || !p0) continue;
      const a = gl3(p0), b = gl3(p1), d = norm(sub(b, a)), side = norm(cross(d, norm(sub(e, b)))), w = heavy ? 1.6 : 0.6, c = heavy ? [1, 0.82, 0.55, 1] : [1, 0.93, 0.7, 0.9];
      for (const [p, sd] of [[add(a, mul(side, -w)), -1], [add(a, mul(side, w)), 1], [add(b, mul(side, w)), 1], [add(a, mul(side, -w)), -1], [add(b, mul(side, w)), 1], [add(b, mul(side, -w)), -1]]) tr.push(...p, ...c, sd);
    }
    gl.depthMask(false); gl.enable(gl.BLEND);
    if (tr.length) {
      gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(lineP.p); gl.uniformMatrix4fv(lineP.u.vp, false, VP); gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tr), gl.STREAM_DRAW);
      disableAll(); bindAttr(lineP, 'p', 3, 32, 0); bindAttr(lineP, 'col', 4, 32, 12); bindAttr(lineP, 'side', 1, 32, 28); gl.drawArrays(gl.TRIANGLES, 0, tr.length / 8);
    }
    const spriteDraw = (list, kindOf) => {
      if (!list.length) return;
      const arr = new Float32Array(list.length * 6 * 11); let o = 0;
      for (const s of list) { if (s.kind === 2) s.size = Math.min(s.size, Math.max(2, s.p[2] * 1.3)); const c = gl3(s.p), sd = kindOf(s) * 1000 + (s.seed ?? 0); for (const [kx, ky] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { arr.set(c, o); arr[o + 3] = kx; arr[o + 4] = ky; arr.set(s.col, o + 5); arr[o + 9] = s.size; arr[o + 10] = sd; o += 11; } }
      gl.useProgram(sprP.p); gl.uniformMatrix4fv(sprP.u.vp, false, VP); gl.uniform3fv(sprP.u.cr, cr); gl.uniform3fv(sprP.u.cu, cu); gl.uniform3fv(sprP.u.cam, e); gl.uniform1f(sprP.u.cover, cover); gl.uniform1f(sprP.u.fxTime,T); uploadLights(sprP,cam.tgt);
      gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STREAM_DRAW); disableAll();
      bindAttr(sprP, 'c', 3, 44, 0); bindAttr(sprP, 'k', 2, 44, 12); bindAttr(sprP, 'col', 4, 44, 20); bindAttr(sprP, 'sz', 2, 44, 36); gl.drawArrays(gl.TRIANGLES, 0, list.length * 6);
    };
    gl.blendFunc(gl.ONE, gl.ONE); spriteDraw(glow, s => s.kind ?? 0); spriteDraw(rings, () => 1);
    smoke.sort((a,b)=>dot(sub(gl3(b.p),e),cf)-dot(sub(gl3(a.p),e),cf));
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); spriteDraw(smoke, s => s.kind);
    gl.disable(gl.BLEND); gl.depthMask(true);
    window.__poseAudit={time:T,animatedParts:ships.reduce((sum,s)=>sum+s.dynamic.size,0),moduleIndicators:ships.reduce((sum,s)=>sum+s.moduleBindings.size,0)};
    window.__vfxAudit={time:T,lights:lights.length,glow:glow.length,smoke:smoke.filter(x=>x.kind===2).length};
    if (!minimalUI) placeLabels(labels, VP, f);
    drawSamples.push(Math.max(0,performance.now()-drawStart));if(drawSamples.length>120)drawSamples.shift();
    if(pendingCapture){pendingCapture=false;const receipt=visualReceipt(T);lastVisualReceipt=receipt;canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='sky-scene-'+receipt.seed+'-'+receipt.time.toFixed(1)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');}
  }

  // ------------------------------------------------------------------ HUD
  const labelEls = new Map();
  function placeLabels(list, VP, f) {
    const box = $('labels'), seen = new Set(), cw = canvas.clientWidth, ch = canvas.clientHeight;
    for (const {s, h} of list) {
      const u = s.u, top = add(h.p, [0, 0, u.hit.semi[2] + 6]), g = gl3(top), v = [VP[0] * g[0] + VP[4] * g[1] + VP[8] * g[2] + VP[12], VP[1] * g[0] + VP[5] * g[1] + VP[9] * g[2] + VP[13], 0, VP[3] * g[0] + VP[7] * g[1] + VP[11] * g[2] + VP[15]];
      if (v[3] <= 0) continue; const x = (v[0] / v[3] * 0.5 + 0.5) * cw, y = (1 - (v[1] / v[3] * 0.5 + 0.5)) * ch; if (x < -50 || x > cw + 50 || y < -50 || y > ch + 50) continue;
      let el = labelEls.get(u.index); if (!el) { el = document.createElement('div'); el.className = 'label'; box.appendChild(el); labelEls.set(u.index, el); }
      const ti = teamIdx(u.team), spotted = f.contacts ? f.contacts[1 - ti]?.includes(u.index) ?? true : true;
      el.classList.toggle('ghost', !spotted && h.alive);
      el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.color = TEAM_COL[ti]; el.style.display = '';
      el.innerHTML = `${escapeName(u.name)}${h.alive ? (spotted ? '' : ' <em>미탐지</em>') : ' <em>격추</em>'}<div class="bar"><i style="width:${100 * Math.max(0, h.hp) / u.hpMax}%;background:${TEAM_COL[ti]}"></i></div>`;
      seen.add(u.index);
    }
    for (const [k, el] of labelEls) if (!seen.has(k)) el.style.display = 'none';
  }
  const mmss = t => String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  let lastFeedT = 0;
  function visualReceipt(time=T){return replayVisualReceipt({time,seed:match.seed,ruleset:match.ruleset,motionModel:match.motionModel,viewport:{width:W,height:Hh},camera:{mode:cam.mode,position:cam.pos,lookAt:cam.tgt},animatedParts:ships.reduce((n,s)=>n+s.dynamic.size,0),drawSamples,missions:sampleBattle(match,time).delivery});}
  function hud(T) {
    const f = sampleBattle(match, T);
    for (const ti of [0, 1]) {
      const n = nations[ti], us = match.units.filter(u => u.team === n.id), flag = us.find(u => u.role === 'flagship'), fh = f.hulls[flag.index];
      const mission=replayMissionDisplay(f.delivery?.[ti]);
      const taskText=mission?.tasks.length?'<div class="service-tasks">'+mission.tasks.map(task=>'<span data-state="'+escapeName(task.module?.state??task.state)+'">'+task.label+' '+Math.round(task.progress*100)+'%'+(task.module?.state==='offline'?' · 정지':task.module?.state==='working'?' · 가동':'')+'</span>').join('')+'</div>':'';
      const missionText=mission?'<div class="mission-line">'+mission.label+' · '+Math.round(100*mission.shown)+'% '+(mission.kind==='objective'?'목표':'항로')+'</div><div class="mission-track"><i style="width:'+Math.round(100*mission.shown)+'%;background:'+TEAM_COL[ti]+'"></i></div>':'';
      const activeCount=us.filter(u=>f.hulls[u.index].alive).length;
      $('t'+ti).innerHTML='<h2 style="color:'+TEAM_COL[ti]+'">'+escapeName(n.name)+'</h2>'+missionText+taskText+'<small>'+escapeName(flag.name)+' · '+(fh.alive?'활동 중':'이탈')+' · '+activeCount+'/'+us.length+'기</small><div class="replay-note">선체 상태 '+Math.round(100*Math.max(0,fh.hp)/flag.hpMax)+'%</div>';

    }
    $('clock').textContent = mmss(T) + ' / ' + mmss(match.frames.at(-1).t);
    const v = match.verdict; $('verdict').textContent = T >= v.t - 0.05 ? (v.winner ? nations.find(n => n.id === v.winner).name + ' 승리 · ' : '무승부 · ') + ({'flagship destroyed': '기함 격침', 'mutual destruction': '동시 격침', 'timeout: flagship integrity': '판정승 (기함 잔존율)', 'timeout: fleet integrity': '판정승 (함대 잔존율)', 'timeout: draw': '시간 종료','delivery complete':'목표 달성','delivery simultaneous':'동시 목표 달성','delivery both complete':'양측 목표 달성','delivery unavailable':'양측 임무 불가','delivery timeout':'목표 미달성'}[v.reason] ?? v.reason) : '';
    const recent=replayRecentEvents(displayEvents,T),key=recent.map(e=>e.id).join(',');
    if(key!==feedKey){feedKey=key;$('feed').replaceChildren(...recent.map(e=>{const div=document.createElement('div');div.style.borderColor=TEAM_COL[teamIdx(e.team)]??'#fff';div.textContent=mmss(e.time)+' '+(e.name?e.name+' ':'')+e.label;return div;}));}
    lastFeedT = T; $('time').value = T;
  }

  // ------------------------------------------------------------------ run / controls
  let minimalUI = false;
  function setMinimalUI(value) {
    minimalUI = Boolean(value);
    document.body.classList.toggle('ui-minimal', minimalUI);
    const button = $('ui-toggle'), label = minimalUI ? 'UI 표시' : 'UI 숨기기';
    button.setAttribute('aria-pressed', String(minimalUI));
    button.setAttribute('aria-label', label);
    button.title = label + ' (H)';
  }
  $('ui-toggle').onclick = () => setMinimalUI(!minimalUI);
  document.addEventListener('keydown', e => {
    if ($('league-dialog').open || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target?.matches?.('input,select,textarea,[contenteditable]')) return;
    if (e.key.toLowerCase() === 'h') setMinimalUI(!minimalUI);
    else if (e.key === 'Escape' && minimalUI) setMinimalUI(false);
  });
  setMinimalUI(params.get('ui') === '0');
  async function run(pair=activePair) {
    if(busy||!pair)return false;
    const seed=Number($('seed').value),swap=$('swap').checked;
    if(!Number.isInteger(seed)||seed<0||seed>4294967295||$('seed').value===''){alert('시드는 0~4294967295 사이의 정수여야 해');return false;}
    busy=true;window.__battleReady=false;$('rerun').disabled=true;$('league-open').disabled=true;
    $('loading').textContent='경기 준비 중…';$('loading').style.display='grid';
    const previous={match,nations,activePair,T,playing};
    await new Promise(resolve=>setTimeout(resolve,30));
    try {
      const selectedNations=pair.map(e=>e.nation);
      const next=simulateBattle(selectedNations,{seed,swap,delivery:params.get('mode')!=='legacy',serviceProtocol:params.get('mode')!=='legacy'&&params.get('mode')!=='delivery',arcadeModules:!['legacy','delivery','service'].includes(params.get('mode')),arcadeMotion:params.get('motion')==='arcade'||(params.get('motion')!=='legacy'&&params.get('mode')!=='legacy')});
      nations=selectedNations;match=next;
      buildShips();buildClouds();buildCoasts();
      activePair=pair;displayEvents=replayDisplayEvents(match);drawSamples=[];lastVisualReceipt=null;pendingCapture=false;feedKey='';T=0;lastFeedT=0;playing=true;$('play').textContent='⏸';$('feed').replaceChildren();
      for(const el of labelEls.values())el.remove();labelEls.clear();
      cam.lastSeg=-1;cam.focus=0;cam.cut=true;cam.fly=null;
      $('time').max=match.frames.at(-1).t;$('time').value=0;
      $('focus').replaceChildren(...match.units.map(u=>{const option=document.createElement('option');option.value=String(u.index);option.textContent=nations[teamIdx(u.team)].name+' · '+u.name;return option;}));
      window.__match=match;window.__battleReady=true;return true;
    } catch(error) {
      console.error('League start failed:',error);
      ({match,nations,activePair,T,playing}=previous);
      if(match){try{buildShips();buildClouds();buildCoasts();displayEvents=replayDisplayEvents(match);drawSamples=[];lastVisualReceipt=null;pendingCapture=false;feedKey='';window.__battleReady=true;}catch{match=null;window.__match=null;}}
      alert('경기 시작 실패: '+error.message);return false;
    } finally {busy=false;$('rerun').disabled=false;$('league-open').disabled=false;$('loading').style.display='none';}
  }
  const registry=typeof LEAGUE_REGISTRY!=='undefined'?LEAGUE_REGISTRY:await (async()=>{try{const r=await fetch('../dist/league-registry.json');return r.ok?await r.json():{entries:[],rejected:[]};}catch{return {entries:[],rejected:[]};}})();
  const league=await createLeague({defaults,expand:expandedSpectatorRoster,parseNation,registry,
    admit:n=>{validateNation(n);for(const h of n.hulls)checkSizeClass(h);},
    start:run,report:()=>match&&activePair?{schema:'sky-feedback/1',participants:activePair.map(e=>({key:e.key,nation_id:e.nation.id,nation_name:e.nation.name,agent:e.agent,profile:e.profile,challenge:e.challenge,source:e.source,nation_sha256:e.nation_sha256??null})),seed:match.seed,swap:match.swap,ruleset:match.ruleset,motionModel:match.motionModel??'legacy',verdict:match.verdict,delivery:match.delivery??null,visualCapture:lastVisualReceipt??visualReceipt()}:null});
  activePair=league.initial;
  $('seed').value = params.get('seed') ?? 1729; $('swap').checked = params.get('swap') === '1';
  $('play').onclick = () => { playing = !playing; $('play').textContent = playing ? '⏸' : '▶'; };
  $('speed').onchange = e => { speed = Number(e.target.value); };
  $('time').oninput = e => { T = clamp(Number(e.target.value), 0, match.frames.at(-1).t); cam.cut = true; };
  $('next').onclick = () => { const e = match.events.find(x => x.t > T + 0.5 && /destroyed|weapon disabled|collision|damage 50%|damage 25%|delivery (transferring|complete|lost)/.test(x.type)); if (e) { T = Math.max(0, e.t - 3); cam.cut = true; } };
  $('cam').onchange = e => { cam.mode = e.target.value; cam.cut = true; };
  $('focus').onchange = e => { cam.focus = Number(e.target.value); if (cam.mode === 'director') { cam.mode = 'chase'; $('cam').value = 'chase'; } cam.cut = true; };
  $('rerun').onclick = () => run();
  $('replay-capture').onclick=()=>{if(!match||busy)return;playing=false;$('play').textContent='▶';pendingCapture=true;};
  const controlSize=()=>document.body.style.setProperty('--sky-controls-height',document.querySelector('.bottom').offsetHeight+'px');
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(controlSize).observe(document.querySelector('.bottom'));controlSize();
  // orbit controls (mouse + touch): dragging switches to free orbit around the current focus
  let drag = null, pinch = null;
  canvas.addEventListener('pointerdown', e => { drag = {x: e.clientX, y: e.clientY}; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag || pinch) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) < 3) return; if (cam.mode !== 'orbit') { cam.mode = 'orbit'; $('cam').value = 'orbit'; } cam.orbit.yaw -= dx * 0.006; cam.orbit.pitch = clamp(cam.orbit.pitch + dy * 0.005, -0.6, 1.45); drag = {x: e.clientX, y: e.clientY}; });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (cam.mode !== 'orbit') { cam.mode = 'orbit'; $('cam').value = 'orbit'; } cam.orbit.dist = clamp(cam.orbit.dist * Math.exp(e.deltaY * 0.001), 1.3, 60); }, {passive: false});
  canvas.addEventListener('touchmove', e => { if (e.touches.length === 2) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (pinch) cam.orbit.dist = clamp(cam.orbit.dist * pinch / d, 1.3, 60); pinch = d; if (cam.mode !== 'orbit') { cam.mode = 'orbit'; $('cam').value = 'orbit'; } } }, {passive: true});
  canvas.addEventListener('touchend', () => { pinch = null; });
  window.__setTime = t => { T = clamp(t, 0, match.frames.at(-1).t); cam.cut = true; };
  let prev = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
    if (match && !busy) {
      if (playing) T = Math.min(match.frames.at(-1).t, T + dt * speed);
      updateCamera(T, dt); draw(T, now / 1000); if (!minimalUI) hud(T); else lastFeedT = T;
    }
    requestAnimationFrame(loop);
  }
  run(); requestAnimationFrame(loop);
})();
