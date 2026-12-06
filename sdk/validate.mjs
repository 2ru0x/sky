import {BUDGET,EXPANDED_FLEET_BUDGET,hullLedger} from '../engine/catalog.mjs';
import {keys,idOK,strOK,validateVisual} from './visual.mjs';
import {validateSportPolicy} from '../engine/policy.mjs';
import {exhibitionResearch} from '../engine/exhibition.mjs';
export function validateNation(n){
 const budget=n?.version===3?EXPANDED_FLEET_BUDGET:BUDGET;
 keys(n,["version","id","name","motto","history","preference","hulls","research"]);if(![2,3].includes(n.version)||!idOK(n.id)||![n.name,n.motto,n.history].every(strOK)||!["steady","swift","reserve"].includes(n.preference)||!Array.isArray(n.hulls)||n.hulls.length<1||n.hulls.length>budget.hulls||n.hulls.filter(h=>h.role==="flagship").length!==1)throw Error("invalid nation");
 const used={industry:exhibitionResearch(n.research).industry,energy:0,volume:0,components:0,hulls:n.hulls.length,arms:0},ids=new Set();
 for(const h of n.hulls){keys(h,["id","name","role","parts","visual","supplies","policy","weapons","doctrine","scale","forward"]);if(!idOK(h.id)||ids.has(h.id)||!strOK(h.name)||!["flagship","support"].includes(h.role)||!Array.isArray(h.parts)||h.parts.length>(h.role==="flagship"?8:5)||!h.parts.includes("hull")||!h.parts.includes("drive"))throw Error("invalid hull");ids.add(h.id);validateSportPolicy(h.policy,h.role);validateVisual(h.visual);const ledger=hullLedger(h);for(const k of Object.keys(ledger.used))used[k]+=ledger.used[k];}
 for(const k in budget)if(used[k]>budget[k])throw Error("budget exceeded: "+k);return used;
}

// A round must use the same registration profile on both sides.
export function assertFleetProfile(nations){if(nations[0].version!==nations[1].version)throw Error('fleet registration profiles must match');}

export const MAX_SUBMISSION_BYTES=24000000;
export function parseNation(json){if(typeof json!=="string"||json.length>MAX_SUBMISSION_BYTES||new TextEncoder().encode(json).length>MAX_SUBMISSION_BYTES)throw Error("submission too large or not text");const n=JSON.parse(json);validateNation(n);return n;}
