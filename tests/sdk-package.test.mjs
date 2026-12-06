import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
const root=resolve(new URL('../',import.meta.url).pathname);
const archive=join(root,'dist/sdk/iron-sky-exhibition-sdk-2.0.0.tgz');
const dir=await mkdtemp(join(tmpdir(),'sky-package-test-'));
try{
 const entries=execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).trim().split('\n').sort();
 const expected=['AGENTS.md','constitution/RULES.md','engine/arms.mjs','engine/catalog.mjs','engine/exhibition.mjs','engine/policy.mjs','package.json','sdk/README.md','sdk/check.mjs','sdk/template.json','sdk/validate.mjs','sdk/visual.mjs'].map(p=>'package/'+p).sort();
 assert.deepEqual(entries,expected);
 execFileSync('tar',['-xzf',archive,'-C',dir]);
 const pkg=join(dir,'package'),sample=join(pkg,'sdk/template.json');
 const run=p=>spawnSync(process.execPath,[join(pkg,'sdk/check.mjs'),p],{encoding:'utf8',cwd:dir});
 const ok=run(sample);assert.equal(ok.status,0,ok.stderr);const report=JSON.parse(ok.stdout);assert.equal(report.valid,true);assert.match(report.sha256,/^[a-f0-9]{64}$/);
 const invalid=join(dir,'invalid.json'),data=JSON.parse(await readFile(sample,'utf8'));data.script='not allowed';await writeFile(invalid,JSON.stringify(data));
 const bad=run(invalid);assert.equal(bad.status,1);assert.equal(JSON.parse(bad.stderr).valid,false);
 await writeFile(invalid,Buffer.from([0xff,0xfe]));assert.equal(run(invalid).status,1);
 await writeFile(invalid,'가'.repeat(8000001));assert.equal(run(invalid).status,1);
 assert.equal(run(join(dir,'absent.json')).status,1);
 console.log('isolated SDK archive: allowlist, valid template, invalid fields, UTF-8, byte limit and missing file passed');
}finally{await rm(dir,{recursive:true,force:true});}
