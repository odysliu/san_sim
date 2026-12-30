import React, { useEffect, useMemo, useState } from 'react';
import { Link, useRouter } from '../router';
import { useWikiData } from '../store';
import { PageHead, Badge } from '../components/ui';
import { fmtInt } from '../lib';

type Sel = { lineupId: string; redStars: number; campLv: number };
type Side = 'a' | 'b';

function ChoiceSelect({ value, onChange, data }: { value: string; onChange: (v: string) => void; data: any }) {
  return <select value={value} onChange={(e) => onChange(e.target.value)} className="lineup-select" aria-label="选择阵容">
    <optgroup label="首轮锁定（按证据固定）">{data.lockedDuel.teams.map((t:any)=><option key={t.id} value={t.id}>{t.name} · {t.trade || t.troop}</option>)}</optgroup>
    <optgroup label={`社区可推演模板（${data.simLineups.filter((x:any)=>x.canSimulate).length}）`}>
      {data.simLineups.filter((x:any)=>x.canSimulate).map((l:any)=><option key={l.id} value={l.id}>{l.name} · {l.rank} · {l.scenario}</option>)}
    </optgroup>
  </select>;
}

function LineupFacts({ id, data }: { id: string; data: any }) {
  const l = data.lockedDuel.teams.find((x:any)=>x.id===id);
  if (l) return <div className="sim-facts">
    <div className="sim-fact-title"><strong>{l.name}</strong><Badge tone="gold">{l.troop}</Badge><Badge tone="green">锁定</Badge></div>
    <div className="sim-member-row">{l.members.map((m:any,i:number)=><div key={i} className="sim-member-fact"><span className="member-role">{i===0?'主':'副'}</span><b>{m.generalName}</b><span>{m.tactics.map((t:any)=>t.name).join(' · ')}</span><small>{m.bingshu.map((b:any)=>b.name).join(' · ')}</small></div>)}</div>
    <p className="muted small">{l.sourceLabel}</p>
  </div>;
  const s = data.simLineups.find((x:any)=>x.id===id);
  if (!s) return null;
  return <div className="sim-facts"><div className="sim-fact-title"><strong>{s.name}</strong><Badge tone="gray">{s.troop}</Badge><Badge tone="gray">{s.rank}</Badge></div>
    <div className="sim-member-row">{s.members.map((m:any,i:number)=><div key={i} className="sim-member-fact"><span className="member-role">{i===0?'主':'副'}</span><b>{m.generalName}</b><span>{m.tactics.map((t:any)=>t.name).join(' · ')}</span><small>{m.bingshu.main ? [m.bingshu.main,m.bingshu.sub1,m.bingshu.sub2].filter(Boolean).join(' · ') : '兵书未注明'}</small></div>)}</div>
    <p className="muted small">{s.category} · {s.scenario} · 模板来自 sg-web 2026-12-15 快照；装备未计。</p>
  </div>;
}

