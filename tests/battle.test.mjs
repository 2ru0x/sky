import {readFileSync} from 'node:fs';
import {simulateBattle, segmentHitsEllipsoid, leadSolution, hitVolume, hullPerformance, sampleBattle, shotPosition, BATTLE, sightRange, cloudCover, toMountAngles, fromMountAngles, aimState} from '../engine/battle.mjs';
import {poseVisual} from '../sdk/visual.mjs';
import {convert} from '../scripts/glb2nation.mjs';
import {validateNation} from '../sdk/validate.mjs';
import {hullLedger, BUDGET} from '../engine/catalog.mjs';
import {simulate} from '../engine/referee.mjs';
// frozen reference fleets (SKY-BAT 1.0 fixtures): independent of the nations' live submissions
const load = id => JSON.parse(readFileSync(new URL('./fixtures/' + id + '.json', import.meta.url), 'utf8'));
const clone = x => JSON.parse(JSON.stringify(x));
const a = load('arken'), b = load('fronsen'), wing = load('wing');
const results = [];
const check = (name, fn) => { if (!fn()) throw Error("failed: " + name); results.push(name); };
const rejects = fn => { try { fn(); return false; } catch { return true; } };
const eq = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const SHORT = {minutes: 12};
const base = simulateBattle([a, b], {seed: 1729});

// ---- schema / ledger
check("armed fixtures validate within arms budget", () => [a, b].every(n => validateNation(n).arms <= BUDGET.arms));
check("unknown weapon class rejected", () => { const n = clone(a); n.hulls[0].weapons[0].class = "laser"; return rejects(() => validateNation(n)); });
check("heavy battery forbidden on support craft", () => { const n = clone(a); n.hulls[1].weapons[0].class = "battery"; return rejects(() => validateNation(n)); });
check("mount must reference authored geometry", () => { const n = clone(a); n.hulls[0].weapons[0].mount = "missing-part"; return rejects(() => validateNation(n)); });
check("invalid arc rejected", () => { const n = clone(a); n.hulls[0].weapons[0].arc.yaw = [30, 10]; const m = clone(a); m.hulls[0].weapons[0].arc.pitch = [-120, 10]; return rejects(() => validateNation(n)) && rejects(() => validateNation(m)); });
check("invalid doctrine and forward axis rejected", () => { const n = clone(a); n.hulls[0].doctrine = "screen"; const m = clone(a); m.hulls[0].forward = "up"; return rejects(() => validateNation(n)) && rejects(() => validateNation(m)); });
check("unknown weapon field rejected", () => { const n = clone(a); n.hulls[0].weapons[0].guidance = "auto"; return rejects(() => validateNation(n)); });
check("stowed rounds occupy the hull bay", () => { const h = a.hulls[0], x = hullLedger(h), y = hullLedger({...h, weapons: h.weapons.map((w, i) => i ? w : {...w, rounds: w.rounds + 20})}); return y.used.volume === x.used.volume + 1 && y.bayFree === x.bayFree - 1; });
check("ammunition overflow rejected by bay", () => { const h = clone(a.hulls[0]); h.weapons[0].rounds = 5000; return rejects(() => hullLedger(h)); });
check("national arms budget enforced", () => { const n = clone(a); const w = n.hulls[0].weapons[1]; n.hulls[0].weapons = Array.from({length: 11}, (_, i) => ({...w, id: "c" + i, rounds: 0})); n.hulls[0].parts = ["hull", "drive"]; return rejects(() => validateNation(n)); });
check("race referee unaffected by armament", () => { const strip = n => { const c = clone(n); for (const h of c.hulls) delete h.weapons; return c; }; return eq(simulate([a, b]).verdict, simulate([strip(a), strip(b)]).verdict); });

// ---- geometry-derived game properties
check("hit volume scales with declared hull scale", () => { const h = a.hulls[0], v1 = hitVolume(h), v2 = hitVolume({...h, scale: h.scale * 2}); return v2.semi.every((x, i) => Math.abs(x - 2 * v1.semi[i]) < 1e-6); });
check("larger hull turns slower with identical parts", () => { const h = a.hulls[0], p1 = hullPerformance(h, hitVolume(h)), big = {...h, scale: h.scale * 3}, p2 = hullPerformance(big, hitVolume(big)); return p2.turn < p1.turn && p2.hpMax === p1.hpMax; });
check("interior mesh detail does not change battle", () => { const n = clone(a), p = n.hulls[0].visual.parts[0], k = p.vertices.length; p.vertices.push([0, 0, 0], [0.01, 0, 0], [0, 0.01, 0]); p.triangles.push([k, k + 1, k + 2]); return eq(simulateBattle([n, b], {seed: 5, ...SHORT}).verdict, simulateBattle([a, b], {seed: 5, ...SHORT}).verdict); });

