import assert from 'node:assert/strict';
import {simulateBattle,sampleBattle} from '../engine/battle.mjs';
import {newDeliveryMission,stepDeliveryMission,deliveryGrade,DELIVERY_RULES} from '../engine/delivery.mjs';
import {buildCoastMesh} from '../spectator/coast.mjs';
// Deliberately unarmed synthetic test meshes, not participant designs.
const hull=(id,w)=>({id,name:id,role:'flagship',parts:['hull','drive'],visual:{displayName:id,parts:[{id:'mesh',parent:null,pivot:[0,0,0],vertices:[[-100,-w,-w],[100,-w,-w],[100,w,w],[-100,w,w]],triangles:[[0,1,2],[0,2,3]],material:'body'}]}});
const nation=(id,w)=>({version:2,id,name:id,motto:'Test',history:'Synthetic sporting fixture',preference:'steady',hulls:[hull(id+'-ship',w)]});
const pair=[nation('test-a',15),nation('test-b',80)];
const match=simulateBattle(pair,{seed:1729,delivery:true});
assert.ok(match.ruleset.startsWith('SKY-DELIVERY'));
assert.equal(match.delivery.stations.length,2);
assert.ok(match.frames.every(f=>f.delivery.length===2));
assert.ok(['delivery complete','delivery both complete'].includes(match.verdict.reason));
assert.ok(match.delivery.final.some(x=>x.status==='complete'&&x.received===x.required));
assert.ok(match.delivery.stations[0].grade<match.delivery.stations[1].grade);
assert.ok(match.delivery.final[0].required>match.delivery.final[1].required);
assert.deepEqual(match,simulateBattle(pair,{seed:1729,delivery:true}));
assert.equal(simulateBattle(pair,{seed:1729,minutes:1}).delivery,undefined);
assert.equal(deliveryGrade([100,20,20]),deliveryGrade([200,40,40]));
const flags=()=>[{team:'a',hv:{semi:[100,20,20]},s:{pos:[-6000,0,1600]},alive:true},{team:'b',hv:{semi:[100,60,60]},s:{pos:[6000,0,1600]},alive:true}];
{
 const f=flags(),m=newDeliveryMission(f);f[0].alive=false;
 assert.equal(stepDeliveryMission(m,f,{t:1,dt:1}),null);
 f[1].s.pos=m[1].station.slice();
 assert.equal(stepDeliveryMission(m,f,{t:30,dt:30}).winner,'b');
}
{
 const f=flags(),m=newDeliveryMission(f);f[0].s.pos=m[0].station.slice();f[1].s.pos=m[1].station.slice();
 assert.equal(stepDeliveryMission(m,f,{t:30,dt:30}).reason,'delivery both complete');
}
{
 const f=flags(),m=newDeliveryMission(f);
 assert.deepEqual(stepDeliveryMission(m,f,{t:60,dt:1,timeout:true}),{winner:null,reason:'delivery timeout',t:60});
 f.forEach(x=>x.alive=false);
 assert.equal(stepDeliveryMission(m,f,{t:61,dt:1}).reason,'delivery unavailable');
}
{
 const f=flags(),m=newDeliveryMission(f,{swap:true});
 assert.equal(m[0].station[0],-11500);assert.equal(m[1].station[0],11500);
}
{
 const f=flags(),m=newDeliveryMission(f);
 f[0].s.pos=m[0].station.slice();
 assert.equal(stepDeliveryMission(m,f,{t:30,dt:30}),null);
 assert.equal(m[0].status,'complete');
 assert.equal(stepDeliveryMission(m,f,{t:720,dt:1,timeout:true}).winner,'a');
}
const coast=buildCoastMesh([11500,1800,1600],1729);
assert.equal(coast.length/18,12800);
assert.ok(coast.every(Number.isFinite));
assert.deepEqual(coast,buildCoastMesh([11500,1800,1600],1729));
assert.ok(coast.some((x,i)=>i%6===1&&x<0));
assert.ok(coast.some((x,i)=>i%6===1&&x>300));
assert.equal(Math.abs(match.frames[0].hulls[0].p[0]-match.frames[0].hulls[1].p[0]),DELIVERY_RULES.spawnGap);
console.log('SKY destination and coastal mesh regression passed');

