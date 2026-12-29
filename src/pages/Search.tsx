import React, { useMemo } from 'react';
import { Link, useRouter } from '../router';
import { useWikiData } from '../store';
import { PageHead, Empty, Badge, Avatar } from '../components/ui';

export function SearchPage() {
  const data = useWikiData(); const { search } = useRouter();
  const q = (new URLSearchParams(search).get('q') || '').trim();
  const res = useMemo(() => {
    if (!q) return null;
    const t = q.toLowerCase();
    const match = (...xs: any[]) => xs.join(' ').toLowerCase().includes(t);
    return {
      generals: data.generals.filter((g:any)=>match(g.name,g.faction,g.season,...(g.tactics||[]).map((x:any)=>x.name))).slice(0,30),
      tactics: data.tactics.filter((x:any)=>match(x.name,x.kind,x.effectText)).slice(0,30),
      equipment: data.equipment.filter((x:any)=>match(x.name,x.effectText,x.exclusive)).slice(0,30),
      advisors: data.advisors.filter((x:any)=>match(x.name,x.effectText,x.hero)).slice(0,20),
      teams: data.teams.filter((x:any)=>match(x.name,x.summary,x.season,...x.members.flatMap((m:any)=>[m.name,...(m.tactics||[])]))).slice(0,30),
      bingshu: data.bingshu.filter((x:any)=>match(x.name,x.effectText)).slice(0,20),
    };
  }, [q, data]);
  const total = res ? Object.values(res).reduce((a:number,b:any)=>a+b.length,0) : 0;
  return <div className="page">
    <PageHead eyebrow="全站搜索" title={q ? `“${q}”` : '搜点什么'} subtitle={q ? `找到 ${total} 条结果（每组最多显示前 30 条）。` : '在顶部搜索框输入武将、战法、特技、军师、阵容。'}>
      <form className="search-page-form" onSubmit={(e)=>{e.preventDefault(); const fd=new FormData(e.currentTarget); const x=String(fd.get('q')||'').trim(); if(x) window.history.pushState(null,'',`/search?q=${encodeURIComponent(x)}`); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0,0);}}><input name="q" defaultValue={q} className="search-input" placeholder="搜全站…" /><button className="primary-btn">搜</button></form>
    </PageHead>
    {!q && <div className="search-suggestions"><span>试试：</span>{['SP曹操','当锋摧决','皇马枪','三军之众','麒麟弓','草船借箭'].map(x=><Link key={x} className="chip" to={`/search?q=${encodeURIComponent(x)}`}>{x}</Link>)}</div>}
    {q && total===0 && <Empty>没有命中。换个短一点的词，或去 <Link to="/generals">武将</Link> / <Link to="/tactics">战法</Link> 里筛选。</Empty>}
    {q && total>0 && <div className="search-results">
      {res!.generals.length>0 && <SearchGroup title="武将" n={res!.generals.length}>{res!.generals.map((g:any)=><Link key={g.id} className="search-row" to={`/generals/${encodeURIComponent(g.id)}`}><Avatar name={g.name} src={g.avatar} size={32}/><strong>{g.name}</strong><span>{g.faction} · {g.season}</span><Badge tone="gray">{g.sim?.supported?'可推演':'仅查阅'}</Badge></Link>)}</SearchGroup>}
      {res!.tactics.length>0 && <SearchGroup title="战法" n={res!.tactics.length}>{res!.tactics.map((x:any)=><Link key={x.id} className="search-row" to={`/tactics/${encodeURIComponent(x.id)}`}><strong>{x.name}</strong><span>{x.kind} · {x.grade}</span><p>{x.effectText}</p></Link>)}</SearchGroup>}
      {res!.equipment.length>0 && <SearchGroup title="装备特技" n={res!.equipment.length}>{res!.equipment.map((x:any)=><Link key={x.id} className="search-row" to={`/equipment/${encodeURIComponent(x.id)}`}><strong>{x.name}</strong><span>{x.specialType} · {x.slot}</span><p>{x.effectText}</p></Link>)}</SearchGroup>}
      {res!.teams.length>0 && <SearchGroup title="阵容" n={res!.teams.length}>{res!.teams.map((x:any)=><Link key={x.id} className="search-row" to={`/teams/${encodeURIComponent(x.id)}`}><strong>{x.name}</strong><span>{x.season} · {x.tier}</span><p>{x.members.map((m:any)=>m.name).join(' + ')}</p></Link>)}</SearchGroup>}
      {res!.bingshu.length>0 && <SearchGroup title="兵书" n={res!.bingshu.length}>{res!.bingshu.map((x:any)=><Link key={x.id} className="search-row" to={`/bingshu/${encodeURIComponent(x.id)}`}><strong>{x.name}</strong><span>{x.category} · {x.type}</span><p>{x.effectText}</p></Link>)}</SearchGroup>}
      {res!.advisors.length>0 && <SearchGroup title="军师技" n={res!.advisors.length}>{res!.advisors.map((x:any)=><Link key={x.id} className="search-row" to={`/advisors/${encodeURIComponent(x.id)}`}><strong>{x.name}</strong><span>{x.hero}</span><p>{x.summary}</p></Link>)}</SearchGroup>}
    </div>}
  </div>;
}
function SearchGroup({ title, n, children }: { title: string; n: number; children: React.ReactNode }) { return <section className="search-group"><h2>{title}<small>{n}</small></h2><div>{children}</div></section>; }
