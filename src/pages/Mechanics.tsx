import React from 'react';
import { Link } from '../router';
import { useWikiData } from '../store';
import { PageHead, Badge } from '../components/ui';
import { MarkdownLite } from '../components/MarkdownLite';

const PRIMARY_LABELS: Record<string, string> = {
  stat: '属性增减', amp: '增伤', mitig: '减伤', heal: '治疗', dot: '持续伤害', rateup: '发动率提升',
  block: '抵御', chaos: '混乱', lifesteal: '倒戈/攻心', silence: '计穷', critUp: '会心/奇谋提升', disarm: '缴械',
  stun: '震慑', dispel: '净化驱散', healblock: '禁疗', counter: '反击', taunt: '嘲讽', redirect: '分担/转移',
  preDmgHook: '伤害前拦截', first: '先手/先攻', extra: '额外伤害', insight: '洞察', stack: '叠层', immune: '免疫',
  stealStat: '偷取属性', splash: '群攻溅射', chargeup: '突击发动率', dodge: '规避', pierce: '破阵穿透',
  surehit: '必中', regen: '休整/回复', settle: '结算/引爆', disableOneSkill: '威慑封战法', stackCounter: '计数叠层',
};

export function MechanicsPage() {
  const data = useWikiData(); const m = data.dataQuality.coverage; const meta: any = (data as any).mechanicsMeta || { primitives: [] };
  return <div className="page mechanics-page">
    <PageHead eyebrow="模型 · 机制 · 边界" title={<>它怎么算，<span className="red-brush">又没算什么。</span></>} subtitle="战斗引擎来自 sgs-pei-jiang 的社区拆解（经 sg-web 适配），不是官方服务器。这里把实际口径和已知缺口摊开。" />
    <div className="coverage-callout">
      <div><span>可推演 / 资料库</span><b>{m.simGenerals}/{data.meta.counts.generals}</b><small>武将 {m.percent.generals}%</small></div>
      <div><span>可推演 / 资料库</span><b>{m.simTactics}/{data.meta.counts.tactics}</b><small>战法 {m.percent.tactics}%</small></div>
      <div><span>引擎已解析 / 资料库</span><b>{m.simEquipment}/{data.meta.counts.equipment}</b><small>装备特技 {m.percent.equipment}%</small></div>
      <div><span>可推演阵容模板</span><b>{data.meta.counts.simLineupsRunnable}/{data.meta.counts.simLineups}</b><small>来自 136 套 sg-web 模板</small></div>
    </div>
    <section className="detail-section primer">
      <h2>本轮标准基线的实际算法</h2>
      <div className="formula-cards">
        <div><span>核心兵刃 / 谋略伤害</span><code>max(4.76·√兵力 + 1.44·(攻−防), 0.9·√兵力) × 战法系数 × 克制 × 士气 × 增减伤</code></div>
        <div><span>士气（模型固定 100）</span><code>0.30 + 0.007 × min(士气, 100) = 1.00</code></div>
        <div><span>满城建 / 同阵营</span><code>武智统速 +20；同阵营三人 ×1.10；混编不触发</code></div>
        <div><span>兵种营 Lv10</span><code>弓 +10全属性；枪 +2.5%增伤；盾 −2.5%减伤；骑无直接战斗加成</code></div>
      </div>
      <p className="muted small">这里是引擎代码注释/实现的主入口摘要；完整社区公式文档（2026-06-29）见下方，二者口径若有差异以引擎实际代码为准。伤害还有随机浮动、防御减伤、暴击/穿透、属性缩放等细项。</p>
    </section>
    <section className="detail-section">
      <h2>已建模的效果原语 <small>{meta.primitives.length} 种，按战法效果出现次数</small></h2>
      <div className="primitive-cloud">{meta.primitives.map((p: any) => <span key={p.k} className="primitive-pill" title={`原语键：${p.k}`}><b>{PRIMARY_LABELS[p.k] || p.k}</b><i>{p.n}</i></span>)}</div>
      <p className="muted small">原语计数来自 {meta.engineTacticsParsed || 386} 条解析战法。它覆盖控制、增伤减伤、治疗、护盾、规避、属性偷取、伤害转移、分摊、叠加、计数触发、延迟爆发、条件判定等；单条战法是否真的按原文对齐，仍要看各战法页的「可推演」和评论。</p>
    </section>
    <section className="detail-section">
      <h2>外显规则 vs 模型</h2>
      <div className="rule-grid">
        <div><h3>战法类型</h3><p>主动、突击、指挥、被动、阵法、兵种与内政均可在资料库查到；模型按类型走不同发动与结算时点，内政与部分新战法未接入。</p></div>
        <div><h3>控制与状态</h3><p>计穷、缴械、震慑、混乱、虚弱、禁疗、洞察、规避、抵御、护盾、连击、破阵、看破、倒戈、攻心、分摊等由原语结算。控制免疫、驱散与不可驱散/不可净化有单独判定。</p></div>
        <div><h3>同队联动</h3><p>战法可读队友属性、阵营、兵种、主将身份、兵力/伤害事件与堆叠；缘分、兵书、兵种营 Lv10 附赠战法会进入同一场战斗。</p></div>
        <div><h3>建筑与士气</h3><p>模型内固定：城建+20、同阵营+10%、兵营 Lv10、士气100。无 98、无城防守军、无天气、无剧本（治军、推演、军师技等）。</p></div>
      </div>
    </section>
    <div className="notice notice-gold"><strong>不要把「可推演」当作「已验证」。</strong> 许多效果是社区按战报实测反推，存在近似、旧数值、缺失与语义错位。发现任何一条，去 <Link to="/data">数据质量</Link> 看缺口，或在对应条目上直接点「＋标」。</div>
    <section className="detail-section">
      <h2>社区公式文档（原文）</h2>
      <p className="muted small">来自 sg-web 的 formulaDoc，整理日期 2026-06-29。保留是为了让公式与出处可查，不覆盖上面的引擎口径提醒。</p>
      <MarkdownLite text={data.formulaDoc} />
    </section>
  </div>;
}
