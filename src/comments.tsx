import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnnotationDialogState, AnnotationItem } from './types';
import { KIND_COLOR, KIND_HINT, KIND_LABEL, shortDate } from './lib';

const TOKEN_KEY = 'sgs.annotation.deleteTokens.v1';

function readTokens(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(TOKEN_KEY) || '{}'); } catch { return {}; }
}
function saveToken(id: number, token: string) {
  const m = readTokens(); m[String(id)] = token; localStorage.setItem(TOKEN_KEY, JSON.stringify(m));
}
function removeToken(id: number) {
  const m = readTokens(); delete m[String(id)]; localStorage.setItem(TOKEN_KEY, JSON.stringify(m));
}
export function commentKey(type: string, id: string, field: string) { return `${type}\u0001${id}\u0001${field}`; }

interface Ctx {
  counts: Record<string, number>;
  total: number;
  commentsError: string | null;
  refreshSummary: () => Promise<void>;
  openAnnotation: (d: AnnotationDialogState) => void;
  entityCount: (type: string, id: string) => number;
  fieldCount: (type: string, id: string, field: string) => number;
}
const CommentCtx = createContext<Ctx | null>(null);
export function useComments() {
  const c = useContext(CommentCtx); if (!c) throw new Error('CommentProvider missing'); return c;
}

export function CommentProvider({ children }: { children: React.ReactNode }) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<AnnotationDialogState | null>(null);

  const refreshSummary = useCallback(async () => {
    try {
      const r = await fetch('/api/comments/summary');
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      const c: Record<string, number> = {};
      for (const it of j.items || []) c[commentKey(it.entityType, it.entityId, it.field)] = it.count;
      setCounts(c); setTotal(j.total || 0); setCommentsError(null);
    } catch (e: any) {
      setCommentsError('评论服务暂不可用'); console.warn('comment summary failed', e);
    }
  }, []);
  useEffect(() => { refreshSummary(); }, [refreshSummary]);

  const entityCount = useCallback((type: string, id: string) => {
    let n = 0; const prefix = type + '\u0001' + id + '\u0001';
    for (const [k, v] of Object.entries(counts)) if (k.startsWith(prefix)) n += v;
    return n;
  }, [counts]);
  const fieldCount = useCallback((type: string, id: string, field: string) => counts[commentKey(type, id, field)] || 0, [counts]);

  return (
    <CommentCtx.Provider value={{ counts, total, commentsError, refreshSummary, entityCount, fieldCount,
      openAnnotation: setDialog } as any}>
      {children}
      {dialog && <AnnotationDialog d={dialog} onClose={() => setDialog(null)} onChanged={refreshSummary} />}
    </CommentCtx.Provider>
  );
}

