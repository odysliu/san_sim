import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCalibrationSeeds, sha256Json } from '../calibration/runner.mjs';
import { buildIterationRecord, writeIterationRecord } from '../calibration/iteration-record.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wiki = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/wiki.json'), 'utf8'));
const team = [
  { name: 'SP·曹操', position: 0, level: 50, redStars: 5, startTroops: 10000, learnedTactics: ['桃园结义', '先登死士'], bingshu: ['三军之众', '久战', '统军'], alloc: { 统率: 100 } },
  { name: 'SP·卢植', position: 1, level: 50, redStars: 5, startTroops: 10000, learnedTactics: ['雁行阵', '刚柔并济'], bingshu: ['三军之众', '久战', '统军'], alloc: { 速度: 100 } },
  { name: 'SP·貂蝉', position: 2, level: 50, redStars: 5, startTroops: 10000, learnedTactics: ['戮力同心', '深藏若虚'], bingshu: ['三军之众', '久战', '统军'], alloc: { 智力: 100 } },
];
const input = { schemaVersion: 1, sides: { A: { troopType: '弓', morale: 100, members: team }, B: { troopType: '弓', morale: 100, members: team } } };
const seeds = [20261230, 20261231];
const seedBlock = { seedBlockId: 'test-block', seeds };

test('iteration record: 映射完整时生成 gates/metrics/summary/hash；缺字段为 BLOCKED_INPUT', () => {
  const raw = runCalibrationSeeds(input, wiki, seeds);
  const s = raw.samples[0];
  const actual = { outcome: s.outcome, rounds: s.rounds, startTotal: s.startTotal, remainTotal: s.remainTotal, totalKills: s.totalKills, totalHeals: s.totalHeals,
    units: s.units.map((u) => ({ side: u.side, name: u.name, startTroops: u.startTroops, remainTroops: u.remainTroops })), mechanismCoverage: 1, completeness: 1 };
  const r = buildIterationRecord({ iteration: 1, input: { ...input, actual }, wiki, seedBlock });
  assert.equal(r.iteration, 1);
  assert.equal(r.inputHash, sha256Json({ ...input, actual }));
  assert.equal(r.seedBlockId, 'test-block');
  assert.equal(r.nSamples, 2);
  assert.ok(r.gates && typeof r.gates.outcome === 'boolean');
  assert.equal(r.summary.n, 2);
  assert.match(r.engineSha, /^[0-9a-f]{64}$/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rgc3-iter-'));
  const f = writeIterationRecord(dir, r);
  assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).iteration, 1);
  fs.rmSync(dir, { recursive: true, force: true });
  const bad = structuredClone(input); delete bad.sides.A.members[0].alloc; bad.actual = actual;
  const b = buildIterationRecord({ iteration: 1, input: bad, wiki, seedBlock });
  assert.equal(b.result, 'BLOCKED_INPUT');
  assert.equal(b.gates, null);
});

test('iteration record: 观察到的战法未映射归类 INPUT_GAP，并保留复核备注', () => {
  const bad = structuredClone(input);
  bad.sides.A.members[0].learnedTactics = ['不存在的战法', '先登死士'];
  bad.actual = { outcome: 'D', rounds: 8, startTotal: 60000, remainTotal: 40000, totalKills: 1, totalHeals: 1, completeness: 1, mechanismCoverage: 1,
    units: [] };
  const r = buildIterationRecord({ iteration: 1, input: bad, wiki, seedBlock, diagnosis: { summary: '待读原战法文本', nextRead: '游戏战法详情' } });
  assert.equal(r.result, 'BLOCKED_INPUT');
  assert.equal(r.gates, null);
  assert.equal(r.diagnosis.blocker, 'INPUT_GAP');
  assert.equal(r.diagnosis.summary, '待读原战法文本');
  assert.equal(r.diagnosis.nextRead, '游戏战法详情');
  assert.ok(r.diagnosis.errors.some((e) => e.includes('tactic not mapped')));
});
