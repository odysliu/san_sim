import React from 'react';
import { Link } from '../router';
import { useWikiData } from '../store';
import { PageHead, Badge } from '../components/ui';
import { useComments } from '../comments';

function Bar({ label, n, total, tone = 'a' }: { label: string; n: number; total: number; tone?: string }) {
  const w = total ? Math.max(1, Math.round(n / total * 100)) : 0;
  return <div className="bar-row"><span className="bar-label">{label}</span><span className="bar-track"><i className={`bar-${tone}`} style={{ width: `${w}%` }} /></span><b>{n}</b><small>{total ? `${Math.round(n / total * 100)}%` : ''}</small></div>;
}

export function DataQualityPage() {
  const data = useWikiData(); const q = data.dataQuality; const c = data.meta.counts; const { total } = useComments();
  const issues = q.issues || [];
  return <div className="page">
    <PageHead eyebrow="可审计 · 覆盖与缺口" title={<>把“完整”<span className="red-brush">拆开看。</span></>} subtitle="哪些来自哪里，哪些进了模型，哪些只是可查但有缺口。没有静默的失配。">
      <div className="head-actions"><Link to="/sources" className="ghost-btn">来源与许可</Link><Link to="/review" className="ghost-btn">标记总览{total ? ` (${total})` : ''}</Link></div>
    </PageHead>
    <div className="coverage-callout">
      <div><span>主快照 + 补充</span><b>{c.generals}<small> 武将</small></b><small>{c.base.generals} + {c.supplement.generals}</small></div>
      <div><span>主快照 + 补充</span><b>{c.tactics}<small> 战法</small></b><small>{c.base.tactics} + {c.supplement.tactics}</small></div>
      <div><span>主快照 + 补充</span><b>{c.equipment}<small> 特技</small></b><small>{c.base.equipment} + {c.supplement.equipment}</small></div>
      <div><span>阵容 / 军师技</span><b>{c.teams.toLocaleString()}<small> 套</small></b><small>+ {c.advisors} 军师技（不计入本轮）</small></div>
    </div>
    <div className="quality-grid">
      <section className="panel"><div className="panel-head"><h2>进入模型的比例</h2><Badge tone="gold">可推演 ≠ 已验证</Badge></div>
        <Bar label="武将" n={q.coverage.simGenerals} total={c.generals} />
        <Bar label="战法" n={q.coverage.simTactics} total={c.tactics} />
        <Bar label="装备特技" n={q.coverage.simEquipment} total={c.equipment} tone="b" />
        <p className="muted small">未进入模型并不等于资料错误。原因通常是：效果文本没有对应原语、模拟快照没有这条、或旧快照没有新值。</p>
      </section>
      <section className="panel"><div className="panel-head"><h2>阵营 / 战法类型分布</h2></div>
        <div className="two-bars"><div>{(Object.entries(q.distributions.byFaction) as any[]).sort((a,b)=>b[1]-a[1]).map(([k,v])=><Bar key={k} label={k} n={v} total={c.generals} />)}</div>
          <div>{(Object.entries(q.distributions.byKind) as any[]).sort((a,b)=>b[1]-a[1]).map(([k,v])=><Bar key={k} label={k} n={v} total={c.tactics} tone="b" />)}</div></div>
      </section>
    </div>
    <section className="detail-section">
      <h2>本轮口径卡</h2>
      <div className="rule-grid">
        <div><h3>资料版本</h3><p>三略库主快照 <b>2026-12-02</b>（陆服简体）；模拟快照 <b>2026-12-15</b> 的 sg-web 整合。不是同一日，字段冲突优先展示三略库。</p></div>
        <div><h3>补了哪些</h3><p>用 sg-web 补了 {c.supplement.generals} 个别名外的占位武将、{c.supplement.tactics} 条内政/低星/模型战法与 {c.supplement.equipment} 条旧特技；补的条目在详情页有「补充」标记。</p></div>
        <div><h3>没算哪些</h3><p>装备特技、剧本、治军、推演、军师技、九八、天气、防守建筑、兵书以外的大世界加成。士气固定 100。</p></div>
        <div><h3>人工代理</h3><p>为了复现建议速度链，大汉弓 SP卢植 10点、五谋骑 SP荀彧 30点、香香吴骑 孙尚香 5点从主属性改加速度；已写入锁定阵容备注。</p></div>
      </div>
    </section>
    <section className="detail-section">
      <h2>资料置信度分级</h2>
      <div className="rule-grid">{(q.confidenceRubric || []).map((c: any) => <div key={c.level}><h3><Badge tone={c.level === 'low' ? 'gold' : 'gray'}>{c.label}</Badge></h3><p>{c.meaning}</p></div>)}</div>
      <p className="muted small">数字、效果文本、加点与来源均来自公开页面；置信度是来源级标记，不是统计置信区间。凡带「缺漏/待核」提示的字段，请先点开原文或评论核对。</p>
    </section>
    <section className="detail-section">
      <h2>已知问题与覆盖边界 <small>{issues.length} 条</small></h2>
      <div className="issue-list">{issues.map((it:any,i:number)=><div className={`issue issue-${it.level}`} key={i}><span className="issue-level">{it.level === 'warn' ? '待注意' : '说明'}</span><div><strong>{it.title}</strong><p>{it.detail}</p></div></div>)}</div>
    </section>
    <div className="two-col-detail">
      <details className="missing-box" open><summary>仅可查阅的武将 <b>{q.missingInSim.generals.length}</b></summary><p className="chip-wrap">{[...q.missingInSim.generals].slice(0,100).map((x:string)=><span className="chip" key={x}>{x}</span>)}{q.missingInSim.generals.length>100 && <span>… 共 {q.missingInSim.generals.length} 个</span>}</p></details>
      <details className="missing-box"><summary>仅可查阅的战法 <b>{q.missingInSim.tactics.length}</b></summary><p className="chip-wrap">{[...q.missingInSim.tactics].slice(0,100).map((x:string)=><span className="chip" key={x}>{x}</span>)}{q.missingInSim.tactics.length>100 && <span>… 共 {q.missingInSim.tactics.length} 个</span>}</p></details>
      <details className="missing-box"><summary>仅可查阅的装备特技 <b>{q.missingInSim.equipment.length}</b></summary><p className="chip-wrap">{[...q.missingInSim.equipment].map((x:string)=><span className="chip" key={x}>{x}</span>)}</p></details>
      <details className="missing-box"><summary>队伍有未注明字段 <b>{q.flagged.teamsWithMissingFields.length}</b></summary><div className="chip-wrap">{[...q.flagged.teamsWithMissingFields].slice(0,60).map((t:any)=><Link className="chip" key={t.id} to={`/teams/${encodeURIComponent(t.id)}`}>{t.name} <small>{t.flags.join('/')}</small></Link>)}{q.flagged.teamsWithMissingFields.length>60 && <span>… 仅列前 60 支</span>}</div></details>
      <details className="missing-box"><summary>无头像/占位数据 <b>{q.flagged.generalsWithoutAvatar.length}</b></summary><p className="chip-wrap">{q.flagged.generalsWithoutAvatar.map((x:string)=><span className="chip" key={x}>{x}</span>)}</p></details>
    </div>
    <div className="notice"><strong>你可以怎么纠错：</strong> 任何详情页的数值、效果、来源都有「＋标」；留言会立刻进入 <Link to="/review">标记总览</Link>。不用登录，写昵称即可。看到“三略库 S1 的 SP·卢植”这类怪字段，也请直接标。</div>
  </div>;
}
