#!/usr/bin/env node
// Seed sweep: node scripts/sweep.mjs [a.json b.json] [--seeds N] [--minutes M]
// Runs every seed with both spawn sides and reports wins/draws and mean statistics. Not a balance certificate.
import {readFile} from 'node:fs/promises';
import {parseNation} from '../sdk/validate.mjs';
import {simulateBattle} from '../engine/battle.mjs';
const args = process.argv.slice(2), flag = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : Number(args.splice(i, 2)[1]); };
const seeds = flag('--seeds', 10), minutes = flag('--minutes', 60);
const files = args.length ? args : ['nations/arken/nation.json', 'nations/fronsen/nation.json'];
const nations = await Promise.all(files.map(async f => parseNation(await readFile(f, 'utf8'))));
const tally = {draw: 0, [nations[0].id]: 0, [nations[1].id]: 0}, reasons = {}, sum = nations.map(() => ({roundsFired: 0, hits: 0, damageDealt: 0, losses: 0, weaponsDisabled: 0}));
let runs = 0;
for (let s = 1; s <= seeds; s++) for (const swap of [false, true]) {
  const m = simulateBattle(nations, {seed: s * 7919, swap, minutes});
  tally[m.verdict.winner ?? 'draw']++; reasons[m.verdict.reason] = (reasons[m.verdict.reason] ?? 0) + 1; runs++;
  m.stats.forEach((x, i) => { for (const k in sum[i]) sum[i][k] += x[k]; });
}
console.log(JSON.stringify({runs, wins: tally, reasons, mean: sum.map((x, i) => ({id: nations[i].id, ...Object.fromEntries(Object.entries(x).map(([k, v]) => [k, Math.round(v / runs * 10) / 10]))}))}, null, 2));
