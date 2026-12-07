// Deterministic, presentation-only artwork exhibition timeline.
// No physics, damage, game decisions or scoring. All time units are milliseconds.
export const EXHIBIT_DURATION=8000;
const EXHIBIT_CUES=Object.freeze([
 Object.freeze({id:'rest',time:0,pose:'rest',cue:'overview'}),
 Object.freeze({id:'middle',time:2000,pose:'middle',cue:'articulation'}),
 Object.freeze({id:'full',time:4000,pose:'full',cue:'articulation'}),
 Object.freeze({id:'return',time:6000,pose:'middle',cue:'return'}),
 Object.freeze({id:'end',time:8000,pose:'rest',cue:'complete'})
]);
function exhibitOwner(owner){
 if(!owner||typeof owner.registration!=='string'||!owner.registration||typeof owner.hull!=='string'||!owner.hull)throw Error('invalid exhibition owner');
 return Object.freeze({registration:owner.registration,hull:owner.hull});
}
export function exhibitionTimeline(owner){
 const identity=exhibitOwner(owner);
 return Object.freeze({schema:'sky-art-timeline/1',owner:identity,duration:EXHIBIT_DURATION,events:Object.freeze(EXHIBIT_CUES.map(c=>Object.freeze({...c,owner:identity})))});
}
export function sampleExhibition(timeline,time){
 if(!Number.isFinite(time))throw Error('invalid exhibition time');
 const t=Math.max(0,Math.min(timeline.duration,Math.round(time)));
 let index=0;
 for(let i=1;i<timeline.events.length&&timeline.events[i].time<=t;i++)index=i;
 const event=timeline.events[index];
 return {time:t,event,index,finished:t===timeline.duration};
}
// Inject scheduling for deterministic tests; one pending callback at most.
export function exhibitionPlayer({request,cancel,now,onSample}){
 let timeline=null,time=0,playing=false,pending=null,epoch=0,anchor=0,disposed=false;
 const stop=()=>{playing=false;epoch++;if(pending!==null){cancel(pending);pending=null;}};
 const emit=()=>{if(timeline)onSample(sampleExhibition(timeline,time),playing);};
 function schedule(){
  const token=epoch;
  pending=request(()=>{
   if(disposed||!playing||token!==epoch)return;
   pending=null;time=Math.max(time,Math.min(timeline.duration,Math.round(now()-anchor)));
   if(time>=timeline.duration)stop();
   emit();if(playing&&token===epoch)schedule();
  });
 }
 function requireLive(){if(disposed)throw Error('exhibition player disposed');}
 return {
  load(owner){requireLive();const next=exhibitionTimeline(owner);stop();timeline=next;time=0;emit();},
  play(){requireLive();if(!timeline||playing)return;if(time>=timeline.duration)time=0;playing=true;anchor=now()-time;emit();if(playing&&pending===null)schedule();},
  pause(){requireLive();if(playing){time=Math.max(time,Math.min(timeline.duration,Math.round(now()-anchor)));stop();emit();}},
  seek(value){requireLive();if(!timeline)return;const next=sampleExhibition(timeline,value);stop();time=next.time;emit();},
  reset(){this.seek(0);},
  snapshot(){return timeline?{...sampleExhibition(timeline,time),playing}:null;},
  dispose(){if(disposed)return;stop();timeline=null;disposed=true;}
 };
}
