import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = 19100 + (process.pid % 500);
const base = `http://127.0.0.1:${port}`;
let proc, tmp, dbPath;

async function waitHealth() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(base + '/api/health'); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('server did not start');
}
before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sgs-comments-test-'));
  dbPath = path.join(tmp, 'comments.sqlite3');
  proc = spawn(process.execPath, ['server/index.mjs'], { cwd: ROOT, env: { ...process.env, SANGOKU_PORT: String(port), SANGOKU_DB: dbPath }, stdio: ['ignore', 'ignore', 'pipe'] });
  let err = ''; proc.stderr.on('data', (d) => { err += d; });
  await waitHealth();
});
after(async () => {
  if (proc) { proc.kill('SIGTERM'); await new Promise((r) => { const t = setTimeout(r, 2000); proc.once('exit', () => { clearTimeout(t); r(); }); }); }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
});

async function post(body, headers = {}) {
  const r = await fetch(base + '/api/comments', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}

test('匿名标记：新增、按字段读取、汇总、删除鉴权、删除', async () => {
  const payload = { entityType: 'general', entityId: 'sp-曹操', field: 'stat.统率', fieldLabel: '统率（初始 / 成长 / 50级）', kind: 'error', author: '测试员', body: '端到端测试：这里应改为 231.30 并附来源。', valueSnapshot: '统率：初始 99，成长 2.7，50级 231.3' };
  const c = await post(payload);
  assert.equal(c.status, 201, JSON.stringify(c.json));
  assert.ok(c.json.comment.id > 0); assert.ok(c.json.deleteToken.length >= 32);
  assert.equal(c.json.comment.field, 'stat.统率'); assert.equal(c.json.comment.kind, 'error');
  const id = c.json.comment.id, token = c.json.deleteToken;
  const q = new URLSearchParams({ entity_type: 'general', entity_id: 'sp-曹操', field: 'stat.统率' });
  const list = await (await fetch(base + '/api/comments?' + q)).json();
  assert.equal(list.items.length, 1); assert.equal(list.items[0].body, payload.body);
  const sum = await (await fetch(base + '/api/comments/summary')).json();
  assert.equal(sum.total, 1); assert.equal(sum.items[0].count, 1); assert.equal(sum.items[0].field, 'stat.统率');
  const bad = await fetch(base + `/api/comments/${id}`, { method: 'DELETE', headers: { 'X-Delete-Token': 'wrong' } });
  assert.equal(bad.status, 403);
  const ok = await fetch(base + `/api/comments/${id}`, { method: 'DELETE', headers: { 'X-Delete-Token': token } });
  assert.equal(ok.status, 204);
  assert.equal((await (await fetch(base + '/api/comments/summary')).json()).total, 0);
});

test('空内容/非法类型被拒绝，恶意 HTML 只作纯文本保存', async () => {
  const bad = await post({ entityType: 'general', entityId: 'sp-曹操', field: 'stat.统率', kind: 'error', author: 'x', body: '' });
  assert.equal(bad.status, 400);
  const bad2 = await post({ entityType: 'general', entityId: 'sp-曹操', field: 'x', kind: 'not-a-kind', author: 'x', body: '有内容' });
  assert.equal(bad2.status, 400);
  const xss = await post({ entityType: 'general', entityId: 'sp-曹操', field: 'stat.统率', kind: 'question', author: '<b>甲</b>', body: '<script>alert(1)</script> 文本' });
  assert.equal(xss.status, 201);
  assert.equal(xss.json.comment.author, '<b>甲</b>');
  assert.equal(xss.json.comment.body, '<script>alert(1)</script> 文本');
  const del = await fetch(base + `/api/comments/${xss.json.comment.id}`, { method: 'DELETE', headers: { 'X-Delete-Token': xss.json.deleteToken } });
  assert.equal(del.status, 204);
});

test('错误路由/不规范实体类型返回 4xx 而不是 500', async () => {
  const r = await fetch(base + '/api/comments?entity_type=general&entity_id=x');
  assert.equal(r.status, 200); // empty list, not an error
  const b = await post({ entityType: '../bad', entityId: 'x', kind: 'error', body: 'aaaa' });
  assert.equal(b.status, 400);
});
