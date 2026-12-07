// Read-only replay presentation shared by the main viewer and its evidence export.
import {reviewRenderStats} from './review-capture.mjs';
const rdLabels={'delivery transferring':'목표 진행','delivery complete':'목표 달성','delivery lost':'임무 불가','verdict':'경기 판정','destroyed':'기체 이탈','collision':'충돌'};
export function replayDisplayEvents(match){
 const owners=new Map(match.units.map(u=>[JSON.stringify([u.team,u.id]),u.name]));
 return match.events.flatMap((e,i)=>{
  if(!Object.hasOwn(rdLabels,e.type)||!Number.isFinite(e.t))return [];
  return [{id:i,time:e.t,type:e.type,label:rdLabels[e.type],team:e.team??null,hull:e.hull??null,name:owners.get(JSON.stringify([e.team,e.hull]))??null}];
 }).sort((a,b)=>a.time-b.time||a.id-b.id);
}
export function replayRecentEvents(events,time,limit=6,window=18){
 if(!Number.isFinite(time))throw Error('invalid replay time');
 let lo=0,hi=events.length;while(lo<hi){const mid=(lo+hi)>>1;if(events[mid].time<=time)lo=mid+1;else hi=mid;}
 return events.slice(Math.max(0,lo-limit),lo).filter(e=>e.time>=time-window);
}
export function replayMissionDisplay(m){
 if(!m)return null;
 const label=({enroute:'이동 중',transferring:'목표 진행',complete:'목표 달성',lost:'임무 불가'})[m.status]??'미확인';
 const ratio=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
 const progress=ratio(m.progress),completion=ratio(m.required>0?m.received/m.required:0);
 return {status:m.status,label,progress,completion,shown:m.status==='complete'?1:m.status==='transferring'?completion:progress,kind:m.status==='transferring'||m.status==='complete'?'objective':'route'};
}
export function replayVisualReceipt({time,seed,ruleset,viewport,camera,animatedParts,drawSamples}){
 return {schema:'sky-replay-visual/1',time,seed,ruleset,viewport:{...viewport},camera:{mode:camera.mode,position:camera.position.slice(),lookAt:camera.lookAt.slice()},animatedParts,timing:reviewRenderStats(drawSamples),timingScope:'CPU wall time for scene draw; not GPU frame time',visualApproval:'not evaluated'};
}
