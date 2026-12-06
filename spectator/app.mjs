import {simulate} from '../engine/referee.mjs';
import {sampleReplay} from '../engine/replay.mjs';
import {hullLedger} from '../engine/catalog.mjs';
import {parseNation,MAX_SUBMISSION_BYTES} from '../sdk/validate.mjs';
import {validateVisual,poseVisual} from '../sdk/visual.mjs';
import {drawVisual,canvasFit} from './render.mjs';
const $=id=>document.getElementById(id);
async function main(){
 const pair=typeof EMBEDDED!=='undefined'?EMBEDDED:await Promise.all(['arken','fronsen'].map(async id=>parseNation(await (await fetch('../nations/'+id+'/nation.json')).text())));
 let match,selected,position=0,playing=false,swap=false,last=performance.now();
 const findVisual=(id,hid)=>pair.find(n=>n.id===id).hulls.find(h=>h.id===hid).visual;
 const colors=['#91bad2','#e2b08d'];
 function catalog(){ $('models').replaceChildren(); for(const n of pair)for(const h of n.hulls){const b=document.createElement('button');b.textContent=n.name+' · '+h.name;b.onclick=()=>{selected=h;model();};$('models').append(b);}selected=pair[0].hulls[0];model();}
 function model(){const [ctx,w,h]=canvasFit($('model'));ctx.fillStyle='#27383e';ctx.fillRect(0,0,w,h);const v=selected.visual,ext=Math.max(1,...(v.rig?poseVisual(v,{phase:'course'}):v.parts).map(p=>p.vertices.reduce((m,q)=>Math.max(m,...q.map(Math.abs)),0)+(v.rig?0:Math.hypot(...p.pivot))));drawVisual(ctx,v,{phase:$('flaps').checked?'terminal':'course',docked:$('doors').checked},w/2,h/2,Math.min(w,h*1.65)/(ext*3),Number($('angle').value)*Math.PI/180);const stats=validateVisual(v);$('meshinfo').textContent=stats.parts+' parts / '+stats.vertices+' vertices / '+stats.triangles+' triangles · '+(v.rig?.joints.length??0)+' independent joints · bay '+hullLedger(selected).used.volume+'/'+hullLedger(selected).bayLimit+' · supplies '+hullLedger(selected).supplies;}
 function display(){const f=sampleReplay(match,position);const [c,w,h]=canvasFit($('scene'));const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#263c4c');g.addColorStop(.6,'#91a5a9');g.addColorStop(1,'#40535a');c.fillStyle=g;c.fillRect(0,0,w,h);for(const gate of [0,22,49,76,100]){const x=w*(.08+.84*gate/100);c.strokeStyle='#e7e8df65';c.beginPath();c.moveTo(x,h*.12);c.lineTo(x,h*.9);c.stroke();}for(const t of f.teams){for(const [j,u] of t.hulls.entries()){const v=findVisual(t.id,u.id),x=w*(.08+.84*(t.side?100-u.progress:u.progress)/100),y=h*(.30+t.side*.3+j*.11);c.globalAlpha=u.retired?.25:1;drawVisual(c,v,u,x,y,w*(u.role==='flagship'?.029:.018),t.side?Math.PI+.2:.2);c.globalAlpha=1;c.fillStyle=colors[pair.findIndex(n=>n.id===t.id)];c.font='12px system-ui';c.fillText(u.name,x-10,y+25);}}
 $('clock').textContent=Math.floor(f.t/60)+':'+String(Math.floor(f.t)%60).padStart(2,'0')+' / 35:00';$('seek').value=position;
 $('teams').textContent=f.teams.map(t=>{const n=pair.find(n=>n.id===t.id),u=t.hulls.find(h=>h.role==='flagship'),used=match.teams.find(x=>x.id===t.id).used;return n.name+' — '+n.motto+'\n'+n.history+'\n'+u.gate+'/3 gates · '+Math.round(u.progress)+'% · energy '+Math.round(u.energy)+' · condition '+Math.round(u.integrity)+'\n'+JSON.stringify(used)+'\n'+(()=>{const x=match.exhibitions.find(e=>e.id===t.id);return 'Civic exhibition · research '+x.industry+' industry\n'+x.assessments.map(a=>a.audience+': '+a.met.length+'/'+(a.met.length+a.unmet.length)+' ('+(a.met.join(', ')||'none')+')').join('\n');})()+'\n'+t.hulls.map(h=>h.name+' ['+h.action+'] · inspection '+h.inspection.stamp.status+': stock '+h.supplies+'/'+h.initialSupplies+' · used '+h.usedSupplies+' · service balance '+h.service).join('\n');}).join('\n\n');
 $('log').textContent=match.events.filter(e=>e.t<=f.t).slice(-12).map(e=>e.t+'s · '+e.team+' · '+e.event).join('\n');
 $('verdict').textContent=f.t>=match.verdict.t?JSON.stringify(match.verdict):'경기 진행 중';
 }
 function prepare(candidate=pair,nextSwap=swap){return simulate(candidate,{seed:Number($('seed').value),swap:nextSwap});}
 function commitMatch(next){match=next;position=0;playing=false;$('play').textContent='재생';$('seek').max=match.verdict.t;display();}
 function run(){commitMatch(prepare());$('status').textContent='';}
 $('run').onclick=()=>{try{run()}catch(e){$('status').textContent=e.message;}};$('swap').onclick=()=>{try{const next=prepare(pair,!swap);swap=!swap;commitMatch(next);$('status').textContent='';}catch(e){$('status').textContent=e.message;}};$('play').onclick=()=>{if(position>=match.verdict.t)position=0;playing=!playing;$('play').textContent=playing?'정지':'재생';};$('seek').oninput=()=>{position=Number($('seek').value);display();};for(const id of ['angle','flaps','doors'])$(id).oninput=model;
 $('submit').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>MAX_SUBMISSION_BYTES)throw Error('file too large');const n=parseNation(await file.text()),index=Number($('slot').value);if(n.id===pair[1-index].id)throw Error('duplicate nation ID');const candidate=pair.slice();candidate[index]=n;const next=prepare(candidate);pair[index]=n;catalog();commitMatch(next);$('status').textContent='Validated JSON: '+n.name;}catch(err){$('status').textContent=err.message;}finally{e.target.value='';}};
 $('export').onclick=()=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(match)],{type:'application/json'}));a.href=url;a.download='sky-replay.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 function loop(now){const dt=Math.min(.25,(now-last)/1000);last=now;if(playing){position=Math.min(match.verdict.t,position+dt*Number($('rate').value));if(position>=match.verdict.t){playing=false;$('play').textContent='재생';}display();}requestAnimationFrame(loop);}catalog();run();addEventListener('resize',()=>{display();model();});requestAnimationFrame(loop);
}
main().catch(e=>{$('status').textContent=e.message;});
