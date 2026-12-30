import React, { useEffect, useMemo, useState } from 'react';
import { Link } from '../router';
import { useWikiData } from '../store';
import { Breadcrumb, Badge } from '../components/ui';
import { fmtInt } from '../lib';

export function BattlePage({ battleId }: { battleId: string }) {
  const data = useWikiData();
  const meta = useMemo(() => {
    for (const m of data.results?.matchups || []) for (let i = 0; i < m.battles.length; i++) {
      const b = m.battles[i];
      if (b.id === battleId) return { b, m, idx: i };
    }
    return null;
  }, [battleId, data.results]);
  const [doc, setDoc] = useState<any | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => {
    setDoc(null); setErr(null);
    fetch('/data/battle-logs/' + encodeURIComponent(battleId) + '.json')
      .then(async (r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); const j = await r.json(); setDoc(j); })
      .catch((e) => setErr(String(e?.message || e)));
  }, [battleId]);
  if (!meta) return <div className="page"><Breadcrumb items={[{ label: '首页', to: '/' }, { label: '首轮战报', to: '/results' }]} /><h1>找不到这一场战报</h1><Link to="/results" className="ghost-btn">返回战报总览</Link></div>;
  const { b, m, idx } = meta;
  const isDraw = b.winner === 'D';
  const verdictCls = isDraw ? 'is-draw' : b.winner === 'A' ? 'is-a' : 'is-b';
  return <div className="page battle-page">
    <Breadcrumb items={[{ label: '首页', to: '/' }, { label: '首轮战报', to: '/results' }, { label: m.title, to: `/results/${m.id}` }, { label: `第 ${idx + 1} 场` }]} />
    <header className="battle-head">
      <div>
        <div className="eyebrow">单场战报 · 第 {idx + 1} 场 · 种子 {b.seed}</div>
        <h1>大汉弓 <span className="versus">对</span> {m.opponentShortName}</h1>
      </div>
      <div className={`verdict ${verdictCls}`}>
        <span className="verdict-who">{isDraw ? '8 回合 · 平' : b.winnerName}</span>
        <strong>{isDraw ? '平局' : b.winner === 'A' ? '汉胜' : '汉负'}</strong>
        <small>{isDraw ? '双方主将均存活，不判胜' : `第 ${b.rounds} 回合 · ${b.mainDeathSide === 'A' ? '我方' : '敌方'}主将阵亡`}</small>
      </div>
    </header>
    <div className="battle-score-strip">
      <div className={b.winner === 'A' ? 'is-winner' : ''}><span>大汉弓余兵</span><b>{fmtInt(b.remainA)}</b><small>/ 30,000</small></div>
      <div className="strip-mid"><span>{b.rounds} 回合</span><b>{isDraw ? '平局' : '主将阵亡'}</b><small>战损 {fmtInt(30000 - b.remainA)} : {fmtInt(30000 - b.remainB)}</small></div>
      <div className={b.winner === 'B' ? 'is-winner' : ''}><span>{m.opponentShortName}余兵</span><b>{fmtInt(b.remainB)}</b><small>/ 30,000</small></div>
    </div>
    {err && <div className="notice notice-red">战报明细加载失败：{err}</div>}
    {!doc && !err && <div className="loading">正在翻战报…</div>}
    {doc && <>
      <div className="battle-teams">
        {doc.teams.map((t: any, ti: number) => <div className={`battle-team ${ti === 0 ? 'side-a' : 'side-b'}`} key={ti}>
          <div className="battle-team-head"><span className="side-tag">{ti === 0 ? 'A 擂主' : 'B 挑战'}</span><h3>{t.shortName}</h3><Badge tone="gold">{t.troop}兵</Badge><Badge tone="gray">营 Lv.{t.campLv}</Badge></div>
          {t.members.map((x: any, i: number) => <div className="battle-member" key={i}>
            <span className="member-role">{x.role}</span><strong>{x.name}</strong>
            <span className="member-tacs">{x.tactics.join(' · ')}</span>
            <span className="member-bs">{x.bingshu.join(' · ')} · {x.points}</span>
          </div>)}
        </div>)}
      </div>
      <section className="section-tight">
        <div className="section-title"><div><div className="eyebrow">伤害与治疗</div><h2>每武将结算</h2></div></div>
        <div className="stats-units">
          {doc.stats.map((u: any) => <details key={u.name} className="unit-stat" open={u.side === 'A'}>
            <summary><span className={`side-dot ${u.side === 'A' ? 'a' : 'b'}`} />{u.name} <span className="muted">· 余兵 {fmtInt(u.troopRemain)} · 杀敌 {fmtInt(u.totalKill)} · 治疗 {fmtInt(u.totalHeal)}</span></summary>
            <div className="stat-table-wrap"><table className="data-table compact">
              <thead><tr><th>来源</th><th>发动</th><th>伤害</th><th>治疗</th></tr></thead>
              <tbody>{u.rows.map((r: any) => <tr key={r.tag}><td>{r.tag}</td><td>{r.fires}</td><td>{fmtInt(r.dmg)}</td><td>{fmtInt(r.heal)}</td></tr>)}</tbody>
            </table></div>
          </details>)}
        </div>
      </section>
      <section className="section-tight">
        <div className="section-head-line"><div><div className="eyebrow">逐回合</div><h2>战报文字</h2></div>
          <input className="log-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="在战报里搜：震慑、草船、桃园…" />
        </div>
        <LogView doc={doc} q={q} />
      </section>
    </>}
    <div className="battle-nav">
      <Link to={`/results/${m.id}`} className="ghost-btn">← 回到 {m.title}</Link>
      {idx > 0 && <Link to={`/battle/${encodeURIComponent(m.battles[idx - 1].id)}`} className="ghost-btn">上一场</Link>}
      {idx < m.battles.length - 1 && <Link to={`/battle/${encodeURIComponent(m.battles[idx + 1].id)}`} className="ghost-btn">下一场 →</Link>}
    </div>
  </div>;
}

