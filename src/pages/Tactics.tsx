import React, { useMemo, useState } from 'react';
import { Link } from '../router';
import { useWikiData } from '../store';
import { Badge, Breadcrumb, Empty, PageHead, SimChip, ConfidenceChip } from '../components/ui';
import { FieldNote, DiscussionButton } from '../comments';
import { fmtInt } from '../lib';

export function TacticsPage() {
  const data = useWikiData();
  const [q, setQ] = useState(''); const [kind, setKind] = useState('全部'); const [grade, setGrade] = useState('全部'); const [simOnly, setSimOnly] = useState(false);
  const kinds = useMemo(() => Array.from(new Set(data.tactics.map((t:any) => t.kind || '未知'))).sort(), [data.tactics]);
  const grades = useMemo(() => Array.from(new Set(data.tactics.map((t:any) => t.grade || '未知'))).sort(), [data.tactics]);
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.tactics.filter((t:any) => {
      if (kind !== '全部' && (t.kind || '未知') !== kind) return false;
      if (grade !== '全部' && (t.grade || '未知') !== grade) return false;
      if (simOnly && !t.sim?.supported) return false;
      return !term || [t.name, t.kind, t.grade, t.effectText, ...(t.tags||[]), ...(t.inheritedFrom||[]).map((x:any)=>x.name)].join(' ').toLowerCase().includes(term);
    });
  }, [data.tactics, q, kind, grade, simOnly]);
  return <div className="page">
    <PageHead eyebrow="资料库 · 战法" title="战法图鉴" subtitle={<>共 {data.meta.counts.tactics} 条（三略库 {data.meta.counts.base.tactics} + 补充 {data.meta.counts.supplement.tactics}）· {data.meta.counts.simTactics} 条可进入当前模型。战法类型包含主动、突击、指挥、被动、阵法、兵种与内政。</>}>
      <div className="head-actions"><Link to="/mechanics" className="ghost-btn">看模型怎么结算</Link></div>
    </PageHead>
    <div className="filter-bar">
      <input className="search-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜战法名、效果文本、传承武将…" aria-label="搜索战法" />
      <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="战法类型"><option>全部</option>{kinds.map((k:any) => <option key={k}>{k}</option>)}</select>
      <select value={grade} onChange={(e) => setGrade(e.target.value)} aria-label="战法品质"><option>全部</option>{grades.map((g:any) => <option key={g}>{g} 级</option>)}</select>
      <label className="check"><input type="checkbox" checked={simOnly} onChange={(e) => setSimOnly(e.target.checked)} /> 只看可推演</label>
    </div>
    <div className="filter-summary">显示 <b>{list.length}</b> / {data.tactics.length} 条</div>
    {!list.length ? <Empty /> : <div className="tactic-list">
      {list.map((t:any) => <Link key={t.id} to={`/tactics/${encodeURIComponent(t.id)}`} className="tactic-row">
        <div className="tactic-row-main"><strong>{t.name}</strong><span className="tactic-effect">{t.effectText}</span></div>
        <div className="tactic-row-side"><Badge tone={t.kind === '主动' ? 'red' : t.kind === '指挥' ? 'jade' : t.kind === '突击' ? 'gold' : t.kind === '兵种' ? 'blue' : 'gray'}>{t.kind || '未注明'}</Badge>{t.grade && <Badge tone="gray">{t.grade}</Badge>}{t.rate && <span className="rate">{t.rate}</span>}<SimChip sim={t.sim} /></div>
      </Link>)}
    </div>}
  </div>;
}

