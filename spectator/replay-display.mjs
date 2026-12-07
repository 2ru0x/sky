// Read-only replay presentation shared by the main viewer and its evidence export.
import {reviewRenderStats} from './review-capture.mjs';
const rdLabels={'delivery service module register offline':'등록 모듈 정지','delivery service module register online':'등록 모듈 복구','delivery service module inspect offline':'검수 모듈 정지','delivery service module inspect online':'검수 모듈 복구','delivery service module confirm offline':'확인 모듈 정지','delivery service module confirm online':'확인 모듈 복구','delivery service register':'전시 등록 완료','delivery service inspect':'전시 검수 완료','delivery service confirm':'전시 확인 완료','delivery service reset':'미완료 작업 초기화','delivery transferring':'목표 진행','delivery complete':'목표 달성','delivery lost':'임무 불가','verdict':'경기 판정','destroyed':'기체 이탈','collision':'충돌'};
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
 const serviceState=m.service?.state;
 const label=m.status==='transferring'&&serviceState==='paused'?'모듈 복구 대기':({enroute:'이동 중',transferring:'목표 진행',complete:'목표 달성',lost:'임무 불가'})[m.status]??'미확인';
 const ratio=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
 const progress=ratio(m.progress),completion=ratio(m.required>0?m.received/m.required:0);
 const taskLabels={register:'등록',inspect:'검수',confirm:'확인'};
 const tasks=(m.service?.tasks??[]).filter(t=>Object.hasOwn(taskLabels,t.id)).map(t=>({id:t.id,label:taskLabels[t.id],state:m.status==='lost'&&t.state!=='complete'?'unavailable':t.state,progress:ratio(t.required>0?t.elapsed/t.required:0),...(t.module?{module:{state:m.status==='lost'&&t.state!=='complete'?'unavailable':t.module.state,charge:t.module.charge,cooldown:t.module.cooldown}}:{})}));
 return {status:m.status,label,progress,completion,tasks,...(serviceState?{serviceState}:{}),shown:m.status==='complete'?1:m.status==='transferring'||(m.status==='lost'&&m.service)?completion:progress,kind:m.status==='transferring'||m.status==='complete'||(m.status==='lost'&&m.service)?'objective':'route'};
}
export function replayVisualReceipt({time,seed,ruleset,viewport,camera,animatedParts,drawSamples,missions,motionModel}){
 return {schema:'sky-replay-visual/1',time,seed,ruleset,...(motionModel?{motionModel}:{}),viewport:{...viewport},camera:{mode:camera.mode,position:camera.position.slice(),lookAt:camera.lookAt.slice()},animatedParts,...(missions?{missions:missions.map(m=>({team:m.team,...replayMissionDisplay(m)}))}:{}),timing:reviewRenderStats(drawSamples),timingScope:'CPU wall time for scene draw; not GPU frame time',visualApproval:'not evaluated'};
}

// Arbitrary accent meshes are display indicators only. Never derive gameplay from geometry.
export function replayModuleBindings(visual){
 const ids=visual.parts.filter(p=>p.material==='accent').map(p=>p.id).sort().slice(0,3);
 return new Map(ids.map((id,i)=>[id,['register','inspect','confirm'][i]]));
}
export function replayModuleTint(base,module,time){
 if(!module||module.state==='ready')return base.slice();
 if(module.state==='offline'||module.state==='unavailable')return base.map(x=>x*.4);
 const color=module.state==='complete'?[.32,.72,.5]:[.28,.72,.9];
 const blend=module.state==='complete'?.5:.35+.15*Math.sin(time*3);
 return base.map((x,i)=>x*(1-blend)+color[i]*blend);
}
