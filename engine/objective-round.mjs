// Neutral, abstract objective scoring. Independent of geometry, weapons and movement.
const roundStates=new Set(['enroute','transferring','complete','lost']);
const roundClamp=x=>Math.max(0,Math.min(1,x));
const roundTime=x=>Math.round(x*1000)/1000;
export function objectiveRoundState(entries){
 if(!Array.isArray(entries)||entries.length!==2||new Set(entries.map(e=>e.team)).size!==2)throw Error('objective round requires two distinct teams');
 const teams=entries.map(e=>{
  if(typeof e.team!=='string'||!e.team||!roundStates.has(e.status)||!Number.isFinite(e.required)||e.required<=0||!Number.isFinite(e.received)||e.received<0||e.received>e.required+1e-8)throw Error('invalid objective entry');
  if(e.status==='complete'&&(!Number.isFinite(e.completedAt)||e.completedAt<0||Math.abs(e.received-e.required)>1e-8))throw Error('invalid completed objective');
  return {team:e.team,status:e.status,score:e.status==='complete'?1:0,progress:e.status==='complete'?1:roundClamp(e.received/e.required),settled:e.status==='complete'||e.status==='lost'};
 });
 return {teams,settled:teams.every(e=>e.settled)};
}
export function objectiveRoundVerdict(entries,{time,timeout=false}){
 if(!Number.isFinite(time)||time<0||typeof timeout!=='boolean')throw Error('invalid round clock');
 const {teams,settled}=objectiveRoundState(entries);
 if(!settled&&!timeout)return null;
 const winners=teams.filter(e=>e.score===1);
 if(winners.length===2)return {winner:null,reason:'delivery both complete',t:roundTime(time)};
 if(winners.length===1)return {winner:winners[0].team,reason:'delivery complete',t:roundTime(time)};
 return {winner:null,reason:settled?'delivery unavailable':'delivery timeout',t:roundTime(time)};
}
