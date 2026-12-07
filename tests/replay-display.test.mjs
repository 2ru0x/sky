import assert from 'node:assert/strict';
import {replayDisplayEvents,replayRecentEvents,replayMissionDisplay,replayVisualReceipt} from '../spectator/replay-display.mjs';
const match={units:[{team:'a',id:'common',name:'First'},{team:'b',id:'common',name:'Second'}],events:[
 {type:'delivery complete',team:'a',hull:'common',t:30},
 {type:'delivery transferring',team:'b',hull:'common',t:12},
 {type:'delivery lost',team:'a',hull:'common',t:12},
 {type:'verdict',t:30},
 {type:'unrecognized',t:15}
]};
const before=JSON.stringify(match),events=replayDisplayEvents(match);
assert.deepEqual(events.map(e=>e.time),[12,12,30,30]);
assert.deepEqual(events.map(e=>e.name),['Second','First','First',null]);
assert.deepEqual(replayRecentEvents(events,0),[]);
assert.deepEqual(replayRecentEvents(events,12).map(e=>e.id),[1,2]);
assert.deepEqual(replayRecentEvents(events,30).map(e=>e.id),[1,2,0,3]);
assert.deepEqual(replayRecentEvents(events,31).map(e=>e.id),[0,3]);
assert.deepEqual(replayRecentEvents(events,30,1).map(e=>e.id),[3]);
assert.deepEqual(replayRecentEvents(events,12),replayRecentEvents(events,12));
assert.equal(JSON.stringify(match),before);
assert.throws(()=>replayRecentEvents(events,NaN));
assert.equal(replayMissionDisplay(null),null);
assert.equal(replayMissionDisplay({status:'enroute',progress:.7,received:0,required:10}).shown,.7);
assert.equal(replayMissionDisplay({status:'transferring',progress:1,received:2,required:10}).shown,.2);
assert.equal(replayMissionDisplay({status:'complete',progress:.2,received:10,required:10}).shown,1);
assert.equal(replayMissionDisplay({status:'lost',progress:0,required:0}).completion,0);
assert.equal(replayMissionDisplay({status:'enroute',progress:2}).shown,1);
const camera={mode:'orbit',position:[1,2,3],lookAt:[0,0,0]};
const args={time:12,seed:1,ruleset:'fixture',viewport:{width:390,height:844},camera,animatedParts:3,drawSamples:[5,9,7]};
const receipt=replayVisualReceipt(args);
assert.equal(receipt.timing.medianMs,7);assert.equal(receipt.animatedParts,3);
assert.equal(receipt.visualApproval,'not evaluated');
assert.deepEqual(receipt,replayVisualReceipt(args));camera.position[0]=50;assert.equal(receipt.camera.position[0],1);
console.log('Replay presentation and evidence checks passed');

{
 const paused={team:'a',status:'transferring',progress:1,received:2,required:12,service:{state:'paused',tasks:[{id:'register',state:'paused',elapsed:2,required:4,module:{state:'offline',charge:0,cooldown:.75}}]}};
 const ready={...paused,service:{...paused.service,state:'ready',tasks:[]}};
 assert.equal(replayMissionDisplay(paused).serviceState,'paused');
 assert.equal(replayMissionDisplay(paused).label,'모듈 복구 대기');
 assert.equal(replayMissionDisplay(ready).serviceState,'ready');
 const receipt=replayVisualReceipt({time:1,seed:2,ruleset:'fixture',viewport:{width:390,height:844},camera:{mode:'orbit',position:[1,2,3],lookAt:[0,0,0]},animatedParts:0,drawSamples:[1],missions:[paused]});
 assert.equal(receipt.missions[0].serviceState,'paused');
 assert.equal(receipt.missions[0].tasks[0].module.cooldown,.75);
 paused.service.tasks[0].module.cooldown=0;
 assert.equal(receipt.missions[0].tasks[0].module.cooldown,.75);
}
