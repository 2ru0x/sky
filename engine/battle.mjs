// SKY-BAT - deterministic fleet engagement for the fictional league.
// Game rules, not real-world weapons, aircraft performance or tactics. All quantities are synthetic.
// Frames: world x/y horizontal, z up (metres of game space). Hull frame: +x bow, +y port(left), +z up.
// Referee owns motion, detection, fire control, ballistics, damage and verdict.
// T1: flight, doctrine AI, fire control, ballistics, verdict.  T2: subsystem damage, detection with cloud
// occlusion, hull collisions, weapon mount frames and aim joints for turret articulation.
import {validateNation,assertFleetProfile} from '../sdk/validate.mjs';
import {poseVisual} from '../sdk/visual.mjs';
import {WEAPONS, DEFAULT_DOCTRINE, toHullFrame, mountFrame} from './arms.mjs';
import {CATALOG} from './catalog.mjs';
import {DELIVERY_RULES,newDeliveryMission,deliveryCourse,deliverySnapshot,stepDeliveryMission} from './delivery.mjs';

export const BATTLE = Object.freeze({
  ruleset: "SKY-BAT 1.0",
  // size classes (largest hit-volume dimension, game metres): without them a flagship could shrink to an unhittable speck
  size: Object.freeze({flagship: Object.freeze([150, 400]), support: Object.freeze([6, 60])}),
  minutes: 60, dt: 0.2, frameEvery: 1.0, gravity: 9.81,
  arena: 14000, floor: 300, ceiling: 4500, spawnGap: 12000, spawnAlt: 1600,
  sight: Object.freeze({flagship: 9000, support: 6000}), contactMemory: 3,
  cloudThickness: 500, maxShots: 400000
});
const D2R = Math.PI / 180, TAU = 2 * Math.PI;
const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
const clampN = (x, a, b) => Math.max(a, Math.min(b, x));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(a[0], a[1], a[2]);
const r1 = x => Math.round(x * 10) / 10;
const r3 = x => Math.round(x * 1000) / 1000;

// ---------------------------------------------------------------- geometry-derived game properties
// Hit volume = ellipsoid fitted to the rest-pose bounding box of the authored model, times hull.scale.
// Size therefore matters physically (bigger target, slower turning); polygon count does not.
export function hitVolume(h) {
  const scale = h.scale ?? 1, posed = poseVisual(h.visual, {phase: "course"});
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const p of posed) for (const v0 of p.vertices) { const v = toHullFrame(v0, h.forward); for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], v[i]); mx[i] = Math.max(mx[i], v[i]); } }
  const centre = mn.map((x, i) => (x + mx[i]) / 2 * scale), semi = mn.map((x, i) => Math.max(1.5, (mx[i] - x) / 2 * scale));
  return {centre, semi, length: semi[0] * 2, radius: Math.max(...semi), mean: (semi[0] + semi[1] + semi[2]) / 3};
}
export function mountPoint(h, w) {
  const scale = h.scale ?? 1, posed = poseVisual(h.visual, {phase: "course"});
  const picked = posed.filter(p => p.id === w.mount || p.joint === w.mount);
  const pts = picked.flatMap(p => p.vertices);
  const c = pts.reduce((s, v) => add(s, v), [0, 0, 0]).map(x => x / Math.max(1, pts.length));
  return toHullFrame(add(c, w.offset ?? [0, 0, 0]), h.forward).map(x => x * scale);
}
const count = (h, k) => h.parts.filter(x => x === k).length;
export function hullPerformance(h, hv) {
  const mass = 20 + h.parts.reduce((s, p) => s + CATALOG[p][2], 0) + (h.weapons ?? []).reduce((s, w) => s + WEAPONS[w.class].volume + Math.ceil(w.rounds / WEAPONS[w.class].perVolume), 0);
  const thrust = 30 * count(h, "drive") + 6 * count(h, "flow");
  const tw = thrust / mass, flag = h.role === "flagship";
  const vmax = (30 + 90 * tw) * (flag ? 1 : 1.8);
  const size = 1 / (1 + hv.length / 300);
  return {
    mass, thrust, vmax,
    accel: 2.2 * tw * (flag ? 1 : 3),
    turn: (flag ? 3.2 : 20) * Math.sqrt(tw) * size * D2R,
    climb: 0.16 * vmax,
    hpMax: flag ? 2400 + 600 * count(h, "brace") + 300 * (count(h, "hull") - 1) + 80 * count(h, "cabin") : 320 + 160 * count(h, "brace") + 30 * count(h, "cabin"),
    armor: Math.min(0.6, 0.15 * count(h, "brace") + (flag ? 0.2 : 0))
  };
}