const serviceMatch=simulateBattle(pair,{seed:1729,delivery:true,serviceProtocol:true});
assert.ok(serviceMatch.ruleset.startsWith('SKY-SERVICE 1.0'));
assert.ok(serviceMatch.frames.every(f=>f.delivery.every(m=>m.service?.tasks.length===3)));
assert.ok(serviceMatch.delivery.final.some(m=>m.status==='complete'&&m.service.state==='complete'));
assert.deepEqual(serviceMatch,simulateBattle(pair,{seed:1729,delivery:true,serviceProtocol:true}));
assert.ok(match.frames.every(f=>f.delivery.every(m=>m.service===undefined)));
assert.throws(()=>simulateBattle(pair,{serviceProtocol:true}));
console.log('Neutral service integration passed');

const arcadeMatch=simulateBattle(pair,{seed:1729,delivery:true,serviceProtocol:true,arcadeModules:true});
assert.ok(arcadeMatch.ruleset.startsWith('SKY-SERVICE 1.1'));
assert.ok(arcadeMatch.frames.every(f=>f.delivery.every(m=>m.service.tasks.every(t=>t.module))));
assert.ok(arcadeMatch.delivery.final.some(m=>m.status==='complete'));
const stopped=arcadeMatch.events.find(e=>e.type==='delivery service module register offline');
assert.ok(stopped);
const offline=sampleBattle(arcadeMatch,stopped.t).delivery.find(m=>m.team===stopped.team);
assert.equal(offline.service.tasks[0].module.state,'offline');
assert.equal(offline.service.tasks[1].module.state,'ready');
assert.ok(arcadeMatch.events.some(e=>e.type==='delivery service module register online'));
assert.deepEqual(arcadeMatch,simulateBattle(pair,{seed:1729,delivery:true,serviceProtocol:true,arcadeModules:true}));
assert.ok(serviceMatch.frames.every(f=>f.delivery.every(m=>m.service.tasks.every(t=>!t.module))));
assert.throws(()=>simulateBattle(pair,{delivery:true,arcadeModules:true}));
console.log('Independent virtual module game replay integration passed');


const eased=simulateBattle(pair,{seed:1729,delivery:true,serviceProtocol:true,arcadeModules:true,arcadeMotion:true});
assert.equal(eased.motionModel,'sky-arcade-motion/1');
assert.ok(eased.frames.every(f=>f.hulls.every(h=>[...h.p,h.psi,h.gamma,h.roll,h.speed].every(Number.isFinite))));
assert.ok(eased.frames.some((f,i)=>i>0&&f.hulls.some((h,j)=>{const old=sampleBattle(arcadeMatch,f.t).hulls[j];return JSON.stringify(h.p)!==JSON.stringify(old.p);})));
assert.ok(eased.frames.some(f=>f.hulls.some((h,j)=>{const old=sampleBattle(arcadeMatch,f.t).hulls[j];return Math.abs(h.psi-old.psi)>.001||Math.abs(h.roll-old.roll)>.001;})));
assert.deepEqual(eased,simulateBattle(pair,{seed:1729,delivery:true,serviceProtocol:true,arcadeModules:true,arcadeMotion:true}));
assert.deepEqual(arcadeMatch,simulateBattle(pair,{seed:1729,delivery:true,serviceProtocol:true,arcadeModules:true,arcadeMotion:false}));
assert.equal(arcadeMatch.motionModel,undefined);
assert.throws(()=>simulateBattle(pair,{arcadeMotion:'yes'}));
console.log('Arcade motion runs in the existing simulator');
