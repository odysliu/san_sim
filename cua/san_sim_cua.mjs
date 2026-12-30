/**
 * 三战演武录 — Windows DSH CUA workflow helper.
 *
 * Import from a cua_run_code program (Node runtime):
 *   const wf = await import(pathToFileURL(path.join(process.cwd(), 'cua/san_sim_cua.mjs')).href);
 *   const run = await wf.createRun({label:'probe'});
 *   const p = await wf.probeGame(cua, run);
 *   inspect(p.image);
 *
 * This file contains pure helpers (fs / JSON / coordinate normalisation) and thin
 * adapters around the official CUA object. It never imports or calls Win32 hooks,
 * memory reads, packet capture or the game process.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

export const SCHEMA_VERSION = 1;

export function nowIso() { return new Date().toISOString(); }
export function sleep(ms) { return new Promise((r) => setTimeout(r, Math.max(0, ms | 0))); }

/** Safe cross-platform (Windows) file segment. Never empty. */
export function cleanSegment(s, fallback = 'run') {
  const x = String(s ?? '').replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').replace(/\s+/g, '-').replace(/^\.+|[. ]+$/g, '');
  return x.slice(0, 60) || fallback;
}
export function stampForPath(d = new Date()) {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z').replace('T', '-');
}
export function resolveWorkspace(root) { return path.resolve(root || process.cwd()); }
export function evidenceRoot(root) { return path.join(resolveWorkspace(root), 'cua', 'evidence'); }
export function toPosix(p) { return String(p).replace(/\\/g, '/'); }
export function sha256Text(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }

/** Detect the real image format. CUA screenshot handles may have no extension. */
export function imageExtensionFromBuffer(buf, fallbackPath = '') {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || []);
  if (b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return '.webp';
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return '.jpg';
  if (b.length >= 6 && /^GIF8[79]a$/.test(b.toString('ascii', 0, 6))) return '.gif';
  const ext = path.extname(String(fallbackPath || '')).toLowerCase();
  return ['.png', '.webp', '.jpg', '.jpeg', '.gif'].includes(ext) ? ext : '.png';
}

export async function writeJson(p, obj) {
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, JSON.stringify(obj, null, 2) + '\n', 'utf8');
}
export async function appendJsonl(p, obj) {
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.appendFile(p, JSON.stringify(obj) + '\n', 'utf8');
}
export async function readJson(p) { return JSON.parse(await fs.readFile(p, 'utf8')); }

/**
 * Create an evidence run directory. The manifest is the single index; screenshots /
 * observations / extracts live beside it and use paths relative to this directory.
 */
export async function createRun({ label = 'run', root, purpose = '' } = {}) {
  const base = evidenceRoot(root);
  const ws = resolveWorkspace(root);
  await fs.mkdir(base, { recursive: true });
  const baseId = `${stampForPath()}-${cleanSegment(label, 'run')}`;
  let runId = baseId, dir = path.join(base, runId), i = 1;
  while (await fs.stat(dir).then(() => true).catch(() => false)) { runId = `${baseId}-${++i}`; dir = path.join(base, runId); }
  await fs.mkdir(path.join(dir, 'screenshots'), { recursive: true });
  for (const k of ['generals', 'tactics', 'equipment', 'battle_reports', 'notes']) await fs.mkdir(path.join(dir, 'extracts', k), { recursive: true });
  const manifest = {
    schemaVersion: SCHEMA_VERSION, runId, label, purpose, createdAt: nowIso(), status: 'open',
    workspace: toPosix(ws), platform: process.platform, evidenceRoot: toPosix(dir),
    files: [], game: null,
  };
  await writeJson(path.join(dir, 'manifest.json'), manifest);
  return { runId, dir, manifest };
}

export async function reloadManifest(run) { run.manifest = await readJson(path.join(run.dir, 'manifest.json')); return run.manifest; }
export async function openRun(dir) {
  const full = path.resolve(dir); const manifest = await readJson(path.join(full, 'manifest.json'));
  return { runId: manifest.runId, dir: full, manifest };
}
export async function updateManifest(run, patch) {
  const m = await reloadManifest(run); Object.assign(m, patch); await writeJson(path.join(run.dir, 'manifest.json'), m); return m;
}
export async function addManifestFile(run, rel) {
  const m = await reloadManifest(run); const p = toPosix(rel); if (!m.files.includes(p)) m.files.push(p);
  await writeJson(path.join(run.dir, 'manifest.json'), m);
}

