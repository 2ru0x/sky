import assert from 'node:assert/strict';
import {validateVisual,poseVisual} from '../sdk/visual.mjs';
import {cosmeticPoseState,visualPartFrames,visualDynamicParts,visualFramePoint} from '../spectator/visual-pose.mjs';
import {fxIndex,fxEventUnit} from '../spectator/effects.mjs';
const part=(id,parent,pivot,extra={})=>({id,parent,pivot,vertices:[[0,0,0],[1,0,0],[0,1,0]],triangles:[[0,1,2]],material:'body',...extra});
const visual={displayName:'Cosmetic assembly calibration',rig:{joints:[
{id:'base',parent:null,pivot:[2,3,4],motions:[{type:'translate',channel:'decorative',axis:[1,0,0],range:[0,3]},{type:'rotate',channel:'flap',axis:[0,1,0],range:[0,30]}]},
{id:'child',parent:'base',pivot:[1,0,0],motions:[{type:'rotate',channel:'decorative',axis:[0,0,1],range:[0,60]}]}
]},parts:[
part('static',null,[0,0,0]),
part('moving',null,[2,1,0],{joint:'child'}),
part('descendant','moving',[1,2,3]),
part('legacy',null,[0,2,0],{binding:{channel:'flap',axis:[0,1,0],range:[0,20]}}),
part('legacy-child','legacy',[1,1,1])
]};
validateVisual(visual);
const states=[{phase:'course'},{phase:'terminal'},{docked:true},cosmeticPoseState({roll:.2,gamma:.1},3),cosmeticPoseState({roll:.6,gamma:.4},8)];
for(const state of states){
 const actual=visualPartFrames(visual,state),expected=poseVisual(visual,state);
 for(const p of expected){const original=visual.parts.find(x=>x.id===p.id);for(let i=0;i<p.vertices.length;i++)assert.ok(visualFramePoint(actual.get(p.id),original.vertices[i]).every((x,k)=>Math.abs(x-p.vertices[i][k])<1e-9));}
}
assert.deepEqual([...visualDynamicParts(visual)],['moving','descendant','legacy','legacy-child']);
assert.equal(cosmeticPoseState({roll:0,gamma:0},0).flapDisplay,0);
assert.equal(cosmeticPoseState({roll:1,gamma:1},0).flapDisplay,1);
assert.deepEqual(cosmeticPoseState({roll:.3,gamma:.1},4),cosmeticPoseState({roll:.3,gamma:.1},4));
const neutral={units:[{team:'a',id:'shared',index:0},{team:'b',id:'shared',index:1}],events:[{team:'a',hull:'shared',type:'destroyed',t:2},{team:'b',hull:'shared',type:'destroyed',t:9}]};
const original=JSON.stringify(neutral);assert.equal(fxEventUnit(neutral,neutral.events[0]).index,0);assert.equal(fxIndex(neutral).deaths.get(0),2);assert.equal(fxIndex(neutral).deaths.get(1),9);assert.equal(JSON.stringify(neutral),original);
console.log('Cosmetic pose parity and replay identity passed');
