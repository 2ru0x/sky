import {simulateRound} from '../engine/referee.mjs';
import {sampleReplay} from '../engine/replay.mjs';
import {hullLedger} from '../engine/catalog.mjs';
import {parseNation,MAX_SUBMISSION_BYTES} from '../sdk/validate.mjs';
import {validateVisual} from '../sdk/visual.mjs';
import {drawVisual,canvasFit,visualRadius} from './render.mjs';
import {drawEnvironment} from './environment.mjs';
const $=id=>document.getElementById(id);
async function main(){
 const pair=typeof EMBEDDED!=='undefined'?EMBEDDED:await Promise.all(['arken','fronsen'].map(async id=>parseNation(await (await fetch('../nations/'+id+'/nation.json')).text())));
 let round,match,selected,legIndex=0,seen=[false,false],position=0,playing=false,last=performance.now(),importToken=0;
 const findVisual=(id,hid)=>pair.find(n=>n.id===id).hulls.find(h=>h.id===hid).visual;
 const colors=['#91bad2','#e2b08d'];
 function catalog(){ $('models').replaceChildren(); for(const n of pair)for(const h of n.hulls){const b=document.createElement('button');b.textContent=n.name+' · '+h.name;b.onclick=()=>{selected=h;model();};$('models').append(b);}selected=pair[0].hulls[0];model();}
 function model(){const [ctx,w,h]=canvasFit($('model'));ctx.fillStyle='#27383e';ctx.fillRect(0,0,w,h);const v=selected.visual,ext=visualRadius(v);drawVisual(ctx,v,{phase:$('flaps').checked?'terminal':'course',docked:$('doors').checked},w/2,h/2,Math.min(w,h)*.44/ext,Number($('angle').value)*Math.PI/180);const stats=validateVisual(v);$('meshinfo').textContent=stats.parts+' parts / '+stats.vertices+' vertices / '+stats.triangles+' triangles · '+(v.rig?.joints.length??0)+' independent joints · bay '+hullLedger(selected).used.volume+'/'+hullLedger(selected).bayLimit+' · supplies '+hullLedger(selected).supplies;}
 function display(){const f=sampleReplay(match,position);const [c,w,h]=canvasFit($('scene'));drawEnvironment(c,w,h,f.t,f.weather);for(const gate of [0,22,49,76,100]){const x=w*(.08+.84*gate/100);c.strokeStyle='#e7e8df65';c.beginPath();c.moveTo(x,h*.12);c.lineTo(x,h*.9);c.stroke();}for(const t of f.teams){for(const [j,u] of t.hulls.entries()){const v=findVisual(t.id,u.id),x=w*(.08+.84*(t.side?100-u.progress:u.progress)/100),y=h*(.15+t.side*.44+.34*(j+.5)/t.hulls.length),radius=Math.min(w*(u.role==='flagship'?.069:.043),h*.15,h*.16/t.hulls.length);c.globalAlpha=u.retired?.25:1;drawVisual(c,v,u,x,y,radius/visualRadius(v),t.side?Math.PI+.2:.2,.48,{weather:f.weather,veil:.09});c.globalAlpha=1;c.fillStyle=colors[pair.findIndex(n=>n.id===t.id)];c.font='12px system-ui';c.fillText(u.name,x-10,y+25);}}
 const panel=$('encounter');panel.replaceChildren();if(f.encounter){const e=f.encounter,label=document.createElement('strong');label.textContent='자동 가상 대결 · '+({waiting:'대기',active:'진행',finished:'종료'}[e.phase])+' '+e.round+'/6';panel.append(label);for(const team of f.teams){const score=document.createElement('span');score.style.color=colors[pair.findIndex(n=>n.id===team.id)];score.textContent=pair.find(n=>n.id===team.id).name+' '+e.meters[team.id]+'/6 · '+e.points[team.id]+'점'+(e.last?' · '+e.last.choices[team.id]:'');panel.append(score);}if(e.phase==='finished'){const result=document.createElement('span');result.textContent=e.winner?'대결 결과: '+pair.find(n=>n.id===e.winner).name:'대결 종료';panel.append(result);}}
 $('clock').textContent=Math.floor(f.t/60)+':'+String(Math.floor(f.t)%60).padStart(2,'0')+' / 35:00';$('seek').value=position;
 $('teams').textContent=f.teams.map(t=>{const n=pair.find(n=>n.id===t.id),u=t.hulls.find(h=>h.role==='flagship'),used=match.teams.find(x=>x.id===t.id).used;return n.name+' — '+n.motto+'\n'+n.history+'\n'+u.gate+'/3 gates · '+Math.round(u.progress)+'% · pace '+u.speed.toFixed(2) · energy '+Math.round(u.energy)+' · condition '+Math.round(u.integrity)+'\n'+JSON.stringify(used)+'\n'+(()=>{const x=match.exhibitions.find(e=>e.id===t.id);return 'Civic exhibition · research '+x.industry+' industry\n'+x.assessments.map(a=>a.audience+': '+a.met.length+'/'+(a.met.length+a.unmet.length)+' ('+(a.met.join(', ')||'none')+')').join('\n');})()+'\n'+t.hulls.map(h=>h.name+' ['+h.action+'] · inspection '+h.inspection.stamp.status+': stock '+h.supplies+'/'+h.initialSupplies+' · used '+h.usedSupplies+' · service balance '+h.service).join('\n');}).join('\n\n');
 $('log').textContent=match.events.filter(e=>e.t<=f.t).slice(-12).map(e=>e.t+'s · '+e.team+' · '+e.event).join('\n');
 $('verdict').textContent=f.t>=match.verdict.t?JSON.stringify(match.verdict):'경기 진행 중';
 if(f.t>=match.verdict.t){seen[legIndex]=true;playing=false;}
 updateRoundUI();
 }
 function updateRoundUI(){
  const terminal=position>=match.verdict.t;
  $('play').textContent=playing?'정지':terminal&&!seen[1-legIndex]?'다음 경기 재생':'재생';
  $('leg').textContent=(legIndex+1)+'/2 · '+(match.swap?'진영 교환':'기본 진영');
  const label=id=>id===null?'무승부':pair.find(n=>n.id===id)?.name??id;
  const reasons={docking:'도착',retirement:'중도 종료',simultaneous:'동시 종료',timeout:'시간 종료','encounter tiebreak':'문양 대결 판정'};
  const lines=round.legs.map((leg,i)=>'경기 '+(i+1)+' ('+(leg.swap?'교환':'기본')+') · '+(seen[i]?label(leg.verdict.winner)+' · '+(reasons[leg.verdict.reason]??leg.verdict.reason)+' · '+leg.verdict.t+'초':i===legIndex?'관전 중':'관전 대기'));
  if(seen.every(Boolean))lines.push('1차전 완료 · '+pair.map(n=>n.name+' '+round.wins[n.id]+'승').join(' / ')+' · 무승부 '+round.draws);
  const summary=lines.join('\n');if($('round-summary').textContent!==summary)$('round-summary').textContent=summary;
 }
 function prepare(candidate=pair){const raw=$('seed').value;if(raw.trim()==='')throw Error('invalid match');return simulateRound(candidate,{seed:Number(raw),pacedMotion:new URLSearchParams(location.search).get('pace')!=='legacy'});}
 function selectLeg(index){legIndex=index;match=round.legs[index];position=0;playing=false;$('seek').max=match.verdict.t;display();}
 function commitRound(next){round=next;seen=[false,false];selectLeg(0);}
 function run(){commitRound(prepare());$('status').textContent='';}
 $('run').onclick=()=>{try{run()}catch(e){$('status').textContent=e.message;}};
 $('swap').onclick=()=>{selectLeg(1-legIndex);$('status').textContent='';};
 $('play').onclick=()=>{if(position>=match.verdict.t){if(!seen[1-legIndex])selectLeg(1-legIndex);else position=0;}playing=!playing;updateRoundUI();};
 $('seek').oninput=()=>{position=Number($('seek').value);display();};for(const id of ['angle','flaps','doors'])$(id).oninput=model;
 $('submit').onchange=async e=>{const token=++importToken,index=Number($('slot').value);try{const file=e.target.files[0];if(!file)return;if(file.size>MAX_SUBMISSION_BYTES)throw Error('file too large');const n=parseNation(await file.text());if(token!==importToken)return;if(n.id===pair[1-index].id)throw Error('duplicate nation ID');const candidate=pair.slice();candidate[index]=n;const next=prepare(candidate);pair[index]=n;catalog();commitRound(next);$('status').textContent='Validated JSON: '+n.name;}catch(err){if(token===importToken)$('status').textContent=err.message;}finally{if(token===importToken)e.target.value='';}};
 function downloadRecord(data,name){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 $('export').onclick=()=>downloadRecord(match,'sky-replay.json');
 $('export-round').onclick=()=>downloadRecord({format:'sky-round-v1',nations:pair,round},'sky-first-round.json');
 function loop(now){const dt=Math.min(.25,(now-last)/1000);last=now;if(playing){position=Math.min(match.verdict.t,position+dt*Number($('rate').value));display();}requestAnimationFrame(loop);}catalog();run();addEventListener('resize',()=>{display();model();});requestAnimationFrame(loop);
}
main().catch(e=>{$('status').textContent=e.message;});
