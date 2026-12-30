/**
 * Server-side simulation runner for the interactive sandbox.
 * Uses the same engine snapshot, faction corrections and seeds as the official first-round run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as OpenCC from 'opencc-js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = (...p) => path.join(ROOT, ...p);
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const cc = OpenCC.Converter({ from: 't', to: 'cn' });
const norm = (s) => String(s ?? '').normalize('NFKC').replace(/[·•.\s]/g, '').replace(/^SP/i, 'SP');
const t2sNorm = (s) => norm(cc(String(s ?? '')));
const TROOP = { 骑: '騎', 盾: '盾', 弓: '弓', 枪: '槍', 器: '器' };
const STAT = { 武力: 'force', 智力: 'intel', 统率: 'cmd', 速度: 'speed' };

let SGZ, POOL, wikiCache, pairsSorted;
await import(pathToFileURL(R('third_party/sgs-pei-jiang-engine.js')).href);
if (!globalThis.SGZ?.buildPool) throw new Error('战斗引擎未载入');
SGZ = globalThis.SGZ;

function namePairs(wiki) {
  const m = new Map();
  const put = (a, b) => { if (a && b && cc(a) !== b) m.set(cc(a), b); };
  for (const g of wiki.generals) if (g.sim?.engineName) put(g.sim.engineName, g.name);
  for (const t of wiki.tactics) if (t.sim?.engineName) put(t.sim.engineName, t.name);
  for (const b of wiki.bingshu) put(b.nameEngine, b.name);
  for (const e of wiki.equipment) if (e.sim?.engineName) put(e.sim.engineName, e.name);
  return [...m.entries()].sort((a, b) => b[0].length - a[0].length);
}

export function initSim(wiki) {
  if (wikiCache && POOL) return;
  wikiCache = wiki; pairsSorted = namePairs(wiki);
  const d = R('data/sources/sg-web-2026-12-15/engine');
  const wikiBySimpName = new Map();
  for (const g of wiki.generals) {
    wikiBySimpName.set(t2sNorm(g.displayName || g.name), g); wikiBySimpName.set(t2sNorm(g.name), g);
  }
  const generics = read(path.join(d, 'generals.json')).map((g) => {
    const w = wikiBySimpName.get(t2sNorm(g.name));
    return w?.faction ? { ...g, faction: w.faction } : g;
  });
  const equipmentSupplement = read(R('data/curated/engine-equipment-supplement.json')).entries;
  const tacticsSupDoc = read(R('data/curated/engine-tactics-supplement.json'));
  const tacticsSupplement = tacticsSupDoc.entries || [];
  const tacticPatches = tacticsSupDoc.patches || [];
  const tacticsBase = read(path.join(d, 'tactics_parsed.json')).map((t) => {
    const patches = tacticPatches.filter((p) => p.nameZh === t.nameZh || p.wikiName === t.nameZh);
    if (!patches.length) return t;
    return { ...t, effects: [...(t.effects || []), ...patches.flatMap((p) => p.addEffects || [])] };
  });
  const bondsSupplement = read(R('data/curated/engine-bonds-supplement.json')).entries;
  POOL = SGZ.buildPool(generics,
    [...tacticsBase, ...tacticsSupplement],
    read(path.join(d, 'bingshu_parsed.json')),
    [...read(path.join(d, 'bonds_parsed.json')), ...bondsSupplement],
    [...read(path.join(d, 'equips_parsed.json')), ...equipmentSupplement],
    read(path.join(d, 'season_modifiers.json'))).POOL;
}

/** RGC-3 runner access to the same initialized engine snapshot used by the site. */
export function getSimContext(wiki) {
  initSim(wiki);
  return { SGZ, POOL };
}

function localize(text) {
  let s = cc(String(text ?? ''));
  for (const [a, b] of pairsSorted || []) if (s.includes(a)) s = s.split(a).join(b);
  return s;
}
function mapName(n) { for (const [a, b] of pairsSorted || []) if (a === cc(n)) return b; return localize(n); }
function mapLog(raw) {
  return (raw || []).map((e) => ({ r: e.r ?? 0, t: localize(e.t ?? ''), etype: e.etype ?? null,
    actor: e.actor ? mapName(e.actor) : null, ...(e.status ? { status: e.status } : {}), ...(e.src ? { src: localize(e.src) } : {}) }));
}
function mapStats(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((u) => ({ name: mapName(u.name), side: u.side === '我' ? 'A' : 'B',
    troopRemain: Math.round(u.troopRemain ?? 0), totalKill: Math.round(u.totalKill ?? 0), totalHeal: Math.round(u.totalHeal ?? 0),
    rows: (u.rows || []).map((r) => ({ tag: localize(r.tag || ''), fires: r.fires ?? 0, dmg: Math.round(r.dmg ?? 0), heal: Math.round(r.heal ?? 0) })) }));
}
function mapOrder(o) {
  if (!o) return null; const out = {}; for (const [r, arr] of Object.entries(o)) out[r] = arr.map(mapName); return out;
}

