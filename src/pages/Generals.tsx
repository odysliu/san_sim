import React, { useMemo, useState } from 'react';
import { Link, useRouter } from '../router';
import { useWikiData } from '../store';
import { Avatar, Badge, Breadcrumb, Empty, FactionTag, PageHead, SimChip, ConfidenceChip } from '../components/ui';
import { DiscussionButton as Discussion, FieldNote } from '../comments';
import { fmtNum, fmtInt, shortDate } from '../lib';

const FACTIONS = ['全部', '魏', '蜀', '吴', '群', '汉'];
const STAT_KEYS = ['武力', '智力', '统率', '速度', '政治', '魅力'];

export function GeneralsPage() {
  const data = useWikiData();
  const [q, setQ] = useState(''); const [faction, setFaction] = useState('全部');
  const [rarity, setRarity] = useState('全部'); const [simOnly, setSimOnly] = useState(false);
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.generals.filter((g) => {
      if (faction !== '全部' && g.faction !== faction) return false;
      if (rarity !== '全部' && String(g.rarity) !== rarity) return false;
      if (simOnly && !g.sim?.supported) return false;
      if (!term) return true;
      const hay = [g.name, g.faction, g.season, ...(g.tactics || []).map((t: any) => t.name)].join(' ').toLowerCase();
      return hay.includes(term);
    });
  }, [data.generals, q, faction, rarity, simOnly]);
  return <div className="page">
    <PageHead eyebrow="资料库 · 三略库主快照 + 模拟快照补充" title="武将图鉴" subtitle={<>共 {data.meta.counts.generals} 名 · {data.meta.counts.simGenerals} 名可进入战斗模型。每名武将都保留原页；详情页的每个字段都能 「＋标」。</>}>
      <div className="head-actions"><Link to="/teams" className="ghost-btn">看阵容 →</Link><Link to="/data" className="ghost-btn">口径与缺口</Link></div>
    </PageHead>
    <div className="filter-bar">
      <input className="search-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜武将名、阵营、赛季、自带战法…" aria-label="搜索武将" />
      <div className="chips">{FACTIONS.map((f) => <button key={f} className={faction === f ? 'chip is-on' : 'chip'} onClick={() => setFaction(f)}>{f}</button>)}</div>
      <select aria-label="星级筛选" value={rarity} onChange={(e) => setRarity(e.target.value)}><option value="全部">全部星级</option>{[5,4,3,2,1].filter((n) => data.generals.some((g:any)=>g.rarity===n)).map((n)=><option key={n} value={n}>{n} 星</option>)}</select>
      <label className="check"><input type="checkbox" checked={simOnly} onChange={(e) => setSimOnly(e.target.checked)} /> 只看可推演</label>
    </div>
    <div className="filter-summary">显示 <b>{list.length}</b> / {data.generals.length} 名 · <span className="muted">「可推演」只代表引擎有对应条目，不代表训练/平衡结论。</span></div>
    {list.length === 0 ? <Empty /> : <div className="general-grid">
      {list.map((g) => <Link to={`/generals/${encodeURIComponent(g.id)}`} key={g.id} className="general-card">
        <Avatar name={g.name} src={g.avatar} size={62} />
        <div className="general-card-main">
          <div className="card-title"><strong>{g.name}</strong>{g.hasCollection && <Badge tone="gold">典藏</Badge>}<SimChip sim={g.sim} /></div>
          <div className="card-meta"><FactionTag faction={g.faction} /><span>{g.rarity}星</span><span>统御 {g.cost}</span><span>赛季 {g.season}</span></div>
          <div className="mini-stats"><span>武 {fmtNum(g.stats['武力']?.level50,0)}</span><span>智 {fmtNum(g.stats['智力']?.level50,0)}</span><span>统 {fmtNum(g.stats['统率']?.level50,0)}</span><span>速 {fmtNum(g.stats['速度']?.level50,0)}</span></div>
          {g.flags?.length > 0 && <div className="flag-row">{g.flags.map((f: string) => <Badge key={f} tone="gold">{f}</Badge>)}</div>}
        </div>
      </Link>)}
    </div>}
  </div>;
}

