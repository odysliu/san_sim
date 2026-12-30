/**
 * RGC-3 Phase 0: turn a calibration case.input (see docs/CALIBRATION_LOOP.md §2.2)
 * into the argument shape accepted by SGZ.fight / SGZ.simulate / SGZ.trace.
 *
 * This module only maps names and records gaps. It intentionally does NOT copy
 * missing fields from the wiki: every required field must be present in the
 * player-observed input. Unsupported fields are returned in `unsupportedInputs`.
 */

export const TROOP_ENGINE = Object.freeze({ 骑: '騎', 盾: '盾', 弓: '弓', 枪: '槍', 器: '器' });
export const STAT_ENGINE = Object.freeze({ 武力: 'force', 智力: 'intel', 统率: 'cmd', 速度: 'speed' });

export function normName(s) {
  return String(s ?? '').normalize('NFKC').replace(/[·•.\s]/g, '').toLowerCase();
}

export function buildCalibrationLookup(wiki) {
  const generals = new Map();
  for (const g of wiki.generals || []) {
    if (!g.sim?.supported || !g.sim.engineName) continue;
    generals.set(normName(g.name), g.sim.engineName);
    if (g.displayName) generals.set(normName(g.displayName), g.sim.engineName);
  }
  // 游戏客户端将马岱显示为「SP·马岱」，而 wiki/引擎快照词条名为「马岱」。
  // 2026-12-31 RGC3-DHG-003 第三场实测：游戏面板「SP·马岱」的属性/密计诛逆
  // 与引擎 馬岱 一致。这里只加显式显示名别名，不把缺词条的其他武将泛化放行。
  for (const [alias, canonical] of Object.entries({ 'SP·马岱': '马岱' })) {
    const e = generals.get(normName(canonical));
    if (e) generals.set(normName(alias), e);
  }
  const tactics = new Map();
  for (const t of wiki.tactics || []) {
    if (!t.sim?.supported || !t.sim.engineName) continue;
    tactics.set(normName(t.name), t.sim.engineName);
  }
  // Same alias as scripts/build-data.mjs (game UI uses 戮力同心).
  for (const [alias, canonical] of Object.entries({ '戮力同心': '勠力同心' })) {
    const e = tactics.get(normName(canonical));
    if (e) tactics.set(normName(alias), e);
  }
  const bingshu = new Map();
  for (const b of wiki.bingshu || []) {
    if (b.name && b.engineKey) bingshu.set(normName(b.name), b.engineKey);
  }
  // wiki.equipment rows are 装备特技 (name=特技名, slot=可附着装备名或通用).
  // The engine expects those 特技 names in eq[]; an unsupported 特技 stays an
  // explicit INPUT_GAP instead of being silently omitted.
  const equipment = new Map();
  const putSpecial = (key, val) => {
    const prev = equipment.get(key);
    if (!prev || (!prev.engineName && val.engineName)) equipment.set(key, val);
  };
  for (const e of wiki.equipment || []) {
    if (!e?.name) continue;
    const v = {
      special: e.name,
      slot: e.slot || '',
      engineName: e.sim?.supported && e.sim.engineName ? e.sim.engineName : null,
    };
    putSpecial(`special:${normName(e.name)}`, v);
    if (e.slot) putSpecial(`slot:${normName(e.slot)}|special:${normName(e.name)}`, v);
  }
  return { generals, tactics, bingshu, equipment };
}

function toEngineAlloc(alloc, addUnsupported, who) {
  if (!alloc || typeof alloc !== 'object' || !Object.keys(alloc).length) {
    addUnsupported.push(`${who}:alloc`);
    return {};
  }
  const out = {};
  for (const [k, v] of Object.entries(alloc)) {
    const ek = STAT_ENGINE[k];
    if (!ek) { addUnsupported.push(`${who}:alloc.${k}`); continue; }
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) { addUnsupported.push(`${who}:alloc.${k}`); continue; }
    out[ek] = n;
  }
  return out;
}

function panelFromObject(p) {
  if (!p || typeof p !== 'object') return null;
  const pick = (...vals) => vals.find((v) => v !== null && v !== undefined && v !== '');
  const force = pick(p.force, p['武力']);
  const intel = pick(p.intel, p['智力']);
  const command = pick(p.command, p['统率']);
  const speed = pick(p.speed, p['速度']);
  if ([force, intel, command, speed].some((v) => v === undefined)) return null;
  const out = { force: Number(force), intel: Number(intel), command: Number(command), speed: Number(speed) };
  return Object.values(out).every(Number.isFinite) ? out : null;
}

/**
 * 新口径的“加点替代”：回合日志长按面板给出的本将四维。
 * 优先 round1Panel；兼容旧字段 attributes（可能仍来自面板观察）。
 * 仅四维都有限才返回；不把缺失字段默认为 0。
 */
function panelFromMember(m) {
  return panelFromObject(m.round1Panel) || panelFromObject(m.attributes);
}

/**
 * @returns {{ok:boolean, errors:string[], unsupportedInputs:string[], A:object|null, B:object|null}}
 * A/B are the engine argument objects for the two observed sides.
 * `position` is the 0-based slot in `members`; slot 0 must be the main general.
 */