function LogView({ doc, q }: { doc: any; q: string }) {
  const [showNoisy, setShowNoisy] = useState(false);
  const rounds: Array<{ r: number; lines: any[] }> = useMemo(() => {
    const map = new Map<number, any[]>();
    for (const x of doc.log || []) { if (!map.has(x.r)) map.set(x.r, []); map.get(x.r)!.push(x); }
    return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([r, lines]) => ({ r, lines }));
  }, [doc]);
  const term = q.trim().toLowerCase();
  const filteredRounds = rounds.map((r) => ({ r: r.r, lines: r.lines.filter((x) => !term || String(x.t).toLowerCase().includes(term)) })).filter((r) => r.lines.length);
  const shown = filteredRounds.length ? filteredRounds : rounds;
  return <div className="log-view">
    <label className="log-toggle"><input type="checkbox" checked={showNoisy} onChange={(e) => setShowNoisy(e.target.checked)} /> 也显示「行动/兵力结算」等程序性日志</label>
    {shown.map((g) => <details key={g.r} className="round-block" open={!!term || g.r === 1}>
      <summary><span className="round-no">{g.r === 0 ? '准备' : `第 ${g.r} 回合`}</span><span className="muted">{g.lines.length} 条</span><span className="round-order">{doc.roundOrder?.[String(g.r)]?.join(' → ') || ''}</span></summary>
      <div className="log-lines">{g.lines.filter((x) => showNoisy || x.r === 0 || x.etype || !/兵力餘量|總殺敵|總救援/.test(x.t || '')).map((x, i) => <div key={i} className={`log-line ${x.etype || ''}`}>
        {x.etype === 'tactic' && <span className="log-tag">战法</span>}{x.etype === 'status' && <span className="log-tag status">状态</span>}
        <span>{x.t}</span>
      </div>)}</div>
    </details>)}
    {!shown.length && <div className="empty">没有匹配「{q}」的战报文字。</div>}
  </div>;
}