/** Convert a screenshot-pixel rectangle [x,y,w,h] to 0..999 basis points. */
export function pixelsToRelativeBox(box, imageWidth, imageHeight) {
  if (!Array.isArray(box) || box.length !== 4 || !(imageWidth > 0) || !(imageHeight > 0)) throw new Error('invalid pixel box/image size');
  const x = Math.max(0, Math.min(999, Math.round(box[0] / imageWidth * 1000)));
  const y = Math.max(0, Math.min(999, Math.round(box[1] / imageHeight * 1000)));
  const w = Math.max(1, Math.min(1000 - x, Math.round(box[2] / imageWidth * 1000)));
  const h = Math.max(1, Math.min(1000 - y, Math.round(box[3] / imageHeight * 1000)));
  return [x, y, w, h];
}
export function validateRelativeBox(box) {
  if (!Array.isArray(box) || box.length !== 4) throw new Error('box must be [x,y,w,h]');
  const [x, y, w, h] = box.map(Number);
  if (![x, y, w, h].every(Number.isInteger)) throw new Error('box coordinates must be integers 0..999');
  if (x < 0 || y < 0 || w < 1 || h < 1 || x + w > 1000 || y + h > 1000) throw new Error(`box out of bounds: ${JSON.stringify(box)}`);
  return [x, y, w, h];
}
/** Center of a validated basis-point box; suitable for win.click(center,{normalized:true}). */
export function boxCenter(box) { const [x, y, w, h] = validateRelativeBox(box); return [Math.round(x + w / 2), Math.round(y + h / 2)]; }

function validateElement(e) {
  if (!e || typeof e !== 'object') throw new Error('element must be object');
  const label = String(e.label ?? '').trim(); if (!label) throw new Error('element.label required');
  const kind = String(e.kind ?? 'unknown').trim() || 'unknown';
  const box = validateRelativeBox(e.box);
  const confidence = e.confidence == null ? null : Number(e.confidence);
  if (confidence != null && (!(confidence >= 0 && confidence <= 1))) throw new Error('element.confidence must be 0..1 or null');
  const out = { id: e.id ? String(e.id) : undefined, label, kind, box, confidence, note: e.note ? String(e.note) : undefined };
  if (e.parent) out.parent = String(e.parent);
  if (Object.prototype.hasOwnProperty.call(e, 'clickable')) out.clickable = Boolean(e.clickable);
  return out;
}

/** Append one visual semantic observation to observations.jsonl. */
export async function recordObservation(run, obs) {
  if (!obs || typeof obs !== 'object') throw new Error('observation required');
  const page = String(obs.page || 'unknown'); const pageLabel = String(obs.pageLabel || '');
  const elements = (obs.elements || []).map((e, i) => ({ id: e.id || `e${i + 1}`, ...validateElement(e) }));
  if (!Array.isArray(obs.elements)) throw new Error('elements should be an array (may be empty)');
  const existing = await fs.readFile(path.join(run.dir, 'observations.jsonl'), 'utf8').catch(() => '');
  const index = existing ? existing.trim().split('\n').filter(Boolean).length + 1 : 1;
  const rec = {
    schemaVersion: SCHEMA_VERSION, index, at: nowIso(), page, pageLabel,
    screenshot: obs.screenshot || null, note: obs.note || '', elements,
    path: Array.isArray(obs.path) ? obs.path.map(String) : [], source: obs.source || 'vision', uiaTree: obs.uiaTree || null,
  };
  await appendJsonl(path.join(run.dir, 'observations.jsonl'), rec);
  await addManifestFile(run, 'observations.jsonl');
  return rec;
}