export function calibrationInputToFightArgs(input, wiki) {
  const errors = [];
  const unsupportedInputs = [];
  if (!input || input.schemaVersion !== 1) errors.push('input.schemaVersion !== 1');
  const lookup = buildCalibrationLookup(wiki);
  const out = {};
  for (const sideKey of ['A', 'B']) {
    const side = input?.sides?.[sideKey];
    if (!side) { errors.push(`missing sides.${sideKey}`); out[sideKey] = null; continue; }
    const members = side.members || [];
    if (members.length !== 3) errors.push(`sides.${sideKey}.members must contain 3 members`);
    const tkey = side.troopType;
    const troop = TROOP_ENGINE[tkey];
    if (!troop) errors.push(`sides.${sideKey}.troopType invalid: ${tkey}`);
    if (side.morale == null) errors.push(`sides.${sideKey}.morale missing`);
    const names = [], bs = [], eq = [], add = [], inh = [], red = [], panels = [];
    for (let i = 0; i < members.length; i++) {
      const m = members[i] || {};
      const who = `${sideKey}[${i}] ${m.name || '?'}`;
      if (m.position != null && m.position !== i) errors.push(`${who}:position must be ${i} (main-general first)`);
      const gname = lookup.generals.get(normName(m.name));
      if (!gname) { errors.push(`${who}: general not mapped to an engine-supported general`); names.push(null); } else names.push(gname);
      const learned = Array.isArray(m.learnedTactics) ? m.learnedTactics.filter(Boolean) : [];
      if (learned.length !== 2) errors.push(`${who}:learnedTactics must contain 2 tactics`);
      const mapped = learned.slice(0, 2).map((t) => {
        const e = lookup.tactics.get(normName(t));
        if (!e) errors.push(`${who}: tactic not mapped: ${t}`);
        return e || null;
      });
      while (mapped.length < 2) mapped.push(null);
      inh.push(mapped);
      if (m.innateTactic && m.innateTactic !== m.innateTactic /* only validates presence below */) { /* noop */ }
      const b = Array.isArray(m.bingshu) ? m.bingshu : [];
      if (b.length !== 3) errors.push(`${who}:bingshu must contain 3 books`);
      bs.push(b.map((x) => {
        const k = lookup.bingshu.get(normName(x));
        if (!k) errors.push(`${who}: bingshu not mapped: ${x}`);
        return k || null;
      }));
      if (!Number.isFinite(Number(m.redStars)) || Number(m.redStars) < 0 || Number(m.redStars) > 5) errors.push(`${who}:redStars must be 0..5`);
      red.push(Number(m.redStars));
      if (!Number.isFinite(Number(m.startTroops)) || Number(m.startTroops) < 0) errors.push(`${who}:startTroops missing/invalid`);
      // Equipment mapping is intentionally strict: SGZ.equips() is keyed by type·name;
      // this adapter needs the explicit observed equipment name, not a wiki recommendation.
      if (m.advisor != null) unsupportedInputs.push(`${who}:advisor`);
      // 新口径：加点页不可用时，round1Panel（长按的回合一开始、尚未行动的面板）
      // 可替代 alloc；引擎会在该将首轮第一次行动前用这个观察四维锚定。旧输入仍可
      // 用 alloc；若两者都没有，仍显式记 INPUT_GAP，绝不悄悄按零加点。
      const panel = panelFromMember(m);
      if (m.round1Panel != null && !panelFromObject(m.round1Panel)) {
        errors.push(`${who}:round1Panel must contain finite 武力/统率/智力/速度`);
      }
      panels.push(panel);
      if (panel) {
        const allocObj = m.alloc && typeof m.alloc === 'object' && Object.keys(m.alloc).length
          ? toEngineAlloc(m.alloc, unsupportedInputs, who) : {};
        add.push(allocObj);
      } else {
        add.push(toEngineAlloc(m.alloc, unsupportedInputs, who));
      }
      const eqNames = [];
      for (const item of Array.isArray(m.equipment) ? m.equipment : []) {
        if (!item || typeof item !== 'object' || !item.special) continue;
        const spKey = normName(item.special);
        const exact = lookup.equipment.get(`slot:${normName(item.name || '')}|special:${spKey}`);
        const generic = lookup.equipment.get(`special:${spKey}`);
        const hit = exact?.engineName ? exact : (generic?.engineName ? generic : (exact || generic));
        if (hit?.engineName) {
          if (!eqNames.includes(hit.engineName)) eqNames.push(hit.engineName);
        } else {
          unsupportedInputs.push(`${who}:equipment-special(${item.name || '?'}[${item.special}])`);
        }
      }
      eq.push(eqNames.length ? eqNames : null);
    }
    out[sideKey] = { names, troop: troop || null, bs, eq, add, inh, camp: Number(side.campLv ?? 0), red,
      startTroops: members.map((m) => Number(m.startTroops)), morale: Number(side.morale),
      firstTurnStats: panels };
  }
  return { ok: errors.length === 0 && unsupportedInputs.length === 0, errors, unsupportedInputs, A: out.A, B: out.B };
}

/**
 * SGZ.fight/trace/simulate now take optional tail arrays startTroopsA/startTroopsB
 * (default 10000 per unit). 0 is a valid dead-at-start slot.
 */
export function startTroopsSupportedInEngine() { return true; }
