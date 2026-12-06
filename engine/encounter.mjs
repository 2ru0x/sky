// Fictional glyph contest: isolated from physical geometry, aircraft systems and route policy.
export function newEncounter(ids){return {phase:"waiting",round:0,meters:Object.fromEntries(ids.map(id=>[id,6])),points:Object.fromEntries(ids.map(id=>[id,0])),last:null,winner:null,next:null};}
export function stepEncounter(s,entries,t,seed){
 if(s.phase==="finished")return s;
 if(entries.some(e=>e.retired||e.docked))return s.phase==="active"?{...s,phase:"finished",next:null}:s;
 if(s.phase==="waiting")return entries.every(e=>e.gate>=1)?{...s,phase:"active",next:t+1}:s;
 if(t<s.next)return s;
 const round=s.round+1;
 const glyphs=["sun","moon","star"];
 const offsets={steady:[0,0,1],swift:[1,2,0],reserve:[2,1,2]};
 const mix=(Math.imul((seed+round)>>>0,1664525)+1013904223)>>>0;
 const choices=entries.map(e=>{const bias=offsets[e.preference][(round-1)%3];return glyphs[(bias+(mix>>>16)%3+(s.meters[e.id]<3?1:0))%3];});
 const delta=(glyphs.indexOf(choices[0])-glyphs.indexOf(choices[1])+3)%3;
 const winner=delta===0?null:entries[delta===1?0:1].id;
 const meters={...s.meters},points={...s.points};
 if(winner!==null){const other=entries.find(e=>e.id!==winner).id;meters[other]--;points[winner]++;}
 const done=round>=6||Object.values(meters).some(x=>x===0);
 const victor=done&&winner!==null&&Object.values(meters).some(x=>x===0)?winner:done&&points[entries[0].id]!==points[entries[1].id]?entries[points[entries[0].id]>points[entries[1].id]?0:1].id:null;
 return {phase:done?"finished":"active",round,meters,points,last:{round,choices:Object.fromEntries(entries.map((e,i)=>[e.id,choices[i]])),winner},winner:victor,next:done?null:t+12};
}
