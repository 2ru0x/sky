export const MATERIALS={"body":{"rgb":[132,145,151],"roughness":0.75},"trim":{"rgb":[77,90,96],"roughness":0.55},"accent":{"rgb":[176,161,119],"roughness":0.7},"glass":{"rgb":[83,126,137],"roughness":0.28},"fabric":{"rgb":[154,147,127],"roughness":0.94},"dark":{"rgb":[49,55,59],"roughness":0.9}};
export const LIMITS={"parts":256,"vertices":120000,"triangles":220000};
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const vec=(v)=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=10000);
export const idOK=s=>typeof s==="string"&&/^[a-z][a-z0-9-]{0,47}$/.test(s);
export const strOK=s=>typeof s==="string"&&s.length>0&&s.length<=2000;
export function keys(obj,allowed){if(!obj||typeof obj!=="object"||Array.isArray(obj)||Object.keys(obj).some(k=>!allowed.includes(k)))throw Error("unknown or invalid field");}

export function validateVisual(v){
 keys(v,["parts","displayName"]);if(!strOK(v.displayName)||!Array.isArray(v.parts)||!v.parts.length||v.parts.length>LIMITS.parts)throw Error("invalid visual assembly");
 let vertices=0,triangles=0;const ids=new Set();
 for(const p of v.parts){
  keys(p,["id","parent","pivot","vertices","triangles","material","binding"]);
  if(!idOK(p.id)||ids.has(p.id)||!(p.parent===null||ids.has(p.parent))||!vec(p.pivot)||!Object.hasOwn(MATERIALS,p.material))throw Error("invalid part or parent order");
  ids.add(p.id);
  if(!Array.isArray(p.vertices)||!p.vertices.length||!Array.isArray(p.triangles)||!p.triangles.length||p.vertices.length>LIMITS.vertices||p.triangles.length>LIMITS.triangles||!p.vertices.every(vec))throw Error("invalid mesh");
  for(const f of p.triangles)if(!Array.isArray(f)||f.length!==3||new Set(f).size!==3||f.some(i=>!Number.isInteger(i)||i<0||i>=p.vertices.length))throw Error("invalid triangle");
  vertices+=p.vertices.length;triangles+=p.triangles.length;if(vertices>LIMITS.vertices||triangles>LIMITS.triangles)throw Error("render budget exceeded");
  if(p.binding!==undefined){keys(p.binding,["channel","axis","range"]);if(!["flap","door","decorative"].includes(p.binding.channel)||!vec(p.binding.axis)||Math.abs(Math.hypot(...p.binding.axis)-1)>.001||!Array.isArray(p.binding.range)||p.binding.range.length!==2||p.binding.range.some(a=>!Number.isFinite(a)||Math.abs(a)>180))throw Error("invalid cosmetic articulation");}
 }
 return {parts:ids.size,vertices,triangles};
}

export function rotate(v,axis,degrees){const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a),[x,y,z]=axis,[u,w,t]=v,d=x*u+y*w+z*t;return [u*c+(y*t-z*w)*s+x*d*(1-c),w*c+(z*u-x*t)*s+y*d*(1-c),t*c+(x*w-y*u)*s+z*d*(1-c)];}

export function signals(state){return {flap:state.docked||state.phase==="terminal"?1:0,door:state.docked?1:0,decorative:clamp(state.decorative||0,0,1)};}

export function poseVisual(visual,state){const transforms=new Map(),channels=signals(state);return visual.parts.map(p=>{const b=p.binding,angle=b?b.range[0]+(b.range[1]-b.range[0])*channels[b.channel]:0,parent=p.parent===null?v=>v:transforms.get(p.parent);const transform=v=>{const q=b?rotate(v,b.axis,angle):v;return parent(q.map((x,i)=>x+p.pivot[i]));};transforms.set(p.id,transform);return {...p,vertices:p.vertices.map(transform)};});}