export function FieldNote({
  entityType, entityId, field, label, snapshot, children, className, compact = false, title,
}: {
  entityType: string; entityId: string; field: string; label: string; snapshot?: string;
  children: React.ReactNode; className?: string; compact?: boolean; title?: string;
}) {
  const { openAnnotation, fieldCount } = useComments();
  const n = fieldCount(entityType, entityId, field);
  useEffect(() => {
    if (!field) return;
    const wanted = new URLSearchParams(window.location.search).get('field');
    if (wanted === field) openAnnotation({ entityType, entityId, field, fieldLabel: label, valueSnapshot: snapshot, entityTitle: title });
    // only when the deep-linked field first mounts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span className={`field-note ${compact ? 'is-compact' : ''} ${className || ''}`} data-field={field}>
      {children}
      <button
        type="button" className={`field-mark ${n ? 'has-marks' : ''}`}
        title={n ? `${label}：已有 ${n} 条标记，点击查看或补充` : `给「${label}」加标记 / 评论`}
        aria-label={`给${label}加标记或评论`}
        onClick={(e) => {
          e.preventDefault(); e.stopPropagation();
          openAnnotation({ entityType, entityId, field, fieldLabel: label, valueSnapshot: snapshot, entityTitle: title });
        }}
      >
        {n ? <>标 <b>{n}</b></> : <span aria-hidden="true">＋标</span>}
      </button>
    </span>
  );
}

export function DiscussionButton({
  entityType, entityId, entityTitle, label = '本条目的评论区',
}: { entityType: string; entityId: string; entityTitle?: string; label?: string }) {
  const { openAnnotation, entityCount } = useComments();
  const n = entityCount(entityType, entityId);
  return (
    <button type="button" className="discussion-button" onClick={() => openAnnotation({
      entityType, entityId, field: '', fieldLabel: label, entityTitle, valueSnapshot: '',
    })}>
      <span>留一条评论 / 补充来源</span>
      <span className="discussion-count">{n ? `${n} 条待看` : '尚无标记'}</span>
    </button>
  );
}

function AnnotationDialog({ d, onClose, onChanged }: { d: AnnotationDialogState; onClose: () => void; onChanged: () => Promise<void> }) {
  const [items, setItems] = useState<AnnotationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [kind, setKind] = useState('error');
  const [author, setAuthor] = useState<string>(() => { try { return localStorage.getItem('sgs.annotation.author') || ''; } catch { return ''; } });
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [tokens, setTokens] = useState<Record<string, string>>(readTokens);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  async function load() {
    setLoading(true); setErr(null);
    try {
      const p = new URLSearchParams({ entity_type: d.entityType, entity_id: d.entityId, field: d.field });
      const r = await fetch('/api/comments?' + p.toString());
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json(); setItems(j.items || []);
    } catch (e: any) { setErr('读取评论失败：' + (e?.message || e)); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); inputRef.current?.focus(); }, [d.entityType, d.entityId, d.field]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) { setErr('请写下你认为哪里不对、应改成什么，或要补的来源。'); return; }
    setSending(true); setErr(null);
    try {
      const r = await fetch('/api/comments', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityType: d.entityType, entityId: d.entityId, field: d.field, fieldLabel: d.fieldLabel,
          kind, author, body, valueSnapshot: d.valueSnapshot || '', website: '',
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      if (j.deleteToken) { saveToken(j.comment.id, j.deleteToken); setTokens(readTokens()); }
      try { localStorage.setItem('sgs.annotation.author', author); } catch {}
      setBody(''); setItems((old) => [j.comment, ...old]);
      await onChanged();
    } catch (e: any) { setErr(e?.message || '提交失败'); }
    finally { setSending(false); }
  }
  async function del(id: number) {
    const t = tokens[String(id)]; if (!t) return;
    if (!window.confirm('删除这条本人发布的标记？')) return;
    try {
      const r = await fetch(`/api/comments/${id}`, { method: 'DELETE', headers: { 'X-Delete-Token': t } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      removeToken(id); setTokens(readTokens()); setItems((old) => old.filter((x) => x.id !== id)); await onChanged();
    } catch (e: any) { setErr('删除失败：' + (e?.message || e)); }
  }

  const fieldLine = d.fieldLabel || '整条目';

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="字段标记与评论">
        <div className="modal-head">
          <div>
            <div className="eyebrow">字段标记 / 评论</div>
            <h2>{d.entityTitle || d.entityType} <span className="modal-sep">·</span> {fieldLine}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="关闭">×</button>
        </div>
        {d.valueSnapshot ? <blockquote className="snapshot">{d.valueSnapshot}</blockquote> : null}
        <div className="modal-body">
          <section className="comment-list">
            {loading && <p className="muted">正在读取标记…</p>}
            {!loading && items.length === 0 && !err && <p className="muted">这里还没有标记。发现资料有误，直接写下依据即可。</p>}
            {err && items.length === 0 && <p className="form-error">{err}</p>}
            {items.map((it) => (
              <article key={it.id} className="comment-item">
                <div className="comment-top">
                  <span className="kind-dot" style={{ background: KIND_COLOR[it.kind] || '#888' }} />
                  <span className="comment-kind">{KIND_LABEL[it.kind] || it.kind}</span>
                  <strong className="comment-author">{it.author}</strong>
                  <span className="muted comment-time">{shortDate(it.createdAt)}</span>
                </div>
                <p className="comment-text">{it.body}</p>
                {it.fieldLabel && it.field === '' && <span className="comment-scope">{it.fieldLabel}</span>}
                {tokens[String(it.id)] && <button className="text-btn danger" onClick={() => del(it.id)}>删除我的标记</button>}
              </article>
            ))}
          </section>
          <form className="comment-form" onSubmit={submit}>
            <label className="form-label">标记类型
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                {Object.keys(KIND_LABEL).map((k) => <option key={k} value={k}>{KIND_LABEL[k]} — {KIND_HINT[k]}</option>)}
              </select>
            </label>
            <div className="form-two">
              <label className="form-label">匿名昵称
                <input value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={24} placeholder="波特（可留空）" />
              </label>
              <div className="form-hint">公开可读·匿名写。浏览器只记昵称，不存账号。</div>
            </div>
            <label className="form-label">哪里不对 / 应补充什么
              <textarea ref={inputRef} value={body} onChange={(e) => setBody(e.target.value)} maxLength={800} rows={4}
                placeholder="例如：SP·曹操 50级统率应为 …，来源是 …（请附版本/链接）" />
            </label>
            <div className="form-actions">
              <span className="muted small">{body.length}/800</span>
              <button className="primary-btn" disabled={sending}>{sending ? '提交中…' : '提交标记'}</button>
            </div>
            {err && items.length > 0 && <p className="form-error">{err}</p>}
            <p className="fineprint">匿名评论按 IP 摘要限流，原文不展示。评论是待核对线索，不等于官方定论；请尽量附可验证来源。</p>
          </form>
        </div>
      </div>
    </div>
  );
}
