import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCalibrationSeeds, makeSeedBlock, summarizeSamples, sha256Json, readEngineSha } from '../calibration/runner.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wiki = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/wiki.json'), 'utf8'));
const team = [
  { name: 'SP·曹操', position: 0, level: 50, redStars: 5, troopType: '弓', startTroops: 10000,
    learnedTactics: ['桃园结义', '先登死士'], bingshu: ['三军之众', '久战', '统军'], alloc: { 统率: 100 } },
  { name: 'SP·卢植', position: 1, level: 50, redStars: 5, troopType: '弓', startTroops: 10000,
    learnedTactics: ['雁行阵', '刚柔并济'], bingshu: ['三军之众', '久战', '统军'], alloc: { 速度: 100 } },
  { name: 'SP·貂蝉', position: 2, level: 50, redStars: 5, troopType: '弓', startTroops: 10000,
    learnedTactics: ['戮力同心', '深藏若虚'], bingshu: ['三军之众', '久战', '统军'], alloc: { 智力: 100 } },
];
const input = { schemaVersion: 1, sides: { A: { troopType: '弓', morale: 100, members: team }, B: { troopType: '弓', morale: 100, members: team } } };

test('runner: 2 个固定种子走通 SGZ.fight，返回 outcome/rounds/units 可复现', () => {
  const seeds = [20261230, 20261231];
  const a = runCalibrationSeeds(input, wiki, seeds);
  assert.equal(a.ok, true, JSON.stringify({ e: a.errors, u: a.unsupportedInputs }));
  assert.equal(a.nSamples, 2);
  assert.deepEqual(a.samples.map((s) => s.seed), seeds);
  for (const s of a.samples) {
    assert.ok(['A', 'B', 'D'].includes(s.outcome));
    assert.ok(s.rounds >= 1 && s.rounds <= 8);
    assert.equal(s.units.length, 6);
    assert.equal(s.startTotal, 60000);
    assert.ok(Number.isFinite(s.totalKills) && Number.isFinite(s.totalHeals));
  }
  assert.deepEqual(runCalibrationSeeds(input, wiki, seeds).samples, a.samples);
  const block = makeSeedBlock({ count: 3, base: 100 });
  assert.deepEqual(block.seeds, [100, 101, 102]);
  const sum = summarizeSamples(a.samples);
  assert.equal(sum.n, 2);
  assert.equal(sum.units.length, 6);
  assert.ok(sum.rounds.median >= 1 && sum.rounds.median <= 8);
  assert.match(sha256Json(input), /^[0-9a-f]{64}$/);
  assert.match(readEngineSha(), /^[0-9a-f]{64}$/);
});

test('runner: 缺 alloc 等输入缺项返回 BLOCKED_INPUT，不模拟', () => {
  const bad = structuredClone(input);
  delete bad.sides.A.members[0].alloc;
  const r = runCalibrationSeeds(bad, wiki, [1]);
  assert.equal(r.ok, false);
  assert.equal(r.status, 'BLOCKED_INPUT');
  assert.ok(r.unsupportedInputs.some((x) => x.includes('alloc')));
});
