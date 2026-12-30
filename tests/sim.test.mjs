import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { simulateRequest, getSimContext } from '../server/sim-core.mjs';
import { calibrationInputToFightArgs } from '../calibration/adapt.mjs';
import { withSeed } from '../calibration/runner.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wiki = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/wiki.json'), 'utf8'));

test('互动 API 的同基线种子可精确复现首轮每一场', () => {
  const res = wiki.results;
  for (const m of res.matchups) {
    const r = simulateRequest(wiki, { a: { lineupId: 'duel-dahangong', redStars: 5, campLv: 10 }, b: { lineupId: m.opponentId, redStars: 5, campLv: 10 }, count: 10, seedStart: res.baseline.seeds[0], includeLogs: false });
    assert.equal(r.summary.winsA, m.summary.winsA, m.title);
    assert.equal(r.summary.winsB, m.summary.winsB, m.title);
    assert.equal(r.summary.draws, m.summary.draws, m.title);
    for (let i = 0; i < 10; i++) {
      const a = m.battles[i], b = r.battles[i];
      assert.equal(b.seed, a.seed); assert.equal(b.winner, a.winner); assert.equal(b.endReason, a.endReason); assert.equal(b.mainDeathSide, a.mainDeathSide); assert.equal(b.rounds, a.rounds); assert.equal(b.remainA, a.remainA); assert.equal(b.remainB, a.remainB);
    }
  }
});

test('相同请求可复现；不同种子可不同', () => {
  const req = { a: { lineupId: 'duel-dahangong', redStars: 5, campLv: 10 }, b: { lineupId: 'duel-huangma', redStars: 5, campLv: 10 }, count: 3, seedStart: 12345, includeLogs: false };
  const a = simulateRequest(wiki, req), b = simulateRequest(wiki, req);
  assert.deepEqual(a.battles, b.battles); assert.deepEqual(a.summary, b.summary);
  assert.equal(a.battles[0].seed, 12345);
  const c = simulateRequest(wiki, { ...req, seedStart: 54321 });
  assert.equal(c.battles[0].seed, 54321);
});

test('汉阵营与混编的阵营科技在日志里写实', () => {
  const r = simulateRequest(wiki, { a: { lineupId: 'duel-dahangong', redStars: 5, campLv: 10 }, b: { lineupId: 'duel-huangma', redStars: 5, campLv: 10 }, count: 1, seedStart: 20261229, includeLogs: true });
  const line = r.battles[0].log.find((x) => x.t.includes('阵营科技'));
  assert.ok(line.t.includes('我方 汉阵营满 +10%'), line?.t);
  assert.ok(line.t.includes('敌方 混编无阵营加成'), line?.t);
});

test('配速代理：大汉弓卢植一速；五谋骑荀彧一速；吴骑四回合起香香先动', () => {
  const a = simulateRequest(wiki, { a: { lineupId: 'duel-dahangong', redStars: 5, campLv: 10 }, b: { lineupId: 'duel-huangma', redStars: 5, campLv: 10 }, count: 1, seedStart: 20261229, includeLogs: true }).battles[0];
  assert.deepEqual(a.roundOrder['1'].filter((x) => ['SP·卢植','SP·曹操','SP·貂蝉'].includes(x)), ['SP·卢植','SP·曹操','SP·貂蝉']);
  const b = simulateRequest(wiki, { a: { lineupId: 'duel-dahangong', redStars: 5, campLv: 10 }, b: { lineupId: 'duel-wumouqi', redStars: 5, campLv: 10 }, count: 1, seedStart: 20261229, includeLogs: true }).battles[0];
  assert.deepEqual(b.roundOrder['1'].filter((x) => ['SP·荀彧','SP·郭嘉','贾诩'].includes(x)), ['SP·荀彧','SP·郭嘉','贾诩']);
  const c = simulateRequest(wiki, { a: { lineupId: 'duel-dahangong', redStars: 5, campLv: 10 }, b: { lineupId: 'duel-xiangxiangwuqi', redStars: 5, campLv: 10 }, count: 1, seedStart: 20261229, includeLogs: true }).battles[0];
  assert.deepEqual(c.roundOrder['1'].filter((x) => ['周泰','孙尚香','凌统'].includes(x)), ['凌统','孙尚香','周泰']);
  assert.deepEqual(c.roundOrder['4'].filter((x) => ['周泰','孙尚香','凌统'].includes(x)), ['孙尚香','凌统','周泰']);
});

