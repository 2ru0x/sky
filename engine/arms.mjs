// SKY-BAT: game armament catalog for the fictional league.
// All numbers are synthetic game quantities tuned for play, not real weapon data.
// range m, speed m/s (muzzle), interval s between rounds, damage hit points per round,
// spread rad (1-sigma dispersion), slew deg/s (turret traverse/elevation), arms budget points,
// volume bay credits for the mount, perVolume rounds of stowage per bay credit.
export const WEAPONS = Object.freeze({
  battery: Object.freeze({range: 4000, speed: 600, interval: 5.0, damage: 60, spread: 0.0030, slew: 12, arms: 8, volume: 5, perVolume: 20, hp: 140, roles: ["flagship"]}),
  cannon: Object.freeze({range: 2500, speed: 750, interval: 1.5, damage: 14, spread: 0.0040, slew: 30, arms: 4, volume: 2, perVolume: 60, hp: 70, roles: ["flagship", "support"]}),
  gun: Object.freeze({range: 1200, speed: 850, interval: 0.25, damage: 2.5, spread: 0.0060, slew: 90, arms: 2, volume: 1, perVolume: 400, hp: 30, roles: ["flagship", "support"]})
});
export const ARMS_LIMITS = Object.freeze({perHull: 16, rounds: 5000});
export const DOCTRINES = Object.freeze({
  flagship: Object.freeze(["broadside", "advance", "evade"]),
  support: Object.freeze(["screen", "strike", "intercept"])
});
export const DEFAULT_DOCTRINE = Object.freeze({flagship: "broadside", support: "screen"});
// Designers keep their own modelling axes; they only declare which local axis is the bow (Z stays up).
export const FORWARD_AXES = Object.freeze(["+x", "-x", "+y", "-y"]);
export function toHullFrame(v, forward = "+x") {
  return forward === "+x" ? v : forward === "-x" ? [-v[0], -v[1], v[2]] : forward === "+y" ? [v[1], -v[0], v[2]] : [-v[1], v[0], v[2]];
}

const isId = s => typeof s === "string" && /^[a-z][a-z0-9-]{0,47}$/.test(s);
const range2 = (r, lo, hi) => Array.isArray(r) && r.length === 2 && r.every(x => Number.isFinite(x) && x >= lo && x <= hi) && r[0] < r[1];
const allowed = (o, ks) => o && typeof o === "object" && !Array.isArray(o) && Object.keys(o).every(k => ks.includes(k));

export function ammoVolume(w) {
  return Math.ceil(w.rounds / WEAPONS[w.class].perVolume);
}

// Joints that a weapon may drive must carry an "aim" rotate motion (cosmetic turret articulation).
export function aimJoints(visual) {
  return new Set((visual.rig?.joints ?? []).filter(j => j.motions.some(m => m.channel === "aim" && m.type === "rotate")).map(j => j.id));
}
// Mount frame: yaw (deg) turns the mount's zero bearing away from the bow; roll 180 mounts it upside down (ventral).
export function mountFrame(w) { return {yaw: w.frame?.yaw ?? 0, roll: w.frame?.roll ?? 0}; }

// Mount references resolve against the designer's own visual parts or rig joints.
export function visualAnchors(visual) {
  const ids = new Set(visual.parts.map(p => p.id));
  for (const j of visual.rig?.joints ?? []) ids.add(j.id);
  return ids;
}

export function validateArms(h) {
  if (h.scale !== undefined && !(Number.isFinite(h.scale) && h.scale >= 0.05 && h.scale <= 1000)) throw Error("invalid hull scale");
  if (h.doctrine !== undefined && !DOCTRINES[h.role]?.includes(h.doctrine)) throw Error("invalid doctrine");
  if (h.forward !== undefined && !FORWARD_AXES.includes(h.forward)) throw Error("invalid forward axis");
  const ws = h.weapons ?? [];
  if (!Array.isArray(ws) || ws.length > ARMS_LIMITS.perHull) throw Error("invalid weapons list");
  const ids = new Set(), anchors = h.visual?.parts ? visualAnchors(h.visual) : new Set();
  let arms = 0, volume = 0;
  for (const w of ws) {
    if (!allowed(w, ["id", "class", "mount", "offset", "arc", "rounds", "frame", "yawJoint", "pitchJoint"])) throw Error("unknown or invalid weapon field");
    if (w.frame !== undefined && !(allowed(w.frame, ["yaw", "roll"]) && (w.frame.yaw === undefined || (Number.isFinite(w.frame.yaw) && Math.abs(w.frame.yaw) <= 180)) && (w.frame.roll === undefined || w.frame.roll === 0 || w.frame.roll === 180))) throw Error("invalid weapon frame: " + w.id);
    for (const k of ["yawJoint", "pitchJoint"]) if (w[k] !== undefined && !(h.visual && aimJoints(h.visual).has(w[k]))) throw Error(k + " must reference a rig joint with an aim motion: " + w.id);
    if (!isId(w.id) || ids.has(w.id)) throw Error("invalid weapon id");
    ids.add(w.id);
    const spec = WEAPONS[w.class];
    if (!spec || !spec.roles.includes(h.role)) throw Error("weapon class not allowed for role: " + w.id);
    if (!anchors.has(w.mount)) throw Error("weapon mount must reference a visual part or rig joint: " + w.id);
    if (w.offset !== undefined && !(Array.isArray(w.offset) && w.offset.length === 3 && w.offset.every(x => Number.isFinite(x) && Math.abs(x) <= 10000))) throw Error("invalid weapon offset");
    if (!allowed(w.arc, ["yaw", "pitch"]) || !range2(w.arc.yaw, -180, 180) || !range2(w.arc.pitch, -90, 90)) throw Error("invalid weapon arc: " + w.id);
    if (!Number.isSafeInteger(w.rounds) || w.rounds < 0 || w.rounds > ARMS_LIMITS.rounds) throw Error("invalid round count: " + w.id);
    arms += spec.arms;
    volume += spec.volume + ammoVolume(w);
  }
  return {arms, volume, mounts: ws.length};
}
