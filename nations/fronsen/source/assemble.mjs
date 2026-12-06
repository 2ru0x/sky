#!/usr/bin/env node
// Rebuild nations/fronsen/nation.json from the generated GLBs and fleet.loadout.json.
//   python3 fwing.py flagship.slots.json flagship.glb && python3 fescort.py escort.glb && node assemble.mjs
// (python: numpy + scipy). Each hull goes through scripts/glb2nation.mjs; nothing is decimated.
import {readFileSync, writeFileSync} from 'node:fs';
import {parseGLB, convert} from '../../../scripts/glb2nation.mjs';
import {validateNation} from '../../../sdk/validate.mjs';
import {checkSizeClass, hitVolume, mountPoint} from '../../../engine/battle.mjs';
const here = p => new URL(p, import.meta.url);
const L = JSON.parse(readFileSync(process.env.LOADOUT ?? here('fleet.loadout.json'), 'utf8'));
const glbPath = p => process.env.GLBDIR ? process.env.GLBDIR + '/' + p : here(p);
const hullFrom = (spec, companions) => {
  const lo = {id: L.id, name: L.name, motto: L.motto, history: L.history, preference: L.preference, hull: spec.hull, weapons: spec.weapons, materials: spec.materials, extraHulls: companions};
  return convert(parseGLB(new Uint8Array(readFileSync(glbPath(spec.glb)))), lo).nation.hulls[0];
};
// convert() validates a whole nation, so each escort is converted alongside the flagship
const flag = hullFrom(L.flagship, []);
const escorts = L.escorts.map(e => hullFrom(e, [flag]));
const nation = {version: 2, id: L.id, name: L.name, motto: L.motto, history: L.history, preference: L.preference, hulls: [flag, ...escorts]};
const ledger = validateNation(nation);
// self-check: every gun position sits on the side of the wing its declared frame fires from
// (dorsal: above the centre plane, upright frame; ventral: below it, rolled 180 deg)
const slots = JSON.parse(readFileSync(process.env.SLOTS ?? here('flagship.slots.json'), 'utf8')).slots;
{ const h = flag, c = hitVolume(h).centre[2];
  for (const w of h.weapons) {
    const kind = slots[w.id && L.flagship.weapons.find(x => x.id === w.id).node.replace('Gun_', '')]?.kind, z = mountPoint(h, w)[2] - c;
    if (kind === 'dorsal' && !(w.frame.roll === 0 && z > 0)) throw Error(`dorsal mount ${w.id} not on top / not upright (z ${z.toFixed(1)}, roll ${w.frame.roll})`);
    if (kind === 'ventral' && !(w.frame.roll === 180 && z < 0)) throw Error(`ventral mount ${w.id} not underneath / not inverted (z ${z.toFixed(1)}, roll ${w.frame.roll})`);
  } }
const sizes = nation.hulls.map(h => h.id + " " + Math.round(checkSizeClass(h)) + " m");
writeFileSync(process.env.OUT ?? here('../nation.json'), JSON.stringify(nation));
console.log(JSON.stringify({ledger, sizes, parts: nation.hulls.map(h => h.visual.parts.length), triangles: nation.hulls.map(h => h.visual.parts.reduce((s, p) => s + p.triangles.length, 0))}));
