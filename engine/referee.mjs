import {validateNation,assertFleetProfile} from '../sdk/validate.mjs';
import {clamp} from '../sdk/visual.mjs';
import {initInventory,redeemMaintenance,debitMaintenance,inventoryConserved} from './inventory.mjs';
import {sportPolicy,chooseSportAction} from './policy.mjs';
import {newInspection,inspectionStep,inspectionValid} from './inspection.mjs';
import {assessExhibition} from './exhibition.mjs';
import {newEncounter,stepEncounter} from './encounter.mjs';
export function simulate(nations,{seed=1729,swap=false,inspectionFaults=true,pacedMotion=false}={}){
 if(typeof pacedMotion!=="boolean"||typeof inspectionFaults!=="boolean"||!Array.isArray(nations)||nations.length!==2||nations[0].id===nations[1].id||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error("invalid match");
 assertFleetProfile(nations);
 const teams=nations.map((n,i)=>({id:n.id,name:n.name,used:validateNation(n),side:swap?1-i:i,hulls:n.hulls.map(h=>({id:h.id,name:h.name,role:h.role,parts:h.parts.slice(),...initInventory(h.supplies??0),progress:0,energy:100,integrity:100,speed:0,gate:0,inspection:newInspection(),docked:false,retired:false,phase:"course",policy:sportPolicy(h),action:"course",pendingService:false,preference:n.preference}))}));
 let r=seed>>>0;const rand=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296;};
 const frames=[],events=[],gates=[22,49,76];let verdict,encounter=newEncounter(teams.map(t=>t.id));
 const save=(t,weather)=>frames.push({t,weather,encounter,teams:teams.map(team=>({id:team.id,side:team.side,hulls:team.hulls.map(h=>({...h}))}))});
 save(0,0);
 for(let t=1;t<=2100;t++){
  const weather=.64*Math.sin(t/83)+.4*Math.sin(t/37)+(rand()-.5)*.28;
  for(const team of teams){
   const ordered=[...team.hulls].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
   const event=(h,e)=>events.push({t,team:team.id,hull:h.id,event:e});
   // Resolve decisions from the same tick boundary, then commit each phase.
   const decisions=ordered.map(h=>[h,chooseSportAction(h,weather)]);
   for(const [h,action] of decisions){
    if(h.action!==action){h.action=action;event(h,"action "+action);}
    if(action==="service"){if(redeemMaintenance(h))event(h,"service supply used");h.pendingService=false;}
    else if(action==="course")h.pendingService=false;
   }
   const suppliers=ordered.filter(h=>h.role==="support"&&!h.retired);
   for(const [h,action] of decisions){
    if(h.docked||h.retired)continue;
    const count=k=>h.parts.filter(x=>x===k).length;
    const pace=(h.preference==="swift"?1.10:h.preference==="reserve"?.93:1)+.04*(count("drive")-1)+.015*count("flow");
    h.phase=h.progress>=97?"terminal":"course";
    // These are scalar board-game states, not physical flight controls.
    if(pacedMotion){const next=sportPaceStep(h,action,pace);h.speed=next.speed;h.progress=next.progress;}
    else if(action==="pause"||action==="service"||action==="inactive")h.speed=0;
    else {h.speed+=((h.phase==="terminal"?.45:pace)-h.speed)*.12;h.progress=clamp(h.progress+h.speed*.105,0,100);}
    const cost=action==="inactive"?0:action==="pause"||action==="service"?.012:(.026+h.speed*.013)/(1+.23*count("reserve"));
    let credit=0;
    // Checkpoint vouchers are abstract scoring discounts for the flagship only.
    if(h.role==="flagship"&&action==="course"){
     const request=Math.min(6,Math.floor(cost*1000));
     for(const supplier of suppliers){credit+=debitMaintenance(supplier,request-credit);if(credit===request)break;}
    }
    h.energy=clamp(h.energy-cost+credit/1000,0,100);
    h.integrity=clamp(h.integrity-Math.max(0,Math.abs(weather)-.68-.08*count("brace")-.04*count("flow"))*(action==="pause"?.015:.065)-(h.energy===0?.13:0),0,100);
    h.retired=h.integrity===0;
    if(h.retired){h.speed=0;h.phase="retired";h.action="retired";h.pendingService=false;event(h,"retired");continue;}
    // The independent virtual exhibition station grants checkpoint approval.
    const request=h.gate<3&&h.progress>=gates[h.gate]?h.gate+1:h.gate===3&&h.progress===100&&h.speed<=.55&&h.inspection.approved===3?4:null;
    const interrupt=inspectionFaults&&(request===2||request===4)&&h.inspection.pending===null;
    const inspection=inspectionStep(h.inspection,request,interrupt);
    h.inspection=inspection.state;
    for(const e of inspection.events)event(h,e);
    if(h.gate<3&&h.inspection.approved>h.gate){h.gate++;if(h.role==="support")h.pendingService=true;event(h,"gate "+h.gate);}
    if(h.inspection.approved===4&&h.progress===100&&h.gate===3&&h.speed<=.55){h.docked=true;h.speed=0;h.phase="docked";h.action="finished";h.pendingService=false;event(h,h.role==="flagship"?"docked":"support finished");}
   }
  }
  if(!teams.every(team=>team.hulls.every(h=>inspectionValid(h.inspection))))throw Error("inspection invariant failure");
  if(!teams.every(team=>team.hulls.every(inventoryConserved)))throw Error("inventory conservation failure");
  const a=teams[0].hulls.find(h=>h.role==="flagship"),b=teams[1].hulls.find(h=>h.role==="flagship");
  const nextEncounter=stepEncounter(encounter,[{id:teams[0].id,gate:a.gate,retired:a.retired,docked:a.docked,preference:a.preference},{id:teams[1].id,gate:b.gate,retired:b.retired,docked:b.docked,preference:b.preference}],t,seed);
  if(nextEncounter!==encounter){const prior=encounter;encounter=nextEncounter;if(prior.phase!==encounter.phase)events.push({t,team:'referee',hull:null,event:'encounter '+encounter.phase});if(prior.round!==encounter.round)events.push({t,team:encounter.last.winner??'referee',hull:null,event:'encounter round '+encounter.round+' · '+(encounter.last.winner??'draw')});}
  const aw=a.docked||b.retired,bw=b.docked||a.retired;
  if(aw&&bw){const winner=a.docked&&b.docked?encounter.winner:null;verdict={winner,reason:winner===null?"simultaneous":"encounter tiebreak",t};}else if(aw||bw)verdict={winner:teams[aw?0:1].id,reason:teams[aw?0:1].hulls.find(h=>h.role==="flagship").docked?"docking":"retirement",t};else if(t===2100)verdict={winner:null,reason:"timeout",t};
  if(t%5===0||verdict||events.at(-1)?.t===t)save(t,weather);if(verdict)break;
 }
 return {version:2,seed,swap,inspectionFaults,...(pacedMotion?{motionModel:'sport-pace/1'}:{}),exhibitions:nations.map(n=>({id:n.id,...assessExhibition(n.research)})),teams:teams.map(({id,name,used,side})=>({id,name,used,side})),verdict,frames,events};
}

// A first round is the existing two-leg, same-seed, swapped-end format.
// Each leg is independently adjudicated; report the tally without a new tie-break rule.
export function simulateRound(nations,{seed=1729,inspectionFaults=true,pacedMotion=false}={}){
 const legs=[simulate(nations,{seed,swap:false,inspectionFaults,pacedMotion}),simulate(nations,{seed,swap:true,inspectionFaults,pacedMotion})];
 const wins=Object.fromEntries(legs[0].teams.map(t=>[t.id,0]));let draws=0;
 for(const leg of legs){if(leg.verdict.winner===null)draws++;else wins[leg.verdict.winner]++;}
 return {version:1,seed,legs,wins,draws};
}

// Scalar fictional race progression only. No physical forces, airframe or combat interaction.
export function sportPaceStep(h,action,pace){
 const stopped=h.docked||h.retired||action==='inactive'||action==='service'||h.progress>=100;
 if(stopped)return {speed:0,progress:h.progress};
 const target=action==='pause'?0:h.phase==='terminal'?.45:pace;
 const previous=h.speed;
 const speed=previous+clamp(target-previous,-.16,.08);
 const progress=clamp(h.progress+(previous+speed)*.0525,0,100);
 return {speed:progress===100?0:speed,progress};
}