export function SimulatorPage() {
  const data = useWikiData(); const { search } = useRouter();
  const [aId,setAId]=useState('duel-dahangong'); const [bId,setBId]=useState('duel-huangma');
  const [redA,setRedA]=useState(5); const [redB,setRedB]=useState(5); const [camp,setCamp]=useState(10);
  const [count,setCount]=useState(10); const [seedStart,setSeedStart]=useState(20261229);
  const [busy,setBusy]=useState(false); const [err,setErr]=useState<string|null>(null); const [result,setResult]=useState<any|null>(null);
  useEffect(()=>{const q=new URLSearchParams(search);const a=q.get('a'),b=q.get('b'); if(a) setAId(a); if(b) setBId(b);},[search]);
  useEffect(()=>{ setResult(null); setErr(null); },[aId,bId,redA,redB,camp,count,seedStart]);
  const choices = useMemo(() => new Set([...data.lockedDuel.teams.map((x:any)=>x.id), ...data.simLineups.filter((x:any)=>x.canSimulate).map((x:any)=>x.id)]), [data]);
  async function run() {
    setBusy(true); setErr(null); setResult(null);
    try {
      const body = { a:{lineupId:aId,redStars:redA,campLv:camp}, b:{lineupId:bId,redStars:redB,campLv:camp}, count, seedStart, includeLogs: count <= 10 };
      const r=await fetch('/api/simulate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      const j=await r.json(); if(!r.ok) throw new Error(j.error||`HTTP ${r.status}`); setResult(j);
    } catch(e:any){ setErr(e?.message||'模拟失败'); } finally { setBusy(false); }
  }
  if (!choices.has(aId)) { aId; /* unknown URL value is left to API to reject */ }
  return <div className="page simulator-page">
    <PageHead eyebrow="沙盘 · PK 通用 · 确定性种子" title={<>排兵布阵，<span className="red-brush">再打一遍。</span></>} subtitle="两边任选一套锁定阵容或社区可推演模板；调红度、兵营等级与种子，看同一场怎么赢怎么输。结果来自社区模型，不能替代游戏内实测。">
      <Link to="/results" className="ghost-btn">先看首轮 50 场 →</Link>
    </PageHead>
    <div className="sim-grid">
      {(['a','b'] as Side[]).map((side) => {
        const id=side==='a'?aId:bId; const set=side==='a'?setAId:setBId; const red=side==='a'?redA:redB; const setRed=side==='a'?setRedA:setRedB;
        return <section className={`sim-team sim-team-${side}`} key={side}>
          <div className="sim-team-top"><span className="side-tag">{side==='a'?'A · 擂主':'B · 挑战'}</span><span className="muted small">Lv.50 · 每将 10000 兵</span></div>
          <ChoiceSelect value={id} onChange={set} data={data}/>
          <LineupFacts id={id} data={data}/>
          <div className="sim-controls"><label>红度 <select value={red} onChange={e=>setRed(+e.target.value)}>{[0,1,2,3,4,5].map(v=><option key={v} value={v}>{v} 红</option>)}</select></label>
            <span>兵营</span><b>Lv.{camp}</b><span className="muted small">标准满配</span></div>
        </section>;
      })}
      <div className="sim-vs" aria-hidden="true">对</div>
    </div>
    <div className="sim-bar">
      <label>兵营等级 <select value={camp} onChange={e=>setCamp(+e.target.value)}>{[0,5,10].map(v=><option key={v} value={v}>Lv.{v}</option>)}</select></label>
      <label>场数 <select value={count} onChange={e=>setCount(+e.target.value)}>{[1,3,10,30,50].map(v=><option key={v} value={v}>{v} 场</option>)}</select></label>
      <label>起始种子 <input type="number" value={seedStart} onChange={e=>setSeedStart(+e.target.value)} step="1" /></label>
      <button className="primary-btn" onClick={run} disabled={busy}>{busy?'推演中…':'开始推演'}</button>
      <span className="muted small">同种子可复现 · 兵书/战法按模板 · 无装备特技 / 无剧本 / 士气 100</span>
    </div>
    {err && <div className="notice notice-red">模拟失败：{err}</div>}
    {result && <SimResult result={result} data={data}/>} 
    <div className="notice">
      <strong>这个沙盘的第一版范围：</strong>可选 6 套锁定阵容或 {data.simLineups.filter((x:any)=>x.canSimulate).length} 套可推演模板，调红度（100点自由属性按比例缩放）与兵营等级（0/5/10）和种子；暂不支持自由换将、换战法、换兵书、选装备或军师。原因是选手级编辑需要逐项校验（尤其 2/3 本兵书的差异）。可以先用评论区说出你最想改哪一队。
    </div>
  </div>;
}

function SimResult({ result, data }: { result: any; data: any }) {
  const s=result.summary;
  return <section className="sim-result">
      <div className="sim-result-head"><div><div className="eyebrow">推演结果 · 种子 {result.seedStart} 起 {result.count} 场</div><h2>{result.a.shortName} <span className="versus">对</span> {result.b.shortName}</h2><p className="muted small">{s.avgRounds} 回合平均 · 战损交换 {s.exchangeRatio.toFixed(2)}（敌损/我损）· 胜 · 平 · 负</p></div>
      <div className="sim-bigscore"><span>{s.winsA}</span><b>·</b><span>{s.draws}</span><b>·</b><span>{s.winsB}</span></div></div>
    <div className="matchup-metrics"><div><span>A 胜率</span><b>{s.winRateA}%</b></div><div><span>胜 / 平 / 负</span><b>{s.winsA} / {s.draws} / {s.winsB}</b></div><div><span>均余兵 A</span><b>{fmtInt(s.avgRemainA)}</b></div><div><span>均余兵 B</span><b>{fmtInt(s.avgRemainB)}</b></div><div><span>均损兵 A / B</span><b>{fmtInt(s.avgLossA)} / {fmtInt(s.avgLossB)}</b></div></div>
    <div className="sim-battles">{result.battles.map((b:any)=><SimBattle key={b.seed} b={b} result={result}/>)}</div>
    <p className="fineprint">沙盘结果不写入首轮战报。主将阵亡即分胜负；8 回合双方主将均存活＝平。{result.count>10?'场数 >10 时不返回逐条文字战报，只留下数值。':''}</p>
  </section>;
}

function SimBattle({ b, result }: { b:any; result:any }) {
  const [open,setOpen]=useState(false);
  const cls = b.winner === 'A' ? 'is-a' : b.winner === 'D' ? 'is-draw' : 'is-b';
  const title = b.winner === 'D' ? '平局' : `${b.winnerName}胜`;
  return <div className={`sim-battle ${cls}`}>
    <button className="sim-battle-head" onClick={()=>setOpen(v=>!v)} disabled={!b.log} aria-expanded={open}>
      <span className="mono">种子 {b.seed}</span><strong>{title}</strong><span>{b.rounds} 回合</span><span>{fmtInt(b.remainA)} : {fmtInt(b.remainB)}</span><i>{b.log?(open?'收起':'战报'):''}</i>
    </button>
    {open && b.log && <div className="sim-battle-log"><p className="muted small">逐回合文字（{b.log.length} 条）。细节只用前 10 场提供。</p><div className="log-lines">{b.log.map((x:any,i:number)=><div key={i} className={`log-line ${x.etype||''}`}><span className="log-r">R{x.r}</span>{x.t}</div>)}</div></div>}
  </div>;
}
