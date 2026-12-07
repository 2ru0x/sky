// Host artwork inspection only: fixed framing across decorative poses.
import {poseVisual} from '../sdk/visual.mjs';
import {visualPartFrames,visualFramePoint} from './visual-pose.mjs';
export const REVIEW_POSES=Object.freeze(['rest','middle','full']);
export function reviewPoseState(name){
 const index=REVIEW_POSES.indexOf(name);
 if(index<0)throw Error('unknown review pose');
 return {phase:'course',decorative:index/2,flapDisplay:index/2,docked:false};
}
export function reviewPoseFit(visual){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 let vertices=0,maxError=0;
 for(const name of REVIEW_POSES){
  const state=reviewPoseState(name),posed=poseVisual(visual,state),frames=visualPartFrames(visual,state);
  for(const [i,p] of posed.entries()){
   for(const [j,v] of p.vertices.entries()){
    const q=visualFramePoint(frames.get(p.id),visual.parts[i].vertices[j]);
    for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);maxError=Math.max(maxError,Math.abs(q[k]-v[k]));}
    vertices++;
   }
  }
 }
 if(!vertices||!Number.isFinite(maxError)||!min.every(Number.isFinite)||!max.every(Number.isFinite))throw Error('invalid pose inspection');
 const center=min.map((x,i)=>(x+max[i])/2);
 return {center,diagonal:Math.max(1e-9,Math.hypot(...max.map((v,i)=>v-min[i]))),vertices,maxError};
}
export function reviewCenteredVisual(visual,center){
 const result=JSON.parse(JSON.stringify(visual));
 for(const p of result.parts)if(p.parent===null&&p.joint===undefined)p.pivot=p.pivot.map((v,i)=>v-center[i]);
 for(const j of result.rig?.joints??[])if(j.parent===null)j.pivot=j.pivot.map((v,i)=>v-center[i]);
 return result;
}
