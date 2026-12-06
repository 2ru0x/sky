// SKY-BAT 1.0 stabilization gate: frozen ruleset, golden match, mirror fairness, fuzzed legal designs.
import {readFileSync} from 'node:fs';
import {simulateBattle, checkSizeClass, BATTLE} from '../engine/battle.mjs';
import {WEAPONS, ARMS_LIMITS, DOCTRINES, DEFAULT_DOCTRINE} from '../engine/arms.mjs';
import {CATALOG, BUDGET, BAY_LIMIT} from '../engine/catalog.mjs';
import {lcg, randomNation, invariantFaults} from '../scripts/fuzz.mjs';
// frozen reference fleets (SKY-BAT 1.0 fixtures): independent of the nations' live submissions
const load = p => JSON.parse(readFileSync(new URL('./fixtures/' + p + '.json', import.meta.url), 'utf8'));
const clone = x => JSON.parse(JSON.stringify(x));
const a = load('arken'), b = load('fronsen'), wing = load('wing');
const results = [];
const check = (name, fn) => { if (!fn()) throw Error("failed: " + name); results.push(name); };
const rejects = fn => { try { fn(); return false; } catch { return true; } };
const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16).padStart(8, "0"); };

// ---- frozen ruleset. Changing any rule number or engine behaviour must be deliberate:
// bump BATTLE.ruleset, update both fingerprints below, and record the change in TRACE.md.
const RULES_FINGERPRINT = "a7643482", GOLDEN_MATCH = "6d12fd9a";
const rulesNow = fnv(JSON.stringify({BATTLE, WEAPONS, ARMS_LIMITS, DOCTRINES, DEFAULT_DOCTRINE, CATALOG, BUDGET, BAY_LIMIT}));
const golden = simulateBattle([a, b], {seed: 1729}), goldenNow = fnv(JSON.stringify({ruleset: golden.ruleset, verdict: golden.verdict, stats: golden.stats, shots: golden.shots.length, events: golden.events.map(e => e.type + e.t), last: golden.frames.at(-1)}));
if (process.argv.includes("--print-fingerprints")) { console.log(JSON.stringify({rulesNow, goldenNow})); process.exit(0); }
check(`ruleset ${BATTLE.ruleset}: rule constants unchanged (${rulesNow})`, () => rulesNow === RULES_FINGERPRINT);
check(`ruleset ${BATTLE.ruleset}: golden match unchanged (${goldenNow})`, () => goldenNow === GOLDEN_MATCH && golden.ruleset === BATTLE.ruleset);

// ---- size classes
check("fixtures and the wing candidate are inside their size classes", () => [a, b, wing].every(n => n.hulls.every(h => checkSizeClass(h) > 0)));
check("shrunken flagship refused by the referee", () => { const n = clone(a); n.hulls[0].scale = 1; return rejects(() => simulateBattle([n, b], {minutes: 1})); });
check("oversized escort refused by the referee", () => { const n = clone(a); n.hulls[1].scale = 40; return rejects(() => simulateBattle([n, b], {minutes: 1})); });

// ---- live submissions must pass battle admission (schema, ledger, size classes)
import {readdirSync, existsSync} from 'node:fs';
for (const id of readdirSync(new URL('../nations/', import.meta.url))) {
  const f = new URL('../nations/' + id + '/nation.json', import.meta.url); if (!existsSync(f)) continue;
  const n = JSON.parse(readFileSync(f, 'utf8'));
  check(`submission ${id} passes battle admission`, () => !rejects(() => simulateBattle([n, n.id === a.id ? b : a], {minutes: 1})));
}
// ---- mirror fairness: identical fleets must not favour a spawn side or a submission slot
for (const base of [a, b]) {
  const B = clone(base); B.id = base.id + "-mirror";
  let slot0 = 0, side0 = 0, decisive = 0;
  for (let s = 1; s <= 10; s++) for (const swap of [false, true]) {
    const w = simulateBattle([base, B], {seed: s * 7919, swap}).verdict.winner;
    if (!w) continue;
    decisive++; if (w === base.id) slot0++; if ((w === base.id) !== swap) side0++;
  }
  check(`mirror ${base.id}: no slot bias (${slot0}/${decisive})`, () => decisive >= 10 && slot0 / decisive >= 0.3 && slot0 / decisive <= 0.7);
  check(`mirror ${base.id}: no spawn-side bias (${side0}/${decisive})`, () => side0 / decisive >= 0.3 && side0 / decisive <= 0.7);
}

// ---- fuzzed legal designs: no engine faults, deterministic, bounded cost
const rand = lcg(4242), fixtures = [a, b];
let slowest = 0, largest = 0, faults = [];
for (let d = 0; d < 16; d++) {
  const n = randomNation(rand, fixtures[d % 2], "fz" + d), opp = fixtures[(d + 1) % 2];
  const t0 = performance.now(), m = simulateBattle([n, opp], {seed: 900 + d, swap: d % 3 === 0});
  slowest = Math.max(slowest, performance.now() - t0); largest = Math.max(largest, JSON.stringify(m).length);
  faults.push(...invariantFaults(m).map(f => n.id + ": " + f));
  if (d === 0) check("fuzzed match is deterministic", () => JSON.stringify(simulateBattle([n, opp], {seed: 900, swap: true})) === JSON.stringify(m));
}
check(`16 fuzzed legal fleets: no invariant faults${faults.length ? " — " + faults.slice(0, 3).join("; ") : ""}`, () => faults.length === 0);
check(`worst fuzzed 60-min match within budget (${Math.round(slowest)} ms, ${(largest / 1e6).toFixed(1)} MB)`, () => slowest < 5000 && largest < 12e6);

console.log(results.join("\n"));
console.log(results.length + " stability checks passed");
