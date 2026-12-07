// SKY-BAT spectator effects: smoke, fire, explosions, muzzle flash, falling wrecks.
// Pure presentation: everything is derived from the replay (frames, shot table, events) and the
// playback time, with deterministic hash jitter, so scrubbing backwards shows the same picture.
// Nothing here feeds back into the referee or the replay.
import {sampleBattle, shotPosition} from '../engine/battle.mjs';

const fxHash = (a, b) => { let h = Math.imul(a * 374761393 + b * 668265263, 1274126177) >>> 0; h = Math.imul(h ^ (h >>> 13), 1103515245) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };
const fxClamp = (x, a, b) => Math.max(a, Math.min(b, x));
function fxOut(h, v) {   // hull frame -> world offset (heading psi, climb gamma)
  const cp = Math.cos(h.psi), sp = Math.sin(h.psi), cg = Math.cos(h.gamma), sg = Math.sin(h.gamma);
  const x = v[0] * cg - v[2] * sg, z = v[0] * sg + v[2] * cg;
  return [x * cp - v[1] * sp, x * sp + v[1] * cp, z];
}
const fxAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const FX_WIND = [3.5, 1.2];          // m/s drift for smoke, cosmetic
const FX_FALL = 9.81 * 0.55;         // wreck sink acceleration (drag-limited), cosmetic

