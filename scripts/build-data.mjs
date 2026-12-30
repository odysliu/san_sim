#!/usr/bin/env node
/**
 * Normalize collected snapshots into one read model consumed by the wiki UI.
 *
 * Sources:
 *  - data/raw/slgsim-2026-12-02/{generals,tactics,equipment,advisors,teams}.json
 *  - data/sources/sg-web-2026-12-15/catalog.json + engine/*.json
 *  - data/curated/locked-lineups.json
 *  - data/derived/results.json (optional before the first simulation run)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = (...p) => path.join(ROOT, ...p);
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const exists = (p) => fs.existsSync(p);

const SLG = 'data/raw/slgsim-2026-12-02';
const SG = 'data/sources/sg-web-2026-12-15';
const slg = {
  generals: read(R(SLG, 'generals.json')),
  tactics: read(R(SLG, 'tactics.json')),
  equipment: read(R(SLG, 'equipment.json')),
  advisors: read(R(SLG, 'advisors.json')),
  teams: read(R(SLG, 'teams.json')),
};
const catalog = read(R(SG, 'catalog.json'));
const lockedDoc = read(R('data/curated/locked-lineups.json'));
const results = exists(R('data/derived/results.json')) ? read(R('data/derived/results.json')) : null;
const engineBonds = read(R(SG, 'engine/bonds_parsed.json'));
const engineBingshu = read(R(SG, 'engine/bingshu_parsed.json'));
const engineEquips = read(R(SG, 'engine/equips_parsed.json'));
const engineEquipSupplement = read(R('data/curated/engine-equipment-supplement.json')).entries;
const engineTacticSupplement = read(R('data/curated/engine-tactics-supplement.json')).entries;
const engineTacticsParsed = read(R(SG, 'engine/tactics_parsed.json'));
const gameObservations = exists(R('data/curated/game-client-observations.json'))
  ? read(R('data/curated/game-client-observations.json')) : null;
const battleTruth = exists(R('data/curated/battle-truth-reports.json'))
  ? read(R('data/curated/battle-truth-reports.json')) : null;

const norm = (s) => String(s ?? '').normalize('NFKC').replace(/[·•.\s\u3000]/g, '').toLowerCase();
const splitBS = (s) => String(s ?? '').split(/\s+/).filter(Boolean);
const uniq = (xs) => [...new Set(xs)];
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const idFromHref = (href) => {
  if (!href) return null;
  const clean = href.split('#')[0].replace(/\/+$/, '');
  return decodeURIComponent(clean.slice(clean.lastIndexOf('/') + 1));
};

function indexBy(arr, keyfn) {
  const m = new Map();
  for (const x of arr) {
    const k = keyfn(x);
    if (!k) continue;
    if (!m.has(k)) m.set(k, x);
    else m.set(k, m.get(k)); // keep first deterministic entry
  }
  return m;
}

const sgGensByName = indexBy(catalog.generals, (g) => norm(g.name));
const sgTacticsByName = indexBy(catalog.tactics, (t) => norm(t.name));
const sgBingshuByName = indexBy(catalog.bingshu, (b) => norm(b.name));
const sgEquipsByName = indexBy(catalog.equips, (e) => norm(e.name));
const sgBingshuByKey = indexBy(catalog.bingshu, (b) => b.engineKey);

// sg-web/sgs-pei-jiang 是台服/旧版转简中，少数字与三略库的国服简体写法不同；
// 用清楚列出的别名合并这些已知同一人，不根据相似度瞎猜。
const SG_ALIASES = {
  'sp朱俊': 'SP·朱儁',
  '朱俊': '朱儁',
  '马云禄': '马云騄',
  '曲义': '麴义',
  '朱恒': '朱桓',
  '锺繇': '钟繇',
  '麋竺': '糜竺',
};
const aliasNorm = Object.fromEntries(Object.entries(SG_ALIASES).map(([a, b]) => [norm(a), b]));
function wikiNameForSg(sgName) { return aliasNorm[norm(sgName)] || sgName; }
function nameBagForSg(sgName) { return sgName; }
const TACTIC_ALIASES = { '戮力同心': '勠力同心' };
function tacticNameForSg(sgName) { return TACTIC_ALIASES[sgName] || sgName; }

const sgGensForWiki = indexBy(catalog.generals, (g) => norm(wikiNameForSg(g.name)));
const sgTacticsForWiki = sgTacticsByName;
const sgEquipsForWiki = sgEquipsByName;

function numOrText(x) { return x == null ? '' : x; }
function qualityFromSg(q) { return q == null ? '' : String(q).toUpperCase(); }
function rateToPercent(r) {
  if (r == null) return '';
  if (typeof r === 'string' && r.includes('%')) return r;
  const n = Number(r);
  if (!Number.isFinite(n)) return '';
  return `${Math.round(n * 1000) / 10}%`;
}
function sgStatsToObject(g) {
  const keys = ['武力', '智力', '统率', '速度', '政治', '魅力'];
  const out = {};
  for (const k of keys) {
    const lv = g.stats?.[k] ?? 0, ini = g.baseStats?.[k] ?? 0, gr = g.growthStats?.[k] ?? 0;
    out[k] = { initial: ini, growth: gr, level50: lv, display: String(lv) };
  }
  return out;
}

// ---------------------------------------------------------------------------
// 1. main encyclopedia (SLGSIM 2026-12-02 snapshot)
// ---------------------------------------------------------------------------
const generals = slg.generals.map((g) => {
  const sg = sgGensForWiki.get(norm(g.name));
  const out = { ...g };
  out.origin = 'slgsim';
  out.displayName = g.name.replace(/^SP·/, 'SP');
  out.id = g.id;
  out.sim = sg ? {
    supported: Boolean(sg.simSupported), engineName: sg.engineName || null,
    sourceName: sg.name, sourceId: sg.id, availableBingshu: sg.availableBingshu || []
  } : null;
  out.flags = [];
  if (!g.avatar) out.flags.push('缺头像');
  if (!g.stats || Object.keys(g.stats).length !== 6) out.flags.push('六维字段不齐');
  if (out.sim && !out.sim.supported) out.flags.push('引擎未支持');
  if (!out.sim) out.flags.push('不在模拟快照');
  return out;
});

for (const sg of catalog.generals) {
  if (sgGensForWiki.get(norm(wikiNameForSg(sg.name))) !== sg) continue;
  if (generals.some((g) => norm(g.name) === norm(wikiNameForSg(sg.name)))) continue;
  const n = wikiNameForSg(sg.name);
  const av = sg.avatarUrl || null;
  const fam = typeof sg.affinity === 'object' ? {
    骑: sg.affinity.骑, 盾: sg.affinity.盾, 弓: sg.affinity.弓, 枪: sg.affinity.枪,
    器械: sg.affinity.器 ?? sg.affinity.器械 ?? 'C',
  } : {};
  generals.push({
    id: `sg-${sg.id}`, name: n, displayName: n.replace(/^SP·/, 'SP'), origin: 'sg-web-supplement',
    source: 'sg-web', sourceUrl: 'https://github.com/bestcy/sg-web', snapshotDate: '2026-12-15',
    faction: sg.faction, rarity: sg.stars, cost: sg.cost, season: '模拟快照补充', hasCollection: false,
    stats: sgStatsToObject(sg), affinity: fam,
    tactics: sg.innateTactic ? [{ role: '自带战法', name: sg.innateTactic, kind: null, rate: null, effectText: '（模拟快照未收录该战法文本，可在评论区补充）', icon: null }] : [],
    avatar: av, variants: [],
    sim: { supported: Boolean(sg.simSupported && sg.engineName), engineName: sg.engineName || null,
      sourceName: sg.name, sourceId: sg.id, availableBingshu: sg.availableBingshu || [] },
    flags: ['模拟快照补充', ...(sg.stats?.['武力'] === 0 && sg.stats?.['智力'] === 0 ? ['模拟快照数值占位（0）'] : [])],
  });
}

const tactics = slg.tactics.map((t) => {
  const sg = sgTacticsForWiki.get(norm(t.name));
  const out = { ...t };
  out.origin = 'slgsim';
  out.sim = sg ? {
    supported: Boolean(sg.simSupported), engineName: sg.engineName || null,
    sourceName: sg.name, sourceKind: sg.kind, sourceQuality: sg.quality,
    troopLimit: sg.troopLimit || [], effectType: sg.effectType || null,
    effectTarget: sg.effectTarget || null, conflictsWith: sg.conflictsWith || []
  } : null;
  out.flags = [];
  if (!out.sim) out.flags.push('模拟快照无此战法');
  else if (!out.sim.supported) out.flags.push('引擎未支持');
  if (!t.effectText) out.flags.push('缺效果文本');
  return out;
});

for (const sg of catalog.tactics) {
  if (tactics.some((t) => norm(t.name) === norm(sg.name))) continue;
  tactics.push({
    id: `sg-tactic-${sg.id}`, name: sg.name, origin: 'sg-web-supplement',
    source: 'sg-web', sourceUrl: 'https://github.com/bestcy/sg-web', snapshotDate: '2026-12-15',
    kind: sg.kind, grade: qualityFromSg(sg.quality), rate: rateToPercent(sg.activationRate),
    tags: sg.effectType ? [sg.effectType] : [], special: false, effectText: sg.effectText || '',
    sourceKind: sg.source || '', inheritedFrom: [],
    sim: sg.engineName ? { supported: Boolean(sg.simSupported), engineName: sg.engineName,
      sourceName: sg.name, sourceKind: sg.kind, sourceQuality: sg.quality, troopLimit: sg.troopLimit || [],
      effectType: sg.effectType || null, effectTarget: sg.effectTarget || null, conflictsWith: sg.conflictsWith || [] } : null,
    flags: ['模拟快照补充', ...(sg.simSupported ? [] : ['引擎未支持']), ...(sg.effectText ? [] : ['缺效果文本'])],
  });
}

// RGC-3 curated tactic supplement (2026-12-31): truth-003's two learned
// tactics. 鉴时审势 exists in the slgsim wiki but not in the engine snapshot;
// 五谋试试 is a game-client 推演 tactic absent from both public snapshots.
// Both effect texts were read from the game's read-only 战法预览, not from
// wiki recommendations. Mark runnable support and add the missing row.
const tacticSupplementByName = new Map(engineTacticSupplement.map((x) => [norm(x.wikiName), x]));
for (const t of tactics) {
  const sp = tacticSupplementByName.get(norm(t.name));
  if (!sp) continue;
  t.sim = {
    supported: true, engineName: sp.nameZh, sourceName: sp.wikiName,
    sourceKind: sp.type, sourceQuality: sp.quality, troopLimit: sp.troopLimit || [],
    effectType: null, effectTarget: null, conflictsWith: [],
    simulationSource: 'data/curated/engine-tactics-supplement.json',
  };
  t.flags = (t.flags || []).filter((f) => f !== '模拟快照无此战法' && f !== '引擎未支持');
}
for (const sp of engineTacticSupplement) {
  if (tactics.some((t) => norm(t.name) === norm(sp.wikiName))) continue;
  tactics.push({
    id: `curated-tactic-${encodeURIComponent(sp.wikiName)}`,
    name: sp.wikiName, origin: 'curated', source: 'game-client', sourceUrl: '',
    snapshotDate: '2026-12-31',
    kind: sp.type === 'active' ? '主动' : (sp.type || ''),
    grade: sp.quality, rate: `${Math.round((sp.rate ?? 0) * 100)}%`,
    tags: sp.tags || [], special: false, effectText: sp.effectText || '',
    sourceKind: '推演', inheritedFrom: [],
    sim: {
      supported: true, engineName: sp.nameZh, sourceName: sp.wikiName,
      sourceKind: sp.type, sourceQuality: sp.quality, troopLimit: sp.troopLimit || [],
      effectType: null, effectTarget: null, conflictsWith: [],
      simulationSource: 'data/curated/engine-tactics-supplement.json',
    },
    gameEvidence: sp.gameEvidence || null,
    flags: ['游戏内观测补充'],
  });
}

const equipment = slg.equipment.map((e) => {
  const sg = sgEquipsForWiki.get(norm(e.name));
  const out = { ...e };
  out.origin = 'slgsim';
  out.sim = sg ? { supported: true, engineName: sg.engineName, effectText: sg.effectText } : null;
  out.flags = [];
  if (!e.effectText) out.flags.push('缺效果文本');
  if (!e.specialType) out.flags.push('缺特技类型');
  if (!out.sim) out.flags.push('不在模拟快照（可查不可选）');
  return out;
});

for (const [i, sg] of catalog.equips.entries()) {
  if (equipment.some((e) => norm(e.name) === norm(sg.name))) continue;
  equipment.push({
    id: `sg-equip-${i}`, name: sg.name, origin: 'sg-web-supplement', source: 'sg-web',
    sourceUrl: 'https://github.com/bestcy/sg-web', snapshotDate: '2026-12-15',
    headline: '装备特技 · 社区快照补充', specialType: '装备特技',
    slot: sg.equipItemName || '未注明', exclusive: sg.exclusive || '未注明',
    fields: { '装备部位': sg.type || '未注明', '特技 ID': sg.id || '' },
    effectText: sg.effectText || '', sim: { supported: true, engineName: sg.engineName, effectText: sg.effectText },
    flags: ['模拟快照补充'],
  });
}

// RGC-3 curated supplement (2026-12-31): 9 observed equipment specials that
// are supported by the engine supplement array but absent from the older
// sg-web/catalog equipment snapshot. Mark them as runnable without rewriting
// the upstream slgsim or sg-web snapshots.
const equipSupplementByName = new Map(engineEquipSupplement.map((x) => [norm(x.wikiName || x.name), x]));
for (const e of equipment) {
  const sp = equipSupplementByName.get(norm(e.name));
  if (!sp) continue;
  e.sim = { supported: true, engineName: sp.name, effectText: sp.effectText };
  e.simulationSource = 'data/curated/engine-equipment-supplement.json';
  e.flags = (e.flags || []).filter((f) => f !== '不在模拟快照（可查不可选）');
}

const advisors = slg.advisors.map((a) => {
  const out = { ...a };
  out.origin = 'slgsim';
  out.flags = [];
  if (!a.effectText) out.flags.push('缺效果文本');
  if (!a.hero) out.flags.push('缺对应武将');
  return out;
});

const teamOrphanGens = new Set();
const teamIdSet = new Set(generals.map((g) => g.id));
const teams = slg.teams.map((t) => {
  const members = (t.members || []).map((m) => {
    const gid = idFromHref(m.href);
    if (gid && !teamIdSet.has(gid)) teamOrphanGens.add(gid);
    return {
      role: m.role, name: m.name.replace(/^SP·/, 'SP'), generalId: gid,
      tactics: (m.tactics || []).filter(Boolean),
      bingshu: splitBS(m.bingshu), points: m.points || null,
      alternatives: m.alternatives || null,
      rows: (m.rows || []).map((r) => ({ label: r.label, value: r.value })),
    };
  });
  return {
    id: t.id, name: t.name, tier: t.tier, score: t.score, summary: t.summary,
    season: t.season || '', faction: t.faction || '', troop: t.troop || '',
    members, sourceUrl: t.sourceUrl, snapshotDate: t.snapshotDate, origin: 'slgsim',
    flags: (members.length !== 3 ? ['非三将'] : []).concat(
      members.some((m) => !m.points) ? ['加点未注明'] : [],
      members.some((m) => m.bingshu.length < 3) ? ['兵书未注明'] : []
    ),
    seasonGroup: (t.season || '').split(' · ')[0] || '未知',
  };
});

// ---------------------------------------------------------------------------
// 1.5 in-game client cross-checks (read-only CUA observations, see HANDOFF §11)
// ---------------------------------------------------------------------------
const gameObsIndex = new Map();
for (const o of gameObservations?.observations || []) {
  if (!['general', 'tactic', 'equipment'].includes(o.entityType)) continue;
  gameObsIndex.set(o.entityType + ':' + norm(o.name), o);
}
for (const [kind, list] of [['general', generals], ['tactic', tactics], ['equipment', equipment]]) {
  for (const e of list) {
    const o = gameObsIndex.get(kind + ':' + norm(e.name));
    if (o) e.gameObservation = o;
  }
}

// ---------------------------------------------------------------------------
// 2. simulator-only supplements (sg-web snapshot, 2026-12-15)
// ---------------------------------------------------------------------------
const bingshu = catalog.bingshu.map((b) => ({
  id: `bs:${b.engineKey}`, engineKey: b.engineKey, category: b.category, type: b.type,
  name: b.name, nameEngine: b.nameEngine, nameEngineKey: b.engineKey,
  effectText: b.effectText, effectCount: b.effectCount, flags: b.effectText ? [] : ['缺效果文本'],
}));
const bonds = catalog.bonds.map((b, i) => {
  const eng = engineBonds.find((x) => norm(x.name) === norm(b.generalsEngine?.[0] || '') || false);
  const engB = engineBonds.find((x) => norm(x.name) === norm(b.name) || false) ||
    engineBonds.find((x) => norm(x.name) === norm(b.name) || false);
  const parsed = engineBonds[i] || null;
  return {
    id: `bond-${i}`, name: b.name, generals: b.generals, triggerCount: b.triggerCount,
    effectCount: b.effectCount, effects: parsed?.effects || [], flags: [],
  };
});

function guessAllocStat(points, fallback = '智力') {
  const s = String(points || '');
  let best = null;
  for (const [key, ch] of [['武力', '武'], ['智力', '智'], ['统率', '统'], ['速度', '速']]) {
    const idx = s.indexOf(ch);
    if (idx >= 0 && (!best || idx < best.idx)) best = { key, idx };
  }
  return best?.key || fallback;
}

const simLineups = [];
for (const l of catalog.lineups) {
  const members = (l.members || []).map((m, i) => {
    const sgG = sgGensForWiki.get(norm(wikiNameForSg(m.generalName)));
    const tacs = (m.learnedTactics || []).map((x) => {
      const sgT = sgTacticsForWiki.get(norm(tacticNameForSg(x.name)));
      return { name: x.name, engineName: sgT?.engineName || x.engineName || null, simSupported: !!(sgT?.simSupported && sgT.engineName) };
    });
    const b = m.bingshu || {};
    const bsk = [b.main, b.sub1, b.sub2].filter(Boolean);
    // 有些社区模板只写了两本兵书（主+一副），引擎接受可变长度；不擅自补齐第三本。
    const bsOk = bsk.length >= 2 && bsk.every((k) => sgBingshuByKey.has(k));
    return {
      generalName: m.generalName, generalEngineName: sgG?.engineName || m.generalEngineName || null,
      faction: m.faction, innateTactic: m.innateTactic, tactics: tacs,
      bingshu: { main: b.main || null, sub1: b.sub1 || null, sub2: b.sub2 || null },
      points: m.points || '', remark: m.remark || '', allocStat: guessAllocStat(m.points || '', '智力'),
      simSupported: !!(sgG?.simSupported && sgG.engineName && tacs.length === 2 && tacs.every((t) => t.simSupported) && bsOk),
      _bsOk: bsOk,
    };
  });
  const canSimulate = members.length === 3 && members.every((m) => m.simSupported);
  simLineups.push({
    id: l.id, name: l.name, category: l.category, scenario: l.scenario, faction: l.faction,
    rank: l.rank, troop: l.troop, updatedAt: l.updatedAt, source: l.source,
    canSimulate, members: members.map(({ _bsOk, ...m }) => m), notes: [],
  });
}

// ---------------------------------------------------------------------------
// 3. locked duel teams, resolved to simulator words
// ---------------------------------------------------------------------------
const lockedTeams = lockedDoc.teams.map((t) => {
  const members = t.members.map((m) => {
    const general = generals.find((g) => g.name === m.general || g.displayName === m.general || norm(g.name) === norm(m.general));
    if (!general) throw new Error(`locked general not found: ${m.general}`);
    const sim = general.sim;
    if (!sim?.supported || !sim.engineName) throw new Error(`locked general not simulatable: ${m.general}`);
    const tacs = m.tactics.map((nm) => {
      const t = tactics.find((x) => norm(x.name) === norm(nm));
      if (!t) throw new Error(`locked tactic not found: ${nm}`);
      if (!t.sim?.supported || !t.sim.engineName) throw new Error(`locked tactic not simulatable: ${nm}`);
      return { name: t.name, engineName: t.sim.engineName, kind: t.kind, effectText: t.effectText, sourceUrl: t.sourceUrl, id: t.id };
    });
    const bsk = m.bingshu.map((nm) => {
      const b = sgBingshuByName.get(norm(nm));
      if (!b) throw new Error(`locked bingshu not found: ${nm}`);
      if (nm === m.bingshu[0] && b.type !== '主兵书') throw new Error(`locked main bingshu is not 主兵书: ${nm} / ${b.type}`);
      return { key: b.engineKey, name: b.name, type: b.type, category: b.category, effectText: b.effectText };
    });
    const alloc = m.alloc || {};
    const total = Object.values(alloc).reduce((a, b) => a + b, 0);
    if (total !== 100) throw new Error(`locked alloc total != 100 for ${m.general}: ${total}`);
    return {
      role: m.role, generalName: general.name, generalDisplayName: general.displayName, generalId: general.id,
      generalEngineName: sim.engineName, faction: general.faction, avatar: general.avatar,
      tactics: tacs, bingshu: bsk, pointsLabel: m.pointsLabel, alloc,
    };
  });
  return { ...t, teamConfig: {
    name: t.name, troop: t.troop, campLv: lockedDoc.baseline.campLv, slots: members.map((m) => ({
      generalEngineName: m.generalEngineName, level: 50, troops: 10000, redStars: 5,
      alloc: m.alloc, tactic1Engine: m.tactics[0].engineName, tactic2Engine: m.tactics[1].engineName,
      bingshuKeys: m.bingshu.map((b) => b.key), equips: [],
    })),
  }, members };
});

// ---------------------------------------------------------------------------
// 4. quality / coverage report
// ---------------------------------------------------------------------------
const simGenCount = generals.filter((g) => g.sim?.supported).length;
const simTacCount = tactics.filter((t) => t.sim?.supported).length;
const simEquipCount = equipment.filter((e) => e.sim?.supported).length;
const simLineupCount = simLineups.filter((l) => l.canSimulate).length;

const missingInSim = {
  generals: generals.filter((g) => !g.sim?.supported).map((g) => g.name),
  tactics: tactics.filter((t) => !t.sim?.supported).map((t) => t.name),
  equipment: equipment.filter((e) => !e.sim).map((e) => e.name),
};
const simNotInWiki = {
  generals: catalog.generals.filter((g) => !generals.some((x) => norm(x.name) === norm(wikiNameForSg(g.name)))).map((g) => g.name),
  tactics: catalog.tactics.filter((t) => !tactics.some((x) => norm(x.name) === norm(t.name))).map((t) => t.name),
  equipment: catalog.equips.filter((e) => !equipment.some((x) => norm(x.name) === norm(e.name))).map((e) => e.name),
};

const dataIssues = [
  {
    level: 'info', title: '这是社区资料快照，不是游戏服务器数据',
    detail: '主资料来自三略库 2026-12-02 的公开简体页面；模拟快照来自 sg-web 2026-12-15 的社区整合。官方不公开完整战斗公式，所有未验证字段都应视为待校验。'
  },
  {
    level: 'warn', title: '资料库与可计算模型不是同一集合',
    detail: `三略库主快照 ${slg.generals.length} 武将 / ${slg.tactics.length} 战法 / ${slg.equipment.length} 特技，已再用 sg-web 快照补齐别名、内政/低星战法与占位武将，共 ${generals.length} / ${tactics.length} / ${equipment.length}。可进入战斗模型的是 ${simGenCount} / ${simTacCount} / ${simEquipCount}。未支持的条目仍可在 Wiki 查阅和纠错。`
  },
  {
    level: 'warn', title: '部分武将与战法仅可查阅，不能参与当前模型',
    detail: '页面中以「引擎未支持」或「不在模拟快照」标记；可逐项评论。未支持不等于错误，通常是没有对应的效果原语或未解析的文本。'
  },
  {
    level: 'warn', title: '第一轮战报不使用装备特技与剧本专属加成',
    detail: '标准满配基线：Lv50、5红、10000兵、满兵书、满城建、兵种营Lv10、同阵营科技、士气100、无九八、无剧本。装备特技留作互动模拟器的可选项。'
  },
  {
    level: 'warn', title: '配速有少量人工代理',
    detail: '资料建议的速度链（卢植一速、SP荀彧一速、孙尚香略快凌统）用少量属性点改加代理，因为模型没有装备速度白值。各队均已在阵容页写明。'
  },
  {
    level: 'info', title: '三略库中同一队的多个版本',
    detail: `已收录 ${teams.length} 支推荐队伍；同一武将骨架会跨赛季重复出现。可通过赛季、档位、势力、兵种筛选。不是官方强度榜。`
  },
  {
    level: 'info', title: '缺项与未注明',
    detail: `当前快照中：${generals.filter((g) => !g.avatar).length} 个武将无头像，${teams.filter((t) => t.flags.length).length} 支队伍存在未注明字段（加点/兵书等）。页面均已标黄，可直接评论。`
  },
];
if (teamOrphanGens.size) dataIssues.push({ level: 'warn', title: '推荐队伍引用了资料库不存在的武将', detail: [...teamOrphanGens].join('、') });
const oddSpSeason = generals.filter((g) => /^SP/.test(g.name) && ['S1', 'S2', 'S3'].includes(g.season)).map((g) => `${g.name}（${g.season}）`);
if (oddSpSeason.length) dataIssues.push({ level: 'warn', title: 'SP 武将的「赛季」字段疑似异常', detail: `${oddSpSeason.join('、')} 的赛季归档看起来与 SP 武将上线时间不符；页面临时保留三略库原值，请用字段评论校对。` });
if (gameObservations) {
  const matched = {
    generals: generals.filter((g) => g.gameObservation),
    tactics: tactics.filter((t) => t.gameObservation),
    equipment: equipment.filter((e) => e.gameObservation),
  };
  dataIssues.push({
    level: 'info', title: '部分条目已用官方 PC 客户端作游戏内对照',
    detail: `已用尚书台问答/名鉴/库藏长按特技标签等只读界面复核 ${matched.generals.length} 将、${matched.tactics.length} 法、${matched.equipment.length} 特技，共 ${matched.generals.length + matched.tactics.length + matched.equipment.length} 项。每条对应实体新增 gameObservation 字段（保留界面原文、观测时间、证据 run 指针与 unresolved）；原三略库主快照与 confidence 标签不被改写。三略库仍为资料主源。客户端窗口标题版本标记：${gameObservations.client?.versionToken || '未知'}。`
  });
}

const counts = {
  generals: generals.length, tactics: tactics.length, equipment: equipment.length,
  advisors: advisors.length, teams: teams.length, simLineups: simLineups.length,
  simLineupsRunnable: simLineupCount, bingshu: bingshu.length, bonds: bonds.length,
  simGenerals: simGenCount, simTactics: simTacCount, simEquipment: simEquipCount,
  lockedTeams: lockedTeams.length,
  base: { generals: slg.generals.length, tactics: slg.tactics.length, equipment: slg.equipment.length, advisors: slg.advisors.length, teams: slg.teams.length },
  supplement: {
    generals: generals.filter((g) => g.origin === 'sg-web-supplement').length,
    tactics: tactics.filter((t) => t.origin === 'sg-web-supplement' || t.origin === 'curated').length,
    equipment: equipment.filter((e) => e.origin === 'sg-web-supplement').length,
  },
  curated: {
    generals: generals.filter((g) => g.origin === 'curated').length,
    tactics: tactics.filter((t) => t.origin === 'curated').length,
    equipment: equipment.filter((e) => e.origin === 'curated').length,
  },
};
const byFaction = {}; for (const g of generals) byFaction[g.faction] = (byFaction[g.faction] || 0) + 1;
const byKind = {}; for (const t of tactics) byKind[t.kind || '未知'] = (byKind[t.kind || '未知'] || 0) + 1;
const byRarity = {}; for (const g of generals) byRarity[g.rarity] = (byRarity[g.rarity] || 0) + 1;

const sources = [
  {
    id: 'slgsim', name: '三略库 SLGSIM', kind: '资料主源',
    url: 'https://sanzhan.slgsim.com/zh-hans/', snapshotDate: '2026-12-02',
    description: '简体中文版公开资料库：257 武将、417 战法、111 装备特技、63 军师技、1336 推荐队伍。每条记录保留详情页 URL。',
    licenseNote: '公开网页，未在此快照中查到可复制/再发布许可证；本站在非商业研究范围内引用并逐条署源，建议再传播前确认权利。'
  },
  {
    id: 'sg-web', name: 'bestcy/sg-web', kind: '可计算模板与适配',
    url: 'https://github.com/bestcy/sg-web', snapshotDate: '2026-12-15',
    description: '提供 136 套可推演模板、兵书、缘分、机制文档与引擎适配结果。具体上游见条目。',
    licenseNote: '公开 GitHub 仓库；快照中未见许可证文件。仅作非商业研究参考，若需商用请先联系作者。'
  },
  {
    id: 'game-client-2026-12-29', name: '三国志·战略版 官方PC客户端（游戏内只读抽查）',
    kind: '游戏内实测对照',
    url: 'https://github.com/odysliu/san_sim/blob/main/data/curated/game-client-observations.json',
    observedAtRange: gameObservations?.observedAtRange || null,
    description: `Windows 11 x64 官方 PC 客户端（窗口标题「${gameObservations?.client?.windowTitle || '三国志·战略版 电脑模拟器'}」）内，用 DSH Computer Use 只读查询并抄录：${gameObservations?.counts?.general || 0} 条武将记录、${gameObservations?.counts?.tactic || 0} 条战法记录、${gameObservations?.counts?.equipment || 0} 条装备特技/特技书记录、${gameObservations?.counts?.note || 0} 条机制/搜索笔记。未读内存、未注入、未抓包。`,
    licenseNote: '游戏内界面文字与截图为玩家在自己账号中的只读观察；截图原包留在本地 cua/evidence，不入库。'
  },
  {
    id: 'sgs-pei-jiang', name: 'easychiu/sgs-pei-jiang', kind: '战斗引擎与战法原语',
    url: 'https://github.com/easychiu/sgs-pei-jiang', snapshotDate: '2026-08-11',
    description: '社区实测/拆解的战斗模型。包含 10,510 行 JS 战斗引擎、战法原语、校准锚点、兵书/缘分/装备解析。',
    licenseNote: '公开 GitHub 仓库；快照中未见许可证文件。本站仅用其非商业研究，如要商用需取得作者许可。'
  },
  {
    id: 'sgsz-planner', name: 'evancho/sgsz-planner', kind: '阵容与赛季规则',
    url: 'https://github.com/evancho/sgsz-planner', snapshotDate: '2026-11-18',
    description: '社区英雄、战法、兵书和赛季规则数据（sg-web 适配来源之一）。'
  },
  {
    id: 'sanguodata', name: 'linmulu/sanguodata', kind: '简体名称与图像',
    url: 'https://github.com/linmulu/sanguodata', snapshotDate: '2026-08-11',
    description: '早期简体中文规范名、头像与装备图标数据源。'
  },
];

const headToHead = results?.matchups || [];
const dataQuality = {
  counts,
  distributions: { byFaction, byKind, byRarity },
  coverage: { simGenerals: simGenCount, simTactics: simTacCount, simEquipment: simEquipCount, simLineups: simLineupCount,
    percent: { generals: pct(simGenCount, generals.length), tactics: pct(simTacCount, tactics.length), equipment: pct(simEquipCount, equipment.length) } },
  missingInSim, simNotInWiki, issues: dataIssues,
  flagged: {
    generalsWithoutAvatar: generals.filter((g) => !g.avatar).map((g) => g.name),
    teamsWithMissingFields: teams.filter((t) => t.flags.length).map((t) => ({ id: t.id, name: t.name, flags: t.flags })),
    equipmentWithoutText: equipment.filter((e) => !e.effectText).map((e) => e.name),
  },
};
if (gameObservations) {
  const names = {
    generals: generals.filter((g) => g.gameObservation).map((g) => g.name),
    tactics: tactics.filter((t) => t.gameObservation).map((t) => t.name),
    equipment: equipment.filter((e) => e.gameObservation).map((e) => e.name),
  };
  dataQuality.gameVerification = {
    source: 'game-client-2026-12-29',
    client: gameObservations.client,
    observedAtRange: gameObservations.observedAtRange,
    counts: { ...gameObservations.counts, matched: { generals: names.generals.length, tactics: names.tactics.length, equipment: names.equipment.length } },
    matchedNames: names,
    note: '全部逐条抄自主角账号的游戏内界面；未改写三略库原值，diffFromWiki 差异保留在 gameObservation 中。',
  };
}
if (battleTruth) {
  dataQuality.battleTruth = {
    source: 'data/curated/battle-truth-reports.json',
    capturedAt: battleTruth.capturedAt,
    reports: battleTruth.reports?.length || 0,
    comparativeReports: (battleTruth.reports || []).filter((r) => r.comparative === true).length,
    note: '真实同盟战报摘录。truth-001/002 仍非双方满兵同条件（comparative=false）；2026-12-31 新增 truth-20261230-003（五谋骑 vs 大汉弓，双方各30000入场，8回合平，comparative=true），其 roundsText 为官方“简略”视图全量并经六将末次兵力回对。W-P0-02 已按用户2026-12-31口径补齐六将结构化配置（加点→回合1长按面板，points=null；军师跳过；装备特技保留）；红度A=5/3/4、B=5/5/5。',
  };
}
function pct(a, b) { return b ? Math.round(a * 1000 / b) / 10 : 0; }

// Human-readable confidence labels are deliberately coarse; provenance remains
// the first-class evidence. A field with a flag should be treated as 待核.
for (const kind of ['generals', 'tactics', 'equipment', 'advisors', 'teams']) {
  for (const x of { generals, tactics, equipment, advisors, teams }[kind]) {
    x.confidence = x.origin === 'sg-web-supplement'
      ? { level: 'low', label: '补充占位', reason: '来自 sg-web 2026-12-15 快照补充；可能是旧值/占位（尤其属性为0的武将），需以原文核对。' }
      : { level: 'medium', label: '公开整理', reason: '来自三略库 2026-12-02 公开简体页面；未与官方客户端逐项复核。具体来源见 sourceUrl 与字段标记。' };
  }
}
dataQuality.confidenceRubric = [
  { level: 'medium', label: '公开整理', meaning: '来自三略库主快照，有原页链接、可追溯；不代表官方服务器校验证实。' },
  { level: 'low', label: '补充占位', meaning: '来自旧模拟快照的补漏条目，可能为旧值、缺失或0值占位，优先点开原页/评论区复核。' },
];

const primitiveCounts = {};
for (const t of engineTacticsParsed) for (const e of (t.effects || [])) {
  if (e?.k) primitiveCounts[e.k] = (primitiveCounts[e.k] || 0) + 1;
}
const mechanicsMeta = {
  primitives: Object.entries(primitiveCounts).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ k, n })),
  engineTacticsParsed: engineTacticsParsed.length,
  note: '原语计数来自 sg-web 的 tactics_parsed.json（386 条中可进入引擎的那批）。存在原语不等于每条战法都逐字验证过；单条对齐看战法页「可推演」。'
};

const wiki = {
  meta: {
    title: '三战演武录', generatedAt: new Date().toISOString(),
    snapshotDate: '2026-12-02', simSnapshotDate: '2026-12-15',
    dataVersion: 'phase1-2026-12-29',
    gameClientVersion: gameObservations?.client?.versionToken || null,
    counts,
    sourcePaths: {
      slgsim: `${SLG}/{generals,tactics,equipment,advisors,teams}.json`,
      sgWeb: `${SG}/catalog.json`,
      gameClient: 'data/curated/game-client-observations.json',
      battleTruth: 'data/curated/battle-truth-reports.json',
    },
    licenseCaution: '非官方玩家研究工具。资料与模型来自公开社区，未见明确再发布许可证；请勿商用，权利人可要求移除。'
  },
  sources, generals, tactics, equipment, advisors, teams, bingshu, bonds, simLineups,
  scenarios: catalog.scenarios, formulaDoc: catalog.formulaDoc, anchorsSummary: catalog.anchorsSummary,
  lockedDuel: { baseline: lockedDoc.baseline, teams: lockedTeams },
  results, headToHead, dataQuality, mechanicsMeta,
  gameObservations: gameObservations?.observations || [],
  battleTruthReports: battleTruth?.reports || [],
};

fs.mkdirSync(R('public/data'), { recursive: true });
fs.writeFileSync(R('public/data/wiki.json'), JSON.stringify(wiki));
const metaOut = {
  generatedAt: wiki.meta.generatedAt, counts, coverage: dataQuality.coverage,
  rawSizes: Object.fromEntries(['generals','tactics','equipment','advisors','teams'].map((k) => [k, slg[k].length])),
  wikiBytes: fs.statSync(R('public/data/wiki.json')).size,
  results: results ? { matchups: results.matchups.length, battles: results.matchups.reduce((n, m) => n + m.battles.length, 0) } : null,
};
fs.writeFileSync(R('data/derived/quality-summary.json'), JSON.stringify(metaOut, null, 2));
console.log('built public/data/wiki.json', metaOut.wikiBytes, 'bytes');
console.log(JSON.stringify(metaOut.counts));
console.log('quality gaps', JSON.stringify({
  missingInSim: Object.fromEntries(Object.entries(missingInSim).map(([k, v]) => [k, v.length])),
  simNotInWiki: Object.fromEntries(Object.entries(simNotInWiki).map(([k, v]) => [k, v.length])),
  orphanTeamGenerals: [...teamOrphanGens]
}));
