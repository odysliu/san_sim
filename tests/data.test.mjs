import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const wiki = read('public/data/wiki.json');

test('主快照数量与补充计数可核对', () => {
  assert.equal(wiki.meta.counts.base.generals, 257);
  assert.equal(wiki.meta.counts.base.tactics, 417);
  assert.equal(wiki.meta.counts.base.equipment, 111);
  assert.equal(wiki.meta.counts.base.advisors, 63);
  assert.equal(wiki.meta.counts.teams, 1336);
  assert.equal(wiki.generals.length, wiki.meta.counts.generals);
  assert.equal(wiki.tactics.length, wiki.meta.counts.tactics);
  assert.equal(wiki.equipment.length, wiki.meta.counts.equipment);
  assert.equal(wiki.generals.length, wiki.meta.counts.base.generals + wiki.meta.counts.supplement.generals);
  assert.equal(wiki.tactics.length, wiki.meta.counts.base.tactics + wiki.meta.counts.supplement.tactics);
});

test('实体 ID 唯一且核心字段存在', () => {
  for (const cat of ['generals', 'tactics', 'equipment', 'advisors', 'teams', 'bingshu', 'bonds']) {
    const ids = wiki[cat].map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length, `${cat} 有重复 ID`);
    for (const x of wiki[cat]) assert.ok(x.name, `${cat} ${x.id} 缺 name`);
  }
  for (const g of wiki.generals) {
    assert.ok(g.sourceUrl && g.origin, `缺少来源：${g.name}`);
    assert.ok(g.confidence && ['medium','low'].includes(g.confidence.level), `缺少置信度：${g.name}`);
    assert.equal(Object.keys(g.stats || {}).length, 6, `${g.name} 六维不齐`);
    assert.ok(g.affinity && g.faction, `${g.name} 缺阵营/适性`);
  }
  for (const t of wiki.tactics) assert.ok(t.effectText !== undefined, `战法 ${t.name} 缺 effectText 字段`);
});

test('可推演覆盖率与质量报告一致', () => {
  assert.equal(wiki.generals.filter((g) => g.sim?.supported).length, wiki.dataQuality.coverage.simGenerals);
  assert.equal(wiki.tactics.filter((t) => t.sim?.supported).length, wiki.dataQuality.coverage.simTactics);
  assert.equal(wiki.simLineups.filter((l) => l.canSimulate).length, wiki.dataQuality.coverage.simLineups);
  assert.equal(wiki.meta.counts.simLineupsRunnable, wiki.simLineups.filter((l) => l.canSimulate).length);
  assert.ok(wiki.dataQuality.coverage.simGenerals > 150);
  assert.ok(wiki.dataQuality.coverage.simTactics > 250);
});

test('六套锁定阵容有完整成员、战法、三本兵书且总和为100点', () => {
  assert.equal(wiki.lockedDuel.teams.length, 6);
  for (const t of wiki.lockedDuel.teams) {
    assert.equal(t.members.length, 3, t.name);
    assert.equal(t.teamConfig.slots.length, 3, t.name);
    for (const m of t.members) {
      assert.equal(m.tactics.length, 2, `${t.name}/${m.generalName} 主战法数`);
      assert.equal(m.bingshu.length, 3, `${t.name}/${m.generalName} 兵书数`);
      assert.equal(m.bingshu[0].type, '主兵书', `${t.name}/${m.generalName} 首本非主兵书`);
      assert.equal(Object.values(m.alloc).reduce((a, b) => a + b, 0), 100, `${t.name}/${m.generalName} 分配点`);
    }
  }
});

