import React from 'react';
import { Link } from '../router';
import { useWikiData } from '../store';
import { PageHead, Breadcrumb, Badge } from '../components/ui';
import { fmtInt, pct } from '../lib';

function BattleChip({ b, index }: { b: any; index: number }) {
  const aWon = b.winner === 'A';
  return (
    <Link to={`/battle/${encodeURIComponent(b.id)}`} className={`battle-chip ${aWon ? 'is-a' : 'is-b'}`} title={`种子 ${b.seed}`}>
      <span className="chip-seq">第 {String(index + 1).padStart(2, '0')} 场</span>
      <strong>{aWon ? '汉胜' : (b.kill ? '被歼灭' : '判负')}</strong>
      <span className="chip-meta">{b.kill ? '歼灭' : `${b.rounds}回合`} · 种子 …{String(b.seed).slice(-4)}</span>
      <span className="chip-remain"><i>{fmtInt(b.remainA)}</i><em>∶</em><i>{fmtInt(b.remainB)}</i></span>
      <span className="chip-legend">大汉弓余兵 / 对手余兵</span>
    </Link>
  );
}

function MatchupBlock({ m, active }: { m: any; active?: boolean }) {
  const s = m.summary;
  return (
    <section id={m.id} className={`matchup-block ${active ? 'is-active' : ''}`}>
      <div className="matchup-head">
        <div>
          <div className="eyebrow">第 {m.index} 路 · 同种子十场</div>
          <h2><span className="side-a">大汉弓</span> <em>对</em> <span className="side-b">{m.opponentShortName}</span></h2>
          <p className="muted">满红 / Lv50 / 标准满配 / 同组种子 · <Link to={`/results/${m.id}`} className="inline-link">单独打开这一路</Link></p>
        </div>
        <div className="matchup-score"><span className="side-a">{s.winsA}</span><b>:</b><span className="side-b">{s.winsB}</span></div>
      </div>
      <div className="matchup-metrics">
        <div><span>大汉弓判胜率</span><b>{pct(s.winRateA)}</b></div>
        <div><span>歼灭（汉 / 对）</span><b>{s.killsA} <i>/</i> {s.killsB}</b></div>
        <div><span>判胜（汉 / 对）</span><b>{s.judgementWinsA} <i>/</i> {s.judgementWinsB}</b></div>
        <div><span>平均余兵（汉 / 对）</span><b>{fmtInt(s.avgRemainA)} <i>/</i> {fmtInt(s.avgRemainB)}</b></div>
        <div><span>平均战损交换</span><b>{s.exchangeRatio.toFixed(2)}<small> 敌损/我损</small></b></div>
      </div>
      <div className="battle-grid">{m.battles.map((b: any, i: number) => <BattleChip key={b.id} b={b} index={i} />)}</div>
    </section>
  );
}

