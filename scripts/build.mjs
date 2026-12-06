import {readFile,writeFile,mkdir} from 'node:fs/promises';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const paths=['engine/catalog.mjs','sdk/visual.mjs','engine/policy.mjs','engine/exhibition.mjs','sdk/validate.mjs','engine/inventory.mjs','engine/inspection.mjs','engine/encounter.mjs','engine/referee.mjs','engine/replay.mjs','spectator/atmosphere.mjs','spectator/environment.mjs','spectator/surface.mjs','spectator/render.mjs','spectator/app.mjs'];
const code=(await Promise.all(paths.map(read))).map(s=>s.replace(/^import .*;\s*$/gm,'').replace(/^export /gm,'')).join('\n');
const pair=await Promise.all(['arken','fronsen'].map(async n=>JSON.parse(await read('nations/'+n+'/nation.json'))));
const html=(await read('spectator/index.html')).replace('<script type="module" src="./app.mjs"></script>',()=>'<script>const EMBEDDED='+JSON.stringify(pair).replace(/</g,'\\u003c')+';\n'+code.replace(/<\/script/gi,'<\\/script')+'<\/script>');
await mkdir(new URL('../dist/',import.meta.url),{recursive:true});await writeFile(new URL('../dist/index.html',import.meta.url),html);
