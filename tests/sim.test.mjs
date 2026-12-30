import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { simulateRequest, getSimContext } from '../server/sim-core.mjs';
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
  const panelsA = [{ force: 999, intel: 888, command: 777, speed: 666 }, null, null];
  // trace(POOL, teamA, teamB, troopA, troopB, bsA, bsB, eqA, eqB, addA, addB,
  //       inhA, inhB, scenario, campLvA, campLvB, redA, redB, startTroopsA,
  //       startTroopsB, firstTurnStatsA, firstTurnStatsB)
  const r = SGZ.trace(POOL, teamA, teamB,
    null, null, null, null, null, null, null, null, null, null, null,
    0, 0, null, null, [10000, 10000, 10000], [10000, 10000, 10000], panelsA, null);
  const snap = r.statsSnapshot?.['1']?.[teamA[0]];
  assert.deepEqual({ force: snap.force, intel: snap.intel, command: snap.command, speed: snap.speed },
    { force: 999, intel: 888, command: 777, speed: 666 });
});