export function ResultsPage({ matchupId }: { matchupId?: string }) {
  const data = useWikiData(); const res = data.results; const gr = data.gameRuleReclassification;
  if (!res) return <div className="page"><PageHead title="战报尚未生成" /></div>;
  const active = matchupId ? res.matchups.find((m: any) => m.id === matchupId) : null;
  if (matchupId && !active) return <div className="page"><PageHead title="找不到这一路战报" subtitle="返回总览看全部五路。" /><Link to="/results" className="ghost-btn">返回战报总览</Link></div>;
  const list = active ? [active] : res.matchups;
  const baseline = res.baseline || data.lockedDuel.baseline;
  return <div className="page">
    <Breadcrumb items={[{ label: '首页', to: '/' }, { label: '首轮战报', to: '/results' }, ...(active ? [{ label: active.title }] : [])]} />
    <PageHead eyebrow="第一阶段 · 五路演武" title={active ? active.title : <>满红大汉弓，<span className="red-brush">五路各十场。</span></>}
      subtitle={<>同一套大汉弓，对满红皇马枪 / 法官盾 / 五谋骑 / 麒麟弓 / 香香吴骑。五路各 10 场，共 50 场；每路复用同一组种子。</>}>
      <Link to="/simulator" className="ghost-btn">自己再跑一组</Link>
    </PageHead>
    <div className="notice notice-dark">
      <div><strong>判胜 ≠ 歼灭。</strong>引擎在 8 回合未分胜负时按剩余兵力判胜。下方同时列出歼灭次数，表格里也标了每场是“歼灭”还是“判胜/判负”。</div>
      <div className="notice-stat"><span>总判胜</span><b>{res.overall.winsA} : {res.overall.winsB}</b><span>大汉弓 : 对手</span></div>
    </div>
    {gr && <div className="notice notice-gold">
      <strong>按游戏规则复核：</strong>游戏内主将阵亡即分胜负，8 回合双方主将都活着是“平”。把同一批 50 场模拟的终局按此规则事后归类，是 <b>{gr.total.winsA} 胜 {gr.total.winsB} 负 {gr.total.draws} 平</b>，不是重跑；上面 {res.overall.winsA}:{res.overall.winsB} 只是引擎的“剩余兵力判胜”。其中 {gr.leaderDeaths.length} 场有主将阵亡，{gr.leaderDeaths.filter((x: any) => !x.engineKill).length} 场主将已死但副将仍有兵，旧引擎还继续打满了 8 回合。详见 <a href="https://github.com/odysliu/san_sim/blob/main/docs/BATTLE_GAP_ANALYSIS.md" target="_blank" rel="noreferrer">战斗差距复核 ↗</a>。
    </div>}
    <div className="notice notice-gold">
      <strong>阵营按三略库 2026-12-02 快照校正：</strong>SP曹操、SP卢植、SP貂蝉属汉；SP皇甫嵩属汉，而皇马枪的 SP马超、许攸属群，因此本轮皇马枪是混编、<b>不触发</b>同阵营三人 +10%。旧模拟快照的“群”记录在开战前已改正，战报第 2 行可以看到“混编无阵营加成”。
    </div>
    {!active && <div className="result-index">{res.matchups.map((m: any) => (
      <Link key={m.id} to={`/results/${m.id}`} className={`result-index-row ${m.summary.winsA <= m.summary.winsB ? 'is-loss' : ''}`}>
        <span>0{m.index}</span><strong>{m.title}</strong>
        <span className="result-index-bar"><i style={{ width: `${m.summary.winRateA}%` }} /></span>
        <b>{m.summary.winsA} : {m.summary.winsB}</b><em>→</em>
      </Link>
    ))}</div>}
    {list.map((m: any) => <MatchupBlock key={m.id} m={m} active={!!active} />)}
    <details className="method-box">
      <summary>本轮口径、随机种子与模型说明</summary>
      <div className="method-grid">
        <div><h4>统一基线</h4><ul>
          <li>等级 50、5 红、每人 10000 兵、满战法、满兵书。</li>
          <li>满城建：武智统速 +20；同阵营三人 +10%（混编不触发）。</li>
          <li>兵种营 Lv10：弓 +10 全属性、枪 +2.5% 增伤、盾 −2.5% 减伤，骑为战斗内无直接建筑加成；Lv10 附赠战法按种子随机持有者。</li>
          <li>士气 100、无九八、无剧本、无军师技、无装备特技。</li>
        </ul></div>
        <div><h4>确定性种子</h4><p className="mono seed-line">{res.baseline.seeds.join(' · ')}</p>
          <p className="muted">同一套种子用于五路，方便看阵容差异。每场可点开逐回合战报复现。</p></div>
        <div><h4>模型边界</h4><p>社区拆解模型，不是官方服务器。伤害、控制、增伤减伤、战法联动等来自 sgs-pei-jiang 引擎；具体公式与未支持项见 <Link to="/mechanics">机制</Link> 与 <Link to="/data">数据质量</Link>。</p>
          <p className="muted">引擎 SHA-256：<span className="mono">{res.engineSha256.slice(0, 16)}…</span></p></div>
      </div>
      <p className="fineprint">生成时间 {res.generatedAt} · 引擎：{res.engine} · 完整 baseline、factionPatches 与每场原始 log 存在结果文件里。</p>
    </details>
    <div className="pager-row">
      {active && <><Link to="/results" className="ghost-btn">← 全部五路</Link><MatchupPager activeId={active.id} matchups={res.matchups} /></>}
      {!active && <Link to="/data" className="ghost-btn">资料覆盖与纠错 →</Link>}
    </div>
  </div>;
}

function MatchupPager({ activeId, matchups }: { activeId: string; matchups: any[] }) {
  const i = matchups.findIndex((m) => m.id === activeId);
  const prev = matchups[(i - 1 + matchups.length) % matchups.length]; const next = matchups[(i + 1) % matchups.length];
  return <div className="pager">{matchups.map((m) => <Link key={m.id} to={`/results/${m.id}`} className={m.id === activeId ? 'is-on' : ''} aria-label={m.title}>{m.index}</Link>)}<span className="pager-labels"><span>上一路 {prev.opponentShortName} · 下一路 {next.opponentShortName}</span></span></div>;
}