// ---- ballistics primitives
const still = {pos: [0, 0, 0], psi: 0, gamma: 0, speed: 0}, box = {centre: [0, 0, 0], semi: [50, 20, 10]};
check("segment through ellipsoid hits", () => segmentHitsEllipsoid(still, box, [-200, 0, 0], [200, 0, 0]) !== null);
check("segment beside ellipsoid misses", () => segmentHitsEllipsoid(still, box, [-200, 30, 0], [200, 30, 0]) === null);
check("hit test respects hull heading", () => { const turned = {...still, psi: Math.PI / 2}; return segmentHitsEllipsoid(turned, box, [-200, 0, 0], [200, 0, 0]) !== null && segmentHitsEllipsoid(turned, box, [-200, 0, 30], [200, 0, 30]) === null && segmentHitsEllipsoid(turned, box, [15, -200, 0], [15, 200, 0]) !== null && segmentHitsEllipsoid(turned, box, [30, -200, 0], [30, 200, 0]) === null && segmentHitsEllipsoid(still, box, [30, -200, 0], [30, 200, 0]) !== null; });
check("lead solution intercepts a moving target", () => { const tv = [40, 10, 0], s = leadSolution([0, 0, 0], [0, 0, 0], [1500, 0, 0], tv, 600, 0); const dir = s.aim.map(x => x / Math.hypot(...s.aim)), shot = dir.map(x => x * 600 * s.time), target = [1500 + tv[0] * s.time, tv[1] * s.time, 0]; return Math.hypot(...shot.map((x, i) => x - target[i])) < 1; });

// ---- integrated engagement
check("sixty minute default match length", () => base.minutes === 60 && base.frames.at(-1).t <= 3600 && (base.verdict.reason.startsWith("timeout") ? base.verdict.t === 3600 : base.verdict.t < 3600));
check("deterministic replay", () => eq(simulateBattle([a, b], {seed: 1729}), base));
check("seed changes dispersion", () => !eq(simulateBattle([a, b], {seed: 1730, ...SHORT}).shots, simulateBattle([a, b], {seed: 1729, ...SHORT}).shots));
check("rounds are actually fired and hit", () => base.shots.length > 0 && base.stats.every(s => s.roundsFired > 0) && base.stats.some(s => s.hits > 0));
check("ammunition conservation", () => base.units.every(u => u.weapons.every(w => w.initial === w.remaining + w.fired)) && base.shots.length === base.units.reduce((s, u) => s + u.weapons.reduce((q, w) => q + w.fired, 0), 0));
check("hits and damage reconcile across teams (enemy fire + friendly fire + collisions = taken)", () => [0, 1].every(i => Math.abs(base.stats[1 - i].damageDealt + base.stats[i].friendlyFire + base.stats[i].collisionDamage - base.stats[i].damageTaken) < 0.5));
check("shot rows reference real shooters and targets", () => base.shots.every(s => base.units[s.u] && base.units[s.u].weapons[s.w] && (s.hit === -1 || (base.units[s.hit] && s.hit !== s.u))));
check("no own-hull hits and friendly line respected", () => base.shots.every(s => s.hit === -1 || base.units[s.hit].team !== base.units[s.u].team));
const inArc = m => m.shots.every(s => { const arc = m.units[s.u].weapons[s.w].arc; return s.a[0] >= arc.yaw[0] - 1e-6 && s.a[0] <= arc.yaw[1] + 1e-6 && s.a[1] >= arc.pitch[0] - 1e-6 && s.a[1] <= arc.pitch[1] + 1e-6; });
check("every round leaves its mount inside the declared arc", () => inArc(base));
// near-impossible arcs (rear, straight down): fire collapses to the rare geometry that fits, and still never leaves the arc
check("arc limits are enforced", () => { const n = clone(a); for (const h of n.hulls) for (const w of h.weapons) w.arc = {yaw: [170, 180], pitch: [-90, -80]}; const m = simulateBattle([n, b], {seed: 3, ...SHORT}); return inArc(m) && m.stats[0].roundsFired * 50 < m.stats[1].roundsFired; });
check("unarmed ablation: armament decides damage", () => { const n = clone(b); for (const h of n.hulls) h.weapons = []; const m = simulateBattle([a, n], {seed: 11, ...SHORT}); return m.stats[1].roundsFired === 0 && m.stats[0].damageDealt > 0 && m.stats[1].damageDealt === 0 && (m.verdict.winner === "arken" || m.verdict.winner === null && m.stats[0].hits === 0); });
check("verdict consistent with flagship state", () => [1729, 7, 99].every(seed => { const m = seed === 1729 ? base : simulateBattle([a, b], {seed}); const dead = m.events.filter(e => e.type === "destroyed"); const flagDead = dead.filter(e => m.units.find(u => u.id === e.hull && u.team === e.team).role === "flagship"); return m.verdict.reason === "flagship destroyed" ? flagDead.length === 1 && flagDead[0].team !== m.verdict.winner : m.verdict.reason === "mutual destruction" ? flagDead.length === 2 : flagDead.length === 0; }));
check("destroyed hulls stay destroyed in frames", () => base.frames.every((f, i) => !i || f.hulls.every((h, j) => h.alive || !base.frames[i - 1].hulls[j].alive || h.hp === 0)) && base.frames.every((f, i) => !i || f.hulls.every((h, j) => base.frames[i - 1].hulls[j].alive || !h.alive)));
check("hulls stay inside altitude envelope", () => base.frames.every(f => f.hulls.every(h => !h.alive || (h.p[2] > BATTLE.floor - 50 && h.p[2] < BATTLE.ceiling + 50))));
check("swap mirrors spawn sides", () => { const m = simulateBattle([a, b], {seed: 1729, swap: true, minutes: 1}); return Math.sign(m.frames[0].hulls[0].p[0]) === -Math.sign(base.frames[0].hulls[0].p[0]); });
check("replay sampling interpolates and holds discrete state", () => { const f = base.frames, s = sampleBattle(base, (f[10].t + f[11].t) / 2); return s.hulls.every((h, i) => Math.abs(h.p[0] - (f[10].hulls[i].p[0] + f[11].hulls[i].p[0]) / 2) < 1e-6 || !f[11].hulls[i].alive) && s.hulls.every((h, i) => h.alive === f[10].hulls[i].alive); });
check("tracer reconstruction ends at impact", () => base.shots.filter(s => s.hit >= 0).every(s => shotPosition(s, s.end) !== null && shotPosition(s, s.end + 0.11) === null));
check("invalid battle parameters rejected", () => rejects(() => simulateBattle([a, a])) && rejects(() => simulateBattle([a, b], {minutes: 90})) && rejects(() => simulateBattle([a, b], {seed: -1})));


