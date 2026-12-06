// Virtual checkpoint exhibition reader and stamp service. Not aircraft equipment.
// Faults are referee-owned synthetic service interruptions, unrelated to opponents or geometry.
export function newInspection(){
 return {reader:{status:"ready",remaining:0},stamp:{status:"ready"},pending:null,approved:0};
}
export function inspectionStep(previous,request,interrupt=false){
 const reader={...previous.reader};
 let pending=previous.pending,approved=previous.approved;
 const events=[];
 if(reader.status==="offline"){
  reader.remaining--;
  if(reader.remaining===0){reader.status="ready";events.push("inspection reader recovered");}
 }
 if(request!==null&&pending===null&&request===approved+1){
  pending=request;
  if(interrupt){reader.status="offline";reader.remaining=3;events.push("inspection reader offline");}
 }
 const stamp={status:reader.status==="ready"?"ready":"blocked"};
 if(pending!==null&&stamp.status==="ready"){
  approved=pending;pending=null;events.push("inspection approved "+approved);
 }
 return {state:{reader,stamp,pending,approved},events};
}
export function inspectionValid(s){
 return Number.isInteger(s.approved)&&s.approved>=0&&s.approved<=4
 &&(s.pending===null||s.pending===s.approved+1&&s.pending<=4)
 &&Number.isInteger(s.reader.remaining)&&s.reader.remaining>=0&&s.reader.remaining<=3
 &&(s.reader.status==="ready"&&s.reader.remaining===0&&s.stamp.status==="ready"||s.reader.status==="offline"&&s.reader.remaining>0&&s.stamp.status==="blocked");
}
