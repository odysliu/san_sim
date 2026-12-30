/**
 * Assemble one RGC-3 iteration record (docs/CALIBRATION_LOOP.md §6/§8).
 * Pure helper for building the record; the operator supplies diagnosis/patchRef.
 * A BLOCKED_INPUT result is returned without faking gate results.
 */
import fs from 'node:fs';
import path from 'node:path';
import { evaluateGates } from './evaluate.mjs';
import { runCalibrationSeeds, summarizeSamples, sha256Json, readEngineSha } from './runner.mjs';

export function buildIterationRecord({ iteration, input, wiki, seedBlock, diagnosis = null, patchRef = null, engineSha = null }) {
  if (!Number.isInteger(iteration) || iteration < 1 || iteration > 3) throw new Error('iteration must be 1..3');
  const inputHash = sha256Json(input);
  const seedBlockId = seedBlock.seedBlockId;
  const run = runCalibrationSeeds(input, wiki, seedBlock.seeds);
  const base = { schemaVersion: 1, iteration, engineSha: engineSha || readEngineSha(), inputHash, seedBlockId };
  if (!run.ok) {
    // A field that is observed but not mapped by the engine is an INPUT_GAP, not
    // an invalid report.  Keep operator diagnosis notes alongside the machine
    // errors so a blocked case records what evidence is needed next.
    const mappingGap = run.errors?.some((e) => /not mapped|not supported|unsupported/i.test(String(e)));
    const blocker = run.unsupportedInputs?.length || mappingGap ? 'INPUT_GAP' : 'INPUT_INVALID';
    return { ...base, result: 'BLOCKED_INPUT', gates: null,
      diagnosis: { ...(diagnosis || {}), blocker, errors: run.errors, unsupportedInputs: run.unsupportedInputs } };
  }
  if (!input.actual) return { ...base, result: 'BLOCKED_INPUT', gates: null, diagnosis: { blocker: 'NO_ACTUAL' } };
  const ev = evaluateGates(input.actual, run.samples);
  return {
    ...base, nSamples: run.nSamples, result: ev.pass ? 'PASS' : 'FAIL', pass: ev.pass,
    gates: ev.gates, metrics: ev.metrics, summary: summarizeSamples(run.samples), diagnosis, patchRef,
  };
}

export function writeIterationRecord(caseDir, record) {
  const f = path.join(caseDir, `iter-0${record.iteration}.json`);
  fs.writeFileSync(f, JSON.stringify(record, null, 2) + '\n');
  return f;
}

export function appendLedgerEntry(ledgerFile, entry) {
  fs.mkdirSync(path.dirname(ledgerFile), { recursive: true });
  fs.appendFileSync(ledgerFile, JSON.stringify(entry) + '\n');
}
