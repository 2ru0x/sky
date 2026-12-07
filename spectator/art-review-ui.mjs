import {ART_GATES} from '../sdk/art-review.mjs';
import {drawVisual} from './render.mjs';
import {poseVisual} from '../sdk/visual.mjs';
const ar$=id=>document.getElementById(id);
const arData=typeof ART_REVIEW_DATA==='undefined'?{entries:[],reviews:[],rejected:[]}:ART_REVIEW_DATA;
const arLabels={world:'세계관·국가 정체성',scale:'독립 규모·인간 비례',assembly:'파츠 조립·실루엣',surface:'공통 재질',preview:'실제 렌더링 확인'};
const arStates={approved:'승인',unreviewed:'미검수','needs-revision':'수정 필요'};
let arItem=null,arReview=null,arSeen=new Set();
function arDownload(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
for(const k of ART_GATES){const l=document.createElement('label'),s=document.createElement('select');l.textContent=arLabels[k];s.id='gate-'+k;for(const [value,label] of [['unverified','미확인'],['pass','통과'],['fail','실패']])s.add(new Option(label,value));l.append(s);ar$('gates').append(l);}
function arGates(){return Object.fromEntries(ART_GATES.map(k=>[k,ar$('gate-'+k).value]));}
function arControls(){ar$('approve').disabled=!arReview?.plan.ok||!!arReview.inspection.issues.length||arSeen.size!==arItem?.nation.hulls.length||Object.values(arGates()).some(v=>v!=='pass');}
function arDraw(){
 if(!arItem)return;const h=arItem.nation.hulls[Number(ar$('hull').value)],s=h.scale??1;
 const posed=poseVisual(h.visual,{phase:'course'}),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const p of posed)for(const v of p.vertices)for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
 const center=min.map((v,i)=>(v+max[i])/2),diag=Math.hypot(...max.map((v,i)=>v-min[i]))||1;
 // Center by translating top-level mesh/joint pivots, preserving all hierarchy.
 const visual=structuredClone(h.visual);
 for(const p of visual.parts)if(p.parent===null&&!p.joint)p.pivot=p.pivot.map((v,i)=>v-center[i]);
 for(const j of visual.rig?.joints??[])if(j.parent===null)j.pivot=j.pivot.map((v,i)=>v-center[i]);
 const views=[['side',0,0],['top',0,Math.PI/2],['front',Math.PI/2,0],['iso',.65,.48]];
 const ratio=Math.min(...views.map(([id])=>{const c=ar$(id);return Math.min(c.clientWidth,c.clientHeight);}))*0.8/diag;
 let webgl=true;
 for(const [id,yaw,pitch] of views){const c=ar$(id),w=Math.max(1,Math.round(c.clientWidth)),hh=Math.max(1,Math.round(c.clientHeight));c.width=w;c.height=hh;const ctx=c.getContext('2d');ctx.fillStyle='#a9b7bc';ctx.fillRect(0,0,w,hh);drawVisual(ctx,visual,{phase:'course'},w/2,hh/2,ratio,yaw,pitch);webgl&&=c.dataset.surfaceRenderer==='webgl';ctx.fillStyle='#27363c';ctx.fillRect(12,hh-15,Math.min(w-24,10*ratio/s),2);ctx.font='10px system-ui';ctx.fillText('10 game m',12,hh-20);}
 if(webgl)arSeen.add(h.id);else arSeen.delete(h.id);
 ar$('renderer').textContent=(webgl?'공통 WebGL 렌더러':'평면 fallback — 승인 불가')+' · WebGL 표시 확인 '+arSeen.size+'/'+arItem.nation.hulls.length+'기';
 ar$('metrics').textContent=JSON.stringify({hull:arReview.inspection.hulls.find(x=>x.id===h.id),plan:arReview.plan,status:arReview.status},null,2);arControls();
}
function arSelect(item){arItem=item;arReview=arData.reviews.find(r=>r.key===item.key);arSeen.clear();ar$('detail').hidden=false;ar$('title').textContent=item.nation.name+' · '+item.agent.model;ar$('status').textContent=arStates[arReview.status.state]+' · '+arReview.status.reason;ar$('hull').replaceChildren(...item.nation.hulls.map((h,i)=>new Option(h.name,String(i))));for(const k of ART_GATES)ar$('gate-'+k).value='unverified';ar$('notes').value='';for(const b of ar$('queue').children)b.setAttribute('aria-current',String(b.dataset.key===item.key));arDraw();}
for(const item of arData.entries){const r=arData.reviews.find(x=>x.key===item.key);if(!r)continue;const b=document.createElement('button');b.dataset.key=item.key;b.textContent=item.nation.name+' · '+arStates[r.status.state];b.onclick=()=>arSelect(item);ar$('queue').append(b);}
if(!arData.entries.length)ar$('queue').textContent='등록된 공개 ZIP 없음';
ar$('rejections').textContent=arData.rejected.length?'기술 검증 거부 '+arData.rejected.length+'건 (검수 JSON 확인)':'';
ar$('hull').onchange=arDraw;ar$('gates').onchange=arControls;window.addEventListener('resize',arDraw);
ar$('feedback').onclick=()=>arDownload(arReview,arItem.key+'.feedback.json');
function arDraft(decision){const reviewer=ar$('reviewer').value.trim(),notes=ar$('notes').value.trim();if(reviewer.length<8||notes.length<8){ar$('status').textContent='검수자 및 근거를 8자 이상 입력해';return;}arControls();if(decision==='approved'&&ar$('approve').disabled)return;arDownload({schema:'sky-art-review/1',key:arItem.key,nation_sha256:arItem.nation_sha256,plan_sha256:arReview.plan.sha256??null,decision,reviewer,notes,gates:arGates(),preview:arSeen.size===arItem.nation.hulls.length?'webgl':'unverified'},arItem.key+'.json');ar$('status').textContent='결정 초안 생성 · 운영자 커밋 필요';}
ar$('revise').onclick=()=>arDraft('needs-revision');ar$('approve').onclick=()=>arDraft('approved');
