import React, { useMemo, useState } from 'react';
import { Link } from '../router';
import { useWikiData } from '../store';
import { Badge, Breadcrumb, Empty, PageHead, ConfidenceChip } from '../components/ui';
import { DiscussionButton, FieldNote } from '../comments';

function TierBadge({ tier }: { tier?: string }) {
  const t = tier || '—';
  const tone = t === 'T0' ? 'red' : t.startsWith('T0.5') ? 'gold' : t.startsWith('T1') ? 'jade' : 'gray';
  return <Badge tone={tone}>{t}</Badge>;
}

export function TeamsPage() {
  const data = useWikiData();
  const [q, setQ] = useState(''); const [season, setSeason] = useState('全部'); const [tier, setTier] = useState('全部'); const [troop, setTroop] = useState('全部'); const [faction, setFaction] = useState('全部');
  const [limit, setLimit] = useState(72);
  const seasons = useMemo(() => Array.from(new Set(data.teams.map((t:any)=>t.seasonGroup))).sort(), [data.teams]);
  const troops = ['全部','骑','盾','弓','枪'];
  const factions = ['全部','魏国','蜀国','吴国','群雄','汉'];
  const tiers = ['全部','T0','T0.5','T1','T1.5','T2','T3'];
  const list = useMemo(() => {
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return data.teams.filter((t:any) => {
      if (season !== '全部' && t.seasonGroup !== season) return false;
      if (tier !== '全部' && t.tier !== tier) return false;
      if (troop !== '全部' && t.troop !== troop) return false;
      if (faction !== '全部' && t.faction !== faction) return false;
      if (!terms.length) return true;
      const hay = [t.name, t.summary, t.season, t.faction, t.troop, ...t.members.flatMap((m:any)=>[m.name,...(m.tactics||[]),...(m.bingshu||[])])].join(' ').toLowerCase();
      return terms.every((w) => hay.includes(w));
    });
  }, [data.teams, q, season, tier, troop, faction]);
  function reset() { setQ(''); setSeason('全部'); setTier('全部'); setTroop('全部'); setFaction('全部'); setLimit(72); }
  return <div className="page">
    <PageHead eyebrow="资料库 · 推荐阵容" title="阵容库" subtitle={<>三略库 2026-12-02 收录的 {data.meta.counts.teams.toLocaleString()} 支推荐阵容。含历史赛季，不是官方强度榜；同骨架会跨赛季重复。这里只看了搭配，不等于满红实战定论。</>}>
      <Link to="/simulator" className="ghost-btn">拿一套去模拟 →</Link>
    </PageHead>
    <div className="locked-strip">
      <span className="eyebrow">首轮演武锁定</span>
      {data.lockedDuel.teams.map((t:any)=><Link key={t.id} to="/simulator" className="locked-pill"><b>{t.shortName}</b><small>{t.troop} · {t.tier}</small></Link>)}
      <Link to="/results" className="text-link">看五路战报 →</Link>
    </div>
    <div className="filter-bar wrap">
      <input className="search-input" value={q} onChange={(e)=>{setQ(e.target.value);setLimit(72);}} placeholder="搜阵容名、武将、战法…（空格分词）" aria-label="搜索阵容" />
      <select value={season} onChange={(e)=>{setSeason(e.target.value);setLimit(72);}} aria-label="赛季"><option>全部</option>{seasons.map((s:any)=><option key={s}>{s}</option>)}</select>
      <select value={tier} onChange={(e)=>{setTier(e.target.value);setLimit(72);}} aria-label="档位"><option>全部</option>{tiers.map((s)=><option key={s}>{s}</option>)}</select>
      <select value={troop} onChange={(e)=>{setTroop(e.target.value);setLimit(72);}} aria-label="兵种"><option>全部</option>{troops.slice(1).map((s)=><option key={s}>{s}</option>)}</select>
      <select value={faction} onChange={(e)=>{setFaction(e.target.value);setLimit(72);}} aria-label="国别"><option>全部</option>{factions.slice(1).map((s)=><option key={s}>{s}</option>)}</select>
      <button className="text-btn" onClick={reset}>重置</button>
    </div>
    <div className="filter-summary">显示 <b>{Math.min(limit,list.length)}</b> / {list.length} 支 · 符合当前筛选 {list.length} 支</div>
    {!list.length ? <Empty>没有符合筛选的阵容。</Empty> : <>
      <div className="team-grid">{list.slice(0,limit).map((t:any)=><Link key={t.id} to={`/teams/${encodeURIComponent(t.id)}`} className="team-card">
        <div className="team-top"><TierBadge tier={t.tier} /><span className="team-score">{t.score ?? '—'} 分</span><span className="team-season">{t.season}</span></div>
        <h3>{t.name}</h3>
        <div className="team-members">{t.members.map((m:any,i:number)=><span key={i} className="team-member">{i===0 && <i>主</i>}{m.name}</span>)}</div>
        <p className="team-summary">{t.summary}</p>
        <div className="team-foot"><span>{t.faction} · {t.troop}</span><span className="team-go">看配置 →</span></div>
      </Link>)}</div>
      {limit < list.length && <div className="load-more"><button className="ghost-btn" onClick={()=>setLimit(limit+72)}>再显示 {Math.min(72,list.length-limit)} 支</button></div>}
    </>}
  </div>;
}