const fxCache=new WeakMap();
export function fxEventUnit(match,event){return match.units.find(u=>u.team===event.team&&u.id===event.hull);}
export function fxIndex(match) {
  if (fxCache.has(match)) return fxCache.get(match);
  const byId = new Map(match.units.map(u => [JSON.stringify([u.team,u.id]), u.index])), deaths = new Map(), blasts = [];
  for (const e of match.events) {
    const i = byId.get(JSON.stringify([e.team,e.hull]));
    if (e.type === "destroyed" && i !== undefined) deaths.set(i, e.t);
    if ((e.type === "weapon disabled" || e.type === "collision") && i !== undefined) blasts.push({t: e.t, i, weapon: e.weapon ?? null, big: e.type === "collision"});
  }
  const result={deaths,blasts};fxCache.set(match,result);return result;
}
// dead hulls keep sinking and tumbling instead of freezing in the sky
export function fxWreck(match, i, T, x) {
  const td = fxIndex(match).deaths.get(i);
  if (td === undefined || T <= td) return x;
  const dt = T - td, z = Math.max(0, x.p[2] - 0.5 * FX_FALL * dt * dt);
  return {...x, p: [x.p[0] + Math.cos(x.psi) * x.speed * 0.4 * Math.min(dt, 12), x.p[1] + Math.sin(x.psi) * x.speed * 0.4 * Math.min(dt, 12), z], gamma: -Math.min(0.9, dt * 0.06), roll: x.roll + dt * 0.08};
}
function puff(ctx, q, r, rgb, a) {
  if (a <= 0.004 || r < 0.6) return;
  const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], r);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.6, `rgba(${rgb},${a * 0.55})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 7); ctx.fill();
}
function fireball(ctx, q, r, heat) {   // heat 1 -> 0 over the fireball's life
  if (r < 0.8) return;
  const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], r);
  g.addColorStop(0, `rgba(255,${Math.round(200 + 55 * heat)},${Math.round(150 * heat)},${0.95 * heat})`);
  g.addColorStop(0.35, `rgba(255,${Math.round(120 + 60 * heat)},40,${0.8 * heat})`);
  g.addColorStop(0.7, `rgba(170,45,20,${0.45 * heat})`); g.addColorStop(1, 'rgba(60,20,10,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 7); ctx.fill();
  // Offset warm lobes provide a painterly, nonuniform silhouette.
  for (let j = 0; j < 4; j++) {
    const a = j * 2.39996 + heat * 2;
    const c = [q[0] + Math.cos(a) * r * .36, q[1] + Math.sin(a) * r * .28];
    puff(ctx, c, r * (.35 + .05 * j), "255,138,42", heat * .27);
  }
  puff(ctx, [q[0], q[1] - r * .08], r * .28, "255,231,164", heat * .52);
}

// view = {project(worldPoint) -> [sx, sy, depth], k: pixels per metre}
export function drawEffects(ctx, match, T, view) {
  const {project, k} = view, fx = fxIndex(match);
  const prev = ctx.globalCompositeOperation;
  // 1. smoke trails from damaged hulls (and from sinking wrecks): puffs emitted along the recorded path
  for (const u of match.units) {
    const size = Math.max(...u.hit.semi), td = fx.deaths.get(u.index) ?? Infinity, life = u.role === "flagship" ? 26 : 12, step = u.role === "flagship" ? 0.6 : 0.4;
    for (let tau = Math.max(0, Math.floor((T - life) / step) * step); tau <= T; tau += step) {
      const st = sampleBattle(match, tau), h = fxWreck(match, u.index, tau, st.hulls[u.index]), frac = h.hp / u.hpMax;
      const dead = tau > td; if (!dead && frac > 0.6) continue;
      if (dead && tau > td + 45) continue;
      const age = T - tau, n = Math.round(tau / step), j = fxHash(u.index, n);
      const src = fxAdd(h.p, fxOut(h, [-u.hit.semi[0] * (0.55 + 0.35 * j) + u.hit.centre[0], (fxHash(n, u.index) - 0.5) * u.hit.semi[1], u.hit.centre[2]]));
      const p = [src[0] + FX_WIND[0] * age, src[1] + FX_WIND[1] * age, src[2] + (2 + 3 * j) * age];
      const heavy = dead ? 1 : fxClamp((0.6 - frac) / 0.5, 0.15, 1);
      const r = (size * 0.12 + age * (1.5 + size * 0.05)) * (0.7 + 0.6 * j) * k;
      const shade = Math.round(70 - 40 * heavy);
      puff(ctx, project(p), r, `${shade},${shade},${shade + 4}`, (0.42 * heavy) * (1 - age / life));
    }
  }
  ctx.globalCompositeOperation = "lighter";
  // 2. fires on badly damaged / dying hulls: flickering hot spots on the hull surface
  for (const u of match.units) {
    const st = sampleBattle(match, T), h = fxWreck(match, u.index, T, st.hulls[u.index]), frac = h.hp / u.hpMax, td = fx.deaths.get(u.index);
    const burning = (h.alive && frac < 0.3) || (td !== undefined && T > td && T < td + 30);
    if (!burning) continue;
    const spots = u.role === "flagship" ? 5 : 2, tick = Math.floor(T * 12);
    for (let s = 0; s < spots; s++) {
      const a = fxHash(u.index * 31 + s, 7), b = fxHash(u.index * 31 + s, 11), flick = 0.65 + 0.35 * fxHash(s + tick * 13, u.index);
      const local = [u.hit.centre[0] + (a - 0.6) * u.hit.semi[0] * 1.3, u.hit.centre[1] + (b - 0.5) * u.hit.semi[1] * 1.3, u.hit.centre[2] + u.hit.semi[2] * 0.3];
      const q = project(fxAdd(h.p, fxOut(h, local)));
      fireball(ctx, q, Math.max(2.5, Math.max(...u.hit.semi) * 0.09 * k) * flick, 0.75 * flick);
    }
  }
  // 3. muzzle flashes and impact bursts from the shot table
  for (const s of match.shots) {
    if (s.t > T || T > s.end + 0.9) continue;
    const heavy = match.units[s.u].weapons[s.w].class === "battery", since = T - s.t;
    if (since < (heavy ? 0.18 : 0.07)) fireball(ctx, project(s.p), (heavy ? 7 : 2.5) * (1 - since * 3) + 1.5, 0.9);
    if (s.hit >= 0 && T >= s.end) {
      const age = (T - s.end) / (heavy ? 0.9 : 0.4); if (age > 1) continue;
      const p = shotPosition(s, s.end); if (!p) continue;
      const q = project(p);
      fireball(ctx, q, ((heavy ? 14 : 4) * (0.6 + age) * Math.max(0.6, Math.min(2.5, k * 6))), 1 - age);
      for (let n = 0; n < (heavy ? 7 : 3); n++) {   // sparks
        const ang = fxHash(s.u * 7919 + n, Math.round(s.t * 10)) * 6.283, d = (heavy ? 26 : 9) * age * (0.5 + fxHash(n, s.w));
        ctx.fillStyle = `rgba(255,220,140,${1 - age})`; ctx.fillRect(q[0] + Math.cos(ang) * d, q[1] + Math.sin(ang) * d - 4 * age * age, 1.6, 1.6);
      }
    }
  }
  // 4. localized blasts: mounts knocked out, hull collisions
  for (const b of fx.blasts) {
    const age = (T - b.t) / (b.big ? 2.2 : 1.4); if (age < 0 || age > 1) continue;
    const u = match.units[b.i], h = sampleBattle(match, b.t).hulls[b.i], w = b.weapon ? u.weapons.find(x => x.id === b.weapon) : null;
    const q = project(fxAdd(h.p, fxOut(h, w ? w.at : u.hit.centre)));
    fireball(ctx, q, (b.big ? 40 : 16) * (0.4 + age) * Math.max(0.8, Math.min(3, k * 4)), 1 - age);
  }
  // 5. destruction: fireball, shock ring, debris arcs
  for (const [i, td] of fx.deaths) {
    const dt = T - td; if (dt < 0 || dt > 7) continue;
    const u = match.units[i], h = sampleBattle(match, td).hulls[i], size = Math.max(...u.hit.semi), q = project(fxAdd(h.p, fxOut(h, u.hit.centre)));
    const R = size * (u.role === "flagship" ? 1.5 : 1.8) * k;
    // chained secondary blasts along a big hull before the main fireball fades
    if (u.role === "flagship") for (let n = 0; n < 4; n++) {
      const t0 = 0.4 + n * 0.7 + fxHash(i, n) * 0.4, a2 = (dt - t0) / 1.2; if (a2 < 0 || a2 > 1) continue;
      const local = [u.hit.centre[0] + (fxHash(i + n, 17) - 0.5) * u.hit.semi[0] * 1.6, u.hit.centre[1] + (fxHash(i + n, 19) - 0.5) * u.hit.semi[1] * 1.6, u.hit.centre[2]];
      fireball(ctx, project(fxAdd(h.p, fxOut(h, local))), size * 0.45 * k * (0.5 + a2), 1 - a2);
    }
    fireball(ctx, q, R * (0.35 + 0.9 * Math.sqrt(Math.min(dt, 2.5) / 2.5)), fxClamp(1 - dt / 4, 0, 1));
    if (dt < 1.8) { ctx.strokeStyle = `rgba(255,236,200,${0.55 * (1 - dt / 1.8)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q[0], q[1], R * (0.4 + dt * 1.6), 0, 7); ctx.stroke(); ctx.lineWidth = 1; }
    const pieces = u.role === "flagship" ? 28 : 10;
    for (let n = 0; n < pieces; n++) {
      const az = fxHash(i * 101 + n, 3) * 6.283, el = fxHash(i * 101 + n, 5) * 1.2 - 0.2, sp = size * (0.6 + fxHash(n, i)) * 0.9;
      const p = fxAdd(h.p, [Math.cos(az) * Math.cos(el) * sp * dt, Math.sin(az) * Math.cos(el) * sp * dt, Math.sin(el) * sp * dt - 4.9 * dt * dt]);
      const pq = project(p), hot = fxClamp(1 - dt / 3, 0, 1);
      const chip = Math.max(1.4, Math.min(7, size * k * .035)) * (.7 + fxHash(i, n));
      ctx.save(); ctx.translate(pq[0], pq[1]); ctx.rotate(az + dt * (.8 + fxHash(n, i)));
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = `rgba(49,43,40,${0.85 * (1 - dt / 7)})`;
      ctx.beginPath(); ctx.moveTo(-chip, -chip * .25); ctx.lineTo(chip * .6, -chip * .6); ctx.lineTo(chip, chip * .35); ctx.lineTo(-chip * .4, chip * .6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(255,166,69,${hot * (1 - dt / 7)})`; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
    }
  }
  ctx.globalCompositeOperation = prev;
}
