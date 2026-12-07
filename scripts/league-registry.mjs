// Build-time public registry. Only declarative ZIPs are read; no archive is extracted or executed.
import {readdir,lstat,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {leagueReadZip} from '../spectator/league.mjs';
import {parseNation,validateNation} from '../sdk/validate.mjs';
import {checkSizeClass} from '../engine/battle.mjs';

export async function collectLeague(directory,{parse=parseNation,admit=n=>{validateNation(n);for(const h of n.hulls)checkSizeClass(h);}}={}){
  const entries=[],rejected=[],seen=new Set();
  let names;
  try{names=(await readdir(directory)).filter(n=>/\.zip$/i.test(n)).sort();}catch(e){if(e.code!=='ENOENT')throw e;names=[];}
  let total=0;
  for(const name of names){
    try{
      if(entries.length>=28)throw Error('public registry limit: 28 entries');
      const path=join(directory,name),info=await lstat(path);
      if(!info.isFile()||info.size>25000000||info.size<22)throw Error('not a regular ZIP or size invalid');
      const item=await leagueReadZip(new File([await readFile(path)],name),parse,admit);
      if(seen.has(item.key))throw Error('duplicate registration key');
      const size=Buffer.byteLength(JSON.stringify(item));
      if(total+size>64000000)throw Error('public registry data limit: 64 MB');
      total+=size;seen.add(item.key);entries.push({...item,source:'repository'});
    }catch(error){rejected.push({file:name,error:String(error.message).slice(0,500)});}
  }
  return {schema:'sky-registry/1',entries,rejected};
}
