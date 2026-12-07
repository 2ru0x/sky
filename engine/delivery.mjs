import {newServiceProtocol,advanceServiceProtocol,serviceProtocolSnapshot,retireArcadeService} from './service-protocol.mjs';
// SKY-DELIVERY 1.1: a fictional destination display contest.
// Stations are neutral virtual check-in points, not physical targets.
// No weapon, detection, combat decision, or real flight model is defined here.
export const DELIVERY_RULES=Object.freeze({id:'SKY-DELIVERY 1.1',radius:1000,stationX:11500,stationY:1800,stationZ:1600,spawnGap:20000,window:720,baseTransfer:22});
const deliveryClamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const deliveryDistance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const deliveryRound=x=>Math.round(x*1000)/1000;

export function deliveryEnvelopeIndex(semi){
  // Dimensionless envelope grade, not usable volume or aircraft performance.
  // Richer tessellation of the same envelope cannot improve this grade.
  const max=Math.max(...semi),ratio=semi.reduce((p,x)=>p*x,1)/(max**3);
  return deliveryClamp(Math.sqrt(Math.sqrt(ratio)),0,1);
}
export function deliveryGrade(semi){
  return deliveryClamp(1+Math.floor(deliveryEnvelopeIndex(semi)*3),1,3);
}
export function newDeliveryMission(flags,{swap=false,protocol=false,arcade=false}={}){
  return flags.map((flag,i)=>{
    const dir=(swap?1-i:i)===0?1:-1;
    const station=[dir*DELIVERY_RULES.stationX,dir*DELIVERY_RULES.stationY,DELIVERY_RULES.stationZ];
    const grade=deliveryGrade(flag.hv.semi);
    return {team:flag.team,station,grade,required:deliveryRound(DELIVERY_RULES.baseTransfer-12*deliveryEnvelopeIndex(flag.hv.semi)),
      startDistance:deliveryDistance(flag.s.pos,station),distance:deliveryDistance(flag.s.pos,station),
      received:0,status:'enroute',completedAt:null,...(protocol?{service:newServiceProtocol(deliveryRound(DELIVERY_RULES.baseTransfer-12*deliveryEnvelopeIndex(flag.hv.semi)),{arcade})}:{})};
  });
}
export function deliveryCourse(mission,flag){
  // Common, opponent-independent game course to the virtual station.
  const p=flag.s.pos,d=mission.station.map((v,i)=>v-p[i]);
  return {want:Math.atan2(d[1],d[0]),alt:mission.station[2],spd:flag.perf.vmax*.7};
}
export function deliverySnapshot(missions){
  return missions.map(m=>({team:m.team,distance:deliveryRound(m.distance),
    progress:deliveryRound(deliveryClamp(1-m.distance/m.startDistance,0,1)),
    received:deliveryRound(m.received),required:m.required,status:m.status,completedAt:m.completedAt,grade:m.grade,...(m.service?{service:serviceProtocolSnapshot(m.service)}:{})}));
}
export function stepDeliveryMission(missions,flags,{t,dt,timeout=false,onEvent=()=>{}}){
  for(let i=0;i<missions.length;i++){
    const m=missions[i],f=flags[i],previous=m.status;
    m.distance=deliveryDistance(f.s.pos,m.station);
    if(m.status==='complete'||m.status==='lost')continue;
    if(!f.alive){m.status='lost';retireArcadeService(m.service);}
    else if(m.service){
      const present=m.distance<=DELIVERY_RULES.radius;
      const changes=advanceServiceProtocol(m.service,{present,dt});
      m.received=m.service.tasks.reduce((n,task)=>n+task.elapsed,0);
      m.status=m.service.state==='complete'?'complete':present?'transferring':'enroute';
      if(m.status==='complete'){m.received=m.required;m.completedAt=deliveryRound(t);}
      for(const change of changes)onEvent('service '+change,f);
    }
    else if(m.distance<=DELIVERY_RULES.radius){
      m.received=Math.min(m.required,m.received+dt);
      m.status=m.received+1e-8>=m.required?'complete':'transferring';
      if(m.status==='complete'){m.received=m.required;m.completedAt=deliveryRound(t);}
    }else m.status='enroute';
    if(previous!==m.status)onEvent(m.status,f);
  }
  const complete=missions.filter(m=>m.status==='complete');
  if(complete.length===2)return {winner:null,reason:'delivery both complete',t:deliveryRound(t)};
  // A first finish does not deny the other entrant its common contest window.
  if(complete.length===1&&(timeout||missions.some(m=>m.status==='lost')))return {winner:complete[0].team,reason:'delivery complete',t:deliveryRound(t)};
  if(missions.every(m=>m.status==='lost'))return {winner:null,reason:'delivery unavailable',t:deliveryRound(t)};
  if(timeout)return {winner:null,reason:'delivery timeout',t:deliveryRound(t)};
  return null;
}
