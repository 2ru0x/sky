import {validateNation} from '../sdk/validate.mjs';
import {clamp} from '../sdk/visual.mjs';
import {initInventory,redeemMaintenance,debitMaintenance,inventoryConserved} from './inventory.mjs';
export function simulate(nations,{seed=1729,swap=false}={}){
 if(!Array.isArray(nations)||nations.length!==2||nations[0].id===nations[1].id||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error("invalid match");
 const teams=nations.map((n,i)=>({id:n.id,name:n.name,used:validateNation(n),side:swap?1-i:i,hulls:n.hulls.map(h=>({id:h.id,name:h.name,role:h.role,parts:h.parts,...initInventory(h.supplies??0),progress:0,energy:100,integrity:100,speed:0,gate:0,docked:false,retired:false,phase:"course",preference:n.preference}))}));
 let r=seed>>>0;const rand=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296;};
 const frames=[],events=[],gates=[22,49,76];let verdict;
 const save=(t,weather)=>frames.push({t,weather,teams:teams.map(team=>({id:team.id,side:team.side,hulls:team.hulls.map(h=>({...h}))}))});
 save(0,0);
 for(let t=1;t<=2100;t++){
  const weather=.64*Math.sin(t/83)+.4*Math.sin(t/37)+(rand()-.5)*.28;
  for(const team of teams){const suppliers=team.hulls.filter(h=>h.role==="support"&&!h.retired).sort((a,b)=>a.id.localeCompare(b.id));for(const h of team.hulls){
   if(h.docked||h.retired)continue;const count=k=>h.parts.filter(x=>x===k).length;
   const pace=(h.preference==="swift"?1.10:h.preference==="reserve"?.93:1)+.04*(count("drive")-1)+.015*count("flow");
   h.phase=h.progress>=97?"terminal":"course";
   h.speed+=( (h.phase==="terminal"?.45:pace)-h.speed)*.12;
   h.progress=clamp(h.progress+h.speed*.105,0,100);
   const cost=(.026+h.speed*.013)/(1+.23*count("reserve"));
   // Debit before applying a benefit; never spend the same credit twice.
   let credit=0;const request=Math.min(6,Math.floor(cost*1000));
   for(const supplier of suppliers){if(!supplier.retired)credit+=debitMaintenance(supplier,request-credit);if(credit===request)break;}
   h.energy=clamp(h.energy-cost+credit/1000,0,100);
   h.integrity=clamp(h.integrity-Math.max(0,Math.abs(weather)-.68-.08*count("brace")-.04*count("flow"))*.065-(h.energy===0?.13:0),0,100);
   h.retired=h.integrity===0;
   const event=e=>events.push({t,team:team.id,hull:h.id,event:e});
   if(h.retired){h.speed=0;h.phase="retired";event("retired");continue;}
   if(h.gate<3&&h.progress>=gates[h.gate]){h.gate++;event("gate "+h.gate);}
   if(h.role==="support"&&h.progress===100){if(redeemMaintenance(h))event("service supply used");h.progress=0;h.gate=0;event("service circuit");}
   if(h.role==="flagship"&&h.progress===100&&h.gate===3&&h.speed<=.55){h.docked=true;h.speed=0;h.phase="docked";event("docked");}
  }}
  if(!teams.every(team=>team.hulls.every(inventoryConserved)))throw Error("inventory conservation failure");
  const a=teams[0].hulls.find(h=>h.role==="flagship"),b=teams[1].hulls.find(h=>h.role==="flagship");
  const aw=a.docked||b.retired,bw=b.docked||a.retired;
  if(aw&&bw)verdict={winner:null,reason:"simultaneous",t};else if(aw||bw)verdict={winner:teams[aw?0:1].id,reason:teams[aw?0:1].hulls.find(h=>h.role==="flagship").docked?"docking":"retirement",t};else if(t===2100)verdict={winner:null,reason:"timeout",t};
  if(t%5===0||verdict||events.at(-1)?.t===t)save(t,weather);if(verdict)break;
 }
 return {version:2,seed,swap,teams:teams.map(({id,name,used,side})=>({id,name,used,side})),verdict,frames,events};
}
