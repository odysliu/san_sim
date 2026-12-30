#!/usr/bin/env node
/**
 * Run the five first-phase matchups, 10 deterministic seeds each.
 *
 * IMPORTANT: This is a community reverse-engineered model (sgs-pei-jiang via
 * bestcy/sg-web), not the game server. We deliberately keep the input baseline
 * visible in data/curated/locked-lineups.json and in the generated result files.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as OpenCC from 'opencc-js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = (...p) => path.join(ROOT, ...p);
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const mkdirp = (p) => fs.mkdirSync(p, { recursive: true });

await import(pathToFileURL(R('third_party/sgs-pei-jiang-engine.js')).href);
const SGZ = globalThis.SGZ;
if (!SGZ?.buildPool) throw new Error('战斗引擎未能载入');

const wiki = read(R('public/data/wiki.json'));
const locked = wiki.lockedDuel;
const baseline = closedBaseline(locked.baseline);
const cc = OpenCC.Converter({ from: 't', to: 'cn' });
const norm = (s) => String(s ?? '').normalize('NFKC').replace(/[·•.\s]/g, '').replace(/^SP/i, 'SP');
const t2sNorm = (s) => norm(cc(String(s ?? '')));

// Engine data is the 2026-12 community simulator snapshot. 三略库 has newer/current faction
// fields (notably SP曹操/SP卢植/SP貂蝉/SP皇甫嵩 → 汉). Faction fixes are applied here so the
// monochrome faction tech uses the current wiki snapshot rather than the older sg-web labels.
const engineDir = R('data/sources/sg-web-2026-12-15/engine');
let engineGenerals = read(path.join(engineDir, 'generals.json'));
const wikiBySimpName = new Map();
for (const g of wiki.generals) {
  wikiBySimpName.set(t2sNorm(g.displayName || g.name), g);
  wikiBySimpName.set(t2sNorm(g.name), g);
}
const factionPatches = [];
engineGenerals = engineGenerals.map((g) => {
  const w = wikiBySimpName.get(t2sNorm(g.name));
  if (w && w.faction && w.faction !== g.faction) {
    factionPatches.push({ name: g.name, old: g.faction, new: w.faction });
    return { ...g, faction: w.faction };
  }
  return g;
});

const tacticsSupDoc = read(R('data/curated/engine-tactics-supplement.json'));
const tacticPatches = tacticsSupDoc.patches || [];
const tacticsParsed = [
  ...read(path.join(engineDir, 'tactics_parsed.json')).map((t) => {
    const patches = tacticPatches.filter((p) => p.nameZh === t.nameZh || p.wikiName === t.nameZh);
    if (!patches.length) return t;
    return { ...t, effects: [...(t.effects || []), ...patches.flatMap((p) => p.addEffects || [])] };
  }),
  ...(tacticsSupDoc.entries || []),
];
const bingshuParsed = read(path.join(engineDir, 'bingshu_parsed.json'));
const bondsParsed = [
  ...read(path.join(engineDir, 'bonds_parsed.json')),
  ...read(R('data/curated/engine-bonds-supplement.json')).entries,
];
const equipsParsed = [
  ...read(path.join(engineDir, 'equips_parsed.json')),
  ...read(R('data/curated/engine-equipment-supplement.json')).entries,
];
const seasonMods = read(path.join(engineDir, 'season_modifiers.json'));
const POOL = SGZ.buildPool(engineGenerals, tacticsParsed, bingshuParsed, bondsParsed, equipsParsed, seasonMods).POOL;

const TROOP = { 骑: '騎', 盾: '盾', 弓: '弓', 枪: '槍', 器: '器' };
const STAT = { 武力: 'force', 智力: 'intel', 统率: 'cmd', 速度: 'speed' };

function closedBaseline(b) {
  return { ...b, generatedFrom: 'data/curated/locked-lineups.json' };
}

function toFightArgs(t) {
  const c = t.teamConfig;
  if (c.slots.length !== 3) throw new Error(`team must have 3 slots: ${t.name}`);
  const names = c.slots.map((s) => s.generalEngineName);
  for (const n of names) if (!POOL[n]) throw new Error(`general not in pool: ${n}`);
  return {
    names,
    troop: TROOP[t.troop],
    bs: c.slots.map((s) => s.bingshuKeys),
    eq: c.slots.map((s) => (s.equips && s.equips.length ? s.equips : null)),
    add: c.slots.map((s) => Object.fromEntries(Object.entries(s.alloc).map(([k, v]) => [STAT[k], v]))),
    inh: c.slots.map((s) => [s.tactic1Engine, s.tactic2Engine]),
    camp: c.campLv,
    red: c.slots.map((s) => Math.max(0, Math.min(5, Number(s.redStars) || 0))),
  };
}
const argsA = toFightArgs(locked.teams[0]);
if (!locked.teams[0].id.includes('dahangong')) throw new Error('first locked team must be 大汉弓');
const opponents = locked.teams.slice(1);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function withSeed(seed, fn) {
  const orig = Math.random; Math.random = mulberry32(seed);
  try { return fn(); } finally { Math.random = orig; }
}

// Localize names appearing in trace text to the wiki's Simplified Chinese display names.
const namePairs = new Map();
function pair(source, target) { if (source && target && cc(source) !== target) namePairs.set(cc(source), target); }
for (const g of wiki.generals) {
  if (g.sim?.engineName) pair(g.sim.engineName, g.name);
}
for (const t of wiki.tactics) if (t.sim?.engineName) pair(t.sim.engineName, t.name);
for (const b of wiki.bingshu) pair(b.nameEngine, b.name);
for (const e of wiki.equipment) if (e.sim?.engineName) pair(e.sim.engineName, e.name);
const namePairsSorted = [...namePairs.entries()].sort((a, b) => b[0].length - a[0].length);
function localize(text) {
  let s = cc(String(text ?? ''));
  for (const [a, b] of namePairsSorted) if (s.includes(a)) s = s.split(a).join(b);
  return s;
}
function localizeTag(text) { return localize(text); }
function mapUnitName(n) { return namePairs.get(cc(n)) || localize(n); }

function translateStats(rawStats) {
  if (!Array.isArray(rawStats)) return [];
  return rawStats.map((u) => ({
    name: mapUnitName(u.name), side: u.side === '我' ? 'A' : 'B',
    troopRemain: Math.round(u.troopRemain ?? 0), totalKill: Math.round(u.totalKill ?? 0),
    totalHeal: Math.round(u.totalHeal ?? 0),
    rows: (u.rows || []).map((r) => ({ tag: localizeTag(r.tag || ''), fires: r.fires ?? 0, dmg: Math.round(r.dmg ?? 0), heal: Math.round(r.heal ?? 0) })),
  }));
}
function translateLog(rawLog) {
  return (rawLog || []).map((e) => ({
    r: e.r ?? 0,
    t: localize(e.t ?? ''),
    etype: e.etype ?? null,
    actor: e.actor ? mapUnitName(e.actor) : null,
    ...(e.status ? { status: e.status } : {}),
    ...(e.src ? { src: localize(e.src) } : {}),
  }));
}
function translateOrder(rawOrder) {
  if (!rawOrder) return null;
  return Object.fromEntries(Object.entries(rawOrder).map(([r, arr]) => [r, arr.map(mapUnitName)]));
}
function battleMeta(m, opp, b) {
  const winnerSide = b.winner;
  const isDraw = winnerSide === 'D';
  const winnerName = winnerSide === 'A' ? '大汉弓' : (winnerSide === 'B' ? opp.shortName : '平局');
  return {
    id: `${m.id}--${b.seed}`,
    matchupId: m.id,
    seed: b.seed,
    winner: winnerSide,
    winnerName,
    loserName: winnerSide === 'A' ? opp.shortName : (winnerSide === 'B' ? '大汉弓' : null),
    outcomeLabel: isDraw ? '平' : (winnerSide === 'A' ? '胜' : '负'),
    endReason: b.endReason, mainDeathSide: b.mainDeathSide,
    rounds: b.rounds,
    remainA: Math.round(b.remainA), remainB: Math.round(b.remainB),
  };
}

const seedList = baseline.seeds || locked.baseline.seeds;
mkdirp(R('public/data/battle-logs'));
// Clean stale battle-log files from previous runs but only inside our known output dirs.
{
  const dir = R('public/data/battle-logs');
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) fs.unlinkSync(path.join(dir, f));
}

const matchups = [];
let totalA = 0, totalB = 0, totalDraws = 0;
for (let oi = 0; oi < opponents.length; oi++) {
  const opp = opponents[oi];
  const argsB = toFightArgs(opp);
  const m = {
    id: `${locked.teams[0].shortName === '大汉弓' ? 'dahan' : 'a'}-vs-${opp.id.replace(/^duel-/, '')}`,
    index: oi + 1, opponentId: opp.id, opponentName: opp.name, opponentShortName: opp.shortName,
    title: `大汉弓 vs ${opp.shortName}`,
    subtitle: '满红大汉弓（A）对满红对手（B）',
    summary: null, battles: [],
  };
  const seedBattles = [];
  for (const seed of seedList) {
    const raw = withSeed(seed, () => SGZ.trace(POOL, argsA.names, argsB.names, argsA.troop, argsB.troop,
      argsA.bs, argsB.bs, argsA.eq, argsB.eq, argsA.add, argsB.add, argsA.inh, argsB.inh,
      null, argsA.camp, argsB.camp, argsA.red, argsB.red));
    // Round to stable units for summary; raw values stay deterministic enough for tests.
    const b = { seed, winner: raw.winner, endReason: raw.endReason, mainDeathSide: raw.mainDeathSide, rounds: raw.rounds,
      remainA: Math.round(raw.remainA), remainB: Math.round(raw.remainB) };
    seedBattles.push(b);
    const meta = battleMeta(m, opp, b);
    m.battles.push(meta);
    const battleDoc = {
      ...meta,
      initialPerGeneral: 10000, initialTotal: 30000,
      teams: [
        { id: locked.teams[0].id, name: '大汉弓', shortName: '大汉弓', troop: locked.teams[0].troop, campLv: 10,
          members: locked.teams[0].members.map((x) => ({ role: x.role, name: x.generalName, displayName: x.generalDisplayName, engineName: x.generalEngineName, tactics: x.tactics.map((t) => t.name), bingshu: x.bingshu.map((b) => b.name), points: x.pointsLabel })) },
        { id: opp.id, name: opp.name, shortName: opp.shortName, troop: opp.troop, campLv: 10,
          members: opp.members.map((x) => ({ role: x.role, name: x.generalName, displayName: x.generalDisplayName, engineName: x.generalEngineName, tactics: x.tactics.map((t) => t.name), bingshu: x.bingshu.map((b) => b.name), points: x.pointsLabel })) },
      ],
      log: translateLog(raw.log),
      stats: translateStats(raw.stats),
      roundOrder: translateOrder(raw.roundOrder),
      // Keep no statsSnapshot: it duplicates large per-round snapshots; the log/stats already cover it.
    };
    fs.writeFileSync(R('public/data/battle-logs', meta.id + '.json'), JSON.stringify(battleDoc));
  }
  const winsA = seedBattles.filter((b) => b.winner === 'A').length;
  const winsB = seedBattles.filter((b) => b.winner === 'B').length;
  const draws = seedBattles.filter((b) => b.winner === 'D').length;
  const sumRA = seedBattles.reduce((s, b) => s + b.remainA, 0);
  const sumRB = seedBattles.reduce((s, b) => s + b.remainB, 0);
  const avgRemainA = sumRA / seedBattles.length, avgRemainB = sumRB / seedBattles.length;
  const lossA = 30000 - avgRemainA, lossB = 30000 - avgRemainB;
  m.summary = {
    n: seedBattles.length, winsA, winsB, draws,
    winRateA: Number((winsA / seedBattles.length * 100).toFixed(1)),
    winRateB: Number((winsB / seedBattles.length * 100).toFixed(1)),
    drawRate: Number((draws / seedBattles.length * 100).toFixed(1)),
    avgRounds: Number((seedBattles.reduce((s, b) => s + b.rounds, 0) / seedBattles.length).toFixed(2)),
    avgRemainA: Math.round(avgRemainA), avgRemainB: Math.round(avgRemainB),
    avgLossA: Math.round(lossA), avgLossB: Math.round(lossB),
    exchangeRatio: Number((lossB / Math.max(lossA, 1)).toFixed(2)),
    maxRemainA: Math.max(...seedBattles.map((b) => b.remainA)),
    minRemainA: Math.min(...seedBattles.map((b) => b.remainA)),
  };
  totalA += winsA; totalB += winsB; totalDraws += draws;
  matchups.push(m);
}

// Stable self-checks
const totalBattles = matchups.reduce((n, m) => n + m.battles.length, 0);
if (totalBattles !== 50) throw new Error(`expected 50 battles, got ${totalBattles}`);
if (new Set(matchups.flatMap((m) => m.battles.map((b) => b.seed))).size !== 10) throw new Error('seeds not identical across matchups');

const results = {
  schemaVersion: 2,
  generatedAt: new Date().toISOString(),
  engine: 'sgs-pei-jiang JS engine via bestcy/sg-web (community model, not official)',
  // Hash the LF-normalized text so Windows CRLF checkouts reproduce the committed snapshot hash.
  engineSha256: crypto.createHash('sha256').update(fs.readFileSync(R('third_party/sgs-pei-jiang-engine.js'), 'utf8').replace(/\r\n/g, '\n')).digest('hex'),
  baseline: locked.baseline,
  redAdvance: { perRedAtLv50: 0.03, damage: 'difference: 1 + (attackerRed - defenderRed) * 3%', healing: 'caster: 1 + casterRed * 3%', onlyIfBingshu: true, source: 'docs/RED_STAR_ADVANCE.md' },
  factionPatches,
  totalBattles,
  matchups,
  overall: {
    winsA: totalA, winsB: totalB, draws: totalDraws, winRateA: Number((totalA / totalBattles * 100).toFixed(1)),
    winRateB: Number((totalB / totalBattles * 100).toFixed(1)), drawRate: Number((totalDraws / totalBattles * 100).toFixed(1)),
    note: '5路×10场=50场；每路共用同一组10个种子。游戏规则：一方主将兵力归零即败；8回合结束双方主将均存活=平。不再按剩余兵力判胜。'
  },
  notes: [
    '这是社区拆解模型的推演结果，不是官方服务器战报，不应视为真实胜率。',
    '装备特技、剧本/治军/推演加成与九八均未计入；模型固定了城建满级 +20 与士气100。',
    '2026-12-30 已按真机确认的规则修正：主将阵亡即结束分胜负；8回合双方主将均存活＝平。旧版“剩余兵力判胜”结果已废弃。',
    '6队均按满红Lv50基线（每人100点可分配属性）配置。配速代理详见每条锁定阵容的 notes。',
    '引擎以三略库的当前阵营值修正了旧快照的阵营：见 factionPatches。'
  ],
};
fs.writeFileSync(R('data/derived/results.json'), JSON.stringify(results, null, 2));
console.log('wrote results', { matchups: matchups.length, battles: totalBattles, overall: results.overall });
for (const m of matchups) console.log(m.title, JSON.stringify(m.summary));
console.log('faction patches', factionPatches);
