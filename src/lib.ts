export const cx = (...xs: Array<string | false | null | undefined>) => xs.filter(Boolean).join(' ');

export function fmtInt(n: number | string | null | undefined): string {
  const x = typeof n === 'string' ? Number(n) : n;
  if (x == null || !Number.isFinite(x)) return '—';
  return new Intl.NumberFormat('zh-CN').format(Math.round(x));
}
export function fmtNum(n: number | string | null | undefined, digits = 2): string {
  const x = typeof n === 'string' ? Number(n) : n;
  if (x == null || !Number.isFinite(x)) return '—';
  return x.toLocaleString('zh-CN', { maximumFractionDigits: digits });
}
export function pct(n: number | null | undefined): string { return n == null ? '—' : `${n}%`; }
export function shortDate(s: string | null | undefined): string {
  if (!s) return '—';
  try { return new Date(s).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  catch { return s; }
}
export function displayTag(kind: string | null | undefined): string {
  return kind || '未注明';
}
export const KIND_LABEL: Record<string, string> = { error: '有误', missing: '缺漏', source: '来源', question: '讨论' };
export const KIND_HINT: Record<string, string> = {
  error: '数值、文本、归属或结论有误',
  missing: '缺字段、缺条目、缺注释',
  source: '要补出处、原链接或版本日期',
  question: '不确定，想提问/讨论',
};
export const KIND_COLOR: Record<string, string> = { error: 'var(--cinnabar)', missing: 'var(--gold)', source: 'var(--jade)', question: '#5b6580' };
export function enc(s: string): string { return encodeURIComponent(s); }
export function safeDecode(s: string): string { try { return decodeURIComponent(s); } catch { return s; } }

export function entityPath(type: string, id?: string): string {
  if (!id) return '/review';
  const e = enc(id);
  if (type === 'general') return `/generals/${e}`;
  if (type === 'tactic') return `/tactics/${e}`;
  if (type === 'equipment') return `/equipment/${e}`;
  if (type === 'advisor') return `/advisors/${e}`;
  if (type === 'team') return `/teams/${e}`;
  if (type === 'bingshu') return `/bingshu/${e}`;
  if (type === 'bond') return `/bonds/${e}`;
  if (type === 'battle') return `/battle/${e}`;
  return '/review';
}
export function entityTypeLabel(type: string): string {
  return ({ general: '武将', tactic: '战法', equipment: '装备特技', advisor: '军师技', team: '阵容', bingshu: '兵书', bond: '缘分', battle: '战报', page: '页面', mechanic: '机制' } as Record<string, string>)[type] || type;
}
export function troopLabel(t?: string | null): string { return !t ? '—' : t.replace('器', '器械'); }
export function statNumber(x: any): string {
  if (x == null) return '—';
  if (typeof x === 'number') return fmtNum(x);
  return String(x);
}
export function parseSeasonGroup(season: string): string {
  return (season || '').split(' · ')[0] || '未知';
}
export function prettyPercentText(raw: any): string {
  if (raw == null || raw === '') return '—';
  return String(raw);
}

export function statusBadgeClass(status: string | null | undefined): string {
  return status === 'supported' ? 'badge badge-green' : status === 'unavailable' ? 'badge badge-gray' : 'badge badge-gold';
}

/** Assign a small deterministic "seal" glyph for avatars when no artwork is available. */
export function sealGlyph(name: string): string {
  const n = name.replace(/^SP.?/, '').replace(/^无双.?/, '');
  return n.slice(0, 1) || '将';
}
