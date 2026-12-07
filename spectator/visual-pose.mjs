// Cosmetic scene-graph transforms. No physics, collision, scoring or decision feedback.
import {rotate,signals} from '../sdk/visual.mjs';
const pvIdentity=()=>({R:[1,0,0,0,1,0,0,0,1],t:[0,0,0]});
const pvAdd=(a,b)=>a.map((v,i)=>v+b[i]);
const pvApply=(R,v)=>[R[0]*v[0]+R[3]*v[1]+R[6]*v[2],R[1]*v[0]+R[4]*v[1]+R[7]*v[2],R[2]*v[0]+R[5]*v[1]+R[8]*v[2]];
const pvCompose=(a,b)=>({R:[[b.R[0],b.R[1],b.R[2]],[b.R[3],b.R[4],b.R[5]],[b.R[6],b.R[7],b.R[8]]].flatMap(v=>pvApply(a.R,v)),t:pvAdd(pvApply(a.R,b.t),a.t)});
const pvRotate=(axis,angle)=>({R:[[1,0,0],[0,1,0],[0,0,1]].flatMap(v=>rotate(v,axis,angle)),t:[0,0,0]});
const pvTranslate=t=>({...pvIdentity(),t});
const pvClamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function cosmeticPoseState(frame,time,aim={}){
 // Read recorded motion only. Values are display cues, not control inputs.
 const roll=Number.isFinite(frame.roll)?frame.roll:0,gamma=Number.isFinite(frame.gamma)?frame.gamma:0;
 return {phase:'course',aim,flapDisplay:pvClamp((Math.abs(roll)+Math.abs(gamma))/.65,0,1),decorative:.5+.5*Math.sin(time*.7)};
}
export function visualPartFrames(visual,state){
 const channels=signals(state),joints=new Map(),parts=new Map();
 for(const j of visual.rig?.joints??[]){
  let local=pvIdentity();
  for(const m of j.motions){
   const value=m.channel==='aim'?pvClamp(state.aim?.[j.id]??0,Math.min(...m.range),Math.max(...m.range)):m.range[0]+(m.range[1]-m.range[0])*channels[m.channel];
   const motion=m.type==='rotate'?pvRotate(m.axis,value):pvTranslate(m.axis.map(x=>x*value));
   local=pvCompose(motion,local);
  }
  local=pvCompose(pvTranslate(j.pivot),local);
  joints.set(j.id,pvCompose(j.parent===null?pvIdentity():joints.get(j.parent),local));
 }
 for(const p of visual.parts){
  const parent=p.joint!==undefined?joints.get(p.joint):p.parent===null?pvIdentity():parts.get(p.parent);
  let local=p.binding?pvRotate(p.binding.axis,p.binding.range[0]+(p.binding.range[1]-p.binding.range[0])*channels[p.binding.channel]):pvIdentity();
  local=pvCompose(pvTranslate(p.pivot),local);parts.set(p.id,pvCompose(parent,local));
 }
 return parts;
}
export function visualDynamicParts(visual){
 const dynamic=new Set(),joints=new Map();
 for(const j of visual.rig?.joints??[])joints.set(j.id,j.motions.some(m=>m.range[0]!==m.range[1])||joints.get(j.parent)===true);
 for(const p of visual.parts)if(joints.get(p.joint)===true||dynamic.has(p.parent)||(p.binding&&p.binding.range[0]!==p.binding.range[1]))dynamic.add(p.id);
 return dynamic;
}
export function visualFramePoint(frame,v){return pvAdd(pvApply(frame.R,v),frame.t);}
