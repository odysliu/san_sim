#!/usr/bin/env node
/** Turn the current wiki quality report into a concrete Windows CUA collection target list. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const wiki = read('public/data/wiki.json');
const q = wiki.dataQuality;
const byName = new Map(); for (const g of wiki.generals) { byName.set(g.name, g); if (g.displayName) byName.set(g.displayName, g); }
const genOut = q.missingInSim.generals.map((name) => { const g = byName.get(name); return {
  name: g?.name || name, displayName: g?.displayName || name, id: g?.id || null, faction: g?.faction || null,
  rarity: g?.rarity || null, cost: g?.cost || null, season: g?.season || null,
  wiki: g ? `https://sg.liulesi.cc/generals/${encodeURIComponent(g.id)}` : null,
  sourceUrl: g?.sourceUrl || null, reason: g?.sim ? 'engine-unsupported' : 'not-in-simulation-snapshot',
}; });
const tacName = new Map(wiki.tactics.map((t) => [t.name, t]));
const tacOut = q.missingInSim.tactics.map((name) => { const t = tacName.get(name); return { name, kind: t?.kind || null, grade: t?.grade || null,
  wiki: t ? `https://sg.liulesi.cc/tactics/${encodeURIComponent(t.id)}` : null, sourceUrl: t?.sourceUrl || null,
  reason: t?.sim ? 'engine-unsupported' : 'not-in-simulation-snapshot' }; });
const eqOut = q.missingInSim.equipment.map((name) => { const e = wiki.equipment.find((x) => x.name === name); return { name, specialType: e?.specialType || null,
  slot: e?.slot || null, wiki: e ? `https://sg.liulesi.cc/equipment/${encodeURIComponent(e.id)}` : null, reason: e?.sim ? 'engine-unsupported' : 'not-in-simulation-snapshot' }; });
const out = {
  schemaVersion: 1, generatedAt: new Date().toISOString(), source: 'public/data/wiki.json', wikiVersion: wiki.meta.dataVersion,
  purpose: 'Windows DSH CUA 用最少的聊天操作，优先核对/补全这些缺失字段；不要在未看真机截图前相信任何路径提示。',
  counts: { generalTargets: genOut.length, tacticTargets: tacOut.length, equipmentTargets: eqOut.length,
    missingAvatars: q.flagged.generalsWithoutAvatar.length, teamsWithMissingFields: q.flagged.teamsWithMissingFields.length },
  generalTargets: genOut, tacticTargets: tacOut, equipmentTargets: eqOut,
  dataFlags: {
    missingAvatars: q.flagged.generalsWithoutAvatar,
    seasonAnomalies: wiki.generals.filter((g) => /^SP/.test(g.name) && ['S1','S2','S3'].includes(g.season)).map((g) => ({ name: g.name, season: g.season })),
    teamFlagExamples: q.flagged.teamsWithMissingFields.slice(0, 20),
  },
  priorities: [
    { id: 'season_anomaly', text: '通过武将名鉴/尚书台核对 SP·卢植 的赛季字段；三略库记为 S1，疑似异常。', refs: ['SP·卢植'] },
    { id: 'battle_text', text: '在尚书台查未解析的 132 条战法原文，优先战斗类（非内政）与 5 星；与 wiki 文本对齐。', refs: q.missingInSim.tactics.slice(0, 20) },
    { id: 'general_stats', text: '在武将名鉴查 87 个未进入模型武将的属性/成长/兵种适性/自带战法。', refs: q.missingInSim.generals.slice(0, 20) },
    { id: 'battle_reports', text: '在同盟战报搜索查带目标武将的双方详细战报，重点看技能实际发动、目标与数值。', refs: ['大汉弓', '皇马枪', '法官盾', '五谋骑', '麒麟弓', '香香吴骑'] },
    { id: 'equipment', text: '在尚书台/图鉴核对 44 条未解析装备特技的文本与适配。', refs: q.missingInSim.equipment.slice(0, 20) },
  ],
};
fs.writeFileSync(path.join(ROOT, 'cua/targets.json'), JSON.stringify(out, null, 2) + '\n');
console.log('wrote cua/targets.json', out.counts);
