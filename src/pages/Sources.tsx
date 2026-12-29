import React from 'react';
import { Link } from '../router';
import { useWikiData } from '../store';
import { PageHead, Badge } from '../components/ui';

export function SourcesPage() {
  const data = useWikiData();
  return <div className="page">
    <PageHead eyebrow="出处 · 许可 · 可复现" title="来源与许可" subtitle="这不是官方资料站。下面把来源、快照日期、拼接方式和许可风险都说清楚。" />
    <div className="source-grid">{data.sources.map((s:any)=><article key={s.id} className="source-card">
      <div className="source-top"><Badge tone={s.kind === '资料主源' ? 'red' : 'gray'}>{s.kind || '来源'}</Badge><span className="source-date">{s.snapshotDate}</span></div>
      <h2>{s.name}</h2><a href={s.url} target="_blank" rel="noreferrer" className="inline-link">{s.url} ↗</a>
      <p>{s.description}</p>
      {s.licenseNote && <p className="license-note">许可提醒：{s.licenseNote}</p>}
    </article>)}</div>
    <div className="two-col-detail">
      <section className="detail-section"><div className="detail-section-head"><h2>采集与整理工具</h2></div>
        <p>项目里保留了可重跑的采集脚本，不是手工复制粘贴的静态表：</p>
        <pre className="cmd-block">{`# 抓三略库公开页面（有缓存、限速、失败重试、manifest 哈希）
python3 scripts/collect_slgsim.py --out data/raw/slgsim-2026-12-02 --workers 4

# 合并三略库主快照 + sg-web 模拟快照，产出 wiki.json 与质量报告
node scripts/build-data.mjs

# 重跑首轮 5×10 场并写逐场战报
node scripts/simulate.mjs`}</pre>
        <p className="muted small">原始快照：<code>data/raw/slgsim-2026-12-02/</code> · 模拟快照：<code>data/sources/sg-web-2026-12-15/</code> · 只读派生：<code>public/data/wiki.json</code></p>
      </section>
      <section className="detail-section"><div className="detail-section-head"><h2>许可与使用</h2></div>
        <p><b>非官方。</b>《三国志·战略版》及其素材归权利人所有。本站是玩家研究工具，不提供官方结论、不销售数据、不代表发行商。</p>
        <p>三略库、sg-web、sgs-pei-jiang 等快照均未见可直接再发布的明确许可证；我们按公开可访问网页/公开仓库在非商业研究中引用并逐条署名。完整转载、商用或大规模再分发前请先取得原作者许可。</p>
        <p>如果权利人或作者要求处理内容，可通过首页说明中的所有者联系；移除或改为私密均可。</p>
        <p className="muted small">引用格式建议：三略库（sanzhan.slgsim.com）；bestcy/sg-web；easychiu/sgs-pei-jiang。</p>
      </section>
    </div>
    <div className="notice notice-gold"><strong>版本边界：</strong>资料主快照为 2026-12-02，模拟快照为 2026-12-15；由于游戏更新，旧快照可能落后于今天。以游戏内当前版本为准。若要更新：重跑采集 → 对比差异 → 用评论标记变化。</div>
  </div>;
}