/** Append a verified page transition. Coordinates are basis points. */
export async function recordEdge(run, edge) {
  const rec = {
    schemaVersion: SCHEMA_VERSION, at: nowIso(),
    from: String(edge.from || 'unknown'), to: String(edge.to || 'unknown'),
    action: String(edge.action || 'click'), targetLabel: String(edge.targetLabel || ''),
    box: edge.box ? validateRelativeBox(edge.box) : null,
    screenshotBefore: edge.screenshotBefore || null, screenshotAfter: edge.screenshotAfter || null,
    verified: Boolean(edge.verified), note: edge.note || '',
  };
  if (rec.verified && rec.to === 'unknown') throw new Error('verified edge needs a destination page key');
  await appendJsonl(path.join(run.dir, 'navigation.edges.jsonl'), rec);
  await addManifestFile(run, 'navigation.edges.jsonl');
  return rec;
}

const EXTRACT_DIRS = { general: 'generals', tactic: 'tactics', equipment: 'equipment', battle_report: 'battle_reports', note: 'notes' };
/** Save one structured extraction. `kind` is general|tactic|equipment|battle_report|note. */
export async function recordExtract(run, kind, record) {
  const sub = EXTRACT_DIRS[kind]; if (!sub) throw new Error('unknown extract kind: ' + kind);
  if (!record || typeof record !== 'object') throw new Error('record required');
  const name = record.name || record.title || record.id || `extract-${stampForPath()}`;
  const file = path.join(run.dir, 'extracts', sub, cleanSegment(name, kind) + '.json');
  const out = { schemaVersion: SCHEMA_VERSION, kind, recordedAt: nowIso(), ...record };
  await writeJson(file, out);
  await addManifestFile(run, path.relative(run.dir, file));
  return { file, record: out };
}

function candidateText(x) { return [x?.id, x?.displayName, x?.name, x?.identity, x?.appId, x?.exePath].filter(Boolean).join(' '); }
/** Find S3Client/三国志/战略版-ish apps via listing + discovery. Does NOT request consent. */
export async function discoverGameCandidates(cua) {
  const out = []; const seen = new Set();
  const add = (x) => { const k = String(x?.id ?? x?.identity ?? candidateText(x)); if (!k || seen.has(k)) return; seen.add(k); out.push(x); };
  for (const x of await cua.listApps()) if (/s3client|三国志|战略版|三国·战略版/i.test(candidateText(x))) add(x);
  for (const q of ['S3Client', '三国志战略版', '三国志·战略版']) {
    try { for (const x of await cua.findApps(q)) if (/s3client|三国志|战略版/i.test(candidateText(x))) add(x); } catch { /* discovery is best-effort */ }
  }
  return out.sort((a, b) => Number(Boolean(b.isRunning)) - Number(Boolean(a.isRunning)));
}

/** Copy a CuaProgramImage into a run directory. Returns relative path + metadata. */
export async function saveScreenshot(run, image, label = 'screen') {
  if (!image?.path) throw new Error('screenshot has no path');
  const buf = await fs.readFile(image.path);
  const filename = `${stampForPath()}-${cleanSegment(label, 'shot')}${imageExtensionFromBuffer(buf, image.path)}`;
  const dest = path.join(run.dir, 'screenshots', filename);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.writeFile(dest, buf);
  const meta = { file: toPosix(path.relative(run.dir, dest)), width: Number(image.width), height: Number(image.height), sha256: crypto.createHash('sha256').update(buf).digest('hex') };
  await addManifestFile(run, meta.file);
  return meta;
}

/** Best-guess window selection from app.getWindows() (largest non-zero area). */
export function pickGameWindow(windows, requestedWindowId = null) {
  if (!Array.isArray(windows) || !windows.length) throw new Error('no windows returned');
  if (requestedWindowId) { const w = windows.find((x) => x.windowId === requestedWindowId); if (w) return w; throw new Error('windowId not found'); }
  const area = (w) => { const b = w.bounds || {}; return Math.max(0, Number(b.width)) * Math.max(0, Number(b.height)); };
  return [...windows].sort((a, b) => area(b) - area(a))[0];
}

/**
 * First probe: find app, request consent via cua.getApp, choose window, screenshot,
 * attempt UIA read (expected empty for EJOY2DX), persist evidence. No clicks.
 * Returns original CUA handles too so the caller can inspect(image) and reuse win.
 */
