// Neutral exhibition service protocol. Virtual tasks, not physical parts or attack operations.
export const SERVICE_PROTOCOL=Object.freeze({id:'SKY-SERVICE 1.0',tasks:Object.freeze(['register','inspect','confirm'])});
const serviceRound=x=>Math.round(x*1000)/1000;
export const ARCADE_MODULE_RULES=Object.freeze({id:'SKY-SERVICE 1.1',charge:2,cooldown:1});
export function newServiceProtocol(required,{arcade=false}={}){
 if(!Number.isFinite(required)||required<=0)throw Error('invalid virtual service duration');
 const a=required/3;
 return {tasks:SERVICE_PROTOCOL.tasks.map((id,i)=>({id,required:i===2?required-2*a:a,elapsed:0,state:i===0?'ready':'pending',...(arcade?{module:{state:'ready',charge:ARCADE_MODULE_RULES.charge,cooldown:0}}:{})})),state:'ready'};
}
export function advanceServiceProtocol(service,{present,dt}){
 if(typeof present!=='boolean'||!Number.isFinite(dt)||dt<0)throw Error('invalid virtual service step');
 if(service.state==='complete'||service.state==='unavailable')return [];
 if(service.tasks[0].module)return advanceArcadeService(service,{present,dt});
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
 return {state:service.state,tasks:service.tasks.map(t=>({id:t.id,state:t.state,elapsed:serviceRound(t.elapsed),required:serviceRound(t.required),...(t.module?{module:{state:t.module.state,charge:serviceRound(t.module.charge),cooldown:serviceRound(t.module.cooldown)}}:{})})),total:serviceRound(service.tasks.reduce((n,t)=>n+t.elapsed,0))};
}

function advanceArcadeService(service,{present,dt}){
 const changes=[],eps=1e-9,rules=ARCADE_MODULE_RULES;
 if(present&&dt===0)return changes;
 let active=service.tasks.find(t=>t.state!=='complete');
 function recover(task,amount){
  const m=task.module;
  const spent=Math.min(amount,m.cooldown);m.cooldown-=spent;
  if(m.cooldown<=eps){m.cooldown=0;m.charge=rules.charge;m.state='ready';task.state='ready';changes.push('module '+task.id+' online');}
  return spent;
 }
 if(!present){
  if(active.elapsed>0){active.elapsed=0;changes.push('reset');}
  if(active.module.state==='offline'){recover(active,dt);}
  else {active.state='ready';active.module.state='ready';}
  service.state='ready';return changes;
 }
 service.state='working';
 let remaining=dt;
 while(active&&remaining>eps){
  const m=active.module;
  if(m.state==='offline'){remaining-=recover(active,remaining);if(m.state==='offline')break;continue;}
  const used=Math.min(remaining,m.charge,Math.max(0,active.required-active.elapsed));
  active.elapsed+=used;m.charge-=used;remaining-=used;
  active.state='working';m.state='working';
  if(active.elapsed+eps>=active.required){
   active.elapsed=active.required;active.state='complete';m.state='complete';m.charge=Math.max(0,m.charge);changes.push(active.id);
   active=service.tasks.find(task=>task.state!=='complete');if(active)active.state='ready';
  }else if(m.charge<=eps){
   m.charge=0;m.cooldown=rules.cooldown;m.state='offline';active.state='paused';changes.push('module '+active.id+' offline');
  }else break;
 }
 service.state=!active?'complete':active.module.state==='offline'?'paused':active.module.state==='working'?'working':'ready';
 return changes;
}
export function retireArcadeService(service){
 if(!service?.tasks[0]?.module||service.state==='complete'||service.state==='unavailable')return;
 service.state='unavailable';
 for(const task of service.tasks){
  if(task.state==='complete')continue;
  task.state='unavailable';task.module.state='unavailable';
 }
}
