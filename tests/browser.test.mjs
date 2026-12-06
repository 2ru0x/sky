import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,sep,extname} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const fixture=JSON.parse(await readFile(resolve(root,'nations/arken/nation.json'),'utf8'));
const server=createServer(async(req,res)=>{
 try{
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
 for(const [name,url] of [['standalone',pathToFileURL(resolve(root,'dist/index.html')).href],['modules','http://127.0.0.1:'+server.address().port+'/spectator/index.html']]){
  const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(()=>document.querySelector('#models').children.length>0&&document.querySelector('#clock').textContent.includes('/ 35:00'));
  assert.equal(await page.locator('#status').textContent(),'');
  assert.equal(await page.locator('#model').getAttribute('data-surface-renderer'),'webgl');
  assert.ok(await page.locator('#scene').evaluate(c=>c.width>0&&c.getContext('2d').getImageData(0,0,1,1).data[3]===255));
  await page.locator('#flaps').check();
  await page.locator('#doors').check();
  await page.locator('#angle').evaluate(el=>{el.value=90;el.dispatchEvent(new Event('input'));});
  await page.locator('#play').click();await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>0);await page.locator('#play').click();
  await page.locator('#seek').evaluate(el=>{el.value=el.max;el.dispatchEvent(new Event('input'));});
  assert.match(await page.locator('#verdict').textContent(),/"reason"/);
  await page.locator('#swap').click();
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
  await upload({...candidate,id:'arken'});await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('duplicate nation ID'));
  assert.ok((await page.locator('#models').textContent()).includes('Independent fixture'));
  assert.deepEqual(errors,[]);await page.close();console.log(name+' Chromium smoke passed');
 }
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
