// Visual quality review, separate from game rules and admission.
import {poseVisual,validateVisual,idOK} from './visual.mjs';
export const ART_GATES=['world','scale','assembly','surface','preview'];
const artVec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const artCheck=(ok,msg)=>{if(!ok)throw Error(msg);};
const artLabel=s=>typeof s==='string'&&s.trim().length>=8&&s.length<=2000&&!/replace[- ]|placeholder/i.test(s);
const artBounds=parts=>{const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const p of parts)for(const v of p.vertices)for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}return {min,max};};
const artDim=b=>b.max.map((v,i)=>v-b.min[i]);
export function inspectArt(nation){
 const hulls=nation.hulls.map(h=>{
  const counts=validateVisual(h.visual),posed=poseVisual(h.visual,{phase:'course'}),scale=h.scale??1;
  artCheck(Number.isFinite(scale)&&scale>0,'invalid visual scale');
  const dims=artDim(artBounds(posed)).map(x=>x*scale),issues=[];
  let degenerate=0;
  for(const p of posed)for(const t of p.triangles){const [a,b,c]=t.map(i=>p.vertices[i]),u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])*scale*scale<1e-10)degenerate++;}
  if(degenerate)issues.push({code:'degenerate',detail:degenerate+' zero-area or near-zero-area faces'});
  if(h.role==='flagship'&&(scale!==1||(h.forward??'+x')!=='+x'))issues.push({code:'native-scale',detail:'V2.1 flagship requires native scale and +X bow'});
  if(h.role==='flagship'&&(Math.max(...dims)<150||Math.max(...dims)>400))issues.push({code:'size',detail:'flagship outside visual size class'});
  return {id:h.id,name:h.name,role:h.role,dimensions:dims.map(x=>Math.round(x*1000)/1000),counts,materials:[...new Set(h.visual.parts.map(p=>p.material))].sort(),issues};
 });
 return {schema:'sky-art-inspection/1',hulls,issues:hulls.flatMap(h=>h.issues.map(i=>({...i,hull:h.id}))),scope:'geometry inspection only; not proof of originality or physical performance'};
}
export function verifyArtPlan(plan,nation){
 artCheck(plan?.schema==='sky-scale-plan/1'&&idOK(plan.flagship_id)&&artLabel(plan.concept)&&artLabel(plan.dimension_rationale),'invalid plan identity or rationale');
 const h=nation.hulls.find(x=>x.role==='flagship');
 artCheck(h?.id===plan.flagship_id&&(h.scale??1)===1&&(h.forward??'+x')==='+x','plan flagship or native scale mismatch');
 artCheck(artVec(plan.dimensions)&&plan.dimensions.every(x=>x>0)&&Math.max(...plan.dimensions)>=150&&Math.max(...plan.dimensions)<=400,'invalid plan dimensions');
 artCheck(Array.isArray(plan.regions)&&plan.regions.length>=3&&plan.regions.length<=64&&Array.isArray(plan.anchors)&&plan.anchors.length>=2&&plan.anchors.length<=128,'insufficient regions or cues');
 validateVisual(h.visual);
 const posed=poseVisual(h.visual,{phase:'course'}),byId=new Map(posed.map(p=>[p.id,p])),used=new Set(),regions=new Map(),primary=[],cueIds=new Set(),cueRegions=new Set();
 const get=ids=>{artCheck(Array.isArray(ids)&&ids.length>0&&ids.length<=256,'invalid mesh mapping');return ids.map(id=>{artCheck(idOK(id)&&byId.has(id)&&!used.has(id),'missing or reused mesh '+id);used.add(id);return byId.get(id);});};
 const whole=artDim(artBounds(posed));whole.forEach((v,i)=>artCheck(Math.abs(v-plan.dimensions[i])<=Math.max(.5,plan.dimensions[i]*.12),'whole dimension mismatch axis '+i));
 for(const r of plan.regions){
  artCheck(idOK(r.id)&&!regions.has(r.id)&&artLabel(r.purpose)&&artVec(r.bounds?.min)&&artVec(r.bounds?.max)&&r.bounds.max.every((v,i)=>v>r.bounds.min[i]),'invalid region');
  const p=get(r.part_ids),b=artBounds(p),d=artDim(r.bounds);primary.push(...p);
  for(const side of ['min','max'])for(let i=0;i<3;i++)artCheck(Math.abs(b[side][i]-r.bounds[side][i])<=Math.max(.75,d[i]*.15),r.id+' bounds mismatch');
  regions.set(r.id,b);
 }
 artCheck(artDim(artBounds(primary)).every((v,i)=>v>=whole[i]*.75),'primary volumes do not span silhouette');
 const refs={door:2.1,window:.8,rail:1.05};
 for(const a of plan.anchors){
  artCheck(idOK(a.id)&&!cueIds.has(a.id)&&regions.has(a.region)&&artLabel(a.rationale)&&Number.isFinite(a.height)&&a.height>=.15&&a.height<=3.5&&(a.kind==='custom'||Object.hasOwn(refs,a.kind)),'invalid scale cue');
  if(a.kind!=='custom')artCheck(Math.abs(a.height-refs[a.kind])<=refs[a.kind]*.3,'cue reference mismatch');
  const b=artBounds(get(a.part_ids)),height=artDim(b)[2],r=regions.get(a.region);
  artCheck(Math.abs(height-a.height)<=Math.max(.05,a.height*.18),'cue height mismatch '+a.id);
  artCheck(Math.hypot(...b.min.map((v,i)=>Math.max(0,v-r.max[i],r.min[i]-b.max[i])))<=2.5,'cue detached '+a.id);
  cueIds.add(a.id);cueRegions.add(a.region);
 }
 artCheck(cueRegions.size>=2,'cues must belong to distinct regions');
 return {dimensions:whole,regions:regions.size,cues:cueIds.size,scope:'numeric consistency only; no chronology proof'};
}
export function artReviewStatus(item,inspection,plan,record){
 if(inspection.issues.length)return {state:'needs-revision',reason:'automated visual issues'};
 if(!record)return {state:'unreviewed',reason:'host decision absent'};
 try{
  artCheck(record.schema==='sky-art-review/1'&&record.key===item.key&&record.nation_sha256===item.nation_sha256,'stale decision');
  artCheck(['approved','needs-revision'].includes(record.decision)&&typeof record.reviewer==='string'&&record.reviewer.trim().length>0&&record.reviewer.length<=200&&artLabel(record.notes),'invalid decision');
  artCheck(record.gates&&ART_GATES.every(k=>['pass','fail','unverified'].includes(record.gates[k])),'invalid review gates');
  if(record.decision==='approved'){
   artCheck(plan?.ok===true&&record.plan_sha256===plan.sha256,'scale evidence absent or changed');
   artCheck(ART_GATES.every(k=>record.gates[k]==='pass'),'all gates must pass');
   artCheck(record.preview==='webgl','shared WebGL preview not reviewed');
  }
  return {state:record.decision,reason:record.notes,reviewer:record.reviewer,gates:record.gates};
 }catch(e){return {state:'unreviewed',reason:e.message};}
}