// ---------------------------------------------------------------- frames, mounts, kinematics
function forward(s) { const cg = Math.cos(s.gamma); return [cg * Math.cos(s.psi), cg * Math.sin(s.psi), Math.sin(s.gamma)]; }
function rotOut(s, v) {
  const cp = Math.cos(s.psi), sp = Math.sin(s.psi), cg = Math.cos(s.gamma), sg = Math.sin(s.gamma);
  const x = v[0] * cg - v[2] * sg, z = v[0] * sg + v[2] * cg;
  return [x * cp - v[1] * sp, x * sp + v[1] * cp, z];
}
function toWorld(s, v) { return add(s.pos, rotOut(s, v)); }
function toLocalDir(s, d) {
  const cp = Math.cos(s.psi), sp = Math.sin(s.psi), cg = Math.cos(s.gamma), sg = Math.sin(s.gamma);
  const x = d[0] * cp + d[1] * sp, y = -d[0] * sp + d[1] * cp;
  return [x * cg + d[2] * sg, y, -x * sg + d[2] * cg];
}
function velocity(s) { return mul(forward(s), s.speed); }
// hull-frame direction <-> weapon mount angles (deg), honouring the mount frame (yaw offset, ventral roll)
export function toMountAngles(frame, ld) {
  const c = Math.cos(-frame.yaw * D2R), s = Math.sin(-frame.yaw * D2R);
  let x = ld[0] * c - ld[1] * s, y = ld[0] * s + ld[1] * c, z = ld[2];
  if (frame.roll === 180) { y = -y; z = -z; }
  return [Math.atan2(y, x) / D2R, Math.atan2(z, Math.hypot(x, y)) / D2R];
}
export function fromMountAngles(frame, yawDeg, pitchDeg) {
  const y0 = yawDeg * D2R, p0 = pitchDeg * D2R;
  let x = Math.cos(p0) * Math.cos(y0), y = Math.cos(p0) * Math.sin(y0), z = Math.sin(p0);
  if (frame.roll === 180) { y = -y; z = -z; }
  const c = Math.cos(frame.yaw * D2R), s = Math.sin(frame.yaw * D2R);
  return [x * c - y * s, x * s + y * c, z];
}

// Swept segment vs ellipsoid (in hull frame), returns hit fraction in [0,1] or null.
export function segmentHitsEllipsoid(s, hv, a, b) {
  const la = sub(toLocalDir(s, sub(a, s.pos)), hv.centre), lb = sub(toLocalDir(s, sub(b, s.pos)), hv.centre);
  const p = la.map((x, i) => x / hv.semi[i]), q = lb.map((x, i) => x / hv.semi[i]);
  const d = sub(q, p), A = dot(d, d), B = 2 * dot(p, d), C = dot(p, p) - 1;
  if (C <= 0) return 0;
  if (A < 1e-12) return null;
  const disc = B * B - 4 * A * C;
  if (disc < 0) return null;
  const t = (-B - Math.sqrt(disc)) / (2 * A);
  return t >= 0 && t <= 1 ? t : null;
}
// Lead solution for a ballistic round against a constant-velocity target (iterated, gravity-compensated).
export function leadSolution(from, shooterVel, target, targetVel, speed, g) {
  let t = len(sub(target, from)) / speed;
  for (let k = 0; k < 4; k++) t = len(sub(add(target, mul(sub(targetVel, shooterVel), t)), from)) / speed;
  return {aim: add(add(target, mul(sub(targetVel, shooterVel), t)), [0, 0, 0.5 * g * t * t]), time: t};
}
// Detection: sight range by observer role; inside the cloud layer or looking through it shortens it with cover.
export function sightRange(role, obsZ, tgtZ, clouds, cover) {
  const base = BATTLE.sight[role], inA = obsZ > clouds.base && obsZ < clouds.top, inB = tgtZ > clouds.base && tgtZ < clouds.top;
  if (inA || inB) return Math.min(base, 1200 + 1800 * (1 - cover));
  const crosses = (obsZ - clouds.base) * (tgtZ - clouds.base) < 0 || (obsZ - clouds.top) * (tgtZ - clouds.top) < 0;
  return crosses ? base * (1 - 0.75 * cover) : base;
}
export function cloudCover(t, phase) { return clampN(0.45 + 0.35 * Math.sin(t / 700 + phase), 0.1, 0.9); }

export function checkSizeClass(h, hv = hitVolume(h)) {
  const dim = 2 * Math.max(...hv.semi), [lo, hi] = BATTLE.size[h.role];
  if (!(dim >= lo && dim <= hi)) throw Error(`hull size out of class: ${h.id} ${Math.round(dim)} m (${h.role} ${lo}-${hi} m)`);
  return dim;
}