export function GeneralDetail({ id }: { id: string }) {
  const data = useWikiData(); const g = data.generals.find((x: any) => x.id === id);
  if (!g) return <div className="page"><h1>未找到这名武将</h1><Link to="/generals" className="ghost-btn">返回武将图鉴</Link></div>;
  const tacs = data.tactics; const ts = new Set(tacs.map((t: any) => t.name));
  return <div className="page detail-page">
    <Breadcrumb items={[{ label: '首页', to: '/' }, { label: '武将图鉴', to: '/generals' }, { label: g.name }]} />
    <section className="entity-hero">
      <div className="entity-portrait"><Avatar name={g.name} src={g.avatar} size={140} /></div>
      <div className="entity-copy">
        <div className="eyebrow">武将 · {g.origin === 'sg-web-supplement' ? 'sg-web 补充' : '三略库主快照'} · {g.source === 'slgsim' ? '简体官方资料' : '社区适配'}</div>
        <h1>{g.name} {g.hasCollection && <Badge tone="gold">典藏</Badge>}</h1>
        <div className="entity-meta">
          <FieldNote entityType="general" entityId={g.id} field="faction" label="阵营" snapshot={g.faction} title={g.name}><FactionTag faction={g.faction} /></FieldNote>
          <FieldNote entityType="general" entityId={g.id} field="rarity" label="星级" snapshot={`${g.rarity} 星`} title={g.name}><span className="tagline">{g.rarity} 星</span></FieldNote>
          <FieldNote entityType="general" entityId={g.id} field="cost" label="统御" snapshot={`统御 ${g.cost}`} title={g.name}><span className="tagline">统御 {g.cost}</span></FieldNote>
          <FieldNote entityType="general" entityId={g.id} field="season" label="赛季" snapshot={String(g.season)} title={g.name}><span className="tagline">赛季 {g.season}</span></FieldNote>
          <SimChip sim={g.sim} />
          <ConfidenceChip confidence={g.confidence} />
        </div>
        <p className="entity-status-line">{g.sim?.supported ? <>可进入当前社区战斗模型（引擎键 {g.sim.engineName}）。</> : <>当前仅可在 Wiki 查阅，引擎未收录或未支持。</>} <a href={g.sourceUrl} target="_blank" rel="noreferrer" className="inline-link">看原始资料页 ↗</a></p>
        {g.flags?.length > 0 && <div className="flag-row">{g.flags.map((f: string) => <Badge key={f} tone="gold">{f}</Badge>)}</div>}
      </div>
      <DiscussionBtn g={g} />
    </section>

    <section className="detail-section">
      <div className="detail-section-head"><span>01</span><h2>六维属性</h2><small>初始 / 成长 / 50级 · 来自三略库</small></div>
      <div className="stats-grid">
        {STAT_KEYS.map((k) => { const s = g.stats[k] || {}; return <FieldNote key={k} entityType="general" entityId={g.id} field={`stat.${k}`} label={`${k}（初始 / 成长 / 50级）`} snapshot={`${k}：初始 ${s.initial}，成长 ${s.growth}，50级 ${s.level50}`} title={g.name}>
          <div className="stat-cell"><span className="stat-name">{k}</span><strong>{fmtNum(s.level50)}</strong><span className="stat-sub">初始 {fmtNum(s.initial)} · 成长 {fmtNum(s.growth)}</span></div>
        </FieldNote>; })}
      </div>
    </section>

    <section className="detail-section">
      <div className="detail-section-head"><span>02</span><h2>兵种适性</h2><small>适性决定兵种属性倍率；全队兵种由模拟器单独选择</small></div>
      <div className="affinity-row">
        {['骑','盾','弓','枪','器械'].map((k) => <FieldNote key={k} entityType="general" entityId={g.id} field={`affinity.${k}`} label={`${k}兵适性`} snapshot={`${k}兵：${g.affinity[k] || '—'}`} title={g.name}>
          <div className={`affinity-cell rank-${g.affinity[k] || 'x'}`}><span>{k}</span><strong>{g.affinity[k] || '—'}</strong></div>
        </FieldNote>)}
      </div>
    </section>

    <section className="detail-section">
      <div className="detail-section-head"><span>03</span><h2>自带与传承战法</h2><small>点击战法名看词条；数值与效果均可评论</small></div>
      <div className="entity-tactics">
        {(g.tactics || []).map((t: any, i: number) => {
          const target = ts.has(t.name) ? data.tactics.find((x: any) => x.name === t.name) : null;
          return <article className="entity-tactic" key={i}>
            <div className="entity-tactic-head"><span className="role-label">{t.role}</span><h3>{target ? <Link to={`/tactics/${encodeURIComponent(target.id)}`}>{t.name}</Link> : t.name}</h3>
              <Badge tone="gray">{t.kind || '未注明'}</Badge>{t.rate && <Badge tone="green">发动 {t.rate}</Badge>}</div>
            <FieldNote entityType="general" entityId={g.id} field={`tactic.${i}.effect`} label={`${t.role}「${t.name}」效果`} snapshot={t.effectText} title={g.name}>
              <p className="effect-text">{t.effectText || '（未收到效果文本）'}</p>
            </FieldNote>
          </article>;
        })}
        {(!g.tactics || g.tactics.length === 0) && <p className="muted">未收集到战法文本。</p>}
      </div>
    </section>

    <div className="two-col-detail">
      <section className="detail-section">
        <div className="detail-section-head"><span>04</span><h2>可用兵书路径</h2></div>
        <div className="chip-wrap">{(g.sim?.availableBingshu || []).length ? g.sim.availableBingshu.map((b: string) => <Badge key={b} tone="jade">{b}</Badge>) : <span className="muted">资料未载；以游戏内为准。</span>}</div>
        <p className="muted small">兵书词条本身请去 <Link className="inline-link" to="/bingshu">兵书总览</Link>。</p>
      </section>
      <section className="detail-section">
        <div className="detail-section-head"><span>05</span><h2>模拟状态与数据备注</h2></div>
        <p>{g.sim?.supported ? <>已在 2026-12-15 模拟快照中找到对应引擎键 <code>{g.sim.engineName}</code>。</> : <>没有可用的战斗引擎映射。仍可被评论、可被核对原文；未支持不等于资料错。</>}</p>
        <ul className="plain-list">
          <li>来源：<a href={g.sourceUrl} target="_blank" rel="noreferrer" className="inline-link">三略库武将详情页 ↗</a></li>
          <li>采集快照：{g.snapshotDate} · 抓取时间：{shortDate(g.fetchedAt)}</li>
          {g.raw?.seasonLine && <li>原页赛季行：{g.raw.seasonLine}</li>}
          {g.origin === 'sg-web-supplement' && <li>此条是 sg-web 补充；属性/战术可能含 0 值占位，不代表官方最终数值。</li>}
        </ul>
      </section>
    </div>

    <section className="detail-section">
      <div className="detail-section-head"><span>06</span><h2>留一条评论</h2></div>
      <Discussion entityType="general" entityId={g.id} entityTitle={g.name} />
    </section>
  </div>;
}

function DiscussionBtn({ g }: { g: any }) {
  return <div className="hero-discuss"><Discussion entityType="general" entityId={g.id} entityTitle={g.name} /></div>;
}