test('不存在的阵容与未支持模板返回可读错误', () => {
  assert.throws(() => simulateRequest(wiki, { a: { lineupId: 'no-such', redStars: 5, campLv: 10 }, b: { lineupId: 'duel-huangma', redStars: 5, campLv: 10 }, count: 1, includeLogs: false }), /找不到阵容/);
  assert.throws(() => simulateRequest(wiki, { a: { lineupId: 'tpl-025', redStars: 5, campLv: 10 }, b: { lineupId: 'duel-huangma', redStars: 5, campLv: 10 }, count: 1, includeLogs: false }), /不能推演/);
});

test('红度降低与场数 clamp 不崩', () => {
  const r = simulateRequest(wiki, { a: { lineupId: 'duel-dahangong', redStars: 0, campLv: 0 }, b: { lineupId: 'duel-huangma', redStars: 0, campLv: 0 }, count: 0, seedStart: 1, includeLogs: false });
  assert.equal(r.count, 1);
  assert.equal(r.a.campLv, 0); assert.equal(r.b.campLv, 0);
  assert.equal(r.battles.length, 1);
});


test('兵书进阶红度：同红伤害差项为0；5红打0红出现×1.150，0红打5红×0.850', () => {
  const same = simulateRequest(wiki, { a: { lineupId: 'duel-dahangong', redStars: 5, campLv: 10 }, b: { lineupId: 'duel-huangma', redStars: 5, campLv: 10 }, count: 1, seedStart: 20261229, includeLogs: true }).battles[0];
  assert.equal(same.log.some((x) => x.t.includes('兵书进阶加成')), false);
  const up = simulateRequest(wiki, { a: { lineupId: 'duel-dahangong', redStars: 5, campLv: 10 }, b: { lineupId: 'duel-huangma', redStars: 0, campLv: 10 }, count: 1, seedStart: 20261229, includeLogs: true }).battles[0];
  assert.ok(up.log.some((x) => x.t.includes('兵书进阶加成') && x.t.includes('×1.150')));
  const down = simulateRequest(wiki, { a: { lineupId: 'duel-dahangong', redStars: 0, campLv: 10 }, b: { lineupId: 'duel-huangma', redStars: 5, campLv: 10 }, count: 1, seedStart: 20261229, includeLogs: true }).battles[0];
  assert.ok(down.log.some((x) => x.t.includes('兵书进阶加成') && x.t.includes('×0.850')));
});

test('startTroops 可选尾端数组：每将初始兵可少于10000（0=开局空槽）', () => {
  const req = { a: { lineupId: 'duel-dahangong', redStars: 5, campLv: 10 }, b: { lineupId: 'duel-huangma', redStars: 5, campLv: 10 }, count: 1, seedStart: 20261229, includeLogs: false };
  const full = simulateRequest(wiki, req).battles[0];
  const weak = simulateRequest(wiki, { ...req, a: { ...req.a, startTroops: [10000, 0, 0] } }).battles[0];
  assert.ok(weak.remainA <= 10000, `remainA=${weak.remainA}`);
  assert.ok(full.remainA > weak.remainA, `${full.remainA} vs ${weak.remainA}`);
});

