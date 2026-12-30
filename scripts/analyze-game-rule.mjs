#!/usr/bin/env node
/**
 * Post-hoc interpretation of the same 50 simulator outcomes under the game's
 * actual win rule (main general dies -> loss; after 8 rounds neither main dies -> draw).
 *
 * This is NOT a rerun with an updated engine: the community engine always plays
 * all 8 rounds and picks a remaining-troop winner. This file only exposes how
 * many of the old results would change classification if we read the end-state
 * main-general survival. A proper engine fix still needs controlled real reports.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const res = readJson('data/derived/results.json');
const out = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  method: 'posthoc-classification-of-same-simulated-end-states',
  note: '不是重跑。游戏规则：主将兵力为0即败（即使副将仍有兵）；8回合双方主将都活着＝平。'
    + '旧引擎不管主将、会打满8回合，并按剩余兵力选判胜方。这里只读取旧模拟的终局统计把同一批50场按游戏规则重新归类。'
    + '6 场主将已死但仍有副将存活：旧引擎还继续走完了后续回合；因此这不是修正后的模型重跑结果，只是差异量级证明。',
  totalOriginalEngine: { winsA: res.overall.winsA, winsB: res.overall.winsB, killsA: res.overall.killsA, killsB: res.overall.killsB },
  total: { winsA: 0, winsB: 0, draws: 0 },
  byMatchup: [], leaderDeaths: [],
};
let bothMainDead = 0, neitherMainDead = 0;
for (const m of res.matchups) {
  const counts = { winsA: 0, winsB: 0, draws: 0 };
  for (const b of m.battles) {
    const d = readJson(`public/data/battle-logs/${b.id}.json`);
    const main = Object.fromEntries(['A', 'B'].map((side, i) => [side, d.teams[i].members[0].name]));
    const st = new Map(d.stats.map((u) => [`${u.side}|${u.name}`, u.troopRemain]));
    const am = st.get(`A|${main.A}`), bm = st.get(`B|${main.B}`);
    if (am === undefined || bm === undefined) throw new Error(`main general stat missing: ${b.id}`);
    let result;
    if (am === 0 && bm === 0) { bothMainDead++; result = b.winner; }
    else if (am === 0) result = 'B';
    else if (bm === 0) result = 'A';
    else { neitherMainDead++; result = 'draw'; }
    if (result === 'A') counts.winsA++; else if (result === 'B') counts.winsB++; else counts.draws++;
    if (am === 0 || bm === 0) {
      out.leaderDeaths.push({ battleId: b.id, seed: b.seed, mainA: main.A, mainB: main.B, remainMainA: am, remainMainB: bm,
        otherTroopsA: [...st].filter(([k]) => k.startsWith('A|') && k !== `A|${main.A}`).reduce((s, [, v]) => s + v, 0),
        otherTroopsB: [...st].filter(([k]) => k.startsWith('B|') && k !== `B|${main.B}`).reduce((s, [, v]) => s + v, 0),
        ruleResult: result, engineWinner: b.winner, engineKill: b.kill });
    }
  }
  out.byMatchup.push({ id: m.id, title: m.title, ...counts });
  out.total.winsA += counts.winsA; out.total.winsB += counts.winsB; out.total.draws += counts.draws;
}
out.excluded = { bothMainDead, neitherMainDead };
fs.writeFileSync(path.join(ROOT, 'data/derived/game-rule-reclassification.json'), JSON.stringify(out, null, 2) + '\n');
console.log('game-rule reclassification', out.total, 'leaderDeaths', out.leaderDeaths.length, 'bothMainDead', bothMainDead, 'neitherMainDead', neitherMainDead);
