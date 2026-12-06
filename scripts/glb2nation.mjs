#!/usr/bin/env node
// GLB -> nation.json converter (SDK v2 + SKY-BAT armament schema).
// usage: node scripts/glb2nation.mjs model.glb loadout.json out.json
// - Bakes the rest pose. glTF is Y-up; output is the league frame (X bow, Y port, Z up), forward "+x".
// - Turret nodes named in the loadout become rig joints (yaw joint + pitch joint, "aim" motions) and weapons
//   mounted on the pitch joint, with arcs/frames taken from the node's extras.turret and base orientation.
// - Everything else is merged per material into static parts. Vertices are welded per part.
// - Never decimates: exceeding renderer admission limits is an error with the measured counts.
import {readFile, writeFile} from 'node:fs/promises';
import {validateNation} from '../sdk/validate.mjs';
import {validateVisual, LIMITS} from '../sdk/visual.mjs';

// GLB material name -> league material slot (sdk/visual.mjs MATERIALS). Unknown names fall back to "body".
const DEFAULT_MATERIALS = {paint_hi: "trim", paint_lo: "dark", paint_mid: "body", steel: "dark", corrugated: "trim", glass: "glass", canvas: "fabric", soot: "dark", brass: "accent", paint_red: "accent"};

export function parseGLB(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint32(0, true) !== 0x46546C67) throw Error("not a GLB file");
  let off = 12, json = null, bin = null;
  while (off < buf.byteLength) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true), body = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(body)); else if (type === 0x004E4942) bin = body;
    off += 8 + len;
  }
  if (!json || !bin) throw Error("GLB missing JSON or BIN chunk");
  return {json, bin};
}
function accessor({json, bin}, i) {
  const a = json.accessors[i], bv = json.bufferViews[a.bufferView], comps = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4}[a.type];
  const T = {5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array}[a.componentType];
  if (!T || a.sparse) throw Error("unsupported accessor");
  const start = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = bv.byteStride ?? comps * T.BYTES_PER_ELEMENT, out = [];
  const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const get = {5126: o => view.getFloat32(o, true), 5125: o => view.getUint32(o, true), 5123: o => view.getUint16(o, true), 5121: o => view.getUint8(o)}[a.componentType];
  for (let k = 0; k < a.count; k++) { const row = []; for (let c = 0; c < comps; c++) row.push(get(start + k * stride + c * T.BYTES_PER_ELEMENT)); out.push(comps === 1 ? row[0] : row); }
  return out;
}
// 4x4 column-major helpers
const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mmul(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; }
function trs(n) {
  if (n.matrix) return n.matrix.slice();
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [sx, sy, sz] = n.scale ?? [1, 1, 1], t = n.translation ?? [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0, 2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, t[0], t[1], t[2], 1];
}
const apply = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
const rot = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]];
const toLeague = v => [v[2], v[0], v[1]];                        // glTF (x,y,z) -> league (z,x,y); a cyclic permutation keeps handedness
const invRT = m => { const R = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]], t = [m[12], m[13], m[14]];   // rigid inverse
  const Rt = [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]], ti = [-(Rt[0] * t[0] + Rt[3] * t[1] + Rt[6] * t[2]), -(Rt[1] * t[0] + Rt[4] * t[1] + Rt[7] * t[2]), -(Rt[2] * t[0] + Rt[5] * t[1] + Rt[8] * t[2])];
  return [Rt[0], Rt[1], Rt[2], 0, Rt[3], Rt[4], Rt[5], 0, Rt[6], Rt[7], Rt[8], 0, ti[0], ti[1], ti[2], 1]; };
// league-frame matrix of a glTF world matrix: C * M * C^T
function leagueMatrix(m) {
  const col = i => toLeague([m[i * 4], m[i * 4 + 1], m[i * 4 + 2]]);
  const [cx, cy, cz] = [col(0), col(1), col(2)], t = toLeague([m[12], m[13], m[14]]);
  // league basis e_x = glTF z, e_y = glTF x, e_z = glTF y
  const X = cz, Y = cx, Z = cy;
  return [X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, Z[0], Z[1], Z[2], 0, t[0], t[1], t[2], 1];
}
function axisAngle(m) {  // rotation part -> [axis, degrees]
  const tr = m[0] + m[5] + m[10], ang = Math.acos(Math.max(-1, Math.min(1, (tr - 1) / 2)));
  if (ang < 1e-6) return null;
  let ax;
  if (Math.abs(ang - Math.PI) < 1e-4) { const xx = Math.sqrt(Math.max(0, (m[0] + 1) / 2)), yy = Math.sqrt(Math.max(0, (m[5] + 1) / 2)), zz = Math.sqrt(Math.max(0, (m[10] + 1) / 2)); ax = [xx, m[4] >= 0 ? yy : -yy, m[8] >= 0 ? zz : -zz]; if (xx < 1e-6) ax = [0, yy, m[9] >= 0 ? zz : -zz]; }
  else ax = [m[6] - m[9], m[8] - m[2], m[1] - m[4]];
  const l = Math.hypot(...ax); return [ax.map(x => Math.round(x / l * 1e6) / 1e6), ang * 180 / Math.PI];
}
const fix = v => v.map(x => Math.round(x * 1000) / 1000);

