import React from 'react';
import { Link, useRouter } from './router';
import { useWiki } from './store';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { GeneralsPage, GeneralDetail } from './pages/Generals';
import { TacticsPage, TacticDetail } from './pages/Tactics';
import { EquipmentPage, EquipmentDetail, AdvisorsPage, AdvisorDetail } from './pages/Equipment';
import { TeamsPage, TeamDetail } from './pages/Teams';
import { BingshuPage, BingshuDetail, BondsPage, BondDetail } from './pages/Reference';
import { MechanicsPage } from './pages/Mechanics';
import { DataQualityPage } from './pages/DataQuality';
import { SourcesPage } from './pages/Sources';
import { ReviewPage } from './pages/Review';
import { SearchPage } from './pages/Search';
import { SimulatorPage } from './pages/Simulator';
import { ResultsPage } from './pages/Results';
import { BattlePage } from './pages/Battle';

function RouterView() {
  const { path } = useRouter();
  const seg = path.split('/').filter(Boolean);
  const [a, b] = seg;
  if (!a) return <Home />;
  if (a === 'results') return <ResultsPage matchupId={b} />;
  if (a === 'generals') return b ? <GeneralDetail id={b} /> : <GeneralsPage />;
  if (a === 'tactics') return b ? <TacticDetail id={b} /> : <TacticsPage />;
  if (a === 'equipment') return b ? <EquipmentDetail id={b} /> : <EquipmentPage />;
  if (a === 'advisors') return b ? <AdvisorDetail id={b} /> : <AdvisorsPage />;
  if (a === 'teams') return b ? <TeamDetail id={b} /> : <TeamsPage />;
  if (a === 'bingshu') return b ? <BingshuDetail id={b} /> : <BingshuPage />;
  if (a === 'bonds') return b ? <BondDetail id={b} /> : <BondsPage />;
  if (a === 'mechanics') return <MechanicsPage />;
  if (a === 'data') return <DataQualityPage />;
  if (a === 'sources') return <SourcesPage />;
  if (a === 'review') return <ReviewPage />;
  if (a === 'search') return <SearchPage />;
  if (a === 'simulator') return <SimulatorPage />;
  if (a === 'battle') return <BattlePage battleId={seg.slice(1).join('/')} />;
  return <div className="page"><div className="eyebrow">404</div><h1>此路不通。</h1><p className="page-sub">地址可能写错，或这条资料还没有收进库。</p><Link to="/" className="primary-btn">回首页</Link></div>;
}

export function App() {
  const { loading, error, reload } = useWiki();
  if (loading) return <div className="boot"><span className="brand-seal">演</span><p>正在展开卷宗…</p></div>;
  if (error) return <div className="boot"><h1>卷宗没打开</h1><p className="muted">读取资料失败：{error}</p><button className="primary-btn" onClick={reload}>重试</button></div>;
  return <Layout><RouterView /></Layout>;
}
