import React, { useMemo, useState } from 'react';
import { Link } from '../router';
import { useWikiData } from '../store';
import { Badge, Breadcrumb, Empty, PageHead, SimChip, ConfidenceChip } from '../components/ui';
import { DiscussionButton, FieldNote } from '../comments';

export function EquipmentPage() {
  const data = useWikiData();
  const [q, setQ] = useState(''); const [type, setType] = useState('全部'); const [simOnly, setSimOnly] = useState(false);
  const types = useMemo(() => Array.from(new Set(data.equipment.map((e:any)=>e.specialType).filter(Boolean))).sort(), [data.equipment]);
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.equipment.filter((e:any) => {
      if (type !== '全部' && e.specialType !== type) return false;
      if (simOnly && !e.sim) return false;
      return !term || [e.name, e.effectText, e.slot, e.exclusive, e.specialType].join(' ').toLowerCase().includes(term);
    });
  }, [data.equipment, q, type, simOnly]);
  return <div className="page">
    <PageHead eyebrow="资料库 · 装备特技" title="装备与特技" subtitle={<>共 {data.meta.counts.equipment} 条（三略库 {data.meta.counts.base.equipment} + 补充 {data.meta.counts.supplement.equipment}）。三略库把官方附魔书特技、适配装备与专属武将拆开记录；不是装备白值表。</>}>
      <div className="head-actions"><Link to="/mechanics" className="ghost-btn">装备在模型里怎么用</Link></div>
    </PageHead>
    <div className="filter-bar">
      <input className="search-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜特技名、效果、适配装备、专属武将…" aria-label="搜索装备特技" />
      <select value={type} onChange={(e) => setType(e.target.value)} aria-label="特技类型"><option>全部</option>{types.map((t:any)=><option key={t}>{t}</option>)}</select>
      <label className="check"><input type="checkbox" checked={simOnly} onChange={(e) => setSimOnly(e.target.checked)} /> 只看引擎已解析</label>
    </div>
    <div className="filter-summary">显示 <b>{list.length}</b> / {data.equipment.length} 条</div>
    {!list.length ? <Empty /> : <div className="equip-grid">
      {list.map((e:any) => <Link key={e.id} to={`/equipment/${encodeURIComponent(e.id)}`} className="equip-card">
        <div className="equip-card-top"><strong>{e.name}</strong><SimChip sim={e.sim} /></div>
        <p className="equip-effect">{e.effectText || '（未收到效果文本）'}</p>
        <div className="card-meta"><Badge tone="gray">{e.specialType || '装备特技'}</Badge><span>{e.slot || '未注明装备'}</span>{e.exclusive && !/未限定|未注明|无专属/.test(e.exclusive) && <span>专属 {e.exclusive}</span>}</div>
      </Link>)}
    </div>}
  </div>;
}

export function EquipmentDetail({ id }: { id: string }) {
  const data = useWikiData(); const e = data.equipment.find((x:any)=>x.id===id);
  if (!e) return <div className="page"><h1>未找到这条装备特技</h1><Link to="/equipment" className="ghost-btn">返回装备特技</Link></div>;
  return <div className="page detail-page">
    <Breadcrumb items={[{label:'首页',to:'/'},{label:'装备特技',to:'/equipment'},{label:e.name}]} />
    <section className="entity-hero compact-hero">
      <div className="entity-copy">
        <div className="eyebrow">装备特技 · {e.origin === 'sg-web-supplement' ? 'sg-web 补充' : '三略库主快照'}</div>
        <h1>{e.name}</h1>
        <div className="entity-meta">
          <FieldNote entityType="equipment" entityId={e.id} field="specialType" label="特技类型" snapshot={e.specialType} title={e.name}><Badge tone="jade">{e.specialType || '装备特技'}</Badge></FieldNote>
          <FieldNote entityType="equipment" entityId={e.id} field="slot" label="适配装备" snapshot={e.slot} title={e.name}><span className="tagline">{e.slot || '未注明'}</span></FieldNote>
          <FieldNote entityType="equipment" entityId={e.id} field="exclusive" label="专属武将" snapshot={e.exclusive} title={e.name}><span className="tagline">{e.exclusive || '未注明'}</span></FieldNote>
          <SimChip sim={e.sim} />
          <ConfidenceChip confidence={e.confidence} />
        </div>
        <p className="entity-status-line"><a href={e.sourceUrl} target="_blank" rel="noreferrer" className="inline-link">看原始资料页 ↗</a> · 快照 {e.snapshotDate}</p>
        {e.flags?.length > 0 && <div className="flag-row">{e.flags.map((f:string)=><Badge key={f} tone="gold">{f}</Badge>)}</div>}
      </div>
      <div className="hero-discuss"><DiscussionButton entityType="equipment" entityId={e.id} entityTitle={e.name} /></div>
    </section>
    <section className="detail-section">
      <div className="detail-section-head"><span>01</span><h2>特技效果</h2><small>原文；专属关系、数值与触发条件均可标注</small></div>
      <FieldNote entityType="equipment" entityId={e.id} field="effectText" label="特技效果" snapshot={e.effectText} title={e.name}>
        <blockquote className="effect-quote">{e.effectText || '（未收到效果文本）'}</blockquote>
      </FieldNote>
    </section>
    <div className="two-col-detail">
      <section className="detail-section">
        <div className="detail-section-head"><span>02</span><h2>官方字段</h2></div>
        {e.fields && Object.keys(e.fields).length ? <dl className="kv-list">{Object.entries(e.fields).map(([k,v]:any)=><div key={k}><dt>{k}</dt><dd><FieldNote entityType="equipment" entityId={e.id} field={`fields.${k}`} label={k} snapshot={String(v)} title={e.name}>{String(v || '—')}</FieldNote></dd></div>)}</dl> : <p className="muted">没有额外字段。</p>}
      </section>
      <section className="detail-section">
        <div className="detail-section-head"><span>03</span><h2>边界说明</h2></div>
        <p>三略库这一条只记录“附魔书特技/适配/专属”的官方说明，没有该装备的附加属性白值。当前模拟模型只解析了部分旧特技；新特技（如御策、治军、雍雅等）已在 Wiki 可查，但还没接入引擎。</p>
        <p className="muted small">引擎映射：{e.sim ? <code>{e.sim.engineName}</code> : '无（仅查阅）'}</p>
      </section>
    </div>
  </div>;
}

