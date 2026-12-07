import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {collectLeague} from './league-registry.mjs';
import {parseNation,validateNation} from '../sdk/validate.mjs';
import {checkSizeClass} from '../engine/battle.mjs';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const paths=['engine/arms.mjs','engine/catalog.mjs','sdk/visual.mjs','engine/policy.mjs','engine/exhibition.mjs','sdk/validate.mjs','engine/inventory.mjs','engine/inspection.mjs','engine/encounter.mjs','engine/referee.mjs','engine/replay.mjs','spectator/atmosphere.mjs','spectator/environment.mjs','spectator/surface.mjs','spectator/render.mjs','spectator/app.mjs'];
const code=(await Promise.all(paths.map(read))).map(s=>s.replace(/^import .*;\s*$/gm,'').replace(/^export /gm,'')).join('\n');
const pair=await Promise.all(['arken','fronsen'].map(async n=>JSON.parse(await read('nations/'+n+'/nation.json'))));
const html=(await read('spectator/index.html')).replace('<script type="module" src="./app.mjs"></script>',()=>'<script>const EMBEDDED='+JSON.stringify(pair).replace(/</g,'\\u003c')+';\n'+code.replace(/<\/script/gi,'<\\/script')+'<\/script>');
await mkdir(new URL('../dist/',import.meta.url),{recursive:true});await writeFile(new URL('../dist/index.html',import.meta.url),html);
// SKY-BAT: standalone battle spectator (same concatenation contract as the race spectator).
const battlePaths=['engine/arms.mjs','engine/catalog.mjs','sdk/visual.mjs','engine/policy.mjs','engine/exhibition.mjs','sdk/validate.mjs','engine/delivery.mjs','engine/battle.mjs','spectator/atmosphere.mjs','spectator/surface.mjs','spectator/render.mjs','spectator/effects.mjs','spectator/roster.mjs','spectator/battle.mjs'];
const battleCode=(await Promise.all(battlePaths.map(read))).map(s=>s.replace(/^import .*;\s*$/gm,'').replace(/^export /gm,'')).join('\n');
const battlePage=p=>read('spectator/battle.html').then(h=>h.replace('<script type="module" src="./battle.mjs"></script>',()=>'<script>const EMBEDDED='+JSON.stringify(p).replace(/</g,'\\u003c')+';\n'+battleCode.replace(/<\/script/gi,'<\\/script')+'<\/script>'));
await writeFile(new URL('../dist/battle-lite.html',import.meta.url),await battlePage(pair));
// SKY-BAT 3D spectator (WebGL, replay-driven): the default match view.
const leagueRegistry=await collectLeague(fileURLToPath(new URL('../submissions/inbox/',import.meta.url)),{parse:parseNation,admit:n=>{validateNation(n);for(const h of n.hulls)checkSizeClass(h);}});
await writeFile(new URL('../dist/league-registry.json',import.meta.url),JSON.stringify(leagueRegistry));
console.log('Open League registry: '+leagueRegistry.entries.length+' accepted, '+leagueRegistry.rejected.length+' rejected');
for(const item of leagueRegistry.rejected) console.warn(JSON.stringify(item));
const b3Paths=['engine/arms.mjs','engine/catalog.mjs','sdk/visual.mjs','engine/policy.mjs','engine/exhibition.mjs','sdk/validate.mjs','engine/delivery.mjs','engine/battle.mjs','spectator/atmosphere.mjs','spectator/surface.mjs','spectator/effects.mjs','spectator/roster.mjs','spectator/league.mjs','spectator/coast.mjs','spectator/battle3d.mjs'];
const b3Code=(await Promise.all(b3Paths.map(read))).map(s=>s.replace(/^import .*;\s*$/gm,'').replace(/^export /gm,'')).join('\n');
await writeFile(new URL('../dist/battle.html',import.meta.url),(await read('spectator/battle3d.html')).replace('<script type="module" src="./battle3d.mjs"></script>',()=>'<script>const EMBEDDED='+JSON.stringify(pair).replace(/</g,'\\u003c')+';\nconst LEAGUE_REGISTRY='+JSON.stringify(leagueRegistry).replace(/</g,'\\u003c')+';\n'+b3Code.replace(/<\/script/gi,'<\\/script')+'<\/script>'));
