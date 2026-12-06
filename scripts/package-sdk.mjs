import {mkdir,copyFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url));
const output=resolve(root,'dist/sdk');
const stage=await mkdtemp(join(tmpdir(),'sky-sdk-'));
const paths=['sdk/README.md','sdk/validate.mjs','sdk/visual.mjs','sdk/check.mjs','sdk/template.json','engine/arms.mjs','engine/catalog.mjs','engine/policy.mjs','engine/exhibition.mjs','constitution/RULES.md','AGENTS.md'];
try{
 for(const path of paths){const dest=join(stage,path);await mkdir(dirname(dest),{recursive:true});await copyFile(join(root,path),dest);}
 await writeFile(join(stage,'package.json'),JSON.stringify({name:"iron-sky-exhibition-sdk",version:"2.0.0",private:true,type:"module",description:"Data validation for the fictional airship league (designs, budgets, armament schema)",files:paths,scripts:{check:"node sdk/check.mjs"}},null,2));
 await mkdir(output,{recursive:true});
 execFileSync(process.platform==="win32"?"npm.cmd":"npm",["pack","--ignore-scripts","--pack-destination",output],{cwd:stage,stdio:"inherit",shell:process.platform==="win32"});
}finally{await rm(stage,{recursive:true,force:true});}
