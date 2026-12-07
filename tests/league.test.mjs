import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,writeFile,rm,symlink} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {collectLeague} from '../scripts/league-registry.mjs';
import {leagueReadZip,leaguePair} from '../spectator/league.mjs';
import {leagueZip} from './league-zip-fixture.mjs';
const meta={schema:'sky-exchange/1',challenge_id:'sky-open-001',profile:2,nation_id:'test-nation',agent:{provider:'test',model:'fixture',name:'test'}};
const nation={id:'test-nation',name:'Test nation',version:2,hulls:[{id:'test-hull',name:'Test hull',role:'flagship'}]};
const a=JSON.stringify(meta),b=JSON.stringify(nation);
const make=(x=a,y=b,name='nation.json')=>leagueZip([['submission.json',x],[name,y]]);
const parse=bytes=>leagueReadZip(new File([bytes],'test.zip'),JSON.parse,n=>{if(!n.hulls?.length)throw Error('test admission rejected');});
const good=await parse(make());assert.equal(good.key,nation.id+'--'+createHash('sha256').update(a).update(Buffer.from([0])).update(b).digest('hex'));
for(const bytes of [make(a,b,'../nation.json'),make(a.slice(0,-1)+',"profile":2}'),make(JSON.stringify({...meta,profile:3})),make(JSON.stringify({...meta,agent:{...meta.agent,unexpected:true}})),make(a,Buffer.from([255])),make(a,JSON.stringify({...nation,hulls:[]})),leagueZip([['submission.json',a],['submission.json',a]])])await assert.rejects(parse(bytes));
const corrupt=make();const cd=corrupt.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));corrupt[cd+16]^=1;await assert.rejects(parse(corrupt));
const other={...good,nation:{...good.nation,id:'other'}};
assert.deepEqual(leaguePair(good,other),[good,other]);assert.throws(()=>leaguePair(good,good));assert.throws(()=>leaguePair(good,{...other,profile:3}));assert.throws(()=>leaguePair(good,{...other,challenge:'different'}));
console.log('Open League ZIP and pairing regression passed (mock admission; full SDK integration covered by browser test)');

const dir=await mkdtemp(join(tmpdir(),'sky-registry-'));
try{
 const admission={parse:JSON.parse,admit:n=>{if(!n.hulls?.length)throw Error('test admission rejected');}};
 await writeFile(join(dir,'01-good.zip'),make());
 await writeFile(join(dir,'02-duplicate.zip'),make());
 await writeFile(join(dir,'03-invalid.zip'),make(a,b,'../nation.json'));
 await writeFile(join(dir,'README.md'),'ignored');
 await symlink(join(dir,'01-good.zip'),join(dir,'04-link.zip'));
 const result=await collectLeague(dir,admission);
 assert.equal(result.entries.length,1);assert.equal(result.entries[0].source,'repository');assert.equal(result.entries[0].key,good.key);
 assert.deepEqual(result.rejected.map(x=>x.file),['02-duplicate.zip','03-invalid.zip','04-link.zip']);
 assert.deepEqual(await collectLeague(dir,admission),result);
 assert.deepEqual(await collectLeague(join(dir,'absent'),admission),{schema:'sky-registry/1',entries:[],rejected:[]});
 console.log('Public registry: deterministic scan, duplicate, invalid and symlink rejection passed');
}finally{await rm(dir,{recursive:true,force:true});}