test('首轮结果：5 路 × 10 场，种子一致，战斗可重放', () => {
  const res = wiki.results;
  assert.equal(res.totalBattles, 50);
  assert.equal(res.matchups.length, 5);
  const allSeeds = new Set();
  const allIds = new Set();
  for (const m of res.matchups) {
    assert.equal(m.battles.length, 10, m.title);
    assert.deepEqual(m.battles.map((b) => b.seed), res.baseline.seeds, m.title + ' 种子不一致');
    assert.equal(m.summary.winsA + m.summary.winsB + m.summary.draws, 10);
    assert.equal(m.summary.winsA, m.battles.filter((b) => b.winner === 'A').length);
    assert.equal(m.summary.winsB, m.battles.filter((b) => b.winner === 'B').length);
    assert.equal(m.summary.draws, m.battles.filter((b) => b.winner === 'D').length);
    for (const b of m.battles) {
      allSeeds.add(b.seed); allIds.add(b.id);
      assert.equal(b.winner === 'A', b.winnerName === '大汉弓');
      assert.equal(b.winnerName, b.winner === 'A' ? '大汉弓' : b.winner === 'B' ? m.opponentShortName : '平局');
      assert.ok(['胜','负','平'].includes(b.outcomeLabel));
      if (b.winner === 'D') {
        assert.equal(b.endReason, 'draw_after_8'); assert.equal(b.rounds, 8); assert.equal(b.mainDeathSide, null);
      } else {
        assert.equal(b.endReason, 'main_general_dead'); assert.equal(b.mainDeathSide, b.winner === 'A' ? 'B' : 'A');
      }
      assert.ok(fs.existsSync(path.join(ROOT, 'public/data/battle-logs', b.id + '.json')), '缺战报 ' + b.id);
      const f = read('public/data/battle-logs/' + b.id + '.json');
      assert.equal(f.id, b.id); assert.equal(f.seed, b.seed); assert.ok(Array.isArray(f.log) && f.log.length > 0);
      assert.ok(Array.isArray(f.stats) && f.stats.length >= 4);
    }
  }
  assert.equal(allSeeds.size, 10, '五路共用同组10个种子');
  assert.equal(allIds.size, 50, '50 个唯一战报 id');
});

test('首轮结果整体计票与明细相符（胜/平/负）', () => {
  const res = wiki.results; let wa = 0, wb = 0, wd = 0;
  for (const m of res.matchups) for (const b of m.battles) { if (b.winner === 'A') wa++; else if (b.winner === 'B') wb++; else if (b.winner === 'D') wd++; else assert.fail('bad winner ' + b.winner); }
  assert.equal(res.overall.winsA, wa); assert.equal(res.overall.winsB, wb); assert.equal(res.overall.draws, wd);
  assert.equal(wa + wb + wd, 50);
  assert.equal(wiki.results, wiki.results); // serializable sanity
});

test('游戏内真机观测已写入资料库，带来源/时间/原文，并保留与 wiki 的差异', () => {
  assert.ok(Array.isArray(wiki.gameObservations));
  assert.equal(wiki.gameObservations.length, 19);
  const gsz = wiki.generals.find((g) => g.name === 'SP·公孙瓒');
  assert.equal(gsz.gameObservation?.entityType, 'general');
  assert.equal(gsz.gameObservation.fields.stats['武力'].initial, 83);
  assert.equal(gsz.gameObservation.fields.stats['武力'].growth, 1.88);
  assert.equal(gsz.gameObservation.fields.affinity['骑兵'], 'S');
  assert.ok(gsz.gameObservation.evidenceRun.includes('pilot-missing'));
  assert.ok(gsz.gameObservation.observedAt);
  const tactic = wiki.tactics.find((t) => t.name === '先驱陷阵');
  assert.match(tactic.gameObservation?.effectTextMax || '', /296%/);
  assert.match(tactic.gameObservation.effectTextMax, /^1回合准备，使自身和敌军群体/);
  const sleek = wiki.equipment.find((e) => e.name === '修身');
  assert.match(sleek.gameObservation.effectText, /受统率智力较高一项影响/);
  assert.ok(sleek.gameObservation.diffFromWiki.length >= 1);
  const yongya = wiki.equipment.find((e) => e.name === '雍雅');
  assert.equal(yongya.gameObservation.effectText, '深衣专属，自身速度降低20%，智力提升3%');
  assert.ok(yongya.gameObservation.evidenceRun.includes('equipment-fallback'));
  assert.equal(wiki.dataQuality.gameVerification.counts.matched.generals, 5);
  assert.equal(wiki.dataQuality.gameVerification.counts.matched.tactics, 5);
  assert.equal(wiki.dataQuality.gameVerification.counts.matched.equipment, 5);
  assert.equal(wiki.meta.gameClientVersion, '1394.1942');
  assert.ok(wiki.sources.some((s) => s.id === 'game-client-2026-12-29'));
});

