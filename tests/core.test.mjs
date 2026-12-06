import {readFileSync} from 'node:fs';
import {expandedSpectatorRoster} from '../spectator/roster.mjs';
import {BUDGET,EXPANDED_FLEET_BUDGET,hullLedger} from '../engine/catalog.mjs';
import {validateVisual,poseVisual} from '../sdk/visual.mjs';
import {validateNation,parseNation,assertFleetProfile} from '../sdk/validate.mjs';
import {simulate,simulateRound} from '../engine/referee.mjs';
import {newEncounter,stepEncounter} from '../engine/encounter.mjs';
import {sampleReplay} from '../engine/replay.mjs';
import {exhibitionResearch,assessExhibition,EXHIBITION_TRACKS} from '../engine/exhibition.mjs';
import {newInspection,inspectionStep,inspectionValid} from '../engine/inspection.mjs';
import {chooseSportAction,validateSportPolicy} from '../engine/policy.mjs';
import {initInventory,redeemMaintenance,debitMaintenance,inventoryConserved} from '../engine/inventory.mjs';
const load=id=>JSON.parse(readFileSync(new URL('../nations/'+id+'/nation.json',import.meta.url),'utf8'));
export function checks(a,b){
 const results=[];const check=(name,fn)=>{if(!fn())throw Error("failed: "+name);results.push(name);};const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);const rejects=fn=>{try{fn();return false;}catch{return true;}};
 check("budget",()=>[a,b].every(n=>Object.entries(validateNation(n)).every(([k,v])=>v<=BUDGET[k])));
 const roster=(count,version=3)=>({...a,version,research:{},hulls:Array.from({length:count},(_,i)=>({id:"roster-"+i,name:"Roster "+i,role:i?"support":"flagship",parts:["hull","drive"],visual:a.hulls[i?1:0].visual}))});
 check("expanded fleet registration cap is 12, legacy cap remains 4",()=>EXPANDED_FLEET_BUDGET.hulls===12&&BUDGET.hulls===4&&validateNation(roster(12)).hulls===12&&rejects(()=>validateNation(roster(13)))&&rejects(()=>validateNation(roster(5,2))));
 check("expanded roster has unchanged armament and per-hull limits",()=>EXPANDED_FLEET_BUDGET.arms===BUDGET.arms&&rejects(()=>validateNation({...roster(12),hulls:roster(12).hulls.map((h,i)=>i===1?{...h,role:"flagship"}:h)})));
 check("expanded registration keeps one profile across a round",()=>{assertFleetProfile([roster(12),roster(12)]);return rejects(()=>assertFleetProfile([a,roster(12)]));});
 check("expanded noncombat roster is actually represented in replay",()=>{const n=roster(12),m=simulate([n,{...n,id:"expanded-mirror"}]);return m.frames.every(f=>f.teams.every(x=>x.hulls.length===12));});
 check("spectator expanded roster uses exactly 3x actual craft without changing original models",()=>[a,b].every(n=>{const before=JSON.stringify(n),x=expandedSpectatorRoster(n);return x.version===3&&x.hulls.length===3*n.hulls.length&&validateNation(x).hulls===x.hulls.length&&x.hulls.slice(n.hulls.length).every(h=>!h.weapons?.length)&&x.hulls.filter(h=>h.role==="flagship").length===1&&JSON.stringify(n)===before&&x.hulls.slice(0,n.hulls.length).every((h,i)=>h===n.hulls[i])&&expandedSpectatorRoster(x)===x;}));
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

 check("terminal state is stationary and exact",()=>{const m=simulate([a,b]);return m.frames.every(f=>f.teams.every(t=>t.hulls.every(h=>(!h.docked||h.progress===100&&h.speed===0&&h.phase==="docked")&&(!h.retired||h.speed===0&&h.phase==="retired"))));});
 check("every discrete event has a snapshot",()=>{const m=simulate([a,b]);const times=new Set(m.frames.map(f=>f.t));return m.events.every(e=>times.has(e.t))&&m.frames.every((f,i)=>i===0||f.t>m.frames[i-1].t);});
 check("exact replay time and bounds",()=>{const m=simulate([a,b]);return sampleReplay(m,-1)===m.frames[0]&&sampleReplay(m,1e9)===m.frames.at(-1)&&m.frames.every(f=>sampleReplay(m,f.t)===f);});
 check("interpolation preserves snapshots and event state",()=>{const m=simulate([a,b]),before=JSON.stringify(m),f=m.frames[0],g=m.frames[1],s=sampleReplay(m,(f.t+g.t)/2),h=s.teams[0].hulls[0],x=f.teams[0].hulls[0],y=g.teams[0].hulls[0];return Math.abs(h.progress-(x.progress+y.progress)/2)<1e-9&&h.gate===x.gate&&h.supplies===x.supplies&&JSON.stringify(m)===before;});
 check("replay sampling handles nonuniform event frames",()=>{const m=simulate([a,b]);return m.frames.slice(1).every((f,i)=>{const a=m.frames[i],t=(a.t+f.t)/2;return sampleReplay(m,t).t===t;});});

 check("bay boundary inclusive and overflow rejected",()=>{const h=a.hulls[1],base=hullLedger({...h,supplies:0}),stock=base.bayLimit-base.installedVolume;return hullLedger({...h,supplies:stock}).bayFree===0&&rejects(()=>hullLedger({...h,supplies:stock+1}));});
 check("national limit cannot be bypassed by separate bays",()=>{const n=JSON.parse(JSON.stringify(a));for(const h of n.hulls){const l=hullLedger({...h,supplies:0});h.supplies=l.bayLimit-l.installedVolume;}return n.hulls.every(h=>hullLedger(h).bayFree===0)&&rejects(()=>validateNation(n));});
 check("empty stock earns nothing",()=>{const h={role:"support",parts:[],...initInventory(0)};return !redeemMaintenance(h)&&h.service===0&&inventoryConserved(h);});
 check("maintenance inventory conservation and no double spend",()=>{const h={role:"support",parts:["service"],...initInventory(1)};return redeemMaintenance(h)&&h.supplies===0&&h.service===1250&&!redeemMaintenance(h)&&debitMaintenance(h,800)===800&&debitMaintenance(h,800)===450&&debitMaintenance(h,1)===0&&inventoryConserved(h);});
 check("corrupted ledger rejected by invariant",()=>!inventoryConserved({...initInventory(1),service:1}));
 check("nonvacuous integrated maintenance consumption",()=>{const n=JSON.parse(JSON.stringify(a));n.hulls[0].parts=["hull","drive"];n.hulls[0].supplies=0;n.hulls[1].parts=["hull","drive","flow","flow"];for(const x of n.hulls)delete x.weapons;n.hulls[1].supplies=1;const m=simulate([n,{...n,id:"mirror"}]);const h=m.frames.at(-1).teams[0].hulls[1];return m.events.some(e=>e.team===n.id&&e.event==="service supply used")&&h.usedSupplies===1&&h.serviceSpent>0&&m.frames.every(f=>f.teams.every(t=>t.hulls.every(inventoryConserved)));});
 check("maintenance ablation changes sporting energy",()=>{const n=JSON.parse(JSON.stringify(a));n.hulls[0].parts=["hull","drive"];n.hulls[0].supplies=0;n.hulls[1].parts=["hull","drive","flow","flow"];for(const x of n.hulls)delete x.weapons;n.hulls[1].supplies=1;const z=JSON.parse(JSON.stringify(n));z.hulls[1].supplies=0;const opponent={...n,id:"mirror"};const m=simulate([n,opponent]),k=simulate([z,opponent]);const x=m.frames.at(-1).teams[0].hulls[0],y=k.frames.at(-1).teams[0].hulls[0];return x.energy>y.energy&&x.progress===y.progress;});

 const mesh=(id,joint,pivot=[0,0,0])=>({id,parent:null,joint,pivot,vertices:[[0,0,0],[1,0,0],[0,1,0]],triangles:[[0,1,2]],material:"body"});
 const rotation={type:"rotate",channel:"decorative",axis:[0,0,1],range:[0,90]};
 const translation={type:"translate",channel:"decorative",axis:[1,0,0],range:[0,2]};
 const joint=(id,parent,pivot,motions)=>({id,parent,pivot,motions});
 const rig={displayName:"Generic display rig",rig:{joints:[joint("root",null,[0,0,0],[rotation]),joint("nested","root",[1,0,0],[translation])]},parts:[mesh("one","root"),mesh("two","root",[1,0,0]),mesh("three","nested")]};
 const near=(a,b)=>a.every((x,i)=>Math.abs(x-b[i])<1e-8);
 check("independent rig accepts many meshes per joint",()=>{validateVisual(rig);const p=poseVisual(rig,{decorative:1});return near(p[0].vertices[1],[0,1,0])&&near(p[1].vertices[0],[0,1,0]);});
 check("nested joint composes local translation and rotation",()=>near(poseVisual(rig,{decorative:1})[2].vertices[0],[0,3,0]));
 check("zero pose preserves authored geometry and material",()=>{const p=poseVisual(rig,{decorative:0});return near(p[0].vertices[0],[0,0,0])&&near(p[1].vertices[0],[1,0,0])&&near(p[2].vertices[0],[1,0,0])&&p.every((m,i)=>m.material===rig.parts[i].material&&eq(m.triangles,rig.parts[i].triangles));});
 check("compound operation order is explicit",()=>{const v={displayName:"ordered",rig:{joints:[joint("root",null,[0,0,0],[translation,rotation])]},parts:[mesh("one","root")]};validateVisual(v);return near(poseVisual(v,{decorative:1})[0].vertices[0],[0,2,0]);});
 check("independent joint rejects cycle and unknown reference",()=>{const v=JSON.parse(JSON.stringify(rig));v.rig.joints[0].parent="nested";const w=JSON.parse(JSON.stringify(rig));w.parts[0].joint="unknown";return rejects(()=>validateVisual(v))&&rejects(()=>validateVisual(w));});
 check("rig rejects ambiguous attachment and invalid motion",()=>{const v=JSON.parse(JSON.stringify(rig));v.parts[0].binding={channel:"door",axis:[1,0,0],range:[0,1]};const w=JSON.parse(JSON.stringify(rig));w.rig.joints[0].motions[0].channel="unknown";return rejects(()=>validateVisual(v))&&rejects(()=>validateVisual(w));});
 check("rig evaluation nonmutating and repeatable",()=>{const old=JSON.stringify(rig);return eq(poseVisual(rig,{decorative:.5}),poseVisual(rig,{decorative:.5}))&&JSON.stringify(rig)===old;});
 check("rig integration with nation and referee",()=>{const n=JSON.parse(JSON.stringify(a));n.hulls[0].visual=rig;for(const w of n.hulls[0].weapons??[]){w.mount="root";delete w.yawJoint;delete w.pitchJoint;}return eq(validateNation(n),validateNation(a))&&eq(simulate([n,b]),simulate([a,b]));});

 check("solo flagship accepted and match runs",()=>{const n={...a,hulls:a.hulls.filter(h=>h.role==="flagship")};const used=validateNation(n),m=simulate([n,b]);return used.hulls===1&&m.verdict.t>0&&m.frames.every(f=>f.teams[0].hulls.length===1);});
 check("exactly one flagship remains mandatory",()=>{const f=a.hulls.find(h=>h.role==="flagship"),s=a.hulls.find(h=>h.role==="support");return rejects(()=>validateNation({...a,hulls:[]}))&&rejects(()=>validateNation({...a,hulls:[s]}))&&rejects(()=>validateNation({...a,hulls:[f,{...f,id:"second-flagship"}]}));});
 check("solo symmetric league remains deterministic",()=>{const n={...a,hulls:a.hulls.filter(h=>h.role==="flagship")},m={...n,id:"mirror"};return simulate([n,m]).verdict.winner===null&&eq(simulate([n,m]),simulate([n,m]));});
 check("decorative mesh detail never spends competitive resources",()=>{const n=JSON.parse(JSON.stringify(a));const v=n.hulls[0].visual;const p=v.parts[0],offset=p.vertices.length;p.vertices.push(...p.vertices.slice(0,3).map(q=>[...q]));p.triangles.push([offset,offset+1,offset+2]);return validateVisual(v).vertices>validateVisual(a.hulls[0].visual).vertices&&eq(validateNation(n),validateNation(a))&&eq(simulate([n,b]),simulate([a,b]));});

 const sport=JSON.parse(JSON.stringify(a));sport.hulls[0].parts=["hull","drive"];sport.hulls[0].supplies=0;sport.hulls[1].parts=["hull","drive","service"];sport.hulls[1].supplies=2;
 const control=JSON.parse(JSON.stringify(sport));control.hulls[1].policy=["course","service"];
 const configured=JSON.parse(JSON.stringify(sport));configured.hulls[1].policy=["service","course"];
 check("sport policy rejects malformed or unsupported actions",()=>[null,[],["pause"],["course","course"],["course","unknown"]].every(p=>rejects(()=>validateSportPolicy(p,"support")))&&rejects(()=>validateSportPolicy(["service","course"],"flagship")));
 check("mandatory terminal state overrides priority",()=>{const h={role:"support",policy:["service","course"],pendingService:true,supplies:2,energy:100};return chooseSportAction({...h,docked:true},0)==="finished"&&chooseSportAction({...h,retired:true},0)==="retired"&&chooseSportAction({...h,energy:0},0)==="inactive";});
 check("priority order selects eligible sporting behavior",()=>{const h={role:"support",pendingService:true,supplies:1,energy:90,progress:25};return chooseSportAction({...h,policy:["service","course"]},0)==="service"&&chooseSportAction({...h,policy:["course","service"]},0)==="course"&&chooseSportAction({...h,policy:["service","course"],supplies:0},0)==="course";});
 check("policy ablation exercises early checkpoint and finite vouchers",()=>{const opponent={...sport,id:"mirror"},x=simulate([configured,opponent]),y=simulate([control,opponent]);const hx=x.frames.at(-1).teams[0].hulls,hy=y.frames.at(-1).teams[0].hulls;return x.events.some(e=>e.team===sport.id&&e.event==="service supply used"&&e.t<x.verdict.t/2)&&!y.events.some(e=>e.team===sport.id&&e.event==="service supply used")&&hx[0].energy>hy[0].energy&&hx[1].usedSupplies===2&&hy[1].usedSupplies===0;});
 check("support does not reset route or determine victory",()=>{const n=JSON.parse(JSON.stringify(configured));n.hulls[1].parts=["hull","drive","flow","flow"];for(const x of n.hulls)delete x.weapons;n.hulls[1].supplies=1;const m=simulate([n,{...n,id:"mirror"}]);return m.frames.every((f,i)=>!i||f.teams[0].hulls[1].progress>=m.frames[i-1].teams[0].hulls[1].progress)&&m.verdict.winner===null;});
 check("pause action is conditional, not an unconditional stat",()=>{const h={role:"flagship",policy:["pause","course"],energy:100,progress:20};return chooseSportAction(h,1)==="pause"&&chooseSportAction(h,.2)==="course"&&chooseSportAction({...h,progress:98},1)==="course";});
 check("hull input order does not affect simulation states",()=>{const n={...configured,hulls:[...configured.hulls].reverse()},opponent={...sport,id:"mirror"},x=simulate([configured,opponent]),y=simulate([n,opponent]);const normalized=m=>m.frames.map(f=>f.teams[0].hulls.slice().sort((a,b)=>a.id.localeCompare(b.id)));return eq(x.verdict,y.verdict)&&eq(normalized(x),normalized(y));});
 check("policy changes remain budget independent",()=>eq(validateNation(configured),validateNation(control)));

 check("independent reader failure blocks dependent stamp",()=>{const x=inspectionStep(newInspection(),1,true);return x.state.reader.status==="offline"&&x.state.stamp.status==="blocked"&&x.state.approved===0&&x.state.pending===1&&inspectionValid(x.state);});
 check("recovery restores function and approves pending request once",()=>{let x=inspectionStep(newInspection(),1,true).state;for(let i=0;i<2;i++){x=inspectionStep(x,1,true).state;if(x.approved!==0)return false;}const r=inspectionStep(x,1,true),again=inspectionStep(r.state,1,true);return r.state.approved===1&&r.state.stamp.status==="ready"&&r.events.includes("inspection reader recovered")&&again.events.length===0&&inspectionValid(again.state);});
 check("inspection cannot skip or duplicate approvals",()=>{const x=inspectionStep(newInspection(),2,true);return x.state.approved===0&&x.events.length===0&&inspectionValid(x.state);});
 check("inspection rejects inconsistent dependency state",()=>!inspectionValid({...newInspection(),stamp:{status:"blocked"}}));
 check("inspection is nonmutating",()=>{const x=newInspection(),before=JSON.stringify(x);inspectionStep(x,1,true);return JSON.stringify(x)===before;});
 check("integrated inspection failure and recovery appear in replay",()=>{const m=simulate([a,b]);const e=m.events.find(e=>e.event==="inspection reader offline");if(!e)return false;const f=m.frames.find(f=>f.t===e.t),h=f.teams.find(t=>t.id===e.team).hulls.find(h=>h.id===e.hull);const recovered=m.events.find(x=>x.team===e.team&&x.hull===e.hull&&x.event==="inspection reader recovered"&&x.t===e.t+3);return h.inspection.stamp.status==="blocked"&&!!recovered&&m.frames.every(f=>f.teams.every(t=>t.hulls.every(h=>inspectionValid(h.inspection))));});
 check("inspection ablation changes actual finish time",()=>{const n={...a,hulls:a.hulls.filter(h=>h.role==="flagship")},m={...n,id:"mirror"};const x=simulate([n,m]),y=simulate([n,m],{inspectionFaults:false});return x.verdict.t===y.verdict.t+3&&x.verdict.winner===null&&y.verdict.winner===null&&x.events.some(e=>e.event==="inspection approved 4");});
 check("inspection flags remain discrete during replay",()=>{const m=simulate([a,b]);const e=m.events.find(e=>e.event==="inspection reader offline"),s=sampleReplay(m,e.t-.5);return s.teams.find(t=>t.id===e.team).hulls.find(h=>h.id===e.hull).inspection.stamp.status==="ready";});

 check("research validates exact civic schema",()=>[null,[],{archive:-1},{archive:3},{archive:1.5},{language:"2"},{unknown:1}].every(r=>rejects(()=>exhibitionResearch(r))));
 check("research sequential tiers produce distinct deliverables",()=>{const r=exhibitionResearch({archive:2});return r.industry===10&&eq(r.outputs,["catalog","provenance"])&&exhibitionResearch({archive:1}).industry===4;});
 check("legacy manifests have zero civic investment",()=>exhibitionResearch(undefined).industry===0&&assessExhibition(undefined).assessments.every(x=>x.met.length===0));
 check("research charges shared industry budget exactly once",()=>{const n={...a,research:{archive:1}},x=validateNation(a),y=validateNation(n);return y.industry===x.industry+4&&Object.keys(x).filter(k=>k!=="industry").every(k=>x[k]===y[k]);});
 check("research cannot bypass national budget",()=>rejects(()=>validateNation({...a,research:{archive:2,language:2,access:2}})));
 check("civic research ablation changes only civic evaluation and accounting",()=>{const x=simulate([a,b]),y=simulate([{...a,research:{language:1}},b]);return eq(x.verdict,y.verdict)&&eq(x.frames,y.frames)&&eq(x.events,y.events)&&y.exhibitions[0].assessments.find(q=>q.audience==="visitors").met.includes("translation")&&x.exhibitions[0].assessments.find(q=>q.audience==="visitors").met.length===0;});
 check("each civic specialty has a different audience advantage at equal cost",()=>{const cases=[["archive","historians"],["language","visitors"],["access","accessibility"]];return cases.every(([track,audience])=>{const own=assessExhibition({[track]:2});return cases.filter(([k])=>k!==track).every(([k])=>{const rival=assessExhibition({[k]:2});return own.industry===rival.industry&&own.assessments.find(x=>x.audience===audience).met.length>rival.assessments.find(x=>x.audience===audience).met.length;});});});
 check("exhaustive civic portfolios have no universally dominating same-cost portfolio",()=>{const plans=[];for(let a=0;a<=2;a++)for(let l=0;l<=2;l++)for(let c=0;c<=2;c++)plans.push(assessExhibition({archive:a,language:l,access:c}));const dominates=(x,y)=>x.assessments.every((a,i)=>a.met.length>=y.assessments[i].met.length)&&x.assessments.some((a,i)=>a.met.length>y.assessments[i].met.length);return plans.length===27&&plans.every(p=>{const rivals=plans.filter(q=>q.industry===p.industry&&q!==p);return !rivals.length||!rivals.every(q=>dominates(p,q));});});
 check("research evaluation accounts for all audience requests",()=>{const x=assessExhibition({archive:2,language:2,access:2});return x.outputs.length===Object.keys(EXHIBITION_TRACKS).length*2&&x.assessments.every(q=>q.met.length===3&&q.unmet.length===0);});

 check("simulation does not mutate submitted manifests",()=>{const before=JSON.stringify([a,b]);simulate([a,b]);return JSON.stringify([a,b])===before;});
 check("replay is detached from authored component arrays",()=>{const n=JSON.parse(JSON.stringify(a)),m=simulate([n,b]),before=JSON.stringify(m);n.hulls[0].parts.push("cabin");return JSON.stringify(m)===before;});
 check("standalone submission roundtrip preserves complete replay",()=>{const n=parseNation(JSON.stringify(a)),q=parseNation(JSON.stringify(b));return eq(simulate([a,b]),simulate([n,q]));});
 check("duplicate national identities rejected",()=>rejects(()=>simulate([a,{...b,id:a.id}])));
 check("all final replay inventories and approvals consistent",()=>{const m=simulate([a,b]);return m.frames.every(f=>f.teams.every(t=>t.hulls.every(h=>inventoryConserved(h)&&inspectionValid(h.inspection)&&h.gate===Math.min(3,h.inspection.approved))));});

 check("UTF-8 byte ceiling applies to direct parser",()=>{const n=JSON.stringify(a);return rejects(()=>parseNation(n+"가".repeat(8000001)));});
 
 check("explicit cosmetic finishes accepted without budget changes",()=>{const n=JSON.parse(JSON.stringify(a));for(const slot of ["olive","aluminium","graphite","blue-grey","fabric"]){n.hulls[0].visual.parts[0].material=slot;if(!eq(validateNation(n),validateNation(a))||!eq(simulate([n,b]),simulate([a,b])))return false;}return true;});
 const entrants=[{id:'a',gate:1,preference:'steady'},{id:'b',gate:1,preference:'swift'}];
 check('encounter auto activates only after both approvals',()=>{const s=newEncounter(['a','b']);return stepEncounter(s,[entrants[0],{...entrants[1],gate:0}],1,0)===s&&stepEncounter(s,entrants,1,0).phase==='active';});
 check('encounter symmetric resolution, finite points and immutable input',()=>{const s=newEncounter(['a','b']),before=JSON.stringify(s);let x=s,y=s;for(let t=0;t<80;t++){x=stepEncounter(x,entrants,t,1729);y=stepEncounter(y,[...entrants].reverse(),t,1729);}return x.phase==='finished'&&x.round===6&&x.winner===y.winner&&eq(x.meters,y.meters)&&eq(x.points,y.points)&&JSON.stringify(s)===before&&Object.values(x.points).reduce((a,b)=>a+b,0)+Object.values(x.meters).reduce((a,b)=>a+b,0)===12&&stepEncounter(x,entrants,100,1729)===x;});
 check('identical encounter choices draw',()=>{let s=newEncounter(['a','b']);for(let t=0;t<80;t++)s=stepEncounter(s,[entrants[0],{...entrants[1],preference:'steady'}],t,0);return s.winner===null&&s.meters.a===6&&s.meters.b===6;});
 check('encounter auto stops at sporting terminal',()=>{const s=stepEncounter(newEncounter(['a','b']),entrants,1,0);return stepEncounter(s,[entrants[0],{...entrants[1],docked:true}],2,0).phase==='finished';});
 check('encounter is integrated and discrete in replay',()=>{const m=simulate([a,b]),ev=m.events.filter(e=>e.event.startsWith('encounter round '));return ev.length>0&&ev.length<=6&&ev.every((e,i)=>{const f=m.frames.find(f=>f.t===e.t),prior=sampleReplay(m,e.t-.5);return f.encounter.round===i+1&&prior.encounter.round===i;});});
 check("first round uses the existing referee for both ends",()=>{const r=simulateRound([a,b],{seed:91});return r.legs.length===2&&eq(r.legs[0],simulate([a,b],{seed:91,swap:false}))&&eq(r.legs[1],simulate([a,b],{seed:91,swap:true}));});
 check("first round preserves inputs and accounts for both verdicts",()=>{const before=JSON.stringify([a,b]),r=simulateRound([a,b]);return JSON.stringify([a,b])===before&&Object.values(r.wins).reduce((x,y)=>x+y,0)+r.draws===2&&Object.keys(r.wins).every(id=>r.wins[id]===r.legs.filter(l=>l.verdict.winner===id).length)&&r.draws===r.legs.filter(l=>l.verdict.winner===null).length;});
 check("first round is deterministic and preserves draws",()=>{const mirror={...a,id:'round-mirror'};const r=simulateRound([a,mirror],{seed:42});return r.draws===2&&eq(r,simulateRound([a,mirror],{seed:42}));});
 check("first round rejects invalid seed and duplicate nation",()=>rejects(()=>simulateRound([a,b],{seed:-1}))&&rejects(()=>simulateRound([a,a])));
 return results;
}
const r=checks(load('arken'),load('fronsen'));console.log(r.join('\n'));console.log(r.length+' checks passed');
