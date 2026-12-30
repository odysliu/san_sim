import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { quantile, median, evaluateGates, LOOP_CONFIG } from '../calibration/evaluate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function sim(w, rounds, remain, kills = 9000, heals = 5000) {
  return { outcome: w, rounds, remainTotal: remain, totalKills: kills, totalHeals: heals,
    units: [
      { side: 'A', name: '曹操', remainTroops: remain / 2 }, { side: 'B', name: '马超', remainTroops: remain / 2 },
      { side: 'A', name: '卢植', remainTroops: 0 }, { side: 'B', name: '皇甫嵩', remainTroops: 0 },
      { side: 'A', name: '貂蝉', remainTroops: 0 }, { side: 'B', name: '许攸', remainTroops: 0 },
    ] };
}
const actual = { outcome: 'D', rounds: 8, startTotal: 30000, remainTotal: 26000, totalKills: 9000, totalHeals: 5000,
  units: [
    { side: 'A', name: '曹操', startTroops: 10000, remainTroops: 13000 }, { side: 'B', name: '马超', startTroops: 10000, remainTroops: 13000 },
    { side: 'A', name: '卢植', startTroops: 10000, remainTroops: 0 }, { side: 'B', name: '皇甫嵩', startTroops: 10000, remainTroops: 0 },
    { side: 'A', name: '貂蝉', startTroops: 10000, remainTroops: 0 }, { side: 'B', name: '许攸', startTroops: 10000, remainTroops: 0 } ],
  mechanismCoverage: 1 };
const sims = Array.from({ length: 200 }, () => sim('D', 8, 26000));

test('RGC-3 配置：每份战报最多3轮、每轮2000仿真、默认门禁存在', () => {
  assert.equal(LOOP_CONFIG.iterationsPerReport, 3);
  assert.equal(LOOP_CONFIG.samplesPerIteration, 2000);
  assert.equal(LOOP_CONFIG.gates.inputCompleteness, 1);
  assert.equal(LOOP_CONFIG.externalValidation.freshReportsPerCombo, 3);
  assert.ok(LOOP_CONFIG.gates.outcomeProbabilityMin > 0);
});

test('quantile / median 纯函数', () => {
  assert.equal(median([3,1,2]), 2);
  assert.equal(quantile([1,2,3,4,5], .05), 1.2);
  assert.equal(quantile([], .5), null);
});

test('RGC-3 门禁：匹配分布时通过；结果或总余兵偏出阈值时失败', () => {
  const ok = evaluateGates(actual, sims);
  assert.equal(ok.pass, true, JSON.stringify(ok.failures));
  assert.equal(ok.gates.outcome, true); assert.equal(ok.gates.mechanisms, true);
  const wrongOutcome = evaluateGates(actual, sims.map((s) => sim('A', 8, 26000)));
  assert.equal(wrongOutcome.gates.outcome, false);
  const wrongRemain = evaluateGates({ ...actual, remainTotal: 1000 }, sims);
  assert.equal(wrongRemain.gates.totalRemain, false);
  const missingUnit = evaluateGates({ ...actual, units: [] }, sims);
  assert.equal(missingUnit.gates.perUnit, false);
  const missingDamage = evaluateGates({ ...actual, totalKills: null, totalHeals: undefined }, sims);
  assert.equal(missingDamage.gates.damage, false);
  assert.equal(missingDamage.gates.healing, false);
});

test('RGC-3 文档与任务入口存在', () => {
  for (const f of ['docs/CALIBRATION_LOOP.md', 'cua/tasks/50_calibration_loop.md', 'calibration/README.md']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  }
  const doc = fs.readFileSync(path.join(ROOT, 'docs/CALIBRATION_LOOP.md'), 'utf8');
  assert.match(doc, /iter = 1 … 3|for i = 1 … 3/);
  assert.ok(doc.includes('NOT_CONVERGED'));
});

test('W-RGC3-50 任务已登记在交接清单与 50 份大汉弓批次文件', () => {
  const next = fs.readFileSync(path.join(ROOT, 'NEXT_TASKS.md'), 'utf8');
  assert.ok(next.includes('W-RGC3-50'));
  const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'cua/next-tasks.json'), 'utf8'));
  assert.ok(json.tasks.some((t) => t.id === 'W-RGC3-50' && t.targetCount === 50));
  const ruleCheck = json.tasks.find((t) => t.id === 'W-P0-03');
  assert.equal(ruleCheck.status, 'done');
  assert.match(ruleCheck.resolution, /用户确认/);
  const batch = JSON.parse(fs.readFileSync(path.join(ROOT, 'calibration/batches/RGC3-DAHANGONG-50/batch.json'), 'utf8'));
  assert.equal(batch.batchId, 'RGC3-DAHANGONG-50');
  assert.equal(batch.status, 'running');
  assert.deepEqual(batch.targetLineup, ['SP·曹操', 'SP·卢植', 'SP·貂蝉']);
  assert.equal(batch.targetCount, 50);
  assert.ok(batch.progress.candidateScanned >= 2);
  assert.ok(batch.progress.accepted >= 1);
  assert.ok(batch.progress.usableCount <= batch.progress.accepted);
  assert.ok(fs.existsSync(path.join(ROOT, 'calibration/cases/RGC3-DHG-001/selection.json')));
  assert.ok(fs.existsSync(path.join(ROOT, 'calibration/cases/RGC3-DHG-002/selection.json')));
  assert.ok(fs.existsSync(path.join(ROOT, 'cua/tasks/51_batch_50_dahangong.md')));
});
