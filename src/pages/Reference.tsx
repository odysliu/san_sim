import React, { useMemo, useState } from 'react';
import { Link } from '../router';
import { useWikiData } from '../store';
import { Badge, Breadcrumb, Empty, PageHead } from '../components/ui';
import { DiscussionButton, FieldNote } from '../comments';

export function BingshuPage() {
  const data = useWikiData(); const [q,setQ]=useState(''); const [cat,setCat]=useState('全部');
  const cats = useMemo(()=>Array.from(new Set(data.bingshu.map((b:any)=>b.category))), [data.bingshu]);
  const list = useMemo(()=>{const term=q.trim().toLowerCase();return data.bingshu.filter((b:any)=>(cat==='全部'||b.category===cat)&&(!term||[b.name,b.category,b.type,b.effectText].join(' ').toLowerCase().includes(term)));},[data.bingshu,q,cat]);
  return <div className="page">
    <PageHead eyebrow="参考 · 兵书" title="兵书总览" subtitle={<>共 {data.meta.counts.bingshu} 条，来自 sg-web 的 2026-12-15 模拟快照。兵书效果有结构化原语，但部分文本为空或与当前游戏版本可能有差异；逐条可标注。</>} />
    <div className="filter-bar"><input className="search-input" value={q} onChange={e=>setQ(e.target.value)} placeholder="搜兵书名、效果…" aria-label="搜索兵书" /><div className="chips">{['全部',...cats].map((c:any)=><button key={c} className={cat===c?'chip is-on':'chip'} onClick={()=>setCat(c)}>{c}</button>)}</div></div>
    <div className="filter-summary">显示 <b>{list.length}</b> / {data.bingshu.length} 条</div>
    {!list.length?<Empty/>:<div className="bingshu-grid">{[...new Set(list.map((b:any)=>b.category))].map((c:any)=><section key={c} className="bingshu-group"><h2>{c}</h2>{list.filter((b:any)=>b.category===c).map((b:any)=><Link key={b.id} to={`/bingshu/${encodeURIComponent(b.id)}`} className="bingshu-card"><div><strong>{b.name}</strong><Badge tone={b.type==='主兵书'?'gold':'gray'}>{b.type}</Badge></div><p>{b.effectText||'（未收到效果文本）'}</p></Link>)}</section>)}</div>}
  </div>;
}

export function BingshuDetail({ id }: { id: string }) {
  const data=useWikiData(); const b=data.bingshu.find((x:any)=>x.id===id);
  if(!b) return <div className="page"><h1>未找到这条兵书</h1><Link to="/bingshu" className="ghost-btn">返回兵书总览</Link></div>;
  return <div className="page detail-page">
    <Breadcrumb items={[{label:'首页',to:'/'},{label:'兵书总览',to:'/bingshu'},{label:b.name}]}/>
    <section className="entity-hero compact-hero"><div className="entity-copy"><div className="eyebrow">兵书 · {b.category} · {b.type}</div><h1>{b.name}</h1>
      <div className="entity-meta"><Badge tone="jade">{b.category}</Badge><Badge tone="gold">{b.type}</Badge></div>
      <p className="entity-status-line">引擎键 <code>{b.engineKey}</code> · 来源：sg-web 2026-12-15 快照</p>
    </div><div className="hero-discuss"><DiscussionButton entityType="bingshu" entityId={b.id} entityTitle={b.name}/></div></section>
    <section className="detail-section"><div className="detail-section-head"><span>01</span><h2>兵书效果</h2><small>原文来自社区快照；不是三略库官方原文</small></div>
      <FieldNote entityType="bingshu" entityId={b.id} field="effectText" label="兵书效果" snapshot={b.effectText} title={b.name}><blockquote className="effect-quote">{b.effectText||'（未收到效果文本；请补充官方原文）'}</blockquote></FieldNote>
    </section>
    <div className="notice"><strong>注意</strong>：兵书库只有 73 条，有些是社区适配整理；效果文本缺句、旧版或错误都可直接标记。属性点数的“点”与百分比“率”不要混淆。</div>
  </div>;
}

export function BondsPage() {
  const data=useWikiData(); const [q,setQ]=useState('');
  const list=useMemo(()=>{const term=q.trim().toLowerCase();return data.bonds.filter((b:any)=>!term||[b.name,...b.generals].join(' ').toLowerCase().includes(term));},[data.bonds,q]);
  return <div className="page">
    <PageHead eyebrow="参考 · 缘分" title="缘分总览" subtitle={<>共 {data.meta.counts.bonds} 条，来自 sg-web 的 2026-12-15 快照。缘分是队伍凑齐特定武将后的被动效果；本列表只展示引擎解析结果，未收三略库同款原文。</>} />
    <div className="filter-bar"><input className="search-input" value={q} onChange={e=>setQ(e.target.value)} placeholder="搜缘分名或武将…" aria-label="搜索缘分"/></div>
    <div className="filter-summary">显示 <b>{list.length}</b> / {data.bonds.length} 条</div>
    {!list.length?<Empty/>:<div className="bond-grid">{list.map((b:any)=><Link key={b.id} to={`/bonds/${encodeURIComponent(b.id)}`} className="bond-card"><strong>{b.name}</strong><div className="card-meta">{b.generals.map((n:string)=><span key={n}>{n}</span>)}</div><p>触发 {b.triggerCount} 人 · {b.effectCount ?? b.effects?.length ?? 0} 条效果</p></Link>)}</div>}
  </div>;
}

export function BondDetail({ id }: { id: string }) {
  const data=useWikiData(); const b=data.bonds.find((x:any)=>x.id===id);
  if(!b) return <div className="page"><h1>未找到这个缘分</h1><Link to="/bonds" className="ghost-btn">返回缘分总览</Link></div>;
  return <div className="page detail-page">
    <Breadcrumb items={[{label:'首页',to:'/'},{label:'缘分总览',to:'/bonds'},{label:b.name}]}/>
    <section className="entity-hero compact-hero"><div className="entity-copy"><div className="eyebrow">缘分 · 队伍凑齐 {b.triggerCount} 人触发</div><h1>{b.name}</h1>
      <div className="entity-meta"><Badge tone="gold">{b.generals.join(' · ')}</Badge></div><p className="entity-status-line">来源：sg-web 2026-12-15 快照</p></div><div className="hero-discuss"><DiscussionButton entityType="bond" entityId={b.id} entityTitle={b.name}/></div></section>
    <section className="detail-section"><div className="detail-section-head"><span>01</span><h2>引擎效果原语</h2><small>这里没有完整官方原文；只有一个简化的引擎效果数组</small></div>
      <FieldNote entityType="bond" entityId={b.id} field="effects" label="缘分效果原语" snapshot={JSON.stringify(b.effects)} title={b.name}><pre className="json-block">{JSON.stringify(b.effects,null,2)}</pre></FieldNote>
    </section>
    <section className="detail-section"><div className="detail-section-head"><span>02</span><h2>触发武将</h2></div><div className="chip-wrap">{b.generals.map((n:string)=>{const g=data.generals.find((x:any)=>x.name===n||x.displayName===n);return g?<Link className="chip" key={n} to={`/generals/${encodeURIComponent(g.id)}`}>{n}</Link>:<span className="chip" key={n}>{n}</span>;})}</div></section>
  </div>;
}