// ---- SKY-BAT T2: subsystems, detection, collisions, mount frames, aim joints, converter
const W = [false, true].map(swap => simulateBattle([a, wing], {seed: 31, swap}));
const frameAt = (m, t) => m.frames.find(f => f.t >= t) ?? m.frames[m.frames.length - 1];
check("disabled weapons never fire again", () => W.concat([base]).every(m => m.events.filter(e => e.type === "weapon disabled").every(e => { const u = m.units.findIndex(x => x.id === e.hull), w = m.units[u].weapons.findIndex(x => x.id === e.weapon); return !m.shots.some(s => s.u === u && s.w === w && s.t > e.t); })));
check("located damage disabled at least one mount in the wing runs", () => W.some(m => m.units.some(u => u.weapons.some(w => w.disabled))));
check("subsystem state is monotone and bounded", () => W.every(m => m.units.every((_, i) => m.frames.every((f, k) => { const h = f.hulls[i], p = k ? m.frames[k - 1].hulls[i] : h; return h.prop >= 0.2 && h.bridge >= 0.3 && h.prop <= p.prop && h.bridge <= p.bridge; }))));
check("propulsion event matches recorded state", () => W.every(m => m.events.filter(e => e.type === "propulsion damaged").every(e => frameAt(m, e.t).hulls[m.units.findIndex(u => u.id === e.hull)].prop <= 0.6)));
check("fire only at detected targets", () => [base, ...W].every(m => m.shots.every(s => { const ti = m.units[s.u].team === m.units[0].team ? 0 : 1, lo = m.frames[Math.max(0, Math.floor(s.t) - 1)], hi = frameAt(m, s.t); return lo.contacts[ti].includes(s.tgt) || hi.contacts[ti].includes(s.tgt); })));
check("cloud layer shortens sight", () => { const c = {base: 1500, top: 2000}; const clear = sightRange("flagship", 3000, 3000, c, 0.8), inside = sightRange("flagship", 1700, 3000, c, 0.8), through = sightRange("flagship", 1000, 3000, c, 0.8); return clear === BATTLE.sight.flagship && inside < through && through < clear && sightRange("support", 3000, 3000, c, 0) < clear; });
check("cloud cover bounded", () => Array.from({length: 200}, (_, i) => cloudCover(i * 37, 1.3)).every(x => x >= 0.1 && x <= 0.9));
check("replay records clouds, contacts and per-weapon state", () => base.clouds.top - base.clouds.base === BATTLE.cloudThickness && base.frames.every(f => f.contacts.length === 2 && f.hulls.every((h, i) => h.w.length === base.units[i].weapons.length && h.w.every(q => q.length === 4))));
const collided = W.concat(simulateBattle([a, wing], {seed: 155, swap: true}));
check("hull collisions damage both hulls and are accounted", () => collided.some(m => m.events.some(e => e.type === "collision")) && collided.every(m => m.stats.every(s => s.collisionDamage > 0 === s.collisions > 0) && [0, 1].every(i => Math.abs(m.stats[1 - i].damageDealt + m.stats[i].friendlyFire + m.stats[i].collisionDamage - m.stats[i].damageTaken) < 0.5)));
check("mount frame round trip (yaw offset, ventral roll)", () => [{yaw: 0, roll: 0}, {yaw: 90, roll: 0}, {yaw: -135, roll: 180}, {yaw: 180, roll: 180}].every(fr => [[10, 5], [-70, -30], [150, 60]].every(([y, p]) => { const [y2, p2] = toMountAngles(fr, fromMountAngles(fr, y, p)); return Math.abs(y2 - y) < 1e-9 && Math.abs(p2 - p) < 1e-9; })));
check("ventral mount: positive pitch points below the hull", () => { const d = fromMountAngles({yaw: 0, roll: 180}, 0, 30); return d[2] < 0 && d[0] > 0; });
check("invalid mount frame and aim joints rejected", () => { const n = clone(wing), w = n.hulls[0].weapons[0]; const bad = f => { const c = clone(n); f(c.hulls[0].weapons[0]); return rejects(() => validateNation(c)); }; return bad(x => x.frame = {yaw: 0, roll: 90}) && bad(x => x.yawJoint = "nope") && bad(x => x.pitchJoint = "static-dark") && bad(x => x.frame = {yaw: 270, roll: 0}) && w.yawJoint === "main-battery-yaw"; });
check("aim joints articulate only their turret", () => { const h = wing.hulls[0], centroid = p => p.vertices.reduce((s, v) => s.map((x, i) => x + v[i]), [0, 0, 0]).map(x => x / p.vertices.length); const p0 = poseVisual(h.visual, {phase: "course"}), p1 = poseVisual(h.visual, {phase: "course", aim: {"main-battery-yaw": 90, "main-battery-pitch": 40}}); return p0.every((p, i) => { const moved = Math.hypot(...centroid(p).map((x, k) => x - centroid(p1[i])[k])); return p.joint?.startsWith("main-battery") ? (p.joint === "main-battery-yaw" || moved > 1) : moved === 0; }); });
check("aim state follows recorded mount angles", () => { const u = W[0].units.find(x => x.id === "f-wing") ?? W[0].units[2], f = W[0].frames[300].hulls[u.index], s = aimState(u, f); return s.aim["main-battery-yaw"] === f.w[0][0] && s.aim["main-battery-pitch"] === f.w[0][1]; });
check("aim channel clamps to the authored range", () => { const h = wing.hulls[0], P = st => poseVisual(h.visual, st).find(p => p.joint === "main-battery-pitch").vertices[0]; return eq(P({phase: "course", aim: {"main-battery-pitch": 500}}), P({phase: "course", aim: {"main-battery-pitch": 80}})); });
// converter: a hand-built GLB with one static box face and a two-axis turret
function tinyGLB() {
  const pos = [[0, 0, 0], [4, 0, 0], [0, 0, 4], [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 0], [0, 0, 3], [0, 0.5, 0]].flat(), idx = [0, 1, 2];
  const bin = new Uint8Array(pos.length * 4 + 12); const dv = new DataView(bin.buffer); pos.forEach((x, i) => dv.setFloat32(i * 4, x, true)); idx.forEach((x, i) => dv.setUint16(pos.length * 4 + i * 2, x, true));
  const json = {asset: {version: "2.0"}, scene: 0, scenes: [{nodes: [0, 1]}], materials: [{name: "paint_lo"}, {name: "steel"}],
    bufferViews: [0, 1, 2].map(k => ({buffer: 0, byteOffset: k * 36, byteLength: 36})).concat([{buffer: 0, byteOffset: 108, byteLength: 6}]),
    accessors: [0, 1, 2].map(k => ({bufferView: k, componentType: 5126, count: 3, type: "VEC3"})).concat([{bufferView: 3, componentType: 5123, count: 3, type: "SCALAR"}]),
    meshes: [0, 1, 2].map(k => ({primitives: [{attributes: {POSITION: k}, indices: 3, material: k ? 1 : 0}]})),
    nodes: [{name: "Deck", mesh: 0}, {name: "Gun", translation: [0, 2, 10], rotation: [1, 0, 0, 0], children: [2], extras: {turret: {class: "x", yaw: [-90, 90], pitch: [-5, 45], yawNode: "Gun_Yaw", pitchNode: "Gun_Pitch"}}},
      {name: "Gun_Yaw", mesh: 1, translation: [0, 0.5, 0], children: [3]}, {name: "Gun_Pitch", mesh: 2, translation: [0, 0.5, 0.2]}]};
  const enc = str => { const b = new TextEncoder().encode(str), pad = (4 - b.length % 4) % 4; return new Uint8Array([...b, ...Array(pad).fill(32)]); };
  const J = enc(JSON.stringify(json)), B = new Uint8Array(bin.length + (4 - bin.length % 4) % 4); B.set(bin);
  const out = new Uint8Array(12 + 8 + J.length + 8 + B.length), o = new DataView(out.buffer);
  o.setUint32(0, 0x46546C67, true); o.setUint32(4, 2, true); o.setUint32(8, out.length, true);
  o.setUint32(12, J.length, true); o.setUint32(16, 0x4E4F534A, true); out.set(J, 20);
  o.setUint32(20 + J.length, B.length, true); o.setUint32(24 + J.length, 0x004E4942, true); out.set(B, 28 + J.length);
  return {json, bin: B};
}
const tiny = convert(tinyGLB(), {id: "testland", name: "시험국", motto: "시험", history: "변환기 시험", hull: {id: "t-one", name: "시험함", parts: ["hull", "drive"], scale: 1}, weapons: [{node: "Gun", id: "gun-a", class: "cannon", rounds: 10}], extraHulls: [clone(b.hulls[1])]}).nation;
check("converter emits a valid rigged nation", () => validateNation(tiny) && tiny.hulls[0].visual.rig.joints.length === 2 && tiny.hulls[0].weapons[0].mount === "gun-a-pitch");
check("converter maps glTF Y-up/+Z-bow to league Z-up/+X-bow", () => { const d = poseVisual(tiny.hulls[0].visual, {phase: "course"}).find(p => p.id.startsWith("static")); return eq(d.vertices.map(v => v.map(x => Math.round(x))), [[0, 0, 0], [0, 4, 0], [4, 0, 0]]); });
check("converter keeps turret geometry at its authored place and reads a ventral frame", () => { const h = tiny.hulls[0], q = poseVisual(h.visual, {phase: "course"}).find(p => p.joint === "gun-a-pitch"); return h.weapons[0].frame.roll === 180 && q.vertices.some(v => Math.abs(v[0] - 9.8) < 1e-6 && Math.abs(v[2] - 1) < 1e-6) && q.vertices.some(v => Math.abs(v[0] - 6.8) < 1e-6 && Math.abs(v[2] - 1) < 1e-6); });
check("converter mounts fixed guns on their own node geometry", () => { const n = convert(tinyGLB(), {id: "testland", name: "시험국", motto: "시험", history: "고정 기총 시험", hull: {id: "t-one", name: "시험함", parts: ["hull", "drive"], scale: 1}, weapons: [{node: "Deck", id: "fixed-a", class: "gun", rounds: 40, fixed: true, arc: {yaw: [-4, 4], pitch: [-4, 4]}}], extraHulls: [clone(b.hulls[1])]}).nation, w = n.hulls[0].weapons[0]; return validateNation(n) && w.mount.startsWith("fixed-a-mount-") && eq(w.frame, {yaw: 0, roll: 0}) && !n.hulls[0].visual.rig && n.hulls[0].visual.parts.some(p => p.id === w.mount); });
check("converter rejects loadout nodes without turret metadata", () => { const g = tinyGLB(); return rejects(() => convert(g, {id: "x", name: "x", motto: "x", history: "x", hull: {id: "t", name: "t", parts: ["hull"]}, weapons: [{node: "Deck", id: "q", class: "gun", rounds: 1}]})); });

console.log(results.join("\n"));
console.log(results.length + " battle checks passed");
