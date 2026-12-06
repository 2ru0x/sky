#!/usr/bin/env node
// Headless match runner: node scripts/battle.mjs [nationA.json] [nationB.json] [--seed N] [--swap] [--out replay.json]
import {readFile, writeFile} from 'node:fs/promises';
import {parseNation} from '../sdk/validate.mjs';
import {simulateBattle} from '../engine/battle.mjs';
const args = process.argv.slice(2), flag = k => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
const seed = Number(flag('--seed') ?? 1729), out = flag('--out'), swap = args.includes('--swap') ? (args.splice(args.indexOf('--swap'), 1), true) : false;
const files = args.length ? args : ['nations/arken/nation.json', 'nations/fronsen/nation.json'];
const nations = await Promise.all(files.map(async f => parseNation(await readFile(f, 'utf8'))));
const m = simulateBattle(nations, {seed, swap});
if (out) await writeFile(out, JSON.stringify(m));
console.log(JSON.stringify({verdict: m.verdict, stats: m.stats, units: m.units.map(u => ({team: u.team, id: u.id, role: u.role, doctrine: u.doctrine, hpMax: u.hpMax, weapons: u.weapons.map(w => ({id: w.id, fired: w.fired, hits: w.hits, remaining: w.remaining}))}))}, null, 2));