export async function probeGame(cua, run, { appId = null, windowId = null, label = 'probe' } = {}) {
  const capabilities = await cua.getCapabilities();
  const candidates = await discoverGameCandidates(cua);
  const chosen = appId ? candidates.find((x) => String(x.id) === String(appId)) || { id: appId } : candidates[0];
  if (!chosen) throw new Error('未发现 S3Client/三国志战略版 候选应用；请先启动游戏，或请用户确认应用授权。');
  const app = await cua.getApp(chosen.id ?? appId);
  const windows = await app.getWindows();
  const winInfo = pickGameWindow(windows, windowId);
  const win = await app.getWindow(winInfo.windowId);
  const image = await win.getScreenshot();
  const shot = await saveScreenshot(run, image, label);
  let a11y = ''; let a11yError = null;
  try { a11y = await win.getAccessibilityTree({ details: true, maxElements: 1000, maxDepth: 24 }); } catch (e) { a11yError = String(e?.message || e); }
  const a11yFile = `a11y-${stampForPath()}.txt`;
  await fs.writeFile(path.join(run.dir, a11yFile), a11y || '', 'utf8');
  await addManifestFile(run, a11yFile);
  const probe = {
    schemaVersion: SCHEMA_VERSION, at: nowIso(), capabilities,
    candidates: candidates.map((x) => ({ id: x.id, displayName: x.displayName, identity: x.identity, isRunning: x.isRunning })),
    appId: chosen.id ?? appId, windowId: winInfo.windowId, windows,
    window: winInfo, screenshot: shot,
    uia: { textLength: (a11y || '').length, error: a11yError, file: a11yFile,
      warning: (a11y || '').trim().length < 200 ? 'UIA 树很小或为空；EJOY2DX 很可能不暴露内部元素，视觉语义树为主。' : null },
  };
  await writeJson(path.join(run.dir, 'probe.json'), probe); await addManifestFile(run, 'probe.json');
  await updateManifest(run, { game: { appId: probe.appId, windowId: probe.windowId, title: winInfo.title || '', bounds: winInfo.bounds || null,
    screenshot: shot, windowCount: windows.length }, status: 'probed', capabilities });
  return { ...probe, app, win, image };
}

/**
 * Capture a new screenshot and persist it. Resize invalidates screenshot-local
 * coordinates; always call this (or win.getScreenshot()) after a resize.
 */
export async function captureScreen(run, win, label = 'screen') {
  const image = await win.getScreenshot();
  const screenshot = await saveScreenshot(run, image, label);
  return { image, screenshot };
}

/**
 * Capture a long battle-log pane in ONE pass.
 *
 * The 详细战报 log scrolls continuously across round tabs and ends with a
 * fixed bottom screen (two identical captures in a row).  This helper saves
 * overlapping frames until two consecutive images are identical and writes
 * an ordered capture manifest, so OCR can stitch without per-round clicks or
 * hand-maintained filenames.
 *
 * The caller must open 详细战报, choose 详细/简略, and position the log at the
 * first line to capture.  Use `beforeClicks` for read-only navigation (for
 * example the 准备/回合一 tab); each click is [xPixels, yPixels] or
 * {point:[x,y], waitMs}.  Coordinates are pixels in the current screenshot.
 */
export async function captureLogSequence(run, win, {
  label = 'battle-log',
  beforeClicks = [],
  scrollCalls = 3,
  scrollPoint = [900, 820],
  waitBetweenScrollsMs = 100,
  settleMs = 300,
  maxFrames = 160,
  stableFramesToStop = 1,
  scrollDeltaLines = -10,
} = {}) {
  let width = 0, height = 0;
  for (const c of beforeClicks) {
    const point = Array.isArray(c) ? c : c.point;
    if (!Array.isArray(point) || point.length !== 2) throw new Error('beforeClicks entries need [x,y] pixels');
    await win.click([Math.round(point[0]), Math.round(point[1])], { useSystemInput: true });
    await sleep(c.waitMs ?? 900);
  }
  const frames = [];
  let prevSha = '';
  let same = 0;
  let stopReason = 'max-frames';
  for (let i = 0; i < maxFrames; i++) {
    const shot = await captureScreen(run, win, `${label}-${String(i).padStart(3, '0')}`);
    const { file, width: w, height: h, sha256 } = shot.screenshot;
    width = w; height = h;
    frames.push({ index: i, file, sha256, at: nowIso() });
    same = sha256 === prevSha ? same + 1 : 0;
    prevSha = sha256;
    if (same >= stableFramesToStop) { stopReason = 'stable-screen'; break; }
    for (let k = 0; k < scrollCalls; k++) {
      await win.scroll({ x: scrollPoint[0], y: scrollPoint[1], deltaLinesX: 0, deltaLinesY: scrollDeltaLines });
      await sleep(waitBetweenScrollsMs);
    }
    await sleep(settleMs);
  }
  const manifest = {
    schemaVersion: SCHEMA_VERSION, label, capturedAt: nowIso(), window: { width, height },
    options: { scrollCalls, scrollPoint, scrollDeltaLines, waitBetweenScrollsMs, settleMs, maxFrames, stableFramesToStop },
    frames, uniqueFrames: new Set(frames.map((f) => f.sha256)).size, stopReason,
  };
  const manifestFile = `${label}-capture.json`;
  await writeJson(path.join(run.dir, manifestFile), manifest);
  await addManifestFile(run, manifestFile);
  return { ...manifest, manifestFile };
}