export function listChoices(wiki) {
  const locked = wiki.lockedDuel.teams.map((t) => ({ id: t.id, name: t.name, shortName: t.shortName, kind: 'locked', troop: t.troop,
    subtitle: `演武锁定 · ${t.tier} · ${t.seasonLabel}`, locked: true }));
  const sims = wiki.simLineups.filter((l) => l.canSimulate).map((l) => ({ id: l.id, name: l.name, shortName: l.name, kind: 'sim', troop: l.troop,
    subtitle: `${l.rank} · ${l.category} · ${l.scenario}`, locked: false }));
  return [...locked, ...sims];
}

export function resolveLineup(wiki, id, redStars, campLv) {
  const red = Math.max(0, Math.min(5, Number.isFinite(+redStars) ? Math.round(+redStars) : 5));
  const camp = Math.max(0, Math.min(10, Number.isFinite(+campLv) ? Math.round(+campLv) : 10));
  const target = 50 + red * 10;
  const locked = wiki.lockedDuel.teams.find((t) => t.id === id);
  if (locked) {
    const slots = locked.teamConfig.slots.map((s) => {
      const total = s.alloc ? Object.values(s.alloc).reduce((a, b) => a + b, 0) : 100;
      const scale = s.alloc && total ? target / total : 1;
      const alloc = {}; let left = target;
      const ks = Object.keys(s.alloc || {}).sort((a,b)=>(s.alloc[b]||0)-(s.alloc[a]||0));
      for (let i = 0; i < ks.length; i++) { const k = ks[i]; const v = i === ks.length - 1 ? left : Math.floor((s.alloc[k] || 0) * scale); alloc[k] = v; left -= v; }
      return { generalEngineName: s.generalEngineName, level: 50, troops: 10000, redStars: red, alloc,
        tactic1Engine: s.tactic1Engine, tactic2Engine: s.tactic2Engine, bingshuKeys: s.bingshuKeys, equips: s.equips || [] };
    });
    return { id, name: locked.name, shortName: locked.shortName, kind: 'locked', troop: locked.troop, campLv: camp,
      teamConfig: { name: locked.name, troop: locked.troop, campLv: camp, slots },
      members: locked.members.map((m, i) => ({ role: m.role, name: m.generalName, displayName: m.generalDisplayName,
        tactics: m.tactics.map((t) => t.name), bingshu: m.bingshu.map((b) => b.name), points: m.pointsLabel })) };
  }
  const l = wiki.simLineups.find((x) => x.id === id);
  if (!l) throw new Error('找不到阵容：' + id);
  if (!l.canSimulate) throw new Error('这套社区阵容当前不能推演：' + l.name);
  const slots = l.members.map((m) => ({
    generalEngineName: m.generalEngineName, level: 50, troops: 10000, redStars: red, alloc: { [m.allocStat]: target },
    tactic1Engine: m.tactics[0]?.engineName, tactic2Engine: m.tactics[1]?.engineName,
    bingshuKeys: [m.bingshu.main, m.bingshu.sub1, m.bingshu.sub2].filter(Boolean), equips: [],
  }));
  return { id, name: l.name, shortName: l.name, kind: 'sim', troop: l.troop, campLv: camp, rank: l.rank, category: l.category, scenario: l.scenario,
    teamConfig: { name: l.name, troop: l.troop, campLv: camp, slots },
    members: l.members.map((m) => ({ role: '', name: m.generalName, displayName: m.generalName,
      tactics: m.tactics.map((t) => t.name), bingshu: [m.bingshu.main, m.bingshu.sub1, m.bingshu.sub2].filter(Boolean).map((k) => (wiki.bingshu.find((b) => b.engineKey === k)?.name || k)),
      points: m.points || '' })) };
}

