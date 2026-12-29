import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../router';
import { useWiki } from '../store';

const NAV = [
  { to: '/generals', label: '武将', prefix: '/generals' },
  { to: '/tactics', label: '战法', prefix: '/tactics' },
  { to: '/equipment', label: '特技', prefix: '/equipment' },
  { to: '/advisors', label: '军师', prefix: '/advisors' },
  { to: '/teams', label: '阵容', prefix: '/teams' },
  { to: '/bingshu', label: '兵书', prefix: '/bingshu' },
  { to: '/mechanics', label: '机制', prefix: '/mechanics' },
  { to: '/data', label: '数据', prefix: '/data' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { path } = useRouter();
  const { data } = useWiki();
  const [q, setQ] = useState('');
  const [menu, setMenu] = useState(false);
  const { navigate } = useRouter();
  useEffect(() => { setMenu(false); }, [path]);
  const active = (p: string) => path === p || path.startsWith(p + '/');
  function submit(e: React.FormEvent) { e.preventDefault(); const s = q.trim(); if (s) navigate(`/search?q=${encodeURIComponent(s)}`); }
  return (
    <div className="site">
      <div className="topline">
        <span>非官方玩家研究工具</span><span className="topline-dot">◆</span>
        <span>资料快照 2026-12-02</span><span className="topline-dot">◆</span>
        <span>PK 通用 · 无剧本特殊加成</span>
      </div>
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="brand">
            <span className="brand-seal" aria-hidden="true">演</span>
            <span className="brand-copy"><strong>三战演武录</strong><small>资料库 · 沙盘</small></span>
          </Link>
          <nav className="main-nav" aria-label="主导航">
            {NAV.map((n) => <Link key={n.to} to={n.to} className={active(n.prefix) ? 'is-active' : ''}>{n.label}</Link>)}
          </nav>
          <form className="header-search" onSubmit={submit} role="search">
            <input aria-label="搜索全站" value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索…" />
            <button type="submit" aria-label="搜索">⌕</button>
          </form>
          <Link to="/results" className="header-duel">首轮战报</Link>
          <button className="menu-btn" aria-label="打开导航" onClick={() => setMenu(v => !v)}>{menu ? '×' : '☰'}</button>
        </div>
        {menu && <div className="mobile-nav">
          {NAV.map((n) => <Link key={n.to} to={n.to}>{n.label}</Link>)}
          <Link to="/simulator">模拟器</Link><Link to="/results">首轮战报</Link><Link to="/review">标记总览</Link>
        </div>}
      </header>
      <main className="main">{children}</main>
      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <span className="brand-seal small">演</span>
            <div><strong>三战演武录</strong><p>把资料写清楚，再把推演做得可复现。</p></div>
          </div>
          <div className="footer-cols">
            <div><h4>资料</h4><Link to="/generals">武将</Link><Link to="/tactics">战法</Link><Link to="/equipment">装备特技</Link><Link to="/teams">阵容</Link><Link to="/bingshu">兵书</Link><Link to="/bonds">缘分</Link></div>
            <div><h4>工具</h4><Link to="/simulator">沙盘模拟器</Link><Link to="/results">首轮战报</Link><Link to="/review">标记总览</Link><Link to="/data">数据质量</Link><Link to="/sources">来源与许可</Link></div>
            <div><h4>说明</h4><Link to="/mechanics">战斗机制</Link><span className="footer-note">非官方；非商业研究</span><span className="footer-note">看见错误？逐字段点「＋标」</span></div>
          </div>
        </div>
        <div className="footer-legal">
          {data?.meta?.licenseCaution || '非官方玩家研究工具。资料与模型来自公开社区，未见明确再发布许可证；请勿商用，权利人可要求移除。'}
        </div>
      </footer>
    </div>
  );
}