export function TeamDetail({ id }: { id: string }) {
  const data = useWikiData(); const t = data.teams.find((x:any)=>x.id===id);
  if (!t) return <div className="page"><h1>未找到这套阵容</h1><Link to="/teams" className="ghost-btn">返回阵容库</Link></div>;
  const genByName = new Map(data.generals.map((g:any)=>[g.name, g]));
  const genByDisplay = new Map(data.generals.map((g:any)=>[g.displayName, g]));
  return <div className="page detail-page">
    <Breadcrumb items={[{label:'首页',to:'/'},{label:'阵容库',to:'/teams'},{label:t.name}]} />
    <section className="entity-hero compact-hero">
      <div className="entity-copy">
        <div className="eyebrow">推荐阵容 · {t.season} · {t.faction} · {t.troop}兵</div>
        <h1>{t.name} <TierBadge tier={t.tier} /> <span className="score-inline">{t.score ?? '—'} 分</span> <ConfidenceChip confidence={t.confidence} /></h1>
        <p className="team-detail-summary">{t.summary}</p>
        <p className="entity-status-line"><a href={t.sourceUrl} target="_blank" rel="noreferrer" className="inline-link">看三略库原页 ↗</a> · {t.season} · 快照 {t.snapshotDate}</p>
        {t.flags?.length > 0 && <div className="flag-row">{t.flags.map((f:string)=><Badge key={f} tone="gold">{f}</Badge>)}</div>}
      </div>
      <div className="hero-discuss"><DiscussionButton entityType="team" entityId={t.id} entityTitle={t.name} /></div>
    </section>
    <div className="team-member-detail-grid">
      {t.members.map((m:any,i:number)=>{
        const gen = genByName.get(m.name) || genByDisplay.get(m.name) || (m.generalId ? data.generals.find((g:any)=>g.id===m.generalId) : null);
        return <section className="team-member-detail" key={i}>
          <div className="team-member-role"><span>{m.role}</span><h2>{gen ? <Link to={`/generals/${encodeURIComponent(gen.id)}`}>{m.name}</Link> : m.name}</h2></div>
          <div className="member-block"><span className="field-label">携带战法</span>
            <FieldNote entityType="team" entityId={t.id} field={`member.${i}.tactics`} label={`${m.name} · 携带战法`} snapshot={(m.tactics||[]).join(' · ')} title={t.name}>
              <div className="two-tactics">{(m.tactics||[]).map((x:string,j:number)=><span key={j} className="tactic-pill">{x}</span>)}</div>
            </FieldNote>
          </div>
          <div className="member-block"><span className="field-label">兵书</span>
            <FieldNote entityType="team" entityId={t.id} field={`member.${i}.bingshu`} label={`${m.name} · 兵书`} snapshot={(m.bingshu||[]).join(' · ')} title={t.name}>
              <div className="bs-inline">{m.bingshu?.length ? m.bingshu.map((b:string,j:number)=><span key={j}>{j===0?'主·':j===1?'副·':'副·'}{b}</span>) : <span className="muted">未注明</span>}</div>
            </FieldNote>
          </div>
          {(m.points || m.alternatives) && <div className="member-block"><span className="field-label">{m.points ? '加点' : '替代'}</span>
            {m.points && <FieldNote entityType="team" entityId={t.id} field={`member.${i}.points`} label={`${m.name} · 加点`} snapshot={m.points} title={t.name}><p className="member-line">{m.points}</p></FieldNote>}
            {m.alternatives && <p className="member-line muted">替代：{m.alternatives}</p>}
          </div>}
          {m.rows?.filter((r:any)=>!['战法 1','战法 2','兵书','加点','替代'].includes(r.label)).map((r:any,j:number)=><div key={j} className="member-block"><span className="field-label">{r.label}</span><p className="member-line">{r.value}</p></div>)}
        </section>;
      })}
    </div>
    <div className="notice">
      <strong>说明</strong>：这是社区推荐阵容的原文转录。它没有装备白值/专属特技的完整字段；部分场次缺加点或兵书，页面已标黄。可点每个字段右下角的「＋标」补充或纠错。
    </div>
  </div>;
}
