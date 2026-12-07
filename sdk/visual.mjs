export const MATERIALS={"body":{"rgb":[132,145,151],"roughness":0.75},"trim":{"rgb":[77,90,96],"roughness":0.55},"accent":{"rgb":[176,161,119],"roughness":0.7},"glass":{"rgb":[83,126,137],"roughness":0.28},"fabric":{"rgb":[154,147,127],"roughness":0.94},"dark":{"rgb":[49,55,59],"roughness":0.9}};
// Explicit cosmetic finish slots; legacy semantic slots remain valid.
Object.assign(MATERIALS,{olive:{rgb:[126,135,117],roughness:.54},aluminium:{rgb:[199,207,208],roughness:.34},graphite:{rgb:[101,111,114],roughness:.43},"blue-grey":{rgb:[143,160,170],roughness:.40}});
export const LIMITS={"parts":256,"vertices":120000,"triangles":220000};
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const vec=(v)=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=10000);
export const idOK=s=>typeof s==="string"&&/^[a-z][a-z0-9-]{0,47}$/.test(s);
export const strOK=s=>typeof s==="string"&&s.length>0&&s.length<=2000;
export function keys(obj,allowed){if(!obj||typeof obj!=="object"||Array.isArray(obj)||Object.keys(obj).some(k=>!allowed.includes(k)))throw Error("unknown or invalid field");}

export function validateVisual(v){
 keys(v,["parts","displayName","rig"]);if(v.rig!==undefined)validateRig(v.rig);if(!strOK(v.displayName)||!Array.isArray(v.parts)||!v.parts.length||v.parts.length>LIMITS.parts)throw Error("invalid visual assembly");
 let vertices=0,triangles=0;const ids=new Set();const joints=new Set(v.rig?.joints.map(j=>j.id)??[]);
 for(const p of v.parts){
  keys(p,["id","parent","pivot","vertices","triangles","material","binding","joint"]);
  if(!idOK(p.id)||ids.has(p.id)||!(p.parent===null||ids.has(p.parent))||!vec(p.pivot)||!Object.hasOwn(MATERIALS,p.material))throw Error("invalid part or parent order");
  if(p.joint!==undefined&&(!joints.has(p.joint)||p.parent!==null||p.binding!==undefined))throw Error("invalid joint attachment");
  ids.add(p.id);
  if(!Array.isArray(p.vertices)||!p.vertices.length||!Array.isArray(p.triangles)||!p.triangles.length||p.vertices.length>LIMITS.vertices||p.triangles.length>LIMITS.triangles||!p.vertices.every(vec))throw Error("invalid mesh");
  for(const f of p.triangles)if(!Array.isArray(f)||f.length!==3||new Set(f).size!==3||f.some(i=>!Number.isInteger(i)||i<0||i>=p.vertices.length))throw Error("invalid triangle");
  vertices+=p.vertices.length;triangles+=p.triangles.length;if(vertices>LIMITS.vertices||triangles>LIMITS.triangles)throw Error("render budget exceeded");
  if(p.binding!==undefined){keys(p.binding,["channel","axis","range"]);if(!["flap","door","decorative"].includes(p.binding.channel)||!vec(p.binding.axis)||Math.abs(Math.hypot(...p.binding.axis)-1)>.001||!Array.isArray(p.binding.range)||p.binding.range.length!==2||p.binding.range.some(a=>!Number.isFinite(a)||Math.abs(a)>180))throw Error("invalid cosmetic articulation");}
 }
 return {parts:ids.size,vertices,triangles};
}

export function rotate(v,axis,degrees){const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a),[x,y,z]=axis,[u,w,t]=v,d=x*u+y*w+z*t;return [u*c+(y*t-z*w)*s+x*d*(1-c),w*c+(z*u-x*t)*s+y*d*(1-c),t*c+(x*w-y*u)*s+z*d*(1-c)];}

export function signals(state){return {flap:Number.isFinite(state.flapDisplay)?clamp(state.flapDisplay,0,1):(state.docked||state.phase==="terminal"?1:0),door:state.docked?1:0,decorative:clamp(state.decorative||0,0,1)};}

function poseLegacy(visual,state){const transforms=new Map(),channels=signals(state);return visual.parts.map(p=>{const b=p.binding,angle=b?b.range[0]+(b.range[1]-b.range[0])*channels[b.channel]:0,parent=p.parent===null?v=>v:transforms.get(p.parent);const transform=v=>{const q=b?rotate(v,b.axis,angle):v;return parent(q.map((x,i)=>x+p.pivot[i]));};transforms.set(p.id,transform);return {...p,vertices:p.vertices.map(transform)};});}

// Cosmetic scene-graph rig. Independent transform nodes; no flight or weapon control.
const RIG_CHANNELS=["flap","door","decorative","aim"];
export function validateRig(rig){
 keys(rig,["joints"]);
 if(!Array.isArray(rig.joints)||rig.joints.length>256)throw Error("invalid rig");
 const ids=new Set();
 for(const j of rig.joints){
  keys(j,["id","parent","pivot","motions"]);
  if(!idOK(j.id)||ids.has(j.id)||!(j.parent===null||ids.has(j.parent))||!vec(j.pivot)||!Array.isArray(j.motions)||j.motions.length>8)throw Error("invalid joint or parent order");
  ids.add(j.id);
  for(const m of j.motions){
   keys(m,["type","channel","axis","range"]);
   if(!["rotate","translate"].includes(m.type)||!RIG_CHANNELS.includes(m.channel)||!vec(m.axis)||Math.abs(Math.hypot(...m.axis)-1)>.001||!Array.isArray(m.range)||m.range.length!==2||m.range.some(x=>!Number.isFinite(x)||Math.abs(x)>(m.type==="rotate"?180:10000)))throw Error("invalid joint motion");
  }
 }
 return {joints:ids.size};
}
export function poseVisual(visual,state){
 if(!visual.rig)return poseLegacy(visual,state);
 const channels=signals(state),joints=new Map(),parts=new Map();
 const identity=v=>v;
 const add=(a,b)=>a.map((x,i)=>x+b[i]);
 for(const j of visual.rig.joints){
  const parent=j.parent===null?identity:joints.get(j.parent);
  // aim: absolute degrees supplied by the host (turret yaw/pitch), clamped to the authored range; rest = 0 within range.
  const motions=j.motions.map(m=>({type:m.type,axis:m.axis,value:m.channel==="aim"?clamp(state.aim?.[j.id]??0,Math.min(...m.range),Math.max(...m.range)):m.range[0]+(m.range[1]-m.range[0])*channels[m.channel]}));
  const transform=v=>{
   let q=v;
   for(const m of motions)q=m.type==="rotate"?rotate(q,m.axis,m.value):add(q,m.axis.map(x=>x*m.value));
   return parent(add(q,j.pivot));
  };
  joints.set(j.id,transform);
 }
 return visual.parts.map(p=>{
  const parent=p.joint!==undefined?joints.get(p.joint):p.parent===null?identity:parts.get(p.parent);
  const b=p.binding,angle=b?b.range[0]+(b.range[1]-b.range[0])*channels[b.channel]:0;
  const transform=v=>parent(add(b?rotate(v,b.axis,angle):v,p.pivot));
  parts.set(p.id,transform);
  return {...p,vertices:p.vertices.map(transform)};
 });
}