export function AdvisorsPage() {
  const data = useWikiData();
  const [q, setQ] = useState('');
  const list = useMemo(() => { const term=q.trim().toLowerCase(); return data.advisors.filter((a:any)=>!term || [a.name,a.element,a.hero,a.effectText,a.summary].join(' ').toLowerCase().includes(term)); }, [data.advisors,q]);
  return <div className="page">
    <PageHead eyebrow="资料库 · 军师技" title="军师技" subtitle={<>共 {data.meta.counts.advisors} 条。军师技属于大世界/行军层，本阶段模拟器明确不计入；这里仍完整收录，便于查考与后续扩展。</>} />
    <div className="filter-bar"><input className="search-input" value={q} onChange={e=>setQ(e.target.value)} placeholder="搜军师技名、武将、效果…" aria-label="搜索军师技" /></div>
    <div className="filter-summary">显示 <b>{list.length}</b> / {data.advisors.length} 条</div>
    {!list.length ? <Empty /> : <div className="advisor-grid">{list.map((a:any)=><Link to={`/advisors/${encodeURIComponent(a.id)}`} key={a.id} className="advisor-card">
      <div className="advisor-card-top"><strong>{a.name}</strong><Badge tone="gold">{a.element || '—'} · {a.cost || '—'} 计略点</Badge></div>
      <p>{a.summary || a.effectText?.slice(0,88)}</p>
      <div className="card-meta"><span>对应武将 {a.hero || '未注明'}</span></div>
    </Link>)}</div>}
  </div>;
}

export function AdvisorDetail({ id }: { id: string }) {
  const data = useWikiData(); const a = data.advisors.find((x:any)=>x.id===id);
  if (!a) return <div className="page"><h1>未找到这条军师技</h1><Link to="/advisors" className="ghost-btn">返回军师技</Link></div>;
  const heroGeneral = data.generals.find((g:any)=>g.name===a.hero || g.displayName===a.hero);
  return <div className="page detail-page">
    <Breadcrumb items={[{label:'首页',to:'/'},{label:'军师技',to:'/advisors'},{label:a.name}]} />
    <section className="entity-hero compact-hero"><div className="entity-copy">
      <div className="eyebrow">军师技 · {a.element || '元素未注明'}</div><h1>{a.name}</h1>
      <div className="entity-meta"><Badge tone="jade">{a.headline || '军师技'}</Badge><span className="tagline">计略点 {a.cost || '—'}</span><span className="tagline">策力 {a.stamina || '—'}</span><ConfidenceChip confidence={a.confidence} /></div>
      <p className="entity-status-line">{a.hero && heroGeneral ? <>对应武将：<Link to={`/generals/${encodeURIComponent(heroGeneral.id)}`} className="inline-link">{a.hero}</Link></> : <>对应武将：{a.hero || '未注明'}</>} · <a href={a.sourceUrl} target="_blank" rel="noreferrer" className="inline-link">看原始资料页 ↗</a></p>
    </div><div className="hero-discuss"><DiscussionButton entityType="advisor" entityId={a.id} entityTitle={a.name} /></div></section>
    <section className="detail-section"><div className="detail-section-head"><span>01</span><h2>完整效果</h2><small>满熟练度文本 · 大世界/行军层，不计入本轮战斗</small></div>
      <FieldNote entityType="advisor" entityId={a.id} field="effectText" label="完整效果" snapshot={a.effectText} title={a.name}><blockquote className="effect-quote">{a.effectText || '（未收到效果文本）'}</blockquote></FieldNote>
      {a.summary && <p className="summary-line">短摘要：{a.summary}</p>}
    </section>
    <div className="two-col-detail">
      <section className="detail-section"><div className="detail-section-head"><span>02</span><h2>施放与开放</h2></div>
        {a.fields && Object.keys(a.fields).length ? <dl className="kv-list">{Object.entries(a.fields).map(([k,v]:any)=><div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl> : <p className="muted">未收到施放信息。</p>}
      </section>
      <section className="detail-section"><div className="detail-section-head"><span>03</span><h2>军师典故</h2></div>
        <p className="story-text">{a.story || '未收到典故文本。'}</p>
      </section>
    </div>
  </div>;
}
