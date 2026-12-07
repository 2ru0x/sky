import {readFile,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {inspectArt,verifyArtPlan,artReviewStatus} from '../sdk/art-review.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
async function readSidecar(path,limit){
 try{const s=await lstat(path);if(!s.isFile()||s.size>limit)throw Error('invalid sidecar');return await readFile(path);}
 catch(e){if(e.code==='ENOENT')return null;throw e;}
}
export async function collectArtReviews(registry,root){
 const reviews=[];
 for(const item of registry.entries){
  if(!/^[a-z][a-z0-9-]{0,47}--[a-f0-9]{64}$/.test(item.key))throw Error('invalid registry key');
  let inspection,plan={ok:false,reason:'scale evidence absent'},record=null;
  try{inspection=inspectArt(item.nation);}catch(e){inspection={hulls:[],issues:[{code:'inspection',detail:e.message}]};}
  try{
   const raw=await readSidecar(join(root,'plans',item.key+'.json'),256000);
   const lock=await readSidecar(join(root,'plans',item.key+'.lock.json'),4096);
   if(raw&&lock){const sha256=digest(raw),l=JSON.parse(lock);if(l.schema!=='sky-scale-lock/1'||l.sha256!==sha256)throw Error('plan lock mismatch');plan={ok:true,sha256,...verifyArtPlan(JSON.parse(raw),item.nation)};}
  }catch(e){plan={ok:false,reason:e.message};}
  let decisionError;
  try{const raw=await readSidecar(join(root,'reviews',item.key+'.json'),16000);if(raw)record=JSON.parse(raw);}catch(e){decisionError=e.message;}
  const status=artReviewStatus(item,inspection,plan,record);
  reviews.push({key:item.key,nation_sha256:item.nation_sha256,name:item.nation.name,agent:item.agent,inspection,plan,status:decisionError&&status.state==='unreviewed'?{state:'unreviewed',reason:decisionError}:status});
 }
 return {schema:'sky-art-registry/1',reviews,rejected:registry.rejected};
}