test('首回合面板锚点：首轮行动起点使用观察到的四维（新口径替代加点页）', () => {
  const { SGZ, POOL } = getSimContext(wiki);
  const en = (name) => wiki.generals.find((g) => g.name === name).sim.engineName;
  const teamA = ['SP·曹操', 'SP·卢植', 'SP·貂蝉'].map(en);
  const teamB = ['SP·荀彧', 'SP·郭嘉', '荀攸'].map(en);
  const panelsA = [
    { force: 99, intel: 88, command: 77, speed: 100 },
    { force: 98, intel: 87, command: 76, speed: 99 },
    { force: 97, intel: 86, command: 75, speed: 98 },
  ];
  // 五谋臣让 B 方获得先攻；给 B 方不同的面板速度，验证锚点在排序之前生效。
  const panelsB = [
    { force: 199, intel: 288, command: 377, speed: 666 },
    { force: 198, intel: 287, command: 376, speed: 665 },
    { force: 197, intel: 286, command: 375, speed: 664 },
  ];
  // trace(POOL, teamA, teamB, troopA, troopB, bsA, bsB, eqA, eqB, addA, addB,
  //       inhA, inhB, scenario, campLvA, campLvB, redA, redB, startTroopsA,
  //       startTroopsB, firstTurnStatsA, firstTurnStatsB)
  const r = withSeed(20261230, () => SGZ.trace(POOL, teamA, teamB,
    null, null, null, null, null, null, null, null, null, null, null,
    0, 0, null, null, [10000, 10000, 10000], [10000, 10000, 10000], panelsA, panelsB));
  // 第一个行动者尚未受到任何增减益，其快照应精确等于回合1长按面板。
  assert.equal(r.roundOrder['1'][0], teamB[0]);
  const snap = r.statsSnapshot?.['1']?.[teamB[0]];
  assert.deepEqual({ force: snap.force, intel: snap.intel, command: snap.command, speed: snap.speed },
    panelsB[0]);
});

test('truth-003 新口径集成：两条新战法与五谋臣缘分可映射，回合1顺序/面板锚点一致', () => {
  const input = JSON.parse(fs.readFileSync(path.join(ROOT, 'calibration/cases/RGC3-DHG-002/input.json'), 'utf8'));
  const m = calibrationInputToFightArgs(input, wiki);
  assert.equal(m.ok, true, JSON.stringify({ errors: m.errors, unsupported: m.unsupportedInputs }));
  assert.ok(m.A.inh[0].includes('鑒時審勢'));
  assert.ok(m.A.inh[2].includes('五謀試試'));
  const { SGZ, POOL } = getSimContext(wiki);
  const a = m.A, b = m.B;
  const r = withSeed(2026123000, () => SGZ.trace(POOL, a.names, b.names, a.troop, b.troop, a.bs, b.bs, a.eq, b.eq,
    a.add, b.add, a.inh, b.inh, null, a.camp, b.camp, a.red, b.red, a.startTroops, b.startTroops, a.firstTurnStats, b.firstTurnStats));
  assert.deepEqual(r.roundOrder['1'], ['SP 郭嘉', '荀攸', 'SP 荀彧', 'SP 盧植', 'SP 曹操', 'SP 貂蟬']);
  // 只有第一位行动者在行动前未受任何增减益，其快照应精确等于回合1长按面板；
  // 后面的荀攸/荀彧会合法受到灵机一动等队友增益，不再要求等于回合起点面板。
  const first = r.roundOrder['1'][0], fi = a.names.indexOf(first);
  assert.ok(fi >= 0, first);
  for (const k of ['force', 'intel', 'command', 'speed']) {
    assert.equal(r.statsSnapshot['1'][first][k], Math.round(a.firstTurnStats[fi][k]), `${first} ${k}`);
  }
  const txt = (r.log || []).map((x) => x.t || '').join('\n');
  assert.ok(txt.includes('五謀臣'));
  assert.ok(txt.includes('五謀試試'));
  assert.ok(txt.includes('鑒時審勢'));
  assert.ok(txt.includes('繳械'));
  assert.ok(txt.includes('主将保护'));
  // 离月的减伤段 who:"eventTarget" 必须由 healedFor 传入 evtTarget，才能作用到受治疗者。
  const lines = r.log.map((x) => x.t || '');
  let liyueMitig = false;
  for (let i = 0; i < lines.length - 1; i++) {
    if (lines[i].includes('離月') && lines[i].includes('效果') && lines[i + 1].includes('減傷+')) { liyueMitig = true; break; }
  }
  assert.ok(liyueMitig, '离月减伤段应作用到受治疗者');
});
