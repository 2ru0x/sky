import {readFileSync} from 'node:fs';
import {BUDGET,hullLedger} from '../engine/catalog.mjs';
import {validateVisual,poseVisual} from '../sdk/visual.mjs';
import {validateNation,parseNation} from '../sdk/validate.mjs';
import {simulate} from '../engine/referee.mjs';
const load=id=>JSON.parse(readFileSync(new URL('../nations/'+id+'/nation.json',import.meta.url),'utf8'));
export function checks(a,b){
 const results=[];const check=(name,fn)=>{if(!fn())throw Error("failed: "+name);results.push(name);};const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);const rejects=fn=>{try{fn();return false;}catch{return true;}};
 check("budget",()=>[a,b].every(n=>Object.entries(validateNation(n)).every(([k,v])=>v<=BUDGET[k])));
 check("json round trip",()=>eq(parseNation(JSON.stringify(a)),a));
 check("unknown property rejected",()=>rejects(()=>parseNation(JSON.stringify({...a,script:"bad"}))));
 check("unknown parent rejected",()=>{const v=JSON.parse(JSON.stringify(a.hulls[0].visual));v.parts[0].parent="missing";return rejects(()=>validateVisual(v));});
 check("out of bounds indices rejected",()=>{const v=JSON.parse(JSON.stringify(a.hulls[0].visual));v.parts[0].triangles[0][0]=999999;return rejects(()=>validateVisual(v));});
 check("arbitrary custom topology accepted",()=>{const v={displayName:"custom",parts:[{id:"custom",parent:null,pivot:[0,0,0],vertices:[[0,0,0],[1,0,0],[0,1,0],[.3,.4,1]],triangles:[[0,1,2],[0,2,3]],material:"fabric"}]};return validateVisual(v).vertices===4;});
 check("pose moves only articulated subtree",()=>{const v=a.hulls[0].visual,p=poseVisual(v,{phase:"course"}),q=poseVisual(v,{phase:"terminal"});return p.every((x,i)=>x.binding?!eq(x.vertices,q[i].vertices):eq(x.vertices,q[i].vertices));});
 check("pose is nonmutating",()=>{const v=a.hulls[0].visual,old=JSON.stringify(v);poseVisual(v,{phase:"terminal"});return JSON.stringify(v)===old;});
 check("parent transform propagates",()=>{const v={displayName:"rig",parts:[{id:"root",parent:null,pivot:[1,0,0],vertices:[[0,0,0],[1,0,0],[0,1,0]],triangles:[[0,1,2]],material:"body",binding:{channel:"flap",axis:[0,0,1],range:[0,90]}},{id:"child",parent:"root",pivot:[2,0,0],vertices:[[0,0,0],[1,0,0],[0,1,0]],triangles:[[0,1,2]],material:"body"}]};validateVisual(v);const p=poseVisual(v,{phase:"terminal"})[1].vertices[0];return Math.abs(p[0]-1)<1e-8&&Math.abs(p[1]-2)<1e-8;});
 check("visual changes do not affect referee",()=>{const c=JSON.parse(JSON.stringify(a));c.hulls[0].visual.parts[0].vertices[0][0]+=.25;return eq(simulate([a,b]),simulate([c,b]));});
 check("replay deterministic",()=>eq(simulate([a,b]),simulate([a,b])));
 check("side symmetry and order",()=>{for(let seed=0;seed<6;seed++){const p=simulate([a,b],{seed}).verdict;if(!eq(p,simulate([a,b],{seed,swap:true}).verdict)||!eq(p,simulate([b,a],{seed}).verdict))return false;}return true;});
 check("identical fleets draw",()=>simulate([a,{...a,id:"mirror"}]).verdict.winner===null);
 check("budget independent of mesh complexity",()=>{const c=JSON.parse(JSON.stringify(a));c.hulls[0].visual.parts.pop();return eq(validateNation(c),validateNation(a));});

 check("supply uses shared credits",()=>{const h=a.hulls[1],x=hullLedger(h),y=hullLedger({...h,supplies:h.supplies+1});return y.used.industry-x.used.industry===1&&y.used.volume-x.used.volume===1&&x.bayFree-y.bayFree===1;});
 check("bay overflow rejected",()=>{const h=a.hulls[1];return rejects(()=>hullLedger({...h,supplies:40}));});
 check("invalid stock rejected",()=>[-1,1.5,null,"3"].every(s=>rejects(()=>hullLedger({...a.hulls[1],supplies:s}))));
 check("national ledger includes stock",()=>{const c=JSON.parse(JSON.stringify(a));c.hulls[1].supplies++;const x=validateNation(a),y=validateNation(c);return y.industry===x.industry+1&&y.volume===x.volume+1;});
 check("legacy missing stock is zero",()=>{const h={...a.hulls[1]};delete h.supplies;return hullLedger(h).supplies===0;});
 check("stock finite in replay",()=>{const m=simulate([a,b]);return m.frames.every(f=>f.teams.every(t=>t.hulls.every(h=>Number.isInteger(h.supplies)&&h.supplies>=0)))&&m.events.filter(e=>e.event==="service supply used").every(e=>e.t>0);});
 return results;
}
const r=checks(load('arken'),load('fronsen'));console.log(r.join('\n'));console.log(r.length+' checks passed');
