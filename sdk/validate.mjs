import {BUDGET,CATALOG} from '../engine/catalog.mjs';
import {keys,idOK,strOK,validateVisual} from './visual.mjs';
export function validateNation(n){
 keys(n,["version","id","name","motto","history","preference","hulls"]);if(n.version!==2||!idOK(n.id)||![n.name,n.motto,n.history].every(strOK)||!["steady","swift","reserve"].includes(n.preference)||!Array.isArray(n.hulls)||n.hulls.length<2||n.hulls.length>BUDGET.hulls||n.hulls.filter(h=>h.role==="flagship").length!==1)throw Error("invalid nation");
 const used={industry:0,energy:0,volume:0,components:0,hulls:n.hulls.length},ids=new Set();
 for(const h of n.hulls){keys(h,["id","name","role","parts","visual"]);if(!idOK(h.id)||ids.has(h.id)||!strOK(h.name)||!["flagship","support"].includes(h.role)||!Array.isArray(h.parts)||h.parts.length>(h.role==="flagship"?8:5)||!h.parts.includes("hull")||!h.parts.includes("drive"))throw Error("invalid hull");ids.add(h.id);validateVisual(h.visual);for(const p of h.parts){if(typeof p!=="string"||!Object.hasOwn(CATALOG,p))throw Error("unknown catalog part");const [i,e,v]=CATALOG[p];used.industry+=i;used.energy+=e;used.volume+=v;used.components++;}}
 for(const k in BUDGET)if(used[k]>BUDGET[k])throw Error("budget exceeded: "+k);return used;
}

export function parseNation(json){if(typeof json!=="string"||json.length>24000000)throw Error("submission too large");const n=JSON.parse(json);validateNation(n);return n;}
