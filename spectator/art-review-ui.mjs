import {ART_GATES} from '../sdk/art-review.mjs';
import {drawVisual} from './render.mjs';
import {reviewPoseFit,reviewCenteredVisual,reviewPoseState,REVIEW_POSES} from './review-pose.mjs';
import {exhibitionTimeline,exhibitionPlayer} from './exhibition-timeline.mjs';
import {REVIEW_CAMERAS,reviewCaptureLayout,reviewGeometryCost,reviewCaptureReceipt} from './review-capture.mjs';
const ar$=id=>document.getElementById(id);
const arData=typeof ART_REVIEW_DATA==='undefined'?{entries:[],reviews:[],rejected:[]}:ART_REVIEW_DATA;
const arLabels={world:'세계관·국가 정체성',scale:'독립 규모·인간 비례',assembly:'파츠 조립·실루엣',surface:'공통 재질',preview:'실제 렌더링 확인'};
const arStates={approved:'승인',unreviewed:'미검수','needs-revision':'수정 필요'};
let arItem=null,arReview=null,arSeen=new Set(),arPose='rest',arPoseCache=new WeakMap(),arPoseEvidence=new Map();
const arCueLabels={overview:'기본 자세',articulation:'관절 전시',return:'기본 자세로 복귀',complete:'전시 종료'};
let arLastEvent=null,arCapture=null,arTimings=new Map();
function arSetPose(name){arPose=name;for(const b of ar$('pose-controls').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.pose===name));}
const arExhibit=exhibitionPlayer({request:fn=>requestAnimationFrame(fn),cancel:id=>cancelAnimationFrame(id),now:()=>performance.now(),onSample:(sample,playing)=>{
 const {event,time}=sample;
 // Ignore stale callbacks after an owner change.
 if(!arItem||event.owner.registration!==arItem.key||event.owner.hull!==arItem.nation.hulls[Number(ar$('hull').value)]?.id)return;
 ar$('exhibit-time').textContent=(time/1000).toFixed(1)+' / 8.0s';
 ar$('exhibit-seek').value=String(time);ar$('exhibit-play').textContent=playing?'일시정지':'재생';
 if(arLastEvent!==event.id){
  arLastEvent=event.id;ar$('exhibit-cue').textContent=arCueLabels[event.cue];ar$('exhibit-views').dataset.cue=event.cue;
  for(const b of ar$('exhibit-events').querySelectorAll('button'))b.setAttribute('aria-current',String(b.dataset.event===event.id));
 }
 if(arPose!==event.pose){arSetPose(event.pose);arDraw();}
}});
function arLoadExhibit(){
 const h=arItem.nation.hulls[Number(ar$('hull').value)];
 const owner={registration:arItem.key,hull:h.id},timeline=exhibitionTimeline(owner);
 arLastEvent=null;arCapture=null;arSetPose('rest');ar$('exhibit-events').replaceChildren(...timeline.events.map(event=>{
  const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.dataset.event=event.id;b.textContent=(event.time/1000)+'s · '+arCueLabels[event.cue];b.onclick=()=>arExhibit.seek(event.time);li.append(b);return li;
 }));
 arExhibit.load(owner);arDraw();
}
function arDownload(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
for(const k of ART_GATES){const l=document.createElement('label'),s=document.createElement('select');l.textContent=arLabels[k];s.id='gate-'+k;for(const [value,label] of [['unverified','미확인'],['pass','통과'],['fail','실패']])s.add(new Option(label,value));l.append(s);ar$('gates').append(l);}
function arGates(){return Object.fromEntries(ART_GATES.map(k=>[k,ar$('gate-'+k).value]));}
function arControls(){ar$('approve').disabled=!arReview?.plan.ok||!!arReview.inspection.issues.length||arSeen.size!==arItem?.nation.hulls.length||Object.values(arGates()).some(v=>v!=='pass');}
function arDraw(){
 if(!arItem)return;const h=arItem.nation.hulls[Number(ar$('hull').value)],s=h.scale??1;
 let cached=arPoseCache.get(h);
 if(!cached){const fit=reviewPoseFit(h.visual);cached={fit,visual:reviewCenteredVisual(h.visual,fit.center)};arPoseCache.set(h,cached);}
 const {fit,visual}=cached,state=reviewPoseState(arPose);
 const sizes=Object.fromEntries(REVIEW_CAMERAS.map(({id})=>{const c=ar$(id);return [id,{width:Math.max(1,c.clientWidth),height:Math.max(1,c.clientHeight)}];}));
 const layout=reviewCaptureLayout(fit,sizes,s),renderers={};
 const ratio=layout.pixelsPerUnit,started=performance.now();
 let webgl=true;
 for(const {id,yaw,pitch,width:w,height:hh} of layout.views){
  const c=ar$(id);c.width=w;c.height=hh;const ctx=c.getContext('2d');ctx.fillStyle=layout.background;ctx.fillRect(0,0,w,hh);drawVisual(ctx,visual,state,w/2,hh/2,ratio,yaw,pitch,layout.lighting);
  renderers[id]=c.dataset.surfaceRenderer==='webgl'?'webgl':'flat-fallback';webgl&&=renderers[id]==='webgl';
  const metres=Math.min(10,Math.floor((w-24)/layout.pixelsPerGameMetre));ctx.fillStyle='#27363c';if(metres>0){ctx.fillRect(12,hh-15,metres*layout.pixelsPerGameMetre,2);ctx.font='10px system-ui';ctx.fillText(metres+' game m',12,hh-20);}
 }
 const timingKey=JSON.stringify([h.id,layout.views.map(v=>[v.width,v.height]),arPose,renderers]);
 const timings=arTimings.get(timingKey)??[];timings.push(Math.max(0,performance.now()-started));if(timings.length>30)timings.shift();if(!arTimings.has(timingKey)&&arTimings.size>=96)arTimings.delete(arTimings.keys().next().value);arTimings.set(timingKey,timings);
 arCapture=reviewCaptureReceipt({key:arItem.key,nationSha:arItem.nation_sha256,hull:h.id,pose:arPose,layout,geometry:reviewGeometryCost(visual),renderers,timings});
 ar$('render-cost').textContent='삼각형 '+arCapture.geometry.triangles.toLocaleString()+'개 · 4방향 CPU 그리기 중앙값 '+arCapture.timing.medianMs+'ms ('+arCapture.timing.samples+'회, GPU 시간 아님)';
 if(webgl)arSeen.add(h.id);else arSeen.delete(h.id);
 let evidence=arPoseEvidence.get(h.id);if(!evidence){evidence={};arPoseEvidence.set(h.id,evidence);}evidence[arPose]={renderer:webgl?'webgl':'flat-fallback',maxError:fit.maxError};
 const inspected=REVIEW_POSES.filter(p=>evidence[p]?.renderer==='webgl').length;
 ar$('pose-result').textContent='자세 '+inspected+'/'+REVIEW_POSES.length+' WebGL 확인 · SDK 변환 오차 '+fit.maxError.toExponential(2)+' · 시각 검수 전용';
 ar$('renderer').textContent=(webgl?'공통 WebGL 렌더러':'평면 fallback — 승인 불가')+' · WebGL 표시 확인 '+arSeen.size+'/'+arItem.nation.hulls.length+'기';
 ar$('metrics').textContent=JSON.stringify({hull:arReview.inspection.hulls.find(x=>x.id===h.id),plan:arReview.plan,status:arReview.status,poseInspection:{pose:arPose,comparedVertices:fit.vertices,maxError:fit.maxError}},null,2);arControls();
}
function arSelect(item){arItem=item;arReview=arData.reviews.find(r=>r.key===item.key);arSeen.clear();arPoseEvidence.clear();arTimings.clear();arCapture=null;ar$('detail').hidden=false;ar$('title').textContent=item.nation.name+' · '+item.agent.model;ar$('status').textContent=arStates[arReview.status.state]+' · '+arReview.status.reason;ar$('hull').replaceChildren(...item.nation.hulls.map((h,i)=>new Option(h.name,String(i))));for(const k of ART_GATES)ar$('gate-'+k).value='unverified';ar$('notes').value='';for(const b of ar$('queue').children)b.setAttribute('aria-current',String(b.dataset.key===item.key));arLoadExhibit();}
for(const item of arData.entries){const r=arData.reviews.find(x=>x.key===item.key);if(!r)continue;const b=document.createElement('button');b.dataset.key=item.key;b.textContent=item.nation.name+' · '+arStates[r.status.state];b.onclick=()=>arSelect(item);ar$('queue').append(b);}
if(!arData.entries.length)ar$('queue').textContent='등록된 공개 ZIP 없음';
ar$('rejections').textContent=arData.rejected.length?'기술 검증 거부 '+arData.rejected.length+'건 (검수 JSON 확인)':'';
ar$('hull').onchange=arLoadExhibit;
ar$('exhibit-play').onclick=()=>{if(arExhibit.snapshot()?.playing)arExhibit.pause();else arExhibit.play();};
ar$('exhibit-reset').onclick=()=>arExhibit.reset();
ar$('exhibit-seek').oninput=e=>arExhibit.seek(Number(e.target.value));
window.addEventListener('pagehide',()=>arExhibit.pause());
for(const b of ar$('pose-controls').querySelectorAll('button'))b.onclick=()=>{if(!REVIEW_POSES.includes(b.dataset.pose))return;arExhibit.seek(REVIEW_POSES.indexOf(b.dataset.pose)*2000);};ar$('gates').onchange=arControls;window.addEventListener('resize',arDraw);
ar$('feedback').onclick=()=>arDownload({...arReview,sessionPoseEvidence:Object.fromEntries(arPoseEvidence),exhibition:arExhibit.snapshot(),visualCapture:arCapture},arItem.key+'.feedback.json');
ar$('capture').onclick=()=>{
 if(!arCapture||!arItem)return;
 arExhibit.pause();
 const receipt=arCapture,views=receipt.layout.views;
 const cellW=Math.max(...views.map(v=>v.width)),cellH=Math.max(...views.map(v=>v.height));
 const c=document.createElement('canvas');c.width=cellW*2;c.height=(cellH+24)*2+48;
 const ctx=c.getContext('2d');ctx.fillStyle='#141a1e';ctx.fillRect(0,0,c.width,c.height);
 ctx.font='12px system-ui';ctx.fillStyle='#e3e9ec';ctx.fillText(receipt.hull+' / '+receipt.pose+' / '+receipt.schema,10,18);ctx.fillText('Fixed camera · '+(Object.values(receipt.renderers).every(x=>x==='webgl')?'WebGL':'fallback'),10,36);
 views.forEach((v,i)=>{const x=i%2*cellW,y=48+Math.floor(i/2)*(cellH+24);ctx.drawImage(ar$(v.id),x,y);ctx.fillStyle='#e3e9ec';ctx.fillText(v.id,x+8,y+cellH+16);});
 c.toBlob(blob=>{if(!blob){ar$('status').textContent='PNG 생성 실패';return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=receipt.registration+'-'+receipt.hull+'-'+receipt.pose+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');
};
function arDraft(decision){const reviewer=ar$('reviewer').value.trim(),notes=ar$('notes').value.trim();if(!reviewer||notes.length<8){ar$('status').textContent='검수자 이름과 8자 이상의 근거를 입력해';return;}arControls();if(decision==='approved'&&ar$('approve').disabled)return;arDownload({schema:'sky-art-review/1',key:arItem.key,nation_sha256:arItem.nation_sha256,plan_sha256:arReview.plan.sha256??null,decision,reviewer,notes,gates:arGates(),preview:arSeen.size===arItem.nation.hulls.length?'webgl':'unverified'},arItem.key+'.json');ar$('status').textContent='결정 초안 생성 · 운영자 커밋 필요';}
ar$('revise').onclick=()=>arDraft('needs-revision');ar$('approve').onclick=()=>arDraft('approved');