/** Click a basis-point point (rounded ints). Caller must have a fresh screenshot. */
export async function clickNormalized(win, x, y, { waitMs = 650, ...opts } = {}) {
  const xi = Math.round(Number(x)), yi = Math.round(Number(y));
  if (!Number.isInteger(xi) || !Number.isInteger(yi) || xi < 0 || yi < 0 || xi > 999 || yi > 999) throw new Error('relative point must be integer 0..999');
  const before = await win.getScreenshot();
  // CUA 2026-12 起把千分位坐标选项改名为 normalized；relative 会报错。
  const result = await win.click([xi, yi], { normalized: true, ...opts });
  await sleep(waitMs);
  const after = await win.getScreenshot();
  const beforeSha = crypto.createHash('sha256').update(await fs.readFile(before.path)).digest('hex');
  const afterSha = crypto.createHash('sha256').update(await fs.readFile(after.path)).digest('hex');
  return { result, relativePoint: [xi, yi], before, after,
    beforeSha, afterSha, screenChanged: beforeSha !== afterSha };
}

/** Convenience: click the center of a validated basis-point element box. */
export async function clickElement(run, win, box, opts = {}) {
  const p = boxCenter(box); const out = await clickNormalized(win, p[0], p[1], opts);
  if (run) { out.beforeShot = await saveScreenshot(run, out.before, 'before-click'); out.afterShot = await saveScreenshot(run, out.after, 'after-click'); }
  return out;
}

/** Relative (0..999) boxes of the verified full-screen 尚书台 layout at screenshot size 1722x1002. */
export const SHANGSHUTAI_LAYOUT_1722x1002 = Object.freeze({
  width: 1722, height: 1002,
  inputBox: [113, 841, 581, 70],
  sendBox: [755, 840, 116, 70],
});

/**
 * One high-level 尚书台 query on an already-open full-screen 尚书台 window:
 * click input -> typeText -> save typed screenshot -> click 发送 -> wait -> save answer screenshot.
 * It returns the screenshots for the agent to inspect; it does NOT transcribe or claim the answer is correct.
 * Default boxes are for a 1722x1002 screenshot; pass inputBox/sendBox explicitly if the window was resized.
 */
export async function askShangshutai(run, win, query, { inputBox, sendBox, waitMs = 1700, settleMs = 500, label = 'shangshutai' } = {}) {
  const pre = await captureScreen(run, win, `${label}-before`);
  if (!inputBox || !sendBox) {
    if (pre.screenshot.width !== SHANGSHUTAI_LAYOUT_1722x1002.width || pre.screenshot.height !== SHANGSHUTAI_LAYOUT_1722x1002.height) {
      throw new Error('askShangshutai defaults are for 1722x1002 screenshots; re-take observation and pass inputBox/sendBox after a resize');
    }
    ({ inputBox, sendBox } = SHANGSHUTAI_LAYOUT_1722x1002);
  }
  await clickElement(run, win, inputBox, { waitMs: 220 });
  await win.typeText(String(query));
  await sleep(250);
  const typed = await captureScreen(run, win, `${label}-typed`);
  const sent = await clickElement(run, win, sendBox, { waitMs });
  if (settleMs > 0) await sleep(settleMs);
  const after = await captureScreen(run, win, `${label}-after`);
  return { query, before: pre.screenshot, typed: typed.screenshot, after: after.screenshot,
    images: { before: pre.image, typed: typed.image, after: after.image }, result: sent.result, screenChanged: sent.screenChanged };
}

