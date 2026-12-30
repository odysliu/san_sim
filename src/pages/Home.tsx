import React from 'react';
import { Link } from '../router';
import { useWikiData } from '../store';
import { SectionTitle, Badge } from '../components/ui';
import { fmtInt } from '../lib';

export function Home() {
  const data = useWikiData();
  const c = data.meta.counts;
  const res = data.results;
  return (
    <>
      <section className="hero">
        <div className="hero-main">
          <div className="eyebrow">卷首 · 三战资料与演武</div>
          <h1>读其将，知其法，<br /><span className="red-brush">演其战。</span></h1>
          <p className="hero-lede">
            把《三国志·战略版》的武将、战法、兵书、特技和阵容整理成一部可查、可批注的 Wiki；
            再用社区拆解的战斗模型，把“满红对满红”打成可以复现的十场。
          </p>
          <div className="hero-actions">
            <Link className="primary-btn" to="/results">看首轮 50 场战报</Link>
            <Link className="ghost-btn" to="/simulator">进入沙盘模拟器</Link>
            <Link className="text-link" to="/data">资料口径 →</Link>
          </div>
          <p className="hero-caveat">非官方玩家研究工具 · 社区模型不是游戏服务器 · 每条资料都可点「＋标」纠错</p>
        </div>
        <aside className="hero-results" aria-label="首轮战报速览">
          <div className="hero-card-head">
            <span>首轮演武</span><Badge tone="red">5 路 × 10 场</Badge>
          </div>
          <h2>满红大汉弓<br /><small>对五支满红主流</small></h2>
          {res ? (
            <div className="hero-result-list">
              {res.matchups.map((m: any) => {
                const win = m.summary.winsA > m.summary.winsB;
                return (
                  <Link className="hero-result-row" key={m.id} to={`/results/${m.id}`}>
                    <span className="hero-result-name">{m.opponentShortName}</span>
                    <span className="hero-result-bar"><i style={{ width: `${m.summary.winRateA}%` }} className={win ? 'is-up' : ''} /></span>
                    <span className="hero-result-score" title="大汉弓 胜 · 平 · 负">{m.summary.winsA}<b>·</b>{m.summary.draws}<b>·</b>{m.summary.winsB}</span>
                  </Link>
                );
              })}
              <div className="hero-result-foot">每行＝大汉弓 胜 · 平 · 负（各 10 场）；主将阵亡才分胜负，8 回合双方主将均活＝平；<Link to="/results">逐场看余兵与战报 →</Link></div>
            </div>
          ) : <p className="muted">战报尚未生成。</p>}
        </aside>
      </section>

      <section className="section home-stats">
        <div className="stat-tiles">
          <Link to="/generals" className="stat-tile"><span className="stat-kicker">武将</span><strong>{c.generals}</strong><small>{c.base.generals} 主库 + {c.supplement.generals} 补充 · {c.simGenerals} 可推演</small></Link>
          <Link to="/tactics" className="stat-tile"><span className="stat-kicker">战法</span><strong>{c.tactics}</strong><small>{c.base.tactics} 主库 + {c.supplement.tactics} 补充 · {c.simTactics} 可推演</small></Link>
          <Link to="/equipment" className="stat-tile"><span className="stat-kicker">装备特技</span><strong>{c.equipment}</strong><small>{c.base.equipment} 主库 + {c.supplement.equipment} 补充 · {c.simEquipment} 可推演</small></Link>
          <Link to="/teams" className="stat-tile"><span className="stat-kicker">推荐阵容</span><strong>{fmtInt(c.teams)}</strong><small>{c.simLineupsRunnable}/{c.simLineups} 套推演模板 · {c.advisors} 军师技</small></Link>
        </div>
      </section>

      <section className="section">
        <SectionTitle eyebrow="怎么用" title="这座资料库，有两个入口" desc="每条资料字段都带「＋标」：直接说哪一项不对、应改成什么；来源与讨论留在原处。" />
        <div className="two-doors">
          <Link to="/generals" className="door-card">
            <span className="door-num">壹</span>
            <h3>查 · 资料库</h3>
            <p>280 名武将、467 条战法、113 条装备特技、63 条军师技、1336 支推荐阵容。主资料来自三略库 2026-12-02 简体快照，逐条保留原页链接。</p>
            <span className="door-link">从武将开始 →</span>
          </Link>
          <Link to="/simulator" className="door-card door-card-dark">
            <span className="door-num">贰</span>
            <h3>演 · 沙盘</h3>
            <p>选两套阵容、红度与兵营等级，用确定性种子跑单场或十场。首轮用“标准满配、无九八、士气 100、无剧本”的大汉弓对五队。</p>
            <span className="door-link">去演武场 →</span>
          </Link>
        </div>
      </section>

      <section className="section baseline-band">
        <div className="band-left"><div className="eyebrow">本轮口径</div><h2>标准满配 · 不靠剧本</h2></div>
        <div className="band-grid">
          <div><b>Lv.50 / 5红</b><span>每人 100 点可分配属性；补少量速度做配速代理</span></div>
          <div><b>满兵书 · 满战法</b><span>六队同一资源口径；不佩戴装备特技</span></div>
          <div><b>满城建 · 兵营10</b><span>城建 +20、同阵营 ×1.10；无九八，士气 100</span></div>
          <div><b>无剧本加成</b><span>不启用治军、推演、军师技与剧本专属</span></div>
        </div>
        <div className="band-foot"><Link to="/mechanics">引擎怎么算 →</Link><Link to="/data">覆盖与缺口 →</Link><Link to="/sources">来源与许可 →</Link></div>
      </section>

      <section className="section closing">
        <div>
          <div className="eyebrow">不是定论</div>
          <h2>“所有”还差多少，直接写在这里。</h2>
          <p>三略库主快照没有全部内政/低星战法，模拟快照也有别名与旧阵营。我们用补充表、覆盖率和待纠错提示把它们分开摆出来，而不是假装完整。你标出的每一条有误，都会出现在 <Link className="inline-link" to="/review">标记总览</Link>。</p>
        </div>
        <Link to="/data" className="ghost-btn">看覆盖与缺口</Link>
      </section>
    </>
  );
}