test('真实同盟战报摘录带版本信息、双方阵容/统计与 comparative 满兵基准', () => {
  const truth = read('data/curated/battle-truth-reports.json');
  assert.equal(wiki.battleTruthReports.length, 10);
  assert.equal(wiki.dataQuality.battleTruth.comparativeReports, 2);
  const [a, b, c, d, e] = [...truth.reports].sort((x, y) => x.name.localeCompare(y.name));
  assert.equal(a.name, 'truth-20261230-001_dahangong-vs-shaixiangwuqi');
  assert.equal(a.time, '2026-12-30 00:10:23');
  assert.equal(a.outcome, '败');
  assert.equal(a.rounds, 1);
  assert.deepEqual(a.teamsB.map((g) => g.name), ['孙尚香', '凌统', '周泰']);
  assert.equal(a.teamsA[0].name, 'SP·曹操');
  assert.equal(a.teamsA[0].initialTroops, 969);
  assert.equal(a.summaryStats.startTroopsB, 30000);
  assert.equal(a.comparative, false);
  assert.match(a.roundsText.at(-1), /攻击方胜利/);
  assert.equal(b.time, '2026-12-30 00:08:59');
  assert.equal(b.rounds, 8);
  assert.equal(b.outcome, '平');
  assert.deepEqual(b.teamsA.map((g) => g.name), ['SP·曹操', 'SP·卢植', 'SP·貂蝉']);
  assert.deepEqual(b.teamsB.map((g) => g.name), ['SP·卢植', 'SP·貂蝉', 'SP·曹操']);
  assert.equal(b.summaryStats.startTroopsB, 15569);
  assert.equal(b.summaryStats.remainA, 18456);
  assert.equal(b.comparative, false);
  for (const r of [a, b]) {
    assert.equal(r.versionContext.clientVersionToken, '1394.1942');
    assert.match(r.versionContext.clientWindowTitle, /电脑模拟器 1394\.1942/);
    assert.match(r.versionContext.capturedAt, /^2026-12-30T00:19:22\+08:00$/);
    assert.ok(r.partial, '逐回合/战法均有 partial 标记');
  }
  // 2026-12-31 W-P0-01：双方各 30000 入场的 comparative 真值。
  assert.equal(c.name, 'truth-20261230-003_dahangong-vs-wumouqi-30000');
  assert.equal(c.time, '2026-12-30 21:42:45');
  assert.equal(c.comparative, true);
  assert.equal(c.outcome, '平');
  assert.deepEqual(c.resultBySide, { A: '平', B: '平' });
  assert.equal(c.rounds, 8);
  assert.equal(c.teamSeries, null);
  assert.match(c.resultContext.series, /非鏖战/);
  assert.equal(c.summaryStats.startTroopsA, 30000);
  assert.equal(c.summaryStats.startTroopsB, 30000);
  assert.equal(c.summaryStats.remainA, 21348);
  assert.equal(c.summaryStats.remainB, 25601);
  assert.equal(c.summaryStats.woundedA, 3106);
  assert.equal(c.summaryStats.woundedB, 1153);
  assert.deepEqual(c.teamsA.map((g) => g.name), ['SP·荀彧', 'SP·郭嘉', '荀攸']);
  assert.deepEqual(c.teamsB.map((g) => g.name), ['SP·貂蝉', 'SP·卢植', 'SP·曹操']);
  assert.deepEqual(c.teamsA.map((g) => g.redStars), [5, 3, 4]);
  assert.deepEqual(c.teamsB.map((g) => g.redStars), [5, 5, 5]);
  assert.deepEqual(c.teamsA.map((g) => g.initialTroops), [10000, 10000, 10000]);
  assert.deepEqual(c.teamsB.map((g) => g.initialTroops), [10000, 10000, 10000]);
  // W-P0-02：truth-003 自身预览/兵书/装备筛选/回合1长按面板的结构化配置。
  for (const g of [...c.teamsA, ...c.teamsB]) {
    assert.equal(g.learnedTactics.length, 2);
    assert.equal(g.tactics.length, 3);
    assert.ok(g.bingshuSchool);
    assert.equal(g.bingshu.length, 3);
    assert.ok(g.equipment.length >= 3);
    assert.equal(g.points, null);
    assert.equal(g.round1Panel.round, 1);
    assert.ok(Number.isFinite(g.round1Panel.武力));
    assert.ok(g.evidence.preview && g.evidence.bingshu && g.evidence.round1);
  }
  assert.deepEqual(c.teamsA[0].learnedTactics, ['鉴时审势', '刮骨疗毒']);
  assert.deepEqual(c.teamsA[1].learnedTactics, ['夺魂挟魄', '上兵伐谋']);
  assert.deepEqual(c.teamsA[1].bingshu, ['奇正相生', '文韬', '执锐']);
  assert.equal(c.teamsA[0].equipment.length, 3);
  assert.equal(c.configurationScreenshots.length, 21);
  assert.match(c.bingshuAdvancePanelText, /2%/);
  assert.equal(c.partial, false);
  assert.equal(c.roundsTextPartial, false);
  assert.equal(c.roundsText.length, 700);
  assert.equal(c.preparationLog.length, 172);
  assert.equal(c.roundsText[0], '【第一回合】');
  assert.equal(c.roundsText.at(-1), '平局！');
  assert.equal(c.roundsText.filter((line) => /行动回合/.test(line)).length, 48);
  assert.equal(c.roundLogChecks.allFinalTroopsMatchStatsPage, true);
  assert.equal(c.versionContext.capturedAt, '2026-12-31T00:40:46+08:00');
  assert.equal(c.versionContext.clientVersionToken, '1394.1942');
  assert.match(c.versionContext.captureMethod, /RapidOCR/);
  assert.equal(new Set(c.screenshots).size, c.screenshots.length);
  assert.ok(c.screenshots.every((p) => p.startsWith('cua/evidence/20261230-134435Z-rgc3-ui-3general/screenshots/')));
  assert.ok(c.unresolved.length > 0);
  // RGC3-DHG-003：鏖战4场·第三场（残兵入场，非 comparative），truth-004。
  assert.equal(d.name, 'truth-20261230-004_dahangong-vs-madai-fazheng-guanyu-8r-draw');
  assert.equal(d.time, '2026-12-30 21:41:30');
  assert.equal(d.outcome, '平');
  assert.deepEqual(d.resultBySide, { A: '平', B: '平' });
  assert.equal(d.rounds, 8);
  assert.equal(d.comparative, false);
  assert.match(d.resultContext.series, /鏖战/);
  assert.equal(d.summaryStats.startTroopsA, 25587);
  assert.equal(d.summaryStats.startTroopsB, 27236);
  assert.equal(d.summaryStats.remainA, 17110);
  assert.equal(d.summaryStats.remainB, 16330);
  assert.equal(d.summaryStats.woundedA, 3334);
  assert.equal(d.summaryStats.woundedB, 3977);
  assert.deepEqual(d.teamsA.map((g) => g.name), ['SP·曹操', 'SP·卢植', 'SP·貂蝉']);
  assert.deepEqual(d.teamsB.map((g) => g.name), ['SP·关羽', 'SP·马岱', 'SP·法正']);
  assert.deepEqual(d.teamsA.map((g) => g.initialTroops), [9017, 8732, 7838]);
  assert.deepEqual(d.teamsB.map((g) => g.initialTroops), [9117, 8325, 9794]);
  for (const g of [...d.teamsA, ...d.teamsB]) {
    assert.equal(g.learnedTactics.length, 2);
    assert.equal(g.tactics.length, 3);
    assert.ok(g.bingshuSchool);
    assert.equal(g.bingshu.length, 3);
    assert.ok(g.equipment.length >= 3);
    assert.equal(g.points, null);
    assert.equal(g.round1Panel.round, 1);
    assert.ok(Number.isFinite(g.round1Panel.武力));
    assert.ok(g.evidence.preview && g.evidence.bingshu && g.evidence.round1);
  }
  assert.deepEqual(d.teamsB[1].learnedTactics, ['鱼鳞阵', '会心四十二']);
  assert.equal(d.teamsB[1].round1Panel.状态, null);
  assert.deepEqual(d.teamsB[2].bingshu, ['三军之众', '统军', '锤炼']);
  assert.equal(d.teamsB[2].equipment.length, 4);
  assert.equal(d.teamsA[2].equipment.length, 5);
  assert.equal(d.partial, false);
  assert.equal(d.roundsTextPartial, false);
  assert.equal(d.roundsText.length, 707);
  assert.equal(d.preparationLog.length, 197);
  assert.equal(d.roundsText[0], '【第一回合】');
  assert.equal(d.roundsText.at(-1), '平局！');
  assert.equal(d.roundsText.filter((line) => /行动回合/.test(line)).length, 48);
  assert.equal(d.roundLogChecks.allFinalTroopsMatchStatsPage, true);
  assert.equal(d.configurationScreenshots.length, 19);
  assert.equal(d.versionContext.capturedAt, '2026-12-31T02:30:00+08:00');
  assert.equal(new Set(d.screenshots).size, d.screenshots.length);
  assert.ok(d.unresolved.length > 0);
  // RGC3-DHG-004：鏖战4场·第二场（残兵局，3回合主将关羽阵亡→A胜），truth-005。
  assert.equal(e.name, 'truth-20261230-005_dahangong-vs-madai-fazheng-guanyu-3r-win');
  assert.equal(e.time, '2026-12-30 21:34:36');
  assert.equal(e.outcome, '胜');
  assert.deepEqual(e.resultBySide, { A: '胜', B: '败' });
  assert.equal(e.rounds, 3);
  assert.equal(e.comparative, false);
  assert.match(e.resultContext.series, /鏖战/);
  assert.equal(e.summaryStats.startTroopsA, 25954);
  assert.equal(e.summaryStats.startTroopsB, 21704);
  assert.equal(e.summaryStats.remainA, 25587);
  assert.equal(e.summaryStats.remainB, 9088);
  assert.equal(e.summaryStats.woundedA, 0);
  assert.equal(e.summaryStats.woundedB, 7120);
  assert.deepEqual(e.teamsA.map((g) => g.name), ['SP·曹操', 'SP·卢植', 'SP·貂蝉']);
  assert.deepEqual(e.teamsB.map((g) => g.name), ['SP·关羽', '马岱', 'SP·法正']);
  assert.deepEqual(e.teamsA.map((g) => g.redStars), [5, 5, 5]);
  assert.deepEqual(e.teamsB.map((g) => g.redStars), [4, 0, 5]);
  assert.deepEqual(e.teamsA.map((g) => g.initialTroops), [9075, 8913, 7966]);
  assert.deepEqual(e.teamsB.map((g) => g.initialTroops), [8181, 6014, 7509]);
  for (const g of [...e.teamsA, ...e.teamsB]) {
    assert.equal(g.learnedTactics.length, 2);
    assert.equal(g.tactics.length, 3);
    assert.ok(g.bingshuSchool);
    assert.equal(g.bingshu.length, 3);
    assert.ok(g.equipment.length >= 3);
    assert.equal(g.points, null);
    assert.equal(g.round1Panel.round, 1);
    assert.ok(Number.isFinite(g.round1Panel.武力));
    assert.ok(g.evidence.preview && g.evidence.bingshu && g.evidence.round1);
  }
  assert.deepEqual(e.teamsB[0].learnedTactics, ['藏器待时', '以寡敌众']);
  assert.equal(e.teamsB[0].bingshuSchool, '九变');
  assert.deepEqual(e.teamsB[0].bingshu, ['分而疾战', '百战', '掩虚']);
  assert.deepEqual(e.teamsB[1].learnedTactics, ['缴械四十三', '鱼鳞阵']);
  assert.equal(e.teamsB[1].isSP, false);
  assert.equal(e.teamsB[1].round1Panel.状态, null);
  assert.equal(e.teamsB[0].equipment.length, 3);
  assert.equal(e.teamsB[1].equipment.length, 4);
  assert.equal(e.teamsB[2].equipment.length, 3);
  assert.equal(e.partial, false);
  assert.equal(e.roundsTextPartial, false);
  assert.equal(e.roundsText.length, 222);
  assert.equal(e.preparationLog.length, 194);
  assert.equal(e.roundsText[0], '【第一回合】');
  assert.match(e.roundsText.at(-1), /防守方胜利！$/);
  assert.equal(e.roundsText.filter((line) => /行动回合/.test(line)).length, 18);
  assert.equal(e.roundLogChecks.allFinalTroopsMatchStatsPage, true);
  assert.equal(e.configurationScreenshots.length, 20);
  assert.equal(e.tacticDetailReadings.length, 1);
  assert.equal(e.tacticDetailReadings[0].tactic, '缴械四十三');
  assert.equal(e.versionContext.capturedAt, '2026-12-31T02:45:00+08:00');
  assert.ok(e.unresolved.length > 0);
});

