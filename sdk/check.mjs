#!/usr/bin/env node
import {readFile,stat} from 'node:fs/promises';
import {parseNation,validateNation,MAX_SUBMISSION_BYTES} from './validate.mjs';
import {validateVisual} from './visual.mjs';
import {createHash} from 'node:crypto';
try{
 if(process.argv.length!==3)throw Error("usage: node sdk/check.mjs <nation.json>");
 const path=process.argv[2],info=await stat(path);
 if(!info.isFile()||info.size>MAX_SUBMISSION_BYTES)throw Error("invalid submission file size or type");
 const bytes=await readFile(path);
 if(bytes.length>MAX_SUBMISSION_BYTES)throw Error("submission too large");
 const text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);
 const nation=parseNation(text);
 console.log(JSON.stringify({valid:true,id:nation.id,sha256:createHash("sha256").update(bytes).digest("hex"),used:validateNation(nation),visuals:nation.hulls.map(h=>({id:h.id,...validateVisual(h.visual),joints:h.visual.rig?.joints.length??0}))},null,2));
}catch(error){console.error(JSON.stringify({valid:false,error:error.message}));process.exitCode=1;}