/**
 * Reveal clipped long 尚书台 effect text. win.scroll / app.activate can fail with FOREGROUND_REQUIRED
 * in the background; a window-directed drag on the text area works. Coordinates are screenshot pixels
 * from the screenshot just captured by this helper.
 */
export async function dragToReveal(run, win, from, to, { label = 'drag-reveal', settleMs = 350 } = {}) {
  const before = await captureScreen(run, win, `${label}-before`);
  const result = await win.drag(from, to);
  await sleep(settleMs);
  const after = await captureScreen(run, win, `${label}-after`);
  return { result, before: before.screenshot, after: after.screenshot };
}

/**
 * Long-press a visual element (e.g. an equipment trait tag) and screenshot WHILE the button is
 * still held. The game closes these tooltips on release, so a normal click or a click({holdMs})
 * followed by a screenshot misses them. The button is always released in finally.
 * `box` is a validated 0..999 relative box from the current screenshot/observation.
 */
export async function holdToReveal(run, win, box, { holdMs = 1300, hoverMs = 100, label = 'hold-reveal' } = {}) {
  const before = await captureScreen(run, win, `${label}-before`);
  const center = boxCenter(box);
  const pixel = [Math.round(center[0] / 1000 * before.screenshot.width), Math.round(center[1] / 1000 * before.screenshot.height)];
  await win.mouseMove(pixel); // absolute screenshot pixels
  if (hoverMs > 0) await sleep(hoverMs);
  let down = false;
  try {
    await win.toggleMouse('left', 'down');
    down = true;
    await sleep(holdMs);
    const image = await win.getScreenshot();
    const screenshot = await saveScreenshot(run, image, `${label}-held`);
    return { box, point: center, pixel, holdMs, screenshot, image };
  } finally {
    if (down) await win.toggleMouse('left', 'up');
  }
}

/** Write report.md and mark the run complete. */
export async function finalizeRun(run, { summary = '', findings = [], openQuestions = [], next = [] } = {}) {
  const m = await reloadManifest(run);
  let obs = await fs.readFile(path.join(run.dir, 'observations.jsonl'), 'utf8').catch(() => '');
  let edges = await fs.readFile(path.join(run.dir, 'navigation.edges.jsonl'), 'utf8').catch(() => '');
  const lines = [`# CUA evidence run ${run.runId}`, '', `- created: ${m.createdAt}`, `- platform: ${m.platform}`,
    `- status: complete`, `- game: ${m.game ? JSON.stringify(m.game) : 'not probed'}`, '', '## Summary', '', summary || '（未填写摘要）', '',
    '## Findings', ...(findings.length ? findings.map((x) => `- ${x}`) : ['- 无']), '',
    '## Open questions', ...(openQuestions.length ? openQuestions.map((x) => `- ${x}`) : ['- 无']), '',
    '## Next', ...(next.length ? next.map((x) => `- ${x}`) : ['- 无']), '',
    `## Files`, '', `- manifest.json`, `- probe.json`, `- observations.jsonl (${obs.trim().split('\n').filter(Boolean).length})`,
    `- navigation.edges.jsonl (${edges.trim().split('\n').filter(Boolean).length})`, '- screenshots/', '- extracts/', ''];
  await fs.writeFile(path.join(run.dir, 'report.md'), lines.join('\n'), 'utf8');
  await addManifestFile(run, 'report.md');
  await updateManifest(run, { status: 'complete', completedAt: nowIso() });
  return path.join(run.dir, 'report.md');
}

/** List observation summary counts (for the agent to report). */
export async function runCounts(run) {
  const readLines = async (f) => (await fs.readFile(path.join(run.dir, f), 'utf8').catch(() => '')).trim().split('\n').filter(Boolean).length;
  return { observations: await readLines('observations.jsonl'), edges: await readLines('navigation.edges.jsonl') };
}
