// Generic deterministic replay sampling. No game rules or flight model here.
export function sampleReplay(match,time){
 const f=match.frames;
 if(!Array.isArray(f)||!f.length||!Number.isFinite(time))throw Error("invalid replay sample");
 const t=Math.max(f[0].t,Math.min(time,f[f.length-1].t));
 let lo=0,hi=f.length-1;
 while(lo<hi){const m=Math.ceil((lo+hi)/2);if(f[m].t<=t)lo=m;else hi=m-1;}
 const a=f[lo],b=f[Math.min(lo+1,f.length-1)];
 if(a===b||t===a.t)return a;
 const k=(t-a.t)/(b.t-a.t);
 const lerp=(x,y)=>x+(y-x)*k;
 return {...a,t,weather:lerp(a.weather,b.weather),teams:a.teams.map(team=>{
  const next=b.teams.find(q=>q.id===team.id);
  return {...team,hulls:team.hulls.map(h=>{
   const j=next.hulls.find(q=>q.id===h.id);
   // Do not invent a transition across an explicit reset or terminal event.
   const discontinuity=j.progress<h.progress||h.docked!==j.docked||h.retired!==j.retired;
   return {...h,progress:discontinuity?h.progress:lerp(h.progress,j.progress),speed:discontinuity?h.speed:lerp(h.speed,j.speed),energy:lerp(h.energy,j.energy),integrity:lerp(h.integrity,j.integrity)};
  })};
 })};
}