export function TacticDetail({ id }: { id: string }) {
  const data = useWikiData(); const t = data.tactics.find((x:any) => x.id === id);
  if (!t) return <div className="page"><h1>未找到这条战法</h1><Link className="ghost-btn" to="/tactics">返回战法图鉴</Link></div>;
  return <div className="page detail-page">
    <Breadcrumb items={[{label:'首页',to:'/'},{label:'战法图鉴',to:'/tactics'},{label:t.name}]} />
    <section className="entity-hero compact-hero">
      <div className="entity-copy">
        <div className="eyebrow">战法 · {t.origin === 'sg-web-supplement' ? 'sg-web 补充' : '三略库主快照'}</div>
        <h1>{t.name}</h1>
        <div className="entity-meta">
          <FieldNote entityType="tactic" entityId={t.id} field="kind" label="战法类型" snapshot={t.kind} title={t.name}><Badge tone="jade">{t.kind || '未注明'}</Badge></FieldNote>
          <FieldNote entityType="tactic" entityId={t.id} field="grade" label="战法品质" snapshot={t.grade} title={t.name}><Badge tone="gold">{t.grade || '—'} 级</Badge></FieldNote>
          <FieldNote entityType="tactic" entityId={t.id} field="rate" label="发动率" snapshot={t.rate} title={t.name}><span className="tagline">发动率 {t.rate || '—'}</span></FieldNote>
          <SimChip sim={t.sim} />
          <ConfidenceChip confidence={t.confidence} />
        </div>
        <p className="entity-status-line"><a href={t.sourceUrl} target="_blank" rel="noreferrer" className="inline-link">看原始资料页 ↗</a> · 快照 {t.snapshotDate}</p>
        {t.flags?.length > 0 && <div className="flag-row">{t.flags.map((f:string)=><Badge key={f} tone="gold">{f}</Badge>)}</div>}
      </div>
      <div className="hero-discuss"><DiscussionButton entityType="tactic" entityId={t.id} entityTitle={t.name} /></div>
    </section>
    <section className="detail-section">
      <div className="detail-section-head"><span>01</span><h2>战法效果</h2><small>原文；数值、标点、目标均可逐字评论</small></div>
      <FieldNote entityType="tactic" entityId={t.id} field="effectText" label="战法效果" snapshot={t.effectText} title={t.name}>
        <blockquote className="effect-quote">{t.effectText || '（未收到效果文本）'}</blockquote>
      </FieldNote>
    </section>
    <div className="two-col-detail">
      <section className="detail-section">
        <div className="detail-section-head"><span>02</span><h2>来源与分类</h2></div>
        <dl className="kv-list">
          <div><dt>来源类型</dt><dd><FieldNote entityType="tactic" entityId={t.id} field="sourceKind" label="来源类型" snapshot={t.sourceKind} title={t.name}>{t.sourceKind || '—'}</FieldNote></dd></div>
          <div><dt>传承 / 事件</dt><dd>{(t.inheritedFrom||[]).length ? t.inheritedFrom.map((h:any)=>h.name).join('、') : (t.sourceText || '—')}</dd></div>
          <div><dt>效果标签</dt><dd>{t.tags?.length ? t.tags.join(' · ') : '—'}</dd></div>
          <div><dt>特殊/拓转精</dt><dd>{t.special ? '是' : '否（快照未标特殊）'}</dd></div>
        </dl>
      </section>
      <section className="detail-section">
        <div className="detail-section-head"><span>03</span><h2>当前模型覆盖</h2></div>
        {t.sim ? <dl className="kv-list">
          <div><dt>引擎键</dt><dd><code>{t.sim.engineName}</code></dd></div>
          <div><dt>兵种限制</dt><dd>{(t.sim.troopLimit||[]).join(' / ') || '—'}</dd></div>
          <div><dt>效果类型</dt><dd>{t.sim.effectType || '—'}</dd></div>
          <div><dt>目标</dt><dd>{t.sim.effectTarget || '—'}</dd></div>
        </dl> : <p className="muted">没有找到引擎映射；这条战法目前只可查阅。</p>}
        <p className="muted small">“可推演”表示解析数据里有引擎条目，不等于逐字对齐已完全验证；发现偏差请在本页标记。</p>
      </section>
    </div>
  </div>;
}
