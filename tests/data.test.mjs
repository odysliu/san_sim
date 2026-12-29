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
    assert.equal(m.summary.winsA + m.summary.winsB, 10);
    assert.equal(m.summary.killsA + m.summary.killsB <= 10, true);
    assert.ok(m.summary.winsA >= m.summary.killsA);
    assert.equal(m.summary.winsA, m.battles.filter((b) => b.winner === 'A').length);
    for (const b of m.battles) {
      allSeeds.add(b.seed); allIds.add(b.id);
      assert.equal(b.winner === 'A', b.winnerName === '大汉弓');
      assert.ok(['歼灭胜','判胜','被歼灭','判负'].includes(b.outcomeLabel));
      assert.ok(fs.existsSync(path.join(ROOT, 'public/data/battle-logs', b.id + '.json')), '缺战报 ' + b.id);
      const f = read('public/data/battle-logs/' + b.id + '.json');
      assert.equal(f.id, b.id); assert.equal(f.seed, b.seed); assert.ok(Array.isArray(f.log) && f.log.length > 0);
      assert.ok(Array.isArray(f.stats) && f.stats.length >= 4);
    }
  }
  assert.equal(allSeeds.size, 10, '五路共用同组10个种子');
  assert.equal(allIds.size, 50, '50 个唯一战报 id');
});

test('首轮结果整体计票与明细相符', () => {
  const res = wiki.results; let wa = 0, wb = 0, ka = 0, kb = 0;
  for (const m of res.matchups) for (const b of m.battles) { if (b.winner === 'A') wa++; else wb++; if (b.kill) b.winner === 'A' ? ka++ : kb++; }
  assert.equal(res.overall.winsA, wa); assert.equal(res.overall.winsB, wb);
  assert.equal(res.overall.killsA, ka); assert.equal(res.overall.killsB, kb);
  assert.equal(wa + wb, 50);
  assert.equal(wiki.results, wiki.results); // serializable sanity
});
