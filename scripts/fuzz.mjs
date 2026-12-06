#!/usr/bin/env node
// SKY-BAT design fuzzer: random rule-legal fleets built on a template nation's visuals.
// usage: node scripts/fuzz.mjs [--designs N] [--seeds S] [--minutes M]
// Reports engine faults (must be 0) and designs that dominate both fixtures (exploit candidates). Not a balance tool.
import {readFileSync} from 'node:fs';
import {validateNation} from '../sdk/validate.mjs';
import {CATALOG, hullLedger} from '../engine/catalog.mjs';
import {WEAPONS, DOCTRINES} from '../engine/arms.mjs';
import {simulateBattle, checkSizeClass, hitVolume, BATTLE} from '../engine/battle.mjs';

export function lcg(seed) { let r = seed >>> 0; return () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; }; }
const pick = (rand, a) => a[Math.floor(rand() * a.length)];
const int = (rand, a, b) => a + Math.floor(rand() * (b - a + 1));

function randomHull(rand, tmpl, role, id) {
  const h = JSON.parse(JSON.stringify(tmpl));
  h.id = id; h.name = id; h.role = role;
  const extras = Object.keys(CATALOG).filter(k => k !== "hull" && k !== "drive");
  h.parts = ["hull", "drive", ...Array.from({length: int(rand, 0, role === "flagship" ? 6 : 3)}, () => pick(rand, extras))];
  h.supplies = int(rand, 0, 4);
  h.doctrine = pick(rand, DOCTRINES[role]);
  // scale anywhere inside the size class
  const base = 2 * Math.max(...hitVolume({...h, scale: 1}).semi), [lo, hi] = BATTLE.size[role];
  h.scale = Math.round((lo + rand() * (hi - lo)) / base * 1000) / 1000;
  const mounts = [...h.visual.parts.map(p => p.id), ...(h.visual.rig?.joints ?? []).map(j => j.id)];
  const classes = Object.keys(WEAPONS).filter(c => WEAPONS[c].roles.includes(role));
  h.weapons = Array.from({length: int(rand, 0, role === "flagship" ? 8 : 4)}, (_, i) => {
    const cls = pick(rand, classes), y0 = int(rand, -180, 170), p0 = int(rand, -90, 80);
    const w = {id: "w" + i, class: cls, mount: pick(rand, mounts), arc: {yaw: [y0, int(rand, y0 + 1, 180)], pitch: [p0, int(rand, p0 + 1, 90)]}, rounds: int(rand, 0, WEAPONS[cls].perVolume * 3)};
    if (rand() < 0.4) w.frame = {yaw: int(rand, -180, 180), roll: rand() < 0.3 ? 180 : 0};
    if (rand() < 0.3) w.offset = [rand() - 0.5, rand() - 0.5, rand() - 0.5];
    return w;
  });
  return h;
}
// keeps drawing until the design passes the referee's own admission (ledger, bay, arms, size class)
export function randomNation(rand, tmpl, id) {
  for (let attempt = 0; attempt < 500; attempt++) {
    const flag = tmpl.hulls.find(h => h.role === "flagship"), esc = tmpl.hulls.find(h => h.role === "support");
    const n = {version: 2, id, name: id, motto: "fuzz", history: "fuzz", preference: pick(rand, ["steady", "swift", "reserve"]),
      hulls: [randomHull(rand, flag, "flagship", id + "-f"), ...Array.from({length: int(rand, 0, 3)}, (_, i) => randomHull(rand, esc, "support", id + "-s" + i))]};
    // trim each hull's armament until its own bay fits (national budgets are checked below)
    for (const h of n.hulls) while (h.weapons.length) { try { hullLedger(h); break; } catch { h.weapons.pop(); } }
    try { validateNation(n); n.hulls.forEach(h => checkSizeClass(h)); return n; } catch { /* draw again */ }
  }
  throw Error("fuzzer could not draw a legal design");
}
// engine invariants that must hold for any legal match
export function invariantFaults(m) {
  const faults = [], R = BATTLE.arena + 4000;
  const finite = x => typeof x !== "number" || Number.isFinite(x);
  m.frames.forEach((f, k) => f.hulls.forEach((h, i) => {
    const u = m.units[i];
    if (![...h.p, h.psi, h.gamma, h.speed, h.hp, h.prop, h.bridge, ...h.w.flat()].every(finite)) faults.push(`non-finite state t=${f.t} ${u.id}`);
    if (h.hp < 0 || h.hp > u.hpMax + 1e-6) faults.push(`hp out of bounds t=${f.t} ${u.id}`);
    if (Math.hypot(h.p[0], h.p[1]) > R || h.p[2] < 0 || h.p[2] > BATTLE.ceiling + 1000) faults.push(`left the arena t=${f.t} ${u.id}`);
    if (k && !m.frames[k - 1].hulls[i].alive && h.alive) faults.push(`resurrected ${u.id}`);
  }));
  if (!m.shots.every(s => [...s.p, ...s.v, s.ttl, s.end].every(finite))) faults.push("non-finite shot");
  if (!m.shots.every(s => s.u !== s.hit)) faults.push("self hit");
  return faults;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), flag = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : Number(args[i + 1]); };
  const designs = flag('--designs', 40), seeds = flag('--seeds', 2), minutes = flag('--minutes', 60);
  const load = p => JSON.parse(readFileSync(new URL('../tests/fixtures/' + p + '.json', import.meta.url), 'utf8'));
  const fixtures = [load('arken'), load('fronsen')], rand = lcg(20261207);
  const report = {designs, faults: [], dominant: [], slowestMs: 0, largestReplayMB: 0, mostShots: 0};
  for (let d = 0; d < designs; d++) {
    const n = randomNation(rand, fixtures[d % 2], "fz" + d);
    let wins = 0, games = 0;
    for (const fx of fixtures) for (let s = 1; s <= seeds; s++) for (const swap of [false, true]) {
      const t0 = performance.now(), m = simulateBattle([n, fx], {seed: s * 104729 + d, swap, minutes}), ms = performance.now() - t0;
      report.slowestMs = Math.max(report.slowestMs, Math.round(ms));
      report.largestReplayMB = Math.max(report.largestReplayMB, Math.round(JSON.stringify(m).length / 1e5) / 10);
      report.mostShots = Math.max(report.mostShots, m.shots.length);
      for (const f of invariantFaults(m)) report.faults.push(n.id + ": " + f);
      games++; if (m.verdict.winner === n.id) wins++;
    }
    if (wins / games >= 0.9) report.dominant.push({id: n.id, winRate: wins / games, flagship: {parts: n.hulls[0].parts, doctrine: n.hulls[0].doctrine, scale: n.hulls[0].scale, weapons: n.hulls[0].weapons.map(w => w.class + ":" + w.rounds)}, escorts: n.hulls.slice(1).map(h => h.doctrine + "/" + h.weapons.length + "w")});
  }
  console.log(JSON.stringify(report, null, 2));
  if (report.faults.length) process.exitCode = 1;
}
