#!/usr/bin/env node
/**
 * sgs.liulesi.cc — static site + SQLite annotation API + deterministic sandbox API.
 * Runs on 127.0.0.1 and is exposed through the existing Cloudflare tunnel.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { simulateRequest, initSim } from './sim-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.SANGOKU_PORT || 8794);
const HOST = process.env.SANGOKU_HOST || '127.0.0.1';
const DB_PATH = process.env.SANGOKU_DB || path.join(ROOT, 'data/comments.sqlite3');
const WIKI_PATH = path.join(ROOT, 'public/data/wiki.json');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  field TEXT NOT NULL DEFAULT '',
  field_label TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL,
  author TEXT NOT NULL,
  body TEXT NOT NULL,
  value_snapshot TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  ip_hash TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_comments_entity ON comments(entity_type, entity_id, field);
CREATE INDEX IF NOT EXISTS idx_comments_created ON comments(created_at);
`);
const stmt = {
  insert: db.prepare(`INSERT INTO comments(entity_type,entity_id,field,field_label,kind,author,body,value_snapshot,created_at,token_hash,ip_hash,user_agent) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`),
  byId: db.prepare(`SELECT * FROM comments WHERE id = ?`),
  forField: db.prepare(`SELECT * FROM comments WHERE entity_type = ? AND entity_id = ? AND field = ? ORDER BY id DESC LIMIT 500`),
  forEntity: db.prepare(`SELECT * FROM comments WHERE entity_type = ? AND entity_id = ? ORDER BY id DESC LIMIT 500`),
  all: db.prepare(`SELECT * FROM comments ORDER BY id DESC LIMIT 2000`),
  summary: db.prepare(`SELECT entity_type, entity_id, field, COUNT(*) AS count, MAX(created_at) AS last_at FROM comments GROUP BY entity_type, entity_id, field ORDER BY count DESC, last_at DESC`),
  count: db.prepare(`SELECT COUNT(*) AS n FROM comments`),
  delete: db.prepare(`DELETE FROM comments WHERE id = ?`),
};

const wiki = JSON.parse(fs.readFileSync(WIKI_PATH, 'utf8'));
try { initSim(wiki); } catch (e) { console.error('simulation init failed', e); }

const KIND = new Set(['error', 'missing', 'source', 'question']);
const MAX_BODY = { comment: 800, author: 24, field: 120, id: 200 };

function publicComment(row) {
  return { id: Number(row.id), entityType: row.entity_type, entityId: row.entity_id, field: row.field,
    fieldLabel: row.field_label, kind: row.kind, author: row.author, body: row.body,
    valueSnapshot: row.value_snapshot, createdAt: row.created_at };
}

function send(res, status, body, extra = {}) {
  const b = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra });
  res.end(b);
}
function json(res, status, obj, extra = {}) { send(res, status, JSON.stringify(obj), extra); }
function clean(s, max) { return String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max); }
function ipOf(req) {
  const raw = String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for']?.split(',')[0] || req.socket.remoteAddress || '');
  return crypto.createHash('sha256').update(raw + '|sgs-v1').digest('hex');
}
const windows = new Map();
function allowed(ipHash, bucket, max, windowMs) {
  const k = bucket + ':' + ipHash; const now = Date.now(); const arr = (windows.get(k) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { windows.set(k, arr); return false; }
  arr.push(now); windows.set(k, arr); if (windows.size > 5000) for (const [kk, vv] of windows) if (!vv.some((t) => now - t < 86400000)) windows.delete(kk);
  return true;
}
function readJson(req, limit = 30000) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', (c) => { n += c.length; if (n > limit) { reject(Object.assign(new Error('请求体过大'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(Object.assign(new Error('JSON 格式不对'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

async function api(req, res, url) {
  if (url.pathname === '/api/health' && req.method === 'GET') {
    return json(res, 200, { ok: true, time: new Date().toISOString(), comments: db.prepare('SELECT COUNT(*) AS n FROM comments').get().n, staticReady: fs.existsSync(path.join(DIST, 'index.html')) });
  }
  if (url.pathname === '/api/comments/summary' && req.method === 'GET') {
    const rows = stmt.summary.all(); const total = Number(db.prepare('SELECT COUNT(*) AS n FROM comments').get().n);
    return json(res, 200, { total, items: rows.map((r) => ({ entityType: r.entity_type, entityId: r.entity_id, field: r.field, count: Number(r.count), lastAt: r.last_at })) });
  }
  if (url.pathname === '/api/comments/all' && req.method === 'GET') {
    return json(res, 200, { items: stmt.all.all().map(publicComment) });
  }
  if (url.pathname === '/api/comments/export.csv' && req.method === 'GET') {
    const rows = stmt.all.all().map(publicComment); const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const csv = '\uFEFF' + ['id,entityType,entityId,field,fieldLabel,kind,author,body,valueSnapshot,createdAt'].join(',') + '\n' + rows.map((r) => [r.id, r.entityType, r.entityId, r.field, r.fieldLabel, r.kind, r.author, r.body, r.valueSnapshot, r.createdAt].map(esc).join(',')).join('\n');
    return send(res, 200, csv, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="sangoku-sim-marks.csv"', 'Cache-Control': 'no-store' });
  }
  if (url.pathname === '/api/comments' && req.method === 'GET') {
    const et = String(url.searchParams.get('entity_type') || ''), eid = String(url.searchParams.get('entity_id') || '');
    if (!et || !eid) return json(res, 400, { error: '缺少 entity_type / entity_id' });
    let rows;
    if (url.searchParams.has('field')) rows = stmt.forField.all(et, eid, url.searchParams.get('field') || '');
    else rows = stmt.forEntity.all(et, eid);
    return json(res, 200, { items: rows.map(publicComment) });
  }
  if (url.pathname === '/api/comments' && req.method === 'POST') {
    let b; try { b = await readJson(req); } catch (e) { return json(res, e.status || 400, { error: e.message }); }
    if (b.website) return json(res, 400, { error: '不接受此提交' });
    const entityType = clean(b.entityType, 30), entityId = clean(b.entityId, MAX_BODY.id), field = clean(b.field, MAX_BODY.field);
    const fieldLabel = clean(b.fieldLabel, 140), kind = String(b.kind || 'error');
    const author = clean(b.author || '', MAX_BODY.author) || '无名氏';
    const body = clean(b.body, MAX_BODY.comment); const snapshot = clean(b.valueSnapshot || '', 700);
    if (!/^[a-z_]{2,20}$/.test(entityType) || !entityId) return json(res, 400, { error: '实体标识不合法' });
    if (!KIND.has(kind)) return json(res, 400, { error: '标记类型不合法' });
    if (body.length < 2) return json(res, 400, { error: '请至少写两个字，说明具体哪里不对或应补什么。' });
    const iph = ipOf(req);
    if (!allowed(iph, 'comment-min', 30, 60000) || !allowed(iph, 'comment-day', 400, 86400000)) return json(res, 429, { error: '标记太密了，稍等一分钟再来。' }, { 'Retry-After': '60' });
    const token = crypto.randomBytes(24).toString('hex'); const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const now = new Date().toISOString(); const ua = clean(req.headers['user-agent'] || '', 240);
    const r = stmt.insert.run(entityType, entityId, field, fieldLabel, kind, author, body, snapshot, now, tokenHash, iph, ua);
    const row = stmt.byId.get(Number(r.lastInsertRowid));
    return json(res, 201, { comment: publicComment(row), deleteToken: token });
  }
  const del = url.pathname.match(/^\/api\/comments\/(\d+)$/);
  if (del && req.method === 'DELETE') {
    const id = Number(del[1]); const row = stmt.byId.get(id); if (!row) return json(res, 404, { error: '标记不存在' });
    const token = String(req.headers['x-delete-token'] || '');
    if (!token || crypto.createHash('sha256').update(token).digest('hex') !== row.token_hash) return json(res, 403, { error: '只有发布者能删除这条标记' });
    stmt.delete.run(id); res.writeHead(204, { 'Cache-Control': 'no-store' }); return res.end();
  }
  if (url.pathname === '/api/simulate' && req.method === 'POST') {
    let b; try { b = await readJson(req, 20000); } catch (e) { return json(res, e.status || 400, { error: e.message }); }
    const iph = ipOf(req);
    if (!allowed(iph, 'sim-min', 40, 60000)) return json(res, 429, { error: '推演太频繁，稍后再试。' }, { 'Retry-After': '60' });
    try {
      const out = simulateRequest(wiki, { a: b.a, b: b.b, count: b.count, seedStart: b.seedStart, includeLogs: b.includeLogs !== false });
      return json(res, 200, out);
    } catch (e) { return json(res, 400, { error: String(e?.message || e) }); }
  }
  return json(res, 404, { error: '未找到该 API' });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.map': 'application/json' };
const gzipCache = new Map();
function resolveStatic(pathname) {
  let p; try { p = decodeURIComponent(pathname); } catch { p = pathname; }
  const rel = p.replace(/^\/+/, ''); const full = path.resolve(DIST, rel);
  if (!full.startsWith(DIST + path.sep) && full !== DIST) return null;
  return full;
}
function serveStatic(req, res, url) {
  let f = resolveStatic(url.pathname);
  if (!f) { res.writeHead(400); return res.end('bad path'); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) {
    if (req.method === 'GET' && !path.extname(url.pathname) && !url.pathname.startsWith('/data/') && !url.pathname.startsWith('/git/')) f = path.join(DIST, 'index.html');
    else { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404'); }
  }
  const stat = fs.statSync(f); const ext = path.extname(f).toLowerCase(); const base = path.basename(f);
  const isHashed = /^\/assets\/.+[-_][A-Za-z0-9_-]{6,}\./.test(url.pathname);
  const cache = isHashed ? 'public, max-age=31536000, immutable' : (base === 'index.html' ? 'no-cache' : 'public, max-age=300');
  const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag, 'Cache-Control': cache }); return res.end(); }
  let body = fs.readFileSync(f); const canGzip = /\b(gzip)\b/.test(String(req.headers['accept-encoding'] || '')) && /^(text|application\/json|application\/javascript|image\/svg)/.test(MIME[ext] || '');
  const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': cache, 'ETag': etag, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };
  if (canGzip) {
    const key = f + ':' + stat.mtimeMs; let gz = gzipCache.get(key);
    if (!gz) { gz = zlib.gzipSync(body, { level: 6 }); gzipCache.set(key, gz); if (gzipCache.size > 120) for (const k of gzipCache.keys()) { gzipCache.delete(k); break; } }
    headers['Content-Encoding'] = 'gzip'; headers['Vary'] = 'Accept-Encoding'; body = gz;
  }
  res.writeHead(200, headers); if (req.method === 'HEAD') return res.end(); res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end('Method Not Allowed'); }
    return serveStatic(req, res, url);
  } catch (e) {
    console.error('request error', req.method, req.url, e);
    if (!res.headersSent) json(res, 500, { error: '服务器内部错误' }); else res.end();
  }
});
server.listen(PORT, HOST, () => console.log(`[sangoku-sim] listening http://${HOST}:${PORT} static=${DIST} db=${DB_PATH}`));
process.on('SIGTERM', () => { server.close(() => { try { db.close(); } catch {} process.exit(0); }); });
