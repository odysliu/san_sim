import React, { useEffect, useMemo, useState } from 'react';
import { Link } from '../router';
import { useWikiData } from '../store';
import { Badge, PageHead, Empty } from '../components/ui';
import { KIND_COLOR, KIND_LABEL, entityPath, entityTypeLabel, shortDate } from '../lib';
import { AnnotationItem } from '../types';
import { useComments } from '../comments';

export function ReviewPage() {
  const data = useWikiData(); const { refreshSummary } = useComments();
  const [items, setItems] = useState<AnnotationItem[]>([]); const [loading, setLoading] = useState(true); const [err, setErr] = useState<string | null>(null);
  const [kind, setKind] = useState('全部'); const [q, setQ] = useState('');
  async function load() {
    setLoading(true); setErr(null);
    try { const r = await fetch('/api/comments/all'); if (!r.ok) throw new Error(`HTTP ${r.status}`); const j = await r.json(); setItems(j.items || []); }
    catch (e:any) { setErr(e?.message || '读取失败'); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  const filtered = useMemo(() => items.filter((it) => (kind === '全部' || it.kind === kind) && (!q.trim() || [it.entityId, it.fieldLabel, it.body, it.author, it.entityType].join(' ').toLowerCase().includes(q.trim().toLowerCase()))), [items, kind, q]);
  const counts: Record<string, number> = {}; for (const it of items) counts[it.kind] = (counts[it.kind] || 0) + 1;
  async function del(id: number) {
    const m = JSON.parse(localStorage.getItem('sgs.annotation.deleteTokens.v1') || '{}'); const token = m[String(id)]; if (!token) return;
    if (!window.confirm('删除这条本人发布的标记？')) return;
    const r = await fetch(`/api/comments/${id}`, { method: 'DELETE', headers: { 'X-Delete-Token': token } }); if (r.ok) { setItems(x => x.filter(y => y.id !== id)); await refreshSummary(); } else alert('删除失败：' + r.status);
  }
  return <div className="page">
    <PageHead eyebrow="审校 · 你标出的问题都在这里" title="标记总览" subtitle={<>所有匿名标记与评论都汇总在这里，按时间倒序。点条目回到字段所在页。<Link to="/data" className="inline-link">数据质量</Link>里另有系统性缺口。</>}>
      <button className="ghost-btn" onClick={load}>刷新</button>
    </PageHead>
    <div className="review-top">
      <div className="review-total"><span>总标记</span><b>{items.length}</b><small>{items.length ? '按最新在前' : '还没有人留标记'}</small></div>
      <div className="review-kind-chips">{['全部','error','missing','source','question'].map((k) => <button key={k} className={kind === k ? 'chip is-on' : 'chip'} onClick={() => setKind(k)}>{k === '全部' ? '全部' : KIND_LABEL[k]} {k === '全部' ? items.length : (counts[k] || 0)}</button>)}</div>
      <input className="search-input" value={q} onChange={e=>setQ(e.target.value)} placeholder="搜实体、字段、评论、昵称…" />
    </div>
    {loading && <div className="loading">正在读取评论…</div>}
    {err && <div className="notice notice-red">读取失败：{err}</div>}
    {!loading && !err && filtered.length === 0 && <Empty>{items.length ? '当前筛选下没有标记。' : '还没有标记。去任意武将/战法页，点字段旁的「＋标」写第一条。'}</Empty>}
    <div className="review-list">{filtered.map((it) => {
      const focus = it.field !== '' ? entityPath(it.entityType, it.entityId) + '?field=' + encodeURIComponent(it.field) : entityPath(it.entityType, it.entityId);
      const hasToken = (() => { try { return !!JSON.parse(localStorage.getItem('sgs.annotation.deleteTokens.v1') || '{}')[String(it.id)]; } catch { return false; } })();
      return <article className="review-item" key={it.id}>
        <div className="review-item-head">
          <span className="kind-chip" style={{ color: KIND_COLOR[it.kind] || '#555', borderColor: KIND_COLOR[it.kind] || '#aaa' }}>{KIND_LABEL[it.kind] || it.kind}</span>
          <Badge tone="gray">{entityTypeLabel(it.entityType)}</Badge>
          <Link to={focus} className="review-entity">{it.entityId}</Link>
          {it.fieldLabel && <span className="review-field">· {it.fieldLabel}</span>}
          <span className="review-meta">{it.author} · {shortDate(it.createdAt)}</span>
        </div>
        <p className="review-body">{it.body}</p>
        {it.valueSnapshot && <blockquote className="review-snapshot">{it.valueSnapshot}</blockquote>}
        <div className="review-foot"><Link to={focus} className="text-link">回到字段 →</Link>{hasToken && <button className="text-btn danger" onClick={() => del(it.id)}>删除我的标记</button>}</div>
      </article>;
    })}</div>
  </div>;
}
