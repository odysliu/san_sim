import React, { useState } from 'react';
import { Link } from '../router';
import { cx, sealGlyph } from '../lib';

export function Badge({ children, tone = 'default', title }: { children: React.ReactNode; tone?: string; title?: string }) {
  return <span className={cx('badge', `badge-${tone}`)} title={title}>{children}</span>;
}
export function SimChip({ sim }: { sim: any }) {
  if (!sim) return <Badge tone="gray">无模拟数据</Badge>;
  return sim.supported ? <Badge tone="green">可推演</Badge> : <Badge tone="gray">仅查阅</Badge>;
}
export function ConfidenceChip({ confidence }: { confidence: any }) {
  if (!confidence) return null;
  return <Badge tone={confidence.level === 'low' ? 'gold' : 'gray'} title={confidence.reason}>{confidence.label}</Badge>;
}
export function Avatar({ name, src, size = 52 }: { name: string; src?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  const style = { width: size, height: size } as React.CSSProperties;
  if (src && !broken) return <img className="avatar" style={style} src={src} alt={`${name}头像`} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
  return <span className="avatar avatar-fallback" style={style} aria-hidden="true">{sealGlyph(name)}</span>;
}
export function SectionTitle({ eyebrow, title, desc, right }: { eyebrow?: string; title: string; desc?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="section-title">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h2>{title}</h2>
        {desc && <p className="section-desc">{desc}</p>}
      </div>
      {right && <div className="section-right">{right}</div>}
    </div>
  );
}
export function Breadcrumb({ items }: { items: Array<{ label: string; to?: string }> }) {
  return <nav className="breadcrumb" aria-label="面包屑">{items.map((it, i) => (
    <React.Fragment key={i}>{i > 0 && <span>›</span>}{it.to ? <Link to={it.to}>{it.label}</Link> : <span>{it.label}</span>}</React.Fragment>
  ))}</nav>;
}
export function PageHead({ eyebrow, title, subtitle, children }: { eyebrow?: string; title: React.ReactNode; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  return <header className="page-head"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{subtitle && <p className="page-sub">{subtitle}</p>}</div>{children}</header>;
}
export function Empty({ children }: { children?: React.ReactNode }) { return <div className="empty">{children || '没有找到。换个词试试？'}</div>; }
export function InlineLink({ to, children }: { to: string; children: React.ReactNode }) { return <Link to={to} className="inline-link">{children}<span aria-hidden>↗</span></Link>; }
export function Pill({ children }: { children: React.ReactNode }) { return <span className="pill">{children}</span>; }
export function FactionTag({ faction }: { faction?: string }) { return <Badge tone={`f-${faction || 'none'}`}>{faction || '未知'}</Badge>; }
export function StatLine({ k, v }: { k: string; v: React.ReactNode }) { return <div className="stat-line"><span>{k}</span><b>{v}</b></div>; }