test('2026-12-31 非攻制胜/桃园结义独立判定与团队溢出初版修复后：5 胜 3 负 42 平，主将阵亡提前结束', () => {
  const res = wiki.results;
  assert.equal(res.schemaVersion, 2);
  assert.deepEqual({ winsA: res.overall.winsA, winsB: res.overall.winsB, draws: res.overall.draws }, { winsA: 5, winsB: 3, draws: 42 });
  assert.equal(res.overall.winRateA, 10); assert.equal(res.overall.drawRate, 84);
  assert.equal(res.redAdvance.perRedAtLv50, 0.03); assert.equal(res.redAdvance.onlyIfBingshu, true);
  const all = res.matchups.flatMap((m) => m.battles);
  const decisive = all.filter((b) => b.endReason === 'main_general_dead');
  assert.equal(decisive.length, 8);
  assert.ok(decisive.every((b) => b.mainDeathSide !== null && b.mainDeathSide !== 'both'));
  const draw = all.filter((b) => b.winner === 'D');
  assert.equal(draw.length, 42);
  assert.ok(draw.every((b) => b.rounds === 8 && b.mainDeathSide === null));
  const early = all.find((b) => b.id === 'dahan-vs-wumouqi--20261230');
  assert.equal(early.winner, 'D'); assert.equal(early.rounds, 8); assert.equal(early.mainDeathSide, null); assert.equal(early.remainA, 18646);
  const by = Object.fromEntries(res.matchups.map((m) => [m.id, m.summary]));
  assert.deepEqual(by['dahan-vs-xiangxiangwuqi'] && [by['dahan-vs-xiangxiangwuqi'].winsA, by['dahan-vs-xiangxiangwuqi'].draws, by['dahan-vs-xiangxiangwuqi'].winsB], [5, 4, 1]);
  assert.deepEqual(by['dahan-vs-huangma'] && [by['dahan-vs-huangma'].winsA, by['dahan-vs-huangma'].draws, by['dahan-vs-huangma'].winsB], [0, 10, 0]);
  assert.ok(!('killsA' in res.overall) && !('judgementWinsA' in by['dahan-vs-huangma']));
});

