// Neutral exhibition service protocol. Virtual tasks, not physical parts or attack operations.
export const SERVICE_PROTOCOL=Object.freeze({id:'SKY-SERVICE 1.0',tasks:Object.freeze(['register','inspect','confirm'])});
const serviceRound=x=>Math.round(x*1000)/1000;
export function newServiceProtocol(required){
 if(!Number.isFinite(required)||required<=0)throw Error('invalid virtual service duration');
 const a=required/3;
 return {tasks:SERVICE_PROTOCOL.tasks.map((id,i)=>({id,required:i===2?required-2*a:a,elapsed:0,state:i===0?'ready':'pending'})),state:'ready'};
}
export function advanceServiceProtocol(service,{present,dt}){
 if(typeof present!=='boolean'||!Number.isFinite(dt)||dt<0)throw Error('invalid virtual service step');
 if(service.state==='complete')return [];
 const changes=[];
 let active=service.tasks.find(task=>task.state!=='complete');
 if(!present){
  if(active.elapsed>0){active.elapsed=0;changes.push('reset');}
  active.state='ready';service.state='ready';return changes;
 }
 service.state='working';
 let remaining=dt;
 while(active&&remaining>0){
  const used=Math.min(remaining,Math.max(0,active.required-active.elapsed));
  active.elapsed+=used;remaining-=used;active.state='working';
  if(active.elapsed+1e-9<active.required)break;
  active.elapsed=active.required;active.state='complete';changes.push(active.id);
  active=service.tasks.find(task=>task.state!=='complete');
  if(active)active.state='ready';
 }
 if(!active)service.state='complete';
 return changes;
}
export function serviceProtocolSnapshot(service){
 return {state:service.state,tasks:service.tasks.map(t=>({id:t.id,state:t.state,elapsed:serviceRound(t.elapsed),required:serviceRound(t.required)})),total:serviceRound(service.tasks.reduce((n,t)=>n+t.elapsed,0))};
}
