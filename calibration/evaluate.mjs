/**
 * RGC-3 gate evaluator (pure functions; no file writes).
 *
 * See docs/CALIBRATION_LOOP.md §4. Actual and sims share this minimal shape:
 *   {outcome:'A'|'B'|'D', rounds:number, startTotal:number, remainTotal:number,
 *    totalKills:number, totalHeals:number, mechanismCoverage?:0..1,
 *    units:[{side:'A'|'B', name:string, startTroops:number, remainTroops:number}]}
 * Simulated records use `outcome` as A/B/D too (the engine winner field is alias).
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const LOOP_CONFIG = JSON.parse(fs.readFileSync(path.join(HERE, 'loop.config.json'), 'utf8'));

export function quantile(values, p = 0.5) {
  if (!Array.isArray(values) || !values.length) return null;
  const a = values.filter(Number.isFinite).slice().sort((x, y) => x - y);
  if (!a.length) return null;
  const pos = Math.max(0, Math.min(1, p)) * (a.length - 1);
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return a[lo] + (a[hi] - a[lo]) * (pos - lo);
}
export function median(values) { return quantile(values, 0.5); }
export function relativeError(actual, expected) {
  return Math.abs(Number(actual) - Number(expected)) / Math.max(Math.abs(Number(actual)), 1);
}

/** Evaluate all RGC-3 gates for one report/iteration. */
export function evaluateGates(actual, sims, cfg = LOOP_CONFIG) {
  if (!actual || !Array.isArray(sims) || !sims.length) throw new Error('actual and non-empty sims required');
  const g = cfg.gates;
  const n = sims.length;
  const winners = sims.map((s) => s.outcome ?? s.winner);
  const actualOutcome = actual.outcome;
  const same = sims.filter((s) => (s.outcome ?? s.winner) === actualOutcome);
  const p = same.length / n;
  const use = same.length >= 50 ? same : sims;
  const roundMed = median(use.map((s) => s.rounds));
  const remainMed = median(use.map((s) => s.remainTotal));
  const damageMed = median(use.map((s) => s.totalKills));
  const healMed = median(use.map((s) => s.totalHeals));

  const num = (v) => v != null && Number.isFinite(Number(v));
  // G5/G6 aggregation is an open calibration question (see 2026-12-30 notes).
  // Missing totals must fail the gate, not be compared as 0.
  const gates = {
    input: Number(actual.completeness ?? 1) >= g.inputCompleteness,
    outcome: p >= g.outcomeProbabilityMin,
    rounds: num(actual.rounds) && roundMed != null && Math.abs(Number(actual.rounds) - roundMed) <= g.roundTolerance,
    totalRemain: num(actual.remainTotal) && num(actual.startTotal) && remainMed != null
      && Math.abs(Number(actual.remainTotal) - remainMed) <= g.totalRemainRelTolerance * Math.max(1, Number(actual.startTotal)),
    damage: num(actual.totalKills) && damageMed != null
      && Math.abs(Number(actual.totalKills) - damageMed) <= Math.max(g.damageRelTolerance * Math.max(1, Number(actual.totalKills)), g.damageAbsFloor ?? 500),
    healing: num(actual.totalHeals) && healMed != null
      && Math.abs(Number(actual.totalHeals) - healMed) <= Math.max(g.healingRelTolerance * Math.max(1, Number(actual.totalHeals)), g.healingAbsFloor ?? 500),
    mechanisms: Number(actual.mechanismCoverage ?? 0) >= g.keyMechanismCoverage,
  };

  const unitErrors = [];
  const actualUnits = Array.isArray(actual.units) ? actual.units : [];
  for (const u of actualUnits) {
    const vals = use.map((s) => (s.units || []).find((x) => x.side === u.side && x.name === u.name)?.remainTroops).filter(Number.isFinite);
    const med = median(vals);
    const tol = Math.max(g.perUnitRemainAbsFloor, g.perUnitRemainRelTolerance * u.startTroops);
    unitErrors.push({ side: u.side, name: u.name, actual: u.remainTroops, median: med, tolerance: tol,
      error: med == null ? null : Math.abs(u.remainTroops - med), pass: med != null && Math.abs(u.remainTroops - med) <= tol });
  }
  gates.perUnit = actualUnits.length > 0 && unitErrors.every((x) => x.pass);

  const failures = Object.entries(gates).filter(([, ok]) => !ok).map(([k]) => k);
  return {
    pass: failures.length === 0,
    gates, failures,
    metrics: { n, sameOutcomeSamples: same.length, outcomeProbability: +p.toFixed(4),
      actualOutcome, simulatedOutcomeRates: Object.fromEntries(['A','B','D'].map((o) => [o, +(winners.filter((w) => w === o).length / n).toFixed(4)])),
      roundsMedian: roundMed, actualRounds: actual.rounds,
      remainMedian: remainMed, actualRemainTotal: actual.remainTotal,
      totalRemainError: +Math.abs(actual.remainTotal - remainMed).toFixed(1),
      damageMedian: damageMed, actualDamage: actual.totalKills,
      healMedian: healMed, actualHeal: actual.totalHeals,
      unitErrors,
    },
  };
}