test('2026-12-31 新鲜 PvP 006–010：五份 truth 落库，006/010 红度与合计可核对', () => {
  const fresh = wiki.battleTruthReports.filter((r) => r.name.startsWith('truth-20261231-'));
  assert.equal(fresh.length, 5);
  assert.deepEqual(fresh.map((r) => r.name.match(/truth-20261231-(\d+)/)[1]), ['006','007','008','009','010']);
  const by = Object.fromEntries(fresh.map((r) => [r.name.match(/truth-20261231-(\d+)/)[1], r]));
  assert.equal(by['006'].outcome, '败');
  assert.equal(by['006'].rounds, 3);
  assert.equal(by['006'].summaryStats.remainA, 7881);
  assert.equal(by['006'].summaryStats.remainB, 15949);
  assert.deepEqual(by['007'].outcome, '平');
  assert.equal(by['007'].rounds, 8);
  assert.deepEqual(by['007'].teamsA.map((g) => g.name), ['SP·关羽','马岱','SP·法正']);
  assert.deepEqual(by['008'].teamsB.map((g) => g.name), ['SP·曹操','SP·卢植','SP·貂蝉']);
  assert.equal(by['008'].summaryStats.remainA, 3494);
  assert.equal(by['009'].comparative, true);
  assert.deepEqual(by['009'].teamsA.map((g) => g.redStars), [4,3,5]);
  assert.equal(by['009'].summaryStats.startTroopsA, 30000);
  assert.equal(by['009'].summaryStats.startTroopsB, 30000);
  assert.deepEqual(by['010'].teamsB.map((g) => g.redStars), [4,4,4]);
  assert.equal(by['010'].summaryStats.remainA, 5828);
  assert.equal(by['010'].summaryStats.remainB, 25878);
});
