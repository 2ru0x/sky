import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {leagueZip} from './league-zip-fixture.mjs';
import {createServer} from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,sep,extname} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const fixture=JSON.parse(await readFile(resolve(root,'nations/arken/nation.json'),'utf8'));
const beforeEnv=execFileSync('git',['show','c4f1e98d13dc05a0d645b523621e9bd392f2ef3c:spectator/environment.mjs'],{encoding:'utf8',cwd:root});
const beforeSurface=execFileSync('git',['show','d9504b6422b80debd205e5dfa9e48e67b503399f:spectator/surface.mjs'],{encoding:'utf8',cwd:root});
const beforeRender=execFileSync('git',['show','d9504b6422b80debd205e5dfa9e48e67b503399f:spectator/render.mjs'],{encoding:'utf8',cwd:root}).replace("'./surface.mjs'","'./surface-before.mjs'");
const server=createServer(async(req,res)=>{
 try{
  if(req.url==='/spectator/environment-before.mjs'){res.setHeader('Content-Type','text/javascript');res.end(beforeEnv);return;}
  if(req.url==='/spectator/surface-before.mjs'||req.url==='/spectator/render-before.mjs'){res.setHeader('Content-Type','text/javascript');res.end(req.url.includes('surface-before')?beforeSurface:beforeRender);return;}
  const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!p.startsWith(root.endsWith(sep)?root:root+sep))throw Error('outside root');
  const data=await readFile(p);
  res.setHeader('Content-Type',({'.html':'text/html','.mjs':'text/javascript','.json':'application/json'})[extname(p)]??'application/octet-stream');
  res.end(data);
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 // Exercise host review with an abstract decorative assembly, not a participant model.
 {
  const reviewPage=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true}),reviewErrors=[];
  reviewPage.on('pageerror',e=>reviewErrors.push(e.message));
  const key='display-calibration',visual={displayName:'Display calibration',parts:[
   {id:'base',parent:null,pivot:[0,0,0],vertices:[[-2,-1,0],[2,-1,0],[0,1,0]],triangles:[[0,1,2]],material:'body'},
   {id:'panel',parent:'base',pivot:[0,0,1],vertices:[[0,0,0],[2,0,0],[0,0,2]],triangles:[[0,1,2]],material:'accent',binding:{channel:'decorative',axis:[0,1,0],range:[0,70]}}
  ]},data={entries:[{key,agent:{model:'fixture'},nation:{name:'Display calibration',hulls:[{id:'display',name:'Display',scale:1,visual}]}}],reviews:[{key,plan:{ok:false},inspection:{hulls:[{id:'display'}],issues:[]},status:{state:'unreviewed',reason:'fixture'}}],rejected:[]};
  const pageHtml=await readFile(resolve(root,'dist/review.html'),'utf8');
  assert.ok(pageHtml.includes('<script>const ART_REVIEW_DATA='));
  await reviewPage.route('**/dist/review.html',route=>route.fulfill({contentType:'text/html',body:pageHtml.replace(/<script>const ART_REVIEW_DATA=[^\n]*;\n/,()=>'<script>const ART_REVIEW_DATA='+JSON.stringify(data)+';\n')}));
  await reviewPage.goto('http://127.0.0.1:'+server.address().port+'/dist/review.html');
  await reviewPage.locator('#queue button').click();
  await reviewPage.waitForFunction(()=>document.querySelector('#iso').dataset.surfaceRenderer==='webgl');
  const rest=await reviewPage.locator('#iso').evaluate(c=>c.toDataURL());
  await reviewPage.locator('[data-pose="middle"]').click();
  await reviewPage.locator('[data-pose="full"]').click();
  assert.equal(await reviewPage.locator('[data-pose="full"]').getAttribute('aria-pressed'),'true');
  assert.ok((await reviewPage.locator('#pose-result').textContent()).includes('3/3'));
  assert.notEqual(await reviewPage.locator('#iso').evaluate(c=>c.toDataURL()),rest);
  await reviewPage.locator('[data-pose="rest"]').click();
  assert.equal(await reviewPage.locator('#iso').evaluate(c=>c.toDataURL()),rest);
  await reviewPage.locator('[data-event="full"]').click();
  assert.equal(await reviewPage.locator('#exhibit-seek').inputValue(),'4000');
  assert.equal(await reviewPage.locator('[data-pose="full"]').getAttribute('aria-pressed'),'true');
  await reviewPage.locator('#exhibit-play').click();
  await reviewPage.waitForFunction(()=>Number(document.querySelector('#exhibit-seek').value)>4100);
  await reviewPage.locator('#exhibit-reset').click();
  await reviewPage.waitForTimeout(150);
  assert.equal(await reviewPage.locator('#exhibit-seek').inputValue(),'0');
  assert.equal(await reviewPage.locator('#iso').evaluate(c=>c.toDataURL()),rest);
  assert.equal(await reviewPage.locator('[data-event="rest"]').getAttribute('aria-current'),'true');
  assert.equal(await reviewPage.locator('#approve').isDisabled(),true);
  const feedback=reviewPage.waitForEvent('download');await reviewPage.locator('#feedback').click();
  const receipt=JSON.parse(await readFile(await (await feedback).path(),'utf8'));
  assert.equal(receipt.sessionPoseEvidence.display.full.renderer,'webgl');assert.equal(receipt.exhibition.time,0);assert.equal(receipt.exhibition.event.owner.hull,'display');
  assert.equal(receipt.visualCapture.schema,'sky-visual-capture/1');
  assert.equal(receipt.visualCapture.pose,'rest');
  assert.equal(receipt.visualCapture.geometry.triangleVisitsPerDraw,8);
  assert.ok(receipt.visualCapture.timing.samples>=1);
  assert.ok(await reviewPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const reviewAudit=resolve(root,'dist/review-audit');await mkdir(reviewAudit,{recursive:true});
  for(const pose of ['rest','middle','full']){
   await reviewPage.locator('[data-pose="'+pose+'"]').click();
   const download=reviewPage.waitForEvent('download');await reviewPage.locator('#capture').click();
   const png=await readFile(await (await download).path());
   assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   await writeFile(resolve(reviewAudit,pose+'.png'),png);
  }
  const auditDownload=reviewPage.waitForEvent('download');await reviewPage.locator('#feedback').click();
  await writeFile(resolve(reviewAudit,'feedback.json'),await readFile(await (await auditDownload).path()));
  await reviewPage.screenshot({path:resolve(reviewAudit,'mobile.png'),fullPage:true});
  assert.deepEqual(reviewErrors,[]);await reviewPage.close();
 }

 for(const [name,url] of [['standalone',pathToFileURL(resolve(root,'dist/index.html')).href],['modules','http://127.0.0.1:'+server.address().port+'/spectator/index.html']]){
  const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(()=>document.querySelector('#models').children.length>0&&document.querySelector('#clock').textContent.includes('/ 35:00'));
  assert.equal(await page.locator('#status').textContent(),'');
  assert.equal(await page.locator('#model').getAttribute('data-surface-renderer'),'webgl');
  assert.equal(await page.locator('#scene').getAttribute('data-environment-renderer'),'webgl');
  assert.ok(await page.locator('#scene').evaluate(c=>c.width>0&&c.getContext('2d').getImageData(0,0,1,1).data[3]===255));
  await page.locator('#flaps').check();
  await page.locator('#doors').check();
  await page.locator('#angle').evaluate(el=>{el.value=90;el.dispatchEvent(new Event('input'));});
  await page.locator('#play').click();await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>0);await page.locator('#play').click();
  await page.locator('#seek').evaluate(el=>{el.value=el.max;el.dispatchEvent(new Event('input'));});
  assert.match(await page.locator('#verdict').textContent(),/"reason"/);
  assert.match(await page.locator('#leg').textContent(),/1\/2/);
  assert.match(await page.locator('#round-summary').textContent(),/경기 1.*(?:도착|중도 종료|동시 종료|시간 종료|문양 대결 판정)/);
  await page.locator('#swap').click();
  assert.match(await page.locator('#leg').textContent(),/2\/2/);
  await page.locator('#seek').evaluate(el=>{el.value=el.max;el.dispatchEvent(new Event('input'));});
  assert.match(await page.locator('#round-summary').textContent(),/1차전 완료/);
  const roundDownload=page.waitForEvent('download');await page.locator('#export-round').click();
  const roundRecord=JSON.parse(await readFile(await (await roundDownload).path(),'utf8'));
  assert.equal(roundRecord.format,'sky-round-v1');assert.equal(roundRecord.nations.length,2);assert.equal(roundRecord.round.legs.length,2);
  assert.equal(roundRecord.round.legs[0].swap,false);assert.equal(roundRecord.round.legs[1].swap,true);assert.equal(roundRecord.round.legs[0].seed,roundRecord.round.legs[1].seed);
  assert.equal(Object.values(roundRecord.round.wins).reduce((a,b)=>a+b,0)+roundRecord.round.draws,2);
  const download=page.waitForEvent('download');await page.locator('#export').click();
  const saved=await download;const replay=JSON.parse(await readFile(await saved.path(),'utf8'));assert.ok(replay.frames.length>1);assert.equal(replay.swap,true);
  const candidate={...fixture,id:'independent-fixture',name:'Independent fixture',hulls:fixture.hulls.filter(h=>h.role==='flagship')};
  const upload=async obj=>page.locator('#submit').setInputFiles({name:'nation.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
  await page.locator('#seed').fill('-1');await upload(candidate);
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('invalid match'));
  assert.ok(!(await page.locator('#models').textContent()).includes('Independent fixture'));
  await page.locator('#seed').fill('1729');await upload(candidate);
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Validated JSON'));
  assert.ok((await page.locator('#models').textContent()).includes('Independent fixture'));
  assert.match(await page.locator('#leg').textContent(),/1\/2/);assert.ok(!(await page.locator('#round-summary').textContent()).includes('1차전 완료'));
  await upload({...candidate,id:'arken'});await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('duplicate nation ID'));
  assert.ok((await page.locator('#models').textContent()).includes('Independent fixture'));
  if(name==='modules'){
   const fit=await page.evaluate(async visual=>{const {visualRadius}=await import('/spectator/render.mjs');const {poseVisual}=await import('/sdk/visual.mjs');const r=visualRadius(visual);return {radius:r,fit:[{phase:'course'},{phase:'terminal'},{docked:true}].every(state=>poseVisual(visual,state).every(part=>part.vertices.every(p=>Math.hypot(...p)<=r+1e-8)))};},fixture.hulls[0].visual);
   assert.ok(Number.isFinite(fit.radius)&&fit.radius>=1&&fit.fit);
   const envAudit=await page.evaluate(async()=>{
    const {drawEnvironment}=await import('/spectator/environment.mjs');const c=document.createElement('canvas');c.width=640;c.height=360;const ctx=c.getContext('2d');
    const get=(t,w)=>{drawEnvironment(ctx,640,360,t,w);return ctx.getImageData(0,0,640,360).data.slice();};
    const a=get(0,.2),b=get(24,.2),d=get(0,.2);let changedSky=0,changedSea=0,repeatDiff=0;
    for(let i=0;i<a.length;i+=4){if(a[i]!==d[i]||a[i+1]!==d[i+1]||a[i+2]!==d[i+2])repeatDiff++;if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>5){if(i/4/640<180)changedSky++;else if(i/4/640>260)changedSea++;}}
    const before=(await import('/spectator/environment-before.mjs')).drawEnvironment;
    const panel=document.createElement('canvas');panel.width=640;panel.height=720;const g=panel.getContext('2d');
    before(ctx,640,360,0,.2);g.drawImage(c,0,0);get(0,.2);g.drawImage(c,0,360);
    return {changedSky,changedSea,repeatDiff,renderer:c.dataset.environmentRenderer,photo:c.toDataURL('image/png').split(',')[1],comparison:panel.toDataURL('image/png').split(',')[1]};
   });
   assert.equal(envAudit.renderer,'webgl');assert.equal(envAudit.repeatDiff,0);assert.ok(envAudit.changedSky>100);assert.ok(envAudit.changedSea>100);
   await mkdir(resolve(root,'dist/environment-audit'),{recursive:true});
   await writeFile(resolve(root,'dist/environment-audit/seascape.png'),Buffer.from(envAudit.photo,'base64'));
   await writeFile(resolve(root,'dist/environment-audit/before-after.png'),Buffer.from(envAudit.comparison,'base64'));
   const lighting=await page.evaluate(async visual=>{
    const {drawVisual}=await import('/spectator/render.mjs');const c=document.createElement('canvas');c.width=640;c.height=360;const ctx=c.getContext('2d');
    const render=w=>{ctx.clearRect(0,0,640,360);drawVisual(ctx,visual,{phase:'course'},320,180,92,.4,.48,{weather:w});return ctx.getImageData(0,0,640,360).data.slice();};
    const a=render(0),b=render(1);let changed=0,mask=0;for(let i=0;i<a.length;i+=4){if((a[i+3]>127)!==(b[i+3]>127))mask++;if(a[i+3]>127&&Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>5)changed++;}return {changed,mask};
   },fixture.hulls[0].visual);assert.ok(lighting.changed>100);assert.equal(lighting.mask,0);
   await page.locator('#scene').screenshot({path:resolve(root,'dist/environment-audit/spectator.png')});
   console.log('environment audit '+JSON.stringify({changedSky:envAudit.changedSky,changedSea:envAudit.changedSea,repeatDiff:envAudit.repeatDiff}));
   const audit=await page.evaluate(async visual=>{
    const before=(await import('/spectator/render-before.mjs')).drawVisual,after=(await import('/spectator/render.mjs')).drawVisual;
    const results=[];
    for(const yaw of [.40,1.15]){
     const render=fn=>{const c=document.createElement('canvas');c.width=640;c.height=360;const ctx=c.getContext('2d');fn(ctx,visual,{phase:'course'},320,180,92,yaw,.48);if(c.dataset.surfaceRenderer!=='webgl')throw Error('audit did not use WebGL');return c;};
     const a=render(before),b=render(after),x=a.getContext('2d').getImageData(0,0,640,360).data,y=b.getContext('2d').getImageData(0,0,640,360).data;
     let coverage=0,maskDelta=0,delta=0,changed=0;
     for(let i=0;i<x.length;i+=4){const ma=x[i+3]>127,mb=y[i+3]>127;if(ma!==mb)maskDelta++;if(ma&&mb){coverage++;const d=(Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2]))/3;delta+=d;if(d>2)changed++;}}
     const panel=document.createElement('canvas');panel.width=640;panel.height=740;const g=panel.getContext('2d');g.fillStyle='#27383e';g.fillRect(0,0,640,740);g.drawImage(a,0,0);g.drawImage(b,0,370);g.fillStyle='#fff';g.font='14px sans-serif';g.fillText('T1 / before',12,20);g.fillText('T2 / after',12,390);
     results.push({yaw,coverage,maskDelta,meanRGBDelta:delta/coverage,changed,photo:panel.toDataURL('image/jpeg',.67).split(',')[1]});
    }return results;
   },fixture.hulls[0].visual);
   await mkdir(resolve(root,'dist/surface-audit'),{recursive:true});
   for(const {photo,...stats} of audit){assert.ok(stats.coverage>1000);assert.equal(stats.maskDelta,0);assert.ok(stats.changed>20);await writeFile(resolve(root,'dist/surface-audit/view-'+stats.yaw+'.jpg'),Buffer.from(photo,'base64'));console.log('surface audit '+JSON.stringify(stats));if(stats.yaw===.40)console.log('SURFACE_AUDIT_IMAGE '+photo);}
  }
  assert.deepEqual(errors,[]);await page.close();console.log(name+' Chromium smoke passed');
 }
 // SKY-BAT 3D spectator: loads the embedded fleets, runs the match, renders a mid-battle frame with no page errors.
 {
  const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/dist/battle.html?mode=legacy');
  await page.waitForFunction(()=>window.__battleReady===true,null,{timeout:180000});
  const info=await page.evaluate(()=>{document.getElementById('play').click();window.__setTime(95);const m=window.__match;return {frames:m.frames.length,shots:m.shots.length,verdict:m.verdict,counts:Object.values(m.units.reduce((c,u)=>(c[u.team]=(c[u.team]??0)+1,c),{})).sort((a,b)=>a-b)};});
  assert.ok(info.frames>60&&info.shots>0&&info.verdict);
  assert.deepEqual(info.counts,[6,9]);
  const toggle=page.locator('#ui-toggle');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  for(const selector of ['.top','.bottom','#labels','#feed']) assert.equal(await page.locator(selector).isVisible(),false);
  assert.equal(await page.locator('#gl').isVisible(),true);
  assert.equal(await toggle.isVisible(),true);
  await toggle.click();
  for(const selector of ['.top','.bottom','#labels','#feed']) assert.notEqual(await page.locator(selector).evaluate(el=>getComputedStyle(el).display),'none');
  await page.keyboard.press('h');
  assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  await page.keyboard.press('Escape');
  assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  // Scrub to a recorded visual event; compile and execute the new shaders at the event time.
  const fxTime=await page.evaluate(()=>{const m=window.__match;const e=m.events.find(x=>x.type==='destroyed');return e?Math.min(m.frames.at(-1).t,e.t+.4):null;});
  if(fxTime!==null){
    await page.evaluate(time=>window.__setTime(time),fxTime);
    await page.waitForFunction(time=>Math.abs((window.__vfxAudit?.time??-100)-time)<.05&&window.__vfxAudit.lights>0&&window.__vfxAudit.glow>0&&window.__vfxAudit.smoke>0,fxTime,{timeout:30000});
    const fxShot=await page.screenshot();assert.ok(fxShot.length>20000);
    await mkdir(resolve(root,'dist/battle-audit'),{recursive:true});await writeFile(resolve(root,'dist/battle-audit/vfx-mobile.png'),fxShot);
  }
  await page.waitForTimeout(1500);
  const shot=await page.screenshot();assert.ok(shot.length>20000);
  await mkdir(resolve(root,'dist/battle-audit'),{recursive:true});await writeFile(resolve(root,'dist/battle-audit/battle3d-mobile.png'),shot);
  // Third nation: verify the real renderer receives the selected manifest, not the built-in demo.
  const candidate=structuredClone(fixture);candidate.id='league-test';candidate.name='League <b>fixture</b>';candidate.hulls=candidate.hulls.filter(h=>h.role==='flagship');
  const meta={schema:'sky-exchange/1',challenge_id:'sky-open-001',profile:2,nation_id:candidate.id,agent:{provider:'test',model:'fixture-model',name:'test fixture'}};
  const entries=[['submission.json',JSON.stringify(meta)],['nation.json',JSON.stringify(candidate)]];
  const zip=leagueZip(entries);
  await page.locator('#league-open').click();
  const initialRegistryCount=await page.locator('#league-left option').count();
  await page.locator('#league-import').setInputFiles({name:'invalid.zip',mimeType:'application/zip',buffer:leagueZip([entries[0],['../nation.json',entries[1][1]]])});
  await page.waitForFunction(()=>document.querySelector('#league-status').dataset.error==='true');
  assert.equal(await page.locator('#league-left option').count(),initialRegistryCount);
  await page.locator('#league-import').setInputFiles({name:'entry.zip',mimeType:'application/zip',buffer:zip});
  await page.waitForFunction(()=>document.querySelector('#league-status').textContent.includes('entry.zip: 등록됨'),null,{timeout:60000});
  assert.equal(await page.locator('#league-left option').count(),initialRegistryCount+1);
  const key=await page.locator('#league-left').inputValue();assert.match(key,/^league-test--[a-f0-9]{64}$/);
  await page.locator('#league-right').selectOption(key);assert.equal(await page.locator('#league-start').isDisabled(),true);
  await page.locator('#league-right').selectOption('demo-fronsen');assert.equal(await page.locator('#league-start').isDisabled(),true);
  await page.locator('#league-right').selectOption('legacy-fronsen');assert.equal(await page.locator('#league-start').isDisabled(),false);
  assert.equal(await page.evaluate(()=>window.__match.units.some(u=>u.team==='league-test')),false);
  await page.locator('#league-start').click();
  await page.waitForFunction(()=>window.__battleReady&&window.__match.units.some(u=>u.team==='league-test'),null,{timeout:180000});
  const selected=await page.evaluate(()=>({teams:[...new Set(window.__match.units.map(u=>u.team))].sort(),count:window.__match.units.filter(u=>u.team==='league-test').length,markup:document.querySelector('#t0 h2')?.innerHTML}));
  assert.deepEqual(selected.teams,['fronsen','league-test']);assert.equal(selected.count,1);
  await page.waitForFunction(()=>document.querySelector('#t0 h2')?.textContent==='League <b>fixture</b>');
  assert.equal(await page.locator('#t0 h2 b').count(),0);
  await page.locator('#league-open').click();
  assert.equal(await page.locator('#league-left').inputValue(),key);
  await page.locator('#league-import').setInputFiles({name:'duplicate.zip',mimeType:'application/zip',buffer:zip});
  await page.waitForFunction(()=>document.querySelector('#league-status').textContent.includes('이미 등록된 제출'),null,{timeout:60000});
  assert.equal(await page.locator('#league-left option').count(),initialRegistryCount+1);
  const feedback=page.waitForEvent('download');await page.locator('#league-export').click();const saved=await feedback;
  const receipt=JSON.parse(await readFile(await saved.path(),'utf8'));assert.equal(receipt.schema,'sky-feedback/1');assert.equal(receipt.participants[0].agent.model,'fixture-model');assert.equal(receipt.participants[0].nation_id,'league-test');assert.ok(receipt.verdict);
  await page.locator('#league-close').click();
  await page.reload();
  await page.waitForFunction(()=>window.__battleReady===true,null,{timeout:180000});
  await page.locator('#league-open').click();
  assert.equal(await page.locator('#league-left option').count(),initialRegistryCount+1);
  assert.equal(await page.locator('#league-left option').evaluateAll((els,k)=>els.some(e=>e.value===k),key),true);
  await page.locator('#league-clear-local').click();
  await page.waitForFunction(()=>document.querySelector('#league-registry-note').textContent.includes('로컬 저장 삭제됨'));
  assert.deepEqual(errors,[]);await page.close();console.log('3D battle spectator, Open League ZIP selection and local reload passed');
  const missionPage=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true}),missionErrors=[];
  missionPage.on('pageerror',e=>missionErrors.push(e.message));
  await missionPage.goto('http://127.0.0.1:'+server.address().port+'/dist/battle.html');
  await missionPage.waitForFunction(()=>window.__battleReady===true,null,{timeout:180000});
  await missionPage.waitForFunction(()=>document.querySelectorAll('.mission-line').length===2);
  const missionInfo=await missionPage.evaluate(()=>{const m=window.__match;window.__setTime(m.verdict.t);return {ruleset:m.ruleset,motionModel:m.motionModel,stations:m.delivery.stations.length,reason:m.verdict.reason,states:m.frames.at(-1).delivery};});
  assert.ok(missionInfo.ruleset.startsWith('SKY-SERVICE 1.1'));assert.equal(missionInfo.motionModel,'sky-arcade-motion/1');assert.equal(missionInfo.stations,2);assert.ok(missionInfo.reason.startsWith('delivery '));assert.equal(missionInfo.states.length,2);assert.ok(missionInfo.states.every(m=>m.service.tasks.length===3&&m.service.tasks.every(t=>t.module)));
  assert.equal(await missionPage.locator('.service-tasks span').count(),6);
  await missionPage.waitForFunction(()=>document.querySelector('#verdict').textContent.length>0);
  await missionPage.waitForFunction(()=>window.__coastAudit?.meshes===2&&window.__coastAudit.triangles>10000);
  await missionPage.evaluate(()=>{window.__setTime(0);});
  await missionPage.waitForFunction(()=>document.querySelector('#feed').children.length===0);
  assert.ok(await missionPage.locator('.bottom').evaluate(el=>el.scrollWidth<=innerWidth+1));
  const sceneDownload=missionPage.waitForEvent('download');await missionPage.locator('#replay-capture').click();
  const scenePng=await readFile(await (await sceneDownload).path());
  assert.equal(scenePng.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  await writeFile(resolve(root,'dist/battle-audit/replay-capture.png'),scenePng);
  await missionPage.locator('#league-open').click();
  const sceneFeedback=missionPage.waitForEvent('download');await missionPage.locator('#league-export').click();
  const sceneReceipt=JSON.parse(await readFile(await (await sceneFeedback).path(),'utf8'));
  assert.equal(sceneReceipt.visualCapture.schema,'sky-replay-visual/1');
  assert.ok(sceneReceipt.visualCapture.timing.samples>0);assert.equal(sceneReceipt.visualCapture.motionModel,'sky-arcade-motion/1');
  assert.equal(sceneReceipt.visualCapture.missions.length,2);
  await missionPage.locator('#league-close').click();
  const stoppedTime=await missionPage.evaluate(()=>window.__match.events.find(e=>e.type==='delivery service module register offline')?.t);
  assert.ok(Number.isFinite(stoppedTime));
  await missionPage.evaluate(t=>window.__setTime(t),stoppedTime);
  await missionPage.waitForFunction(()=>document.querySelectorAll('.service-tasks [data-state="offline"]').length>0);
  assert.ok((await missionPage.locator('.mission-line').allTextContents()).some(t=>t.includes('모듈 복구 대기')));
  await missionPage.waitForFunction(()=>Number.isFinite(window.__poseAudit?.moduleIndicators));
  const missionShot=await missionPage.screenshot();await writeFile(resolve(root,'dist/battle-audit/delivery-mobile.png'),missionShot);
  assert.deepEqual(missionErrors,[]);await missionPage.close();console.log('Default delivery mission spectator regression passed');
 }
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
