/**
 * RGC-3 Phase 0: deterministic per-seed sampling for a calibration case.input.
 * Uses the same initialized engine snapshot as server/sim-core.mjs.
 *
 * This is the sampling layer only.  Creating iter-0N.json, applying gates and
 * writing the ledger is a separate step so each iteration can carry a stable
 * inputHash, seedBlockId and engineSha.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { calibrationInputToFightArgs } from './adapt.mjs';
import { getSimContext } from '../server/sim-core.mjs';
import { quantile, median } from './evaluate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENGINE_PATH = path.join(ROOT, 'third_party/sgs-pei-jiang-engine.js');

export function sha256Text(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }
export function sha256Json(obj) { return sha256Text(JSON.stringify(obj)); }
export function readEngineSha() { return crypto.createHash('sha256').update(fs.readFileSync(ENGINE_PATH)).digest('hex'); }

/** Human-readable distribution summary for show; gates still consume raw samples. */
export function summarizeSamples(samples) {
  const n = samples.length;
  if (!n) throw new Error('no samples');
  const winners = samples.map((s) => s.outcome);
  const rates = Object.fromEntries(['A', 'B', 'D'].map((o) => [o, +(winners.filter((w) => w === o).length / n).toFixed(4)]));
  const nums = (f) => samples.map(f).filter(Number.isFinite);
  const dist = (vals) => ({ median: median(vals), p05: quantile(vals, .05), p95: quantile(vals, .95) });
  const unitMap = new Map();
  for (const s of samples) for (const u of s.units || []) {
    const k = `${u.side}|${u.name}`;
    if (!unitMap.has(k)) unitMap.set(k, { side: u.side, name: u.name, remain: [], kills: [], heals: [] });
    const v = unitMap.get(k);
    if (Number.isFinite(u.remainTroops)) v.remain.push(u.remainTroops);
    if (Number.isFinite(u.totalKill)) v.kills.push(u.totalKill);
    if (Number.isFinite(u.totalHeal)) v.heals.push(u.totalHeal);
  }
  return { n, outcomeRates: rates, rounds: dist(nums((s) => s.rounds)), remainTotal: dist(nums((s) => s.remainTotal)),
    totalKills: dist(nums((s) => s.totalKills)), totalHeals: dist(nums((s) => s.totalHeals)),
    units: [...unitMap.values()].map((v) => ({ side: v.side, name: v.name,
      remainMedian: median(v.remain), remainP05: quantile(v.remain, .05), remainP95: quantile(v.remain, .95),
      killsMedian: median(v.kills), healsMedian: median(v.heals) })) };
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function withSeed(seed, fn) {
  const old = Math.random; Math.random = mulberry32(seed);
  try { return fn(); } finally { Math.random = old; }
}

/** Common random numbers: same seeds for all up-to-3 iterations of one case. */
export function makeSeedBlock({ seedBlockId = 'rgc3-block-20261230-2000', base = 2026123000, count = 2000 } = {}) {
  return { seedBlockId, base, count, seeds: Array.from({ length: count }, (_, i) => base + i) };
}

function displayNamesForSide(mappedNames, members) {
  const m = new Map();
  for (let i = 0; i < mappedNames.length; i++) if (mappedNames[i]) m.set(mappedNames[i], members?.[i]?.name || mappedNames[i]);
  return m;
}

/**
 * Run one deterministic stream through SGZ.fight with collectStats=true.
 * Returns raw sample rows in the shape expected by calibration/evaluate.mjs.
 * `totalKills`/`totalHeals` are a *provisional* sum over all stats rows for
 * convenience; the authoritative game-side aggregation is still undecided.
 */
export function runCalibrationSeeds(input, wiki, seeds) {
  const m = calibrationInputToFightArgs(input, wiki);
  if (!m.ok) return { ok: false, status: 'BLOCKED_INPUT', errors: m.errors, unsupportedInputs: m.unsupportedInputs };
  const { SGZ, POOL } = getSimContext(wiki);
  const a = m.A, b = m.B;
  const nameA = displayNamesForSide(a.names, input.sides.A.members);
  const nameB = displayNamesForSide(b.names, input.sides.B.members);
  const startA = a.startTroops, startB = b.startTroops;
  const totalStartA = startA.reduce((s, v) => s + v, 0), totalStartB = startB.reduce((s, v) => s + v, 0);
  const samples = [];
  for (const seed of seeds) {
    const raw = withSeed(seed, () => SGZ.fight(POOL, a.names, a.troop, b.names, b.troop, a.bs, b.bs, a.eq, b.eq,
      a.add, b.add, a.inh, b.inh, null, a.camp, b.camp, true, a.red, b.red, a.startTroops, b.startTroops,
      a.firstTurnStats, b.firstTurnStats));
    const units = [];
    let totalKills = 0, totalHeals = 0;
    for (const s of raw.stats || []) {
      const side = s.side === '我' ? 'A' : 'B';
      const nm = (side === 'A' ? nameA : nameB).get(s.name) || s.name;
      const i = (side === 'A' ? a.names : b.names).indexOf(s.name);
      units.push({ side, name: nm, startTroops: i >= 0 ? (side === 'A' ? startA[i] : startB[i]) : null,
        remainTroops: Math.round(s.troopRemain ?? 0), totalKill: Math.round(s.totalKill ?? 0), totalHeal: Math.round(s.totalHeal ?? 0),
        rows: (s.rows || []).map((r) => ({ tag: r.tag || '', fires: r.fires ?? 0, dmg: Math.round(r.dmg ?? 0), heal: Math.round(r.heal ?? 0) })) });
      totalKills += Math.round(s.totalKill ?? 0); totalHeals += Math.round(s.totalHeal ?? 0);
    }
    samples.push({ seed, outcome: raw.winner, rounds: raw.rounds, endReason: raw.endReason, mainDeathSide: raw.mainDeathSide ?? null,
      remainA: Math.round(raw.remainA ?? 0), remainB: Math.round(raw.remainB ?? 0), remainTotal: Math.round((raw.remainA ?? 0) + (raw.remainB ?? 0)),
      startTotal: totalStartA + totalStartB, totalKills, totalHeals, units });
  }
  return { ok: true, nSamples: samples.length, samples,
    seedBlockId: null,
    inputSupport: { startTroops: true, learnedTactics: true, bingshu: true, redStars: true },
  };
}