// ---------------------------------------------------------------- simulation
export function simulateBattle(nations, {seed = 1729, swap = false, minutes = BATTLE.minutes, delivery = false, serviceProtocol = false, arcadeModules = false, arcadeMotion = false} = {}) {
  if (!Array.isArray(nations) || nations.length !== 2 || nations[0].id === nations[1].id || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error("invalid battle");
  if (!(Number.isFinite(minutes) && minutes > 0 && minutes <= BATTLE.minutes)) throw Error("invalid battle length");
  if(typeof arcadeMotion!=='boolean')throw Error('invalid arcade motion option');
  if(typeof delivery!=='boolean'||typeof serviceProtocol!=='boolean'||(serviceProtocol&&!delivery)||typeof arcadeModules!=='boolean'||(arcadeModules&&!serviceProtocol))throw Error('invalid delivery option');
  assertFleetProfile(nations);
  nations.forEach(validateNation);
  for (const n of nations) for (const h of n.hulls) checkSizeClass(h);
  let r = seed >>> 0;
  const rand = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
  const gauss = () => { const u = Math.max(1e-12, rand()), v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
  const cloudBase = Math.round(1100 + rand() * 700), clouds = {base: cloudBase, top: cloudBase + BATTLE.cloudThickness}, coverPhase = rand() * TAU;

  const units = [];
  nations.forEach((n, ti) => {
    const side = swap ? 1 - ti : ti, dir = side === 0 ? 1 : -1;
    const base = [-dir * (delivery?DELIVERY_RULES.spawnGap:BATTLE.spawnGap) / 2, 0, BATTLE.spawnAlt];
    let k = 0;
    for (const h of [...n.hulls].sort((a, b) => (a.role === "flagship" ? -1 : 1) - (b.role === "flagship" ? -1 : 1) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
      const hv = hitVolume(h), perf = hullPerformance(h, hv), flag = h.role === "flagship";
      const lateral = flag ? 0 : (k % 2 ? -1 : 1) * (450 + 350 * Math.floor((k - 1) / 2));
      if (!flag) k++; else k = 1;
      const s = {pos: [base[0] + (flag ? 0 : dir * 500), base[1] + lateral, base[2] + (flag ? 0 : 250)], psi: dir > 0 ? 0 : Math.PI, gamma: 0, speed: perf.vmax * 0.6};
      units.push({
        index: units.length, team: n.id, teamIndex: ti, id: h.id, name: h.name, role: h.role, doctrine: h.doctrine ?? DEFAULT_DOCTRINE[h.role],
        hv, perf, hp: perf.hpMax, alive: true, s, mode: "engage", modeUntil: 0, targetIndex: -1, roll: 0, prop: 1, bridge: 1,
        weapons: (h.weapons ?? []).map(w => {
          const frame = mountFrame(w);
          return {id: w.id, cls: w.class, spec: WEAPONS[w.class], at: mountPoint(h, w), arc: w.arc, frame, rounds: w.rounds, initial: w.rounds, yawJoint: w.yawJoint ?? null, pitchJoint: w.pitchJoint ?? null,
            hp: WEAPONS[w.class].hp, disabled: false, yaw: clampN(0, w.arc.yaw[0], w.arc.yaw[1]), pitch: clampN(0, w.arc.pitch[0], w.arc.pitch[1]), cool: 0, fired: 0, hits: 0, lastTarget: -1};
        })
      });
    }
  });
  const teamsOf = ti => units.filter(u => u.teamIndex === ti);
  const flagshipOf = ti => units.find(u => u.teamIndex === ti && u.role === "flagship");
  const mission = delivery ? newDeliveryMission([flagshipOf(0),flagshipOf(1)],{swap,protocol:serviceProtocol,arcade:arcadeModules}) : null;
  const stats = nations.map(n => ({id: n.id, roundsFired: 0, hits: 0, damageDealt: 0, damageTaken: 0, losses: 0, weaponsDisabled: 0, collisions: 0, collisionDamage: 0, friendlyFire: 0}));
  const shots = [], live = [], events = [], frames = [];
  const seen = [new Map(), new Map()], known = [new Map(), new Map()];   // per team: unit index -> last seen time / position
  const contactState = [new Set(), new Set()], bumped = new Map();
  const g = BATTLE.gravity, dt = BATTLE.dt, end = delivery?Math.min(minutes*60,DELIVERY_RULES.window):minutes*60;
  let verdict = null, nextFrame = 0, cover = cloudCover(0, coverPhase);
  const event = (t, type, u, extra = {}) => events.push({t: r1(t), type, team: u?.team ?? "referee", hull: u?.id ?? null, ...extra});
  const contacts = (ti, t) => units.filter(e => e.alive && e.teamIndex !== ti && seen[ti].has(e.index) && t - seen[ti].get(e.index) <= BATTLE.contactMemory);

  const saveFrame = t => frames.push({t: r1(t), cover: r3(cover), ...(mission?{delivery:deliverySnapshot(mission)}:{}), contacts: [0, 1].map(ti => contacts(ti, t).map(e => e.index)),
    hulls: units.map(u => ({i: u.index, p: u.s.pos.map(r1), psi: r3(u.s.psi), gamma: r3(u.s.gamma), roll: r3(u.roll), speed: r1(u.s.speed), hp: r1(u.hp), alive: u.alive, mode: u.mode, prop: r3(u.prop), bridge: r3(u.bridge),
      w: u.weapons.map(w => [r1(w.yaw), r1(w.pitch), w.rounds, w.disabled ? 1 : 0])}))});

  // ---- detection: any living team member's sight; contacts persist briefly (radio relay / plotting)
  function detect(t) {
    for (const ti of [0, 1]) {
      const obs = units.filter(u => u.alive && u.teamIndex === ti);
      for (const e of units) {
        if (!e.alive || e.teamIndex === ti) continue;
        if (obs.some(o => len(sub(e.s.pos, o.s.pos)) <= sightRange(o.role, o.s.pos[2], e.s.pos[2], clouds, cover) + e.hv.radius)) { seen[ti].set(e.index, t); known[ti].set(e.index, e.s.pos.slice()); }
      }
      const now = new Set(contacts(ti, t).map(e => e.index));
      for (const i of now) if (!contactState[ti].has(i)) event(t, "contact", units[i], {observer: nations[ti].id});
      for (const i of contactState[ti]) if (!now.has(i) && units[i].alive) event(t, "contact lost", units[i], {observer: nations[ti].id});
      contactState[ti] = now;
    }
  }

  // ---- combat AI: target selection + steering intent (declarative doctrine, common behaviour)
  function chooseTarget(u, enemies, ownFlag) {
    const nearest = list => list.reduce((b, e) => !b || len(sub(e.s.pos, u.s.pos)) < len(sub(b.s.pos, u.s.pos)) ? e : b, null);
    const eFlag = enemies.find(e => e.role === "flagship"), eEsc = enemies.filter(e => e.role !== "flagship");
    if (u.role === "flagship") return eFlag ?? nearest(enemies);
    if (u.doctrine === "strike") return eFlag ?? nearest(enemies);
    if (u.doctrine === "intercept") return nearest(eEsc) ?? eFlag;
    const anchor = ownFlag ?? u;
    const threats = eEsc.filter(e => len(sub(e.s.pos, anchor.s.pos)) < 3500);
    return nearest(threats) ?? (eFlag && len(sub(eFlag.s.pos, anchor.s.pos)) < 2600 ? eFlag : null);
  }
  function intent(u, t) {
    const enemies = contacts(u.teamIndex, t);
    const everyone = units.filter(e => e.alive && e !== u);
    const ownFlag = flagshipOf(u.teamIndex)?.alive ? flagshipOf(u.teamIndex) : null;
    const tgt = chooseTarget(u, enemies, ownFlag);
    u.targetIndex = tgt ? tgt.index : -1;
    // without contact: steer for the last plotted position of the enemy flagship, else the enemy's side of the arena
    const enemyFlag = flagshipOf(1 - u.teamIndex), lastKnown = known[u.teamIndex].get(enemyFlag.index);
    const search = lastKnown ?? [-u.s.pos[0] * 0.2 + (u.s.pos[0] < 0 ? 4000 : -4000), 0, u.s.pos[2]];
    let want, alt = u.s.pos[2], spd = u.perf.vmax;
    if (u.role === "flagship") {
      const live = u.weapons.filter(w => w.rounds > 0 && !w.disabled);
      const longest = Math.max(800, ...live.map(w => w.spec.range));
      const enemyReach = Math.max(800, ...enemies.flatMap(e => e.weapons.filter(w => w.rounds > 0 && !w.disabled).map(w => w.spec.range)));
      if (tgt) {
        const d = sub(tgt.s.pos, u.s.pos), dist = Math.hypot(d[0], d[1]), bearing = Math.atan2(d[1], d[0]);
        const dry = live.length === 0;
        const pref = dry ? enemyReach * 1.3 : u.doctrine === "advance" ? longest * 0.45 : u.doctrine === "evade" ? Math.max(enemyReach * 1.15, longest * 0.95) : longest * 0.78;
        if (dry && dist < pref) { want = bearing + Math.PI; u.mode = "withdraw"; }
        else if (dist > pref * 1.15) { want = bearing; u.mode = "close"; }
        else if (dist < pref * 0.85) { want = bearing + Math.PI; u.mode = "open"; }
        else { const a = wrap(bearing + Math.PI / 2), b = wrap(bearing - Math.PI / 2); want = Math.abs(wrap(a - u.s.psi)) < Math.abs(wrap(b - u.s.psi)) ? a : b; u.mode = "broadside"; }
        alt = tgt.s.pos[2]; spd = u.perf.vmax * (u.mode === "broadside" ? 0.7 : 0.9);
      } else { const d = sub(search, u.s.pos); want = Math.atan2(d[1], d[0]); u.mode = "search"; spd = u.perf.vmax * 0.8; }
    } else {
      if (tgt && t >= u.modeUntil) {
        const lead = leadSolution(u.s.pos, velocity(u.s), tgt.s.pos, velocity(tgt.s), Math.max(600, ...u.weapons.map(w => w.spec.speed)), 0);
        const d = sub(lead.aim, u.s.pos), dist = len(sub(tgt.s.pos, u.s.pos));
        if (u.mode === "extend") u.mode = "engage";
        if (dist < Math.max(220, tgt.hv.radius * 1.6)) { u.mode = "extend"; u.modeUntil = t + 5; u.extendPsi = Math.atan2(d[1], d[0]) + (rand() < 0.5 ? 1 : -1) * 0.9; }
        else u.mode = "engage";
        // fixed forward guns: the run-in must be level with the aim point, or the target sits outside the pitch arc
        want = Math.atan2(d[1], d[0]); alt = lead.aim[2] + (tgt.role === "flagship" && dist > 2500 ? 120 : 0);
        // strike doctrine runs in through the cloud layer while still far out
        if (u.doctrine === "strike" && dist > 3200) { alt = (clouds.base + clouds.top) / 2; u.mode = "cloud run"; }
      } else if (u.mode === "extend" && t < u.modeUntil) { want = u.extendPsi; alt = u.s.pos[2] + 150; }
      else if (ownFlag) {
        const side = (u.index % 2 ? 1 : -1), off = toWorld(ownFlag.s, [200, side * (ownFlag.hv.semi[1] + 500), 150]);
        const d = sub(off, u.s.pos); want = Math.atan2(d[1], d[0]); alt = off[2]; u.mode = "station";
        spd = clampN(ownFlag.s.speed + len(d) * 0.05, u.perf.vmax * 0.35, u.perf.vmax);
      } else { const d = sub(search, u.s.pos); want = Math.atan2(d[1], d[0]); u.mode = "search"; }
    }
    for (const o of everyone) {
      const d = sub(u.s.pos, o.s.pos), dist = len(d), keep = (u.hv.radius + o.hv.radius) * 1.35 + 60;
      if (dist < keep) { want = Math.atan2(d[1], d[0]); alt = u.s.pos[2] + (d[2] >= 0 ? 200 : -200); u.mode = "avoid"; break; }
    }
    if (Math.hypot(u.s.pos[0], u.s.pos[1]) > BATTLE.arena) { want = Math.atan2(-u.s.pos[1], -u.s.pos[0]); u.mode = "recover"; }
    return {want, alt: clampN(alt, BATTLE.floor + u.hv.semi[2], BATTLE.ceiling), spd};
  }
  function fly(u, cmd) {
    const s = u.s, turn = u.perf.turn * (0.5 + 0.5 * u.prop);
    const dPsi = clampN(wrap(cmd.want - s.psi), -turn * dt, turn * dt);
    // Fictional game-state easing, not a physical aircraft model.
    const response=arcadeMotion?.65:1;
    s.psi = wrap(s.psi + dPsi * response);
    const nextRoll = clampN(Math.atan2(dPsi / dt * s.speed, g), -1.0, 1.0) * (u.role === "flagship" ? 0.25 : 1);
    u.roll = arcadeMotion ? u.roll + (nextRoll-u.roll)*response : nextRoll;
    const health = (0.55 + 0.45 * Math.sqrt(u.hp / u.perf.hpMax)) * (0.4 + 0.6 * u.prop);
    const vcap = u.perf.vmax * health;
    s.speed = clampN(s.speed + clampN(cmd.spd * health - s.speed, -u.perf.accel * dt, u.perf.accel * dt), 0.25 * vcap, vcap);
    const vz = clampN((cmd.alt - s.pos[2]) * 0.08, -u.perf.climb, u.perf.climb);
    const nextGamma = Math.asin(clampN(vz / Math.max(1, s.speed), -0.5, 0.5));
    s.gamma = arcadeMotion ? s.gamma + (nextGamma-s.gamma)*response : nextGamma;
    s.pos = add(s.pos, mul(forward(s), s.speed * dt));
  }

  // ---- damage model: hull pool + located subsystem damage
  function applyDamage(o, dmg, worldPoint, t, cause, by) {
    o.hp = Math.max(0, o.hp - dmg);
    stats[o.teamIndex].damageTaken += dmg;
    const before = o.hp + dmg;
    for (const th of [0.5, 0.25]) if (before > th * o.perf.hpMax && o.hp <= th * o.perf.hpMax) event(t, "damage " + Math.round(th * 100) + "%", o);
    if (worldPoint) {
      const lp = sub(toLocalDir(o.s, sub(worldPoint, o.s.pos)), o.hv.centre);
      // nearest mount within its armour footprint takes the blow
      let near = null, nd = Infinity;
      for (const w of o.weapons) { if (w.disabled) continue; const d = len(sub(sub(w.at, o.hv.centre), lp)); if (d < nd) { nd = d; near = w; } }
      if (near && nd <= Math.max(4, 0.15 * o.hv.radius)) {
        near.hp -= dmg;
        if (near.hp <= 0) { near.disabled = true; stats[o.teamIndex].weaponsDisabled++; event(t, "weapon disabled", o, {weapon: near.id, by}); }
      }
      const third = o.hv.semi[0] / 3;
      if (lp[0] < -third) { const p0 = o.prop; o.prop = Math.max(0.2, o.prop - dmg / (0.3 * o.perf.hpMax)); if (p0 > 0.6 && o.prop <= 0.6) event(t, "propulsion damaged", o, {by}); }
      if (lp[0] > third) { const b0 = o.bridge; o.bridge = Math.max(0.3, o.bridge - dmg / (0.3 * o.perf.hpMax)); if (b0 > 0.6 && o.bridge <= 0.6) event(t, "bridge damaged", o, {by}); }
    }
    if (o.hp === 0 && o.alive) { o.alive = false; stats[o.teamIndex].losses++; event(t, "destroyed", o, {by, cause}); }
  }

  // ---- fire control: detected targets only, mount-frame arcs, slew, lead, friendly-line hold, dispersion
  // friendly-line hold (with backstop): the round's whole ballistic path must clear every friendly hull, each path
  // segment tested against the friendly's predicted position at that time (inflated 25% for manoeuvre)
  function clearLine(u, from, vel, ttl) {
    const n = 6, at = k => add(add(from, mul(vel, ttl * k / n)), [0, 0, -0.5 * g * (ttl * k / n) ** 2]);
    return !units.some(o => {
      if (!o.alive || o === u || o.teamIndex !== u.teamIndex) return false;
      const hv = {...o.hv, semi: o.hv.semi.map(x => x * 1.25)}, ov = velocity(o.s);
      for (let k = 0; k < n; k++) for (const tk of [k, k + 1]) if (segmentHitsEllipsoid({...o.s, pos: add(o.s.pos, mul(ov, ttl * tk / n))}, hv, at(k), at(k + 1)) !== null) return true;
      return false;
    });
  }
  function fireControl(u, t) {
    const enemies = contacts(u.teamIndex, t);
    const uv = velocity(u.s), crew = u.bridge;
    for (const [wi, w] of u.weapons.entries()) {
      w.cool = Math.max(0, w.cool - dt);
      if (w.rounds <= 0 || w.disabled) continue;
      const from = toWorld(u.s, w.at);
      const ordered = [...enemies].sort((a, b) => {
        const pref = e => (e.index === u.targetIndex ? -2e6 : 0) + (w.cls === "battery" ? (e.role === "flagship" ? -1e6 : 0) : w.cls === "gun" ? (e.role !== "flagship" ? -1e6 : 0) : 0);
        return pref(a) + len(sub(a.s.pos, from)) - pref(b) - len(sub(b.s.pos, from));
      });
      let solution = null;
      for (const e of ordered) {
        const centre = toWorld(e.s, e.hv.centre), dist = len(sub(centre, from));
        if (dist > w.spec.range + e.hv.radius * 0.5) continue;
        const lead = leadSolution(from, uv, centre, velocity(e.s), w.spec.speed, g);
        const [yaw, pitch] = toMountAngles(w.frame, toLocalDir(u.s, sub(lead.aim, from)));
        if (yaw < w.arc.yaw[0] || yaw > w.arc.yaw[1] || pitch < w.arc.pitch[0] || pitch > w.arc.pitch[1]) continue;
        solution = {e, yaw, pitch, dist}; break;
      }
      const slew = w.spec.slew * dt * (0.5 + 0.5 * crew);
      const goalYaw = solution ? solution.yaw : clampN(0, w.arc.yaw[0], w.arc.yaw[1]), goalPitch = solution ? solution.pitch : clampN(0, w.arc.pitch[0], w.arc.pitch[1]);
      w.yaw = clampN(w.yaw + clampN(goalYaw - w.yaw, -slew, slew), w.arc.yaw[0], w.arc.yaw[1]);
      w.pitch = clampN(w.pitch + clampN(goalPitch - w.pitch, -slew, slew), w.arc.pitch[0], w.arc.pitch[1]);
      if (!solution) continue;
      const fixed = w.arc.yaw[1] - w.arc.yaw[0] <= 12;
      const tolerance = fixed ? 2.5 : Math.max(0.35, Math.atan2(solution.e.hv.radius, solution.dist) / D2R * 0.5);
      if (Math.abs(w.yaw - solution.yaw) > tolerance || Math.abs(w.pitch - solution.pitch) > tolerance) continue;
      if (w.lastTarget !== solution.e.index) { w.lastTarget = solution.e.index; event(t, "engage", u, {weapon: w.id, target: solution.e.id}); }
      const spread = w.spec.spread / D2R * (1.6 - 0.6 * u.hp / u.perf.hpMax) * (1 + 1.5 * (1 - crew));
      while (w.cool <= 1e-9 && w.rounds > 0) {
        const ldir = fromMountAngles(w.frame, w.yaw + gauss() * spread, w.pitch + gauss() * spread);
        const wdir = rotOut(u.s, ldir);
        const vel = add(uv, mul(wdir, w.spec.speed)), ttl = w.spec.range / w.spec.speed * 1.15;
        if (!clearLine(u, from, vel, ttl)) break;   // whole flight, not just to the target: a miss keeps flying
        if (shots.length >= BATTLE.maxShots) throw Error("shot table overflow");
        const row = {t: r1(t), u: u.index, w: wi, tgt: solution.e.index, a: [r3(w.yaw), r3(w.pitch)], p: from.map(r1), v: vel.map(r1), ttl: Math.round(ttl * 100) / 100, hit: -1, end: r1(t + ttl), dmg: w.spec.damage};
        shots.push(row); live.push({row, pos: from, vel, born: t, owner: u});
        w.rounds--; w.fired++; w.cool += w.spec.interval; stats[u.teamIndex].roundsFired++;
        if (w.rounds === 0) event(t, "magazine empty", u, {weapon: w.id});
      }
    }
  }
  function ballistics(t) {
    for (let i = live.length - 1; i >= 0; i--) {
      const b = live[i], a = b.pos, nv = add(b.vel, [0, 0, -g * dt]), nb = add(a, mul(add(b.vel, nv), dt / 2));
      let best = null;
      for (const o of units) {
        if (!o.alive || o === b.owner) continue;
        const f = segmentHitsEllipsoid(o.s, o.hv, a, nb);
        if (f !== null && (!best || f < best.f)) best = {o, f};
      }
      if (best) {
        const o = best.o, dmg = b.row.dmg * (1 - o.perf.armor), shooter = b.owner, at = add(a, mul(sub(nb, a), best.f));
        b.row.hit = o.index; b.row.end = r1(t + best.f * dt);
        if (o.teamIndex !== shooter.teamIndex) { stats[shooter.teamIndex].hits++; stats[shooter.teamIndex].damageDealt += dmg; shooter.weapons[b.row.w].hits++; }
        else stats[o.teamIndex].friendlyFire += dmg;
        applyDamage(o, dmg, at, t, "fire", shooter.id);
        live.splice(i, 1); continue;
      }
      b.pos = nb; b.vel = nv;
      if (t - b.born >= b.row.ttl || nb[2] < 0) live.splice(i, 1);
    }
  }
  // ---- hull-to-hull collisions (both sides damaged, scaled by closing speed and mass ratio)
  function collisions(t) {
    const alive = units.filter(u => u.alive);
    for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
      const A = alive[i], B = alive[j], key = A.index + ":" + B.index;
      if (len(sub(A.s.pos, B.s.pos)) >= (A.hv.mean + B.hv.mean) * 0.75 || (bumped.get(key) ?? -1e9) > t - 2) continue;
      bumped.set(key, t);
      const rel = len(sub(velocity(A.s), velocity(B.s))), m = A.perf.mass + B.perf.mass, mid = mul(add(A.s.pos, B.s.pos), 0.5);
      event(t, "collision", A, {with: B.id, closing: r1(rel)});
      stats[A.teamIndex].collisions++; if (B.teamIndex !== A.teamIndex) stats[B.teamIndex].collisions++;
      const dA = rel * 3 * B.perf.mass / m, dB = rel * 3 * A.perf.mass / m;
      stats[A.teamIndex].collisionDamage += dA; stats[B.teamIndex].collisionDamage += dB;
      applyDamage(A, dA, mid, t, "collision", B.id);
      applyDamage(B, dB, mid, t, "collision", A.id);
    }
  }
  // ---- main loop: detect -> decide (shared snapshot) -> move -> collide -> shoot -> ballistics -> verdict
  detect(0); saveFrame(0);
  const steps = Math.round(end / dt);
  for (let k = 1; k <= steps; k++) {
    const t = k * dt;
    cover = cloudCover(t, coverPhase);
    const alive = units.filter(u => u.alive);
    const cmds = alive.map(u => {
      const cmd=intent(u,t);
      if(mission&&u.role==='flagship'&&!['avoid','recover'].includes(u.mode)){u.mode='delivery';return [u,deliveryCourse(mission[u.teamIndex],u)];}
      return [u,cmd];
    });
    for (const [u, c] of cmds) fly(u, c);
    collisions(t);
    detect(t);
    for (const u of alive) if (u.alive) fireControl(u, t);
    ballistics(t);
    const f0 = flagshipOf(0), f1 = flagshipOf(1);
    let missionChanged=false;
    if(mission){verdict=stepDeliveryMission(mission,[f0,f1],{t,dt,timeout:k===steps,onEvent:(status,u)=>{missionChanged=true;event(t,'delivery '+status,u);}});}
    else if (!f0.alive || !f1.alive) {
      verdict = !f0.alive && !f1.alive ? {winner: null, reason: "mutual destruction", t: r1(t)} : {winner: nations[f0.alive ? 0 : 1].id, reason: "flagship destroyed", t: r1(t)};
    } else if (k === steps) {
      const frac = u => u.hp / u.perf.hpMax, fleet = ti => teamsOf(ti).reduce((s, u) => s + u.hp, 0) / teamsOf(ti).reduce((s, u) => s + u.perf.hpMax, 0);
      const a = frac(f0), b = frac(f1);
      if (Math.abs(a - b) > 0.01) verdict = {winner: nations[a > b ? 0 : 1].id, reason: "timeout: flagship integrity", t: r1(t)};
      else if (Math.abs(fleet(0) - fleet(1)) > 0.01) verdict = {winner: nations[fleet(0) > fleet(1) ? 0 : 1].id, reason: "timeout: fleet integrity", t: r1(t)};
      else verdict = {winner: null, reason: "timeout: draw", t: r1(t)};
    }
    if (t + 1e-9 >= nextFrame + BATTLE.frameEvery || verdict || missionChanged) { saveFrame(t); nextFrame = Math.round(t); }
    if (verdict) break;
  }
  event(verdict.t, "verdict", null, {winner: verdict.winner, reason: verdict.reason});
  for (const u of units) for (const w of u.weapons) if (w.initial !== w.rounds + w.fired) throw Error("ammunition conservation failure");
  if (shots.length !== stats.reduce((s, x) => s + x.roundsFired, 0)) throw Error("shot table mismatch");
  return {
    version: 4, ruleset: mission ? (arcadeModules?'SKY-SERVICE 1.1':serviceProtocol?'SKY-SERVICE 1.0':DELIVERY_RULES.id)+' / v'+nations[0].version : nations[0].version===3?'SKY-BAT 1.1 (expanded roster)':BATTLE.ruleset, mode: "battle", seed, swap, minutes, dt, clouds, ...(arcadeMotion?{motionModel:"sky-arcade-motion/1"}:{}),
    ...(mission?{delivery:{rules:serviceProtocol?{...DELIVERY_RULES,id:arcadeModules?'SKY-SERVICE 1.1':'SKY-SERVICE 1.0',protocol:arcadeModules?'neutral-arcade-modules':'neutral-service'}:DELIVERY_RULES,stations:mission.map(m=>({team:m.team,station:m.station,grade:m.grade})),final:deliverySnapshot(mission)}}:{}),
    units: units.map(u => ({index: u.index, team: u.team, id: u.id, name: u.name, role: u.role, doctrine: u.doctrine, hpMax: u.perf.hpMax, armor: u.perf.armor, vmax: r1(u.perf.vmax), turnDeg: r1(u.perf.turn / D2R), hit: {centre: u.hv.centre.map(r1), semi: u.hv.semi.map(r1)},
      weapons: u.weapons.map(w => ({id: w.id, class: w.cls, at: w.at.map(r1), arc: w.arc, frame: w.frame, yawJoint: w.yawJoint, pitchJoint: w.pitchJoint, initial: w.initial, remaining: w.rounds, fired: w.fired, hits: w.hits, disabled: w.disabled}))})),
    stats: stats.map(s => ({...s, damageDealt: r1(s.damageDealt), damageTaken: r1(s.damageTaken), collisionDamage: r1(s.collisionDamage), friendlyFire: r1(s.friendlyFire), accuracy: s.roundsFired ? Math.round(s.hits / s.roundsFired * 1000) / 1000 : 0})),
    verdict, frames, shots, events
  };
}

// Replay sampling for the battle viewer (interpolates continuous kinematics between 1 s frames).
export function sampleBattle(match, time) {
  const f = match.frames, t = clampN(time, f[0].t, f[f.length - 1].t);
  let lo = 0, hi = f.length - 1;
  while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (f[m].t <= t) lo = m; else hi = m - 1; }
  const a = f[lo], b = f[Math.min(lo + 1, f.length - 1)];
  if (a === b || t === a.t) return a;
  const k = (t - a.t) / (b.t - a.t), L = (x, y) => x + (y - x) * k;
  return {...a, t, hulls: a.hulls.map((h, i) => { const n = b.hulls[i]; if (!n.alive) return h; return {...h, p: h.p.map((x, j) => L(x, n.p[j])), psi: h.psi + wrap(n.psi - h.psi) * k, gamma: L(h.gamma, n.gamma), roll: L(h.roll, n.roll), hp: L(h.hp, n.hp), w: h.w.map((q, j) => [L(q[0], n.w[j][0]), L(q[1], n.w[j][1]), q[2], q[3]])}; })};
}
export function shotPosition(s, time) {
  const dt = time - s.t;
  if (dt < 0 || time > s.end) return null;
  return [s.p[0] + s.v[0] * dt, s.p[1] + s.v[1] * dt, s.p[2] + s.v[2] * dt - 0.5 * BATTLE.gravity * dt * dt];
}
// Pose state for the shared renderer: weapon angles drive their declared aim joints.
export function aimState(unit, frameHull) {
  const aim = {};
  unit.weapons.forEach((w, j) => { if (w.yawJoint) aim[w.yawJoint] = frameHull.w[j][0]; if (w.pitchJoint) aim[w.pitchJoint] = frameHull.w[j][1]; });
  return {phase: "course", aim};
}
