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
  return { generals, tactics, bingshu };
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
    const names = [], bs = [], eq = [], add = [], inh = [], red = [];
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
      if (!Number.isFinite(Number(m.startTroops)) || Number(m.startTroops) <= 0) errors.push(`${who}:startTroops missing/invalid`);
      // Equipment mapping is intentionally strict: SGZ.equips() is keyed by type·name;
      // this adapter needs the explicit observed equipment name, not a wiki recommendation.
      if (Array.isArray(m.equipment) && m.equipment.length) unsupportedInputs.push(`${who}:equipment(${m.equipment.length})`);
      if (m.advisor != null) unsupportedInputs.push(`${who}:advisor`);
      if (m.attributes != null) unsupportedInputs.push(`${who}:attributes-panel`);
      add.push(toEngineAlloc(m.alloc, unsupportedInputs, who));
      eq.push(null);
    }
    out[sideKey] = { names, troop: troop || null, bs, eq, add, inh, camp: Number(side.campLv ?? 0), red,
      startTroops: members.map((m) => Number(m.startTroops)), morale: Number(side.morale) };
  }
  return { ok: errors.length === 0 && unsupportedInputs.length === 0, errors, unsupportedInputs, A: out.A, B: out.B };
}

/**
 * The current SGZ.fight/simulate API takes fixed per-member START_TROOP=10000.
 * Until the engine accepts per-unit starts, cases with any non-default start
 * must be blocked rather than silently simulated as full troops.
 */
export function startTroopsSupportedInEngine() { return false; }