export function convert(glb, loadout) {
  const {json} = glb, mats = {...DEFAULT_MATERIALS, ...(loadout.materials ?? {})};
  const nodes = json.nodes, parent = new Array(nodes.length).fill(-1), world = new Array(nodes.length);
  nodes.forEach((n, i) => (n.children ?? []).forEach(c => { parent[c] = i; }));
  const visit = (i, pm) => { world[i] = mmul(pm, trs(nodes[i])); (nodes[i].children ?? []).forEach(c => visit(c, world[i])); };
  json.scenes[json.scene ?? 0].nodes.forEach(r => visit(r, I()));
  const byName = new Map(nodes.map((n, i) => [n.name, i]));
  const L = world.map(leagueMatrix);
  // turret joints from loadout
  const joints = [], weapons = [], owner = new Map();   // node index -> joint id
  const fixedOwner = new Map(), fixedWeapons = [];   // node index -> weapon id, for guns fixed to the airframe (aimed by manoeuvre)
  for (const wl of loadout.weapons ?? []) {
    const bi = byName.get(wl.node); if (bi === undefined) throw Error("loadout node not found: " + wl.node);
    if (wl.fixed) {
      if (!wl.arc) throw Error("fixed weapon needs an arc: " + wl.id);
      const mark = i => { fixedOwner.set(i, wl.id); (nodes[i].children ?? []).forEach(mark); }; mark(bi);
      const Lb = L[bi], f = rot(Lb, [1, 0, 0]), up = rot(Lb, [0, 0, 1]);
      fixedWeapons.push({wl, frame: {yaw: Math.round(Math.atan2(f[1], f[0]) * 180 / Math.PI * 1000) / 1000, roll: up[2] < 0 ? 180 : 0}});
      continue;
    }
    const ex = nodes[bi].extras?.turret; if (!ex) throw Error("node has no extras.turret: " + wl.node);
    const yi = byName.get(ex.yawNode), pi = byName.get(ex.pitchNode); if (yi === undefined || pi === undefined) throw Error("turret yaw/pitch nodes missing: " + wl.node);
    const yawId = wl.id + "-yaw", pitchId = wl.id + "-pitch";
    const Ly = L[yi], Lp = L[pi], aY = axisAngle(Ly), relP = mmul(invRT(Ly), Lp), aP = axisAngle(relP);
    const yawArc = ex.yaw.map(x => Math.max(-180, Math.min(180, x))), pitchArc = ex.pitch.map(x => Math.max(-90, Math.min(90, x)));
    joints.push({id: yawId, parent: null, pivot: fix([Ly[12], Ly[13], Ly[14]]), motions: [{type: "rotate", channel: "aim", axis: [0, 0, 1], range: yawArc}, ...(aY ? [{type: "rotate", channel: "decorative", axis: aY[0], range: [aY[1], aY[1]]}] : [])]});
    joints.push({id: pitchId, parent: yawId, pivot: fix([relP[12], relP[13], relP[14]]), motions: [{type: "rotate", channel: "aim", axis: [0, -1, 0], range: pitchArc}, ...(aP ? [{type: "rotate", channel: "decorative", axis: aP[0], range: [aP[1], aP[1]]}] : [])]});
    const mark = (i, id) => { owner.set(i, id); (nodes[i].children ?? []).forEach(c => mark(c, id)); };
    mark(yi, yawId); mark(pi, pitchId);
    const Lb = L[bi], f = rot(Lb, [1, 0, 0]), up = rot(Lb, [0, 0, 1]);
    weapons.push({id: wl.id, class: wl.class, mount: pitchId, arc: {yaw: yawArc, pitch: pitchArc}, rounds: wl.rounds, frame: {yaw: Math.round(Math.atan2(f[1], f[0]) * 180 / Math.PI * 1000) / 1000, roll: up[2] < 0 ? 180 : 0}, yawJoint: yawId, pitchJoint: pitchId});
  }
  const jointWorld = new Map(); for (const wl of (loadout.weapons ?? []).filter(w => !w.fixed)) { const ex = nodes[byName.get(wl.node)].extras.turret; jointWorld.set(wl.id + "-yaw", L[byName.get(ex.yawNode)]); jointWorld.set(wl.id + "-pitch", L[byName.get(ex.pitchNode)]); }
  // gather primitives into buckets (joint or static) x material, welding vertices
  const buckets = new Map();
  nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const jid = owner.get(i) ?? null, inv = jid ? invRT(jointWorld.get(jid)) : null, fid = fixedOwner.get(i) ?? null;
    for (const prim of json.meshes[n.mesh].primitives) {
      const slot = mats[json.materials?.[prim.material]?.name] ?? "body";
      const key = (jid ?? (fid ? "fixed:" + fid : "static")) + "|" + slot;
      if (!buckets.has(key)) buckets.set(key, {jid, fid, slot, map: new Map(), vertices: [], triangles: []});
      const B = buckets.get(key), P = accessor(glb, prim.attributes.POSITION), idx = prim.indices !== undefined ? accessor(glb, prim.indices) : P.map((_, k) => k);
      const local = P.map(p => { let v = toLeague(apply(world[i], p)); if (inv) v = apply(inv, v); return fix(v); });
      const remap = local.map(v => { const k = v.join(","); if (!B.map.has(k)) { B.map.set(k, B.vertices.length); B.vertices.push(v); } return B.map.get(k); });
      for (let k = 0; k + 2 < idx.length; k += 3) { const t = [remap[idx[k]], remap[idx[k + 1]], remap[idx[k + 2]]]; if (new Set(t).size === 3) B.triangles.push(t); }
    }
  });
  const parts = [];
  for (const [key, B] of buckets) {
    if (!B.triangles.length) continue;
    const id = (B.jid ? B.jid + "-" : B.fid ? B.fid + "-mount-" : "static-") + B.slot.replace(/[^a-z0-9-]/g, "-");
    parts.push({id, parent: null, pivot: [0, 0, 0], vertices: B.vertices, triangles: B.triangles, material: B.slot, ...(B.jid ? {joint: B.jid} : {})});
  }
  for (const {wl, frame} of fixedWeapons) {
    const mount = parts.filter(p => p.id.startsWith(wl.id + "-mount-")).sort((a, b) => b.triangles.length - a.triangles.length)[0];
    if (!mount) throw Error("fixed weapon node has no geometry: " + wl.node);
    weapons.push({id: wl.id, class: wl.class, mount: mount.id, arc: wl.arc, rounds: wl.rounds, frame});
  }
  const visual = {displayName: loadout.hull.name, parts, ...(joints.length ? {rig: {joints}} : {})};
  const counts = {parts: parts.length, vertices: parts.reduce((s, p) => s + p.vertices.length, 0), triangles: parts.reduce((s, p) => s + p.triangles.length, 0)};
  for (const k of ["parts", "vertices", "triangles"]) if (counts[k] > LIMITS[k]) throw Error(`renderer admission limit exceeded (${k} ${counts[k]} > ${LIMITS[k]}); not decimating — export a lighter LOD`);
  validateVisual(visual);
  const hull = {id: loadout.hull.id, name: loadout.hull.name, role: loadout.hull.role ?? "flagship", parts: loadout.hull.parts, forward: "+x", scale: loadout.hull.scale ?? 1, doctrine: loadout.hull.doctrine, visual, weapons};
  if (loadout.hull.supplies !== undefined) hull.supplies = loadout.hull.supplies;
  if (hull.doctrine === undefined) delete hull.doctrine;
  const nation = {version: 2, id: loadout.id, name: loadout.name, motto: loadout.motto, history: loadout.history, preference: loadout.preference ?? "steady", hulls: [hull, ...(loadout.extraHulls ?? [])]};
  return {nation, counts, ledger: validateNation(nation)};
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const [glbPath, loadoutPath, outPath] = process.argv.slice(2);
    if (!outPath) throw Error("usage: node scripts/glb2nation.mjs model.glb loadout.json out.json");
    const {nation, counts, ledger} = convert(parseGLB(new Uint8Array(await readFile(glbPath))), JSON.parse(await readFile(loadoutPath, 'utf8')));
    await writeFile(outPath, JSON.stringify(nation));
    console.log(JSON.stringify({valid: true, out: outPath, counts, ledger, joints: nation.hulls[0].visual.rig?.joints.length ?? 0, weapons: nation.hulls[0].weapons.map(w => w.id + ":" + w.class)}, null, 2));
  } catch (e) { console.error(JSON.stringify({valid: false, error: e.message})); process.exitCode = 1; }
}
