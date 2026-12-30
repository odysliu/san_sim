import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calibrationInputToFightArgs, normName, TROOP_ENGINE } from '../calibration/adapt.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wiki = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/wiki.json'), 'utf8'));
const mkMember = (name, alloc = { 统率: 100 }, extra = {}) => ({
  name, position: 0, level: 50, redStars: 5, troopType: '弓', aptitude: 'S', startTroops: 10000,
  innateTactic: null, learnedTactics: [], bingshu: ['三军之众', '久战', '统军'], alloc,
  equipment: [], advisor: null, ...extra,
});
const baseInput = () => ({ schemaVersion: 1, sides: {
  A: { troopType: '弓', morale: 100, members: [
    mkMember('SP·曹操', { 统率: 100 }, { position: 0, learnedTactics: ['桃园结义', '先登死士'] }),
    mkMember('SP·卢植', { 速度: 40 }, { position: 1, learnedTactics: ['雁行阵', '刚柔并济'] }),
    mkMember('SP·貂蝉', { 智力: 100 }, { position: 2, learnedTactics: ['戮力同心', '深藏若虚'] }),
  ] },
  B: { troopType: '骑', morale: 100, members: [
    mkMember('SP·荀彧', { 智力: 100 }, { position: 0, learnedTactics: ['竭力佐谋', '刮骨疗毒'] }),
    mkMember('SP·郭嘉', { 武力: 100 }, { position: 1, learnedTactics: ['夺魂挟魄', '当锋摧决'] }),
    mkMember('贾诩', { 智力: 100 }, { position: 2, learnedTactics: ['伪书相间', '暂避其锋'] }),
  ] },
} });

test('adapt: 任意大汉弓输入映射到引擎名、学习战法、兵书、位置与红度', () => {
  const r = calibrationInputToFightArgs(baseInput(), wiki);
  assert.equal(r.ok, true, JSON.stringify({ e: r.errors, u: r.unsupportedInputs }));
  assert.deepEqual(r.A.names, ['SP 曹操', 'SP 盧植', 'SP 貂蟬']);
  assert.equal(r.A.troop, '弓');
  assert.equal(r.A.bs[0][0], '始計·三軍之眾');
  assert.equal(r.A.inh[0][0], '桃園結義');
  assert.equal(r.A.inh[0][1], '先登死士');
  assert.equal(r.A.add[0].cmd, 100);
  assert.equal(r.A.red[0], 5);
  assert.deepEqual(r.A.startTroops, [10000, 10000, 10000]);
});

test('adapt: 缺失/不支持字段不静默填 wiki，而是 errors / unsupportedInputs', () => {
  const x = baseInput();
  x.sides.A.members[0].learnedTactics = ['不存在的战法', '桃园结义'];
  x.sides.A.members[1].bingshu = ['三军之众'];
  x.sides.A.members[2].alloc = {};
  x.sides.A.members[0].equipment = [{ name: '倚天剑', special: '不存在的特技' }];
  x.sides.A.members[0].advisor = '黄忠';
  const r = calibrationInputToFightArgs(x, wiki);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes('tactic not mapped')));
  assert.ok(r.errors.some((e) => e.includes('bingshu must contain 3')));
  assert.ok(r.unsupportedInputs.some((e) => e.includes('alloc')));
  assert.ok(r.unsupportedInputs.some((e) => e.includes('equipment')));
  assert.ok(r.unsupportedInputs.some((e) => e.includes('advisor')));
});

test('adapt: 新口径 round1Panel 可替代 alloc，并把面板四维传给引擎首轮锚点', () => {
  const x = baseInput();
  for (const side of ['A', 'B']) {
    for (const m of x.sides[side].members) {
      delete m.alloc;
      m.round1Panel = { round: 1, 武力: 100, 统率: 110, 智力: 120, 速度: 130 };
    }
  }
  const r = calibrationInputToFightArgs(x, wiki);
  assert.equal(r.ok, true, JSON.stringify({ e: r.errors, u: r.unsupportedInputs }));
  assert.deepEqual(r.A.firstTurnStats[0], { force: 100, intel: 120, command: 110, speed: 130 });
  assert.deepEqual(r.B.firstTurnStats[2], { force: 100, intel: 120, command: 110, speed: 130 });
  assert.deepEqual(r.A.add[0], {});
});

test('adapt: 装备按特技映射到引擎 eq；引擎不支持的 特技 显式记 INPUT_GAP', () => {
  const x = baseInput();
  x.sides.A.members[0].equipment = [
    { name: '白龙', special: '无畏' },
    { name: '亮金龙鳞甲', special: '石肤' },
  ];
  let r = calibrationInputToFightArgs(x, wiki);
  assert.equal(r.ok, true, JSON.stringify({ e: r.errors, u: r.unsupportedInputs }));
  assert.deepEqual(r.A.eq[0], ['無畏', '石膚']);

  x.sides.A.members[1].equipment = [{ name: '测试装备', special: '不存在的特技' }];
  r = calibrationInputToFightArgs(x, wiki);
  assert.equal(r.ok, false);
  assert.ok(r.unsupportedInputs.some((e) => e.includes('equipment-special') && e.includes('不存在的特技')));
});
