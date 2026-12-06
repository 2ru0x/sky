// Declarative policies for the synthetic, noncombat checkpoint sport only.
export const SPORT_ACTIONS=Object.freeze(["course","pause","service"]);
export function validateSportPolicy(policy,role){
 if(policy===undefined)return;
 if(!Array.isArray(policy)||policy.length<1||policy.length>3||new Set(policy).size!==policy.length||!policy.includes("course")||policy.some(a=>!SPORT_ACTIONS.includes(a))||(role!=="support"&&policy.includes("service")))throw Error("invalid sporting policy");
}
export function sportPolicy(h){
 return (h.policy??(h.role==="support"?["service","course"]:["course"])).slice();
}
export function chooseSportAction(h,weather){
 if(h.retired)return "retired";
 if(h.docked)return "finished";
 if(h.energy<=0)return "inactive";
 for(const a of h.policy){
  if(a==="service"&&h.role==="support"&&h.pendingService&&h.supplies>0)return a;
  if(a==="pause"&&Math.abs(weather)>.8&&h.progress<97)return a;
  if(a==="course")return a;
 }
 throw Error("missing course fallback");
}