function argsOf(t) {
  const c = t.teamConfig;
  return { names: c.slots.map((s) => s.generalEngineName), troop: TROOP[t.troop],
    bs: c.slots.map((s) => s.bingshuKeys), eq: c.slots.map((s) => (s.equips?.length ? s.equips : null)),
    add: c.slots.map((s) => Object.fromEntries(Object.entries(s.alloc).map(([k, v]) => [STAT[k], v]))),
    inh: c.slots.map((s) => [s.tactic1Engine, s.tactic2Engine]), camp: c.campLv,
    red: c.slots.map((s) => Math.max(0, Math.min(5, Number(s.redStars) || 0))) };
}
function mulberry32(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function seeded(seed, fn) { const old = Math.random; Math.random = mulberry32(seed); try { return fn(); } finally { Math.random = old; } }

export function simulateRequest(wiki, { a, b, count = 5, seedStart = 20261229, includeLogs = true }) {
  initSim(wiki);
  const A = resolveLineup(wiki, a?.lineupId, a?.redStars, a?.campLv);
  const B = resolveLineup(wiki, b?.lineupId, b?.redStars, b?.campLv);
  const n = Math.max(1, Math.min(50, Math.floor(+count || 1))), start = Math.floor(+seedStart || 20261229);
  const aa = argsOf(A), bb = argsOf(B);
  const battles = [];
  let winsA = 0, winsB = 0, draws = 0, sumA = 0, sumB = 0, sumR = 0;
  for (let i = 0; i < n; i++) {
    const seed = start + i;
    const raw = seeded(seed, () => SGZ.trace(POOL, aa.names, bb.names, aa.troop, bb.troop, aa.bs, bb.bs, aa.eq, bb.eq, aa.add, bb.add, aa.inh, bb.inh,
      null, aa.camp, bb.camp, aa.red, bb.red, Array.isArray(a.startTroops) ? a.startTroops : null, Array.isArray(b.startTroops) ? b.startTroops : null));
    const winner = raw.winner === 'A' || raw.winner === 'B' || raw.winner === 'D' ? raw.winner : 'D';
    if (winner === 'A') winsA++; else if (winner === 'B') winsB++; else draws++;
    sumA += raw.remainA; sumB += raw.remainB; sumR += raw.rounds;
    const row = { seed, winner, winnerName: winner === 'A' ? A.shortName : (winner === 'B' ? B.shortName : '平局'),
      outcomeLabel: winner === 'A' ? '胜' : (winner === 'B' ? '负' : '平'), endReason: raw.endReason, mainDeathSide: raw.mainDeathSide, rounds: raw.rounds,
      remainA: Math.round(raw.remainA), remainB: Math.round(raw.remainB),
    };
    if (includeLogs && n <= 10) {
      row.log = mapLog(raw.log); row.stats = mapStats(raw.stats); row.roundOrder = mapOrder(raw.roundOrder);
    }
    battles.push(row);
  }
  const avgA = sumA / n, avgB = sumB / n;
  const startTotalA = Array.isArray(a.startTroops) ? a.startTroops.reduce((s, v) => s + Math.max(0, Number(v) || 0), 0) : 30000;
  const startTotalB = Array.isArray(b.startTroops) ? b.startTroops.reduce((s, v) => s + Math.max(0, Number(v) || 0), 0) : 30000;
  const lossA = startTotalA - avgA, lossB = startTotalB - avgB;
  return {
    ok: true, seedStart: start, count: n, a: { id: A.id, name: A.name, shortName: A.shortName, kind: A.kind, troop: A.troop, campLv: A.campLv, members: A.members },
    b: { id: B.id, name: B.name, shortName: B.shortName, kind: B.kind, troop: B.troop, campLv: B.campLv, members: B.members },
    summary: { n, winsA, winsB, draws, winRateA: Number((winsA / n * 100).toFixed(1)), winRateB: Number((winsB / n * 100).toFixed(1)), drawRate: Number((draws / n * 100).toFixed(1)), avgRounds: Number((sumR / n).toFixed(2)),
      avgRemainA: Math.round(avgA), avgRemainB: Math.round(avgB), avgLossA: Math.round(lossA), avgLossB: Math.round(lossB), exchangeRatio: Number((lossB / Math.max(lossA, 1)).toFixed(2)) },
    battles,
  };
}
