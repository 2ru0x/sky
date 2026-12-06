import {validateArms} from './arms.mjs';
export const BUDGET={"industry":100,"energy":85,"volume":100,"components":12,"hulls":4,"arms":40};
// Separate opt-in roster profile; the legacy v2 rule constants remain frozen.
export const EXPANDED_FLEET_BUDGET=Object.freeze({industry:BUDGET.industry*3,energy:BUDGET.energy*3,volume:BUDGET.volume*3,components:BUDGET.components*3,hulls:BUDGET.hulls*3,arms:BUDGET.arms});
export const CATALOG={"hull":[9,2,10],"flow":[8,6,9],"reserve":[9,13,8],"drive":[12,14,11],"service":[6,5,5],"brace":[7,3,8],"cabin":[4,3,4]};

// Dimensionless logistics credits for the fictional design league.
export const BAY_LIMIT={flagship:65,support:40};
export const SUPPLY_COST={industry:1,energy:0,volume:1};
export function hullLedger(h){
 const used={industry:0,energy:0,volume:0,components:0,arms:0};
 if(!Object.hasOwn(BAY_LIMIT,h.role)||!Array.isArray(h.parts))throw Error("invalid hull");
 for(const p of h.parts){if(typeof p!=="string"||!Object.hasOwn(CATALOG,p))throw Error("unknown catalog part");const [i,e,v]=CATALOG[p];used.industry+=i;used.energy+=e;used.volume+=v;used.components++;}
 const supplies=Object.hasOwn(h,"supplies")?h.supplies:0;
 if(!Number.isSafeInteger(supplies)||supplies<0||supplies>BAY_LIMIT[h.role])throw Error("invalid supply count");
 // SKY-BAT: weapon mounts and stowed rounds occupy the same hull bay; arms points are a separate national budget.
 const armament=validateArms(h);used.arms+=armament.arms;used.volume+=armament.volume;
 const installedVolume=used.volume;const installed={...used};
 for(const k of Object.keys(SUPPLY_COST))used[k]+=supplies*SUPPLY_COST[k];
 if(used.volume>BAY_LIMIT[h.role])throw Error("hull bay exceeded: "+h.id);
 return {used,installed,installedVolume,supplies,armament,bayLimit:BAY_LIMIT[h.role],bayFree:BAY_LIMIT[h.role]-used.volume};
}
