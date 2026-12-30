import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fss from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as wf from '../cua/san_sim_cua.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('坐标 box 转千分位、中心点与边界校验', () => {
  assert.deepEqual(wf.pixelsToRelativeBox([80, 45, 160, 90], 800, 450), [100, 100, 200, 200]);
  assert.deepEqual(wf.boxCenter([100, 100, 200, 200]), [200, 200]);
  assert.throws(() => wf.validateRelativeBox([999, 999, 2, 1]));
  assert.throws(() => wf.validateRelativeBox([0, 0, 0, 10]));
});

test('createRun / probeGame / observations / edges / extracts / finalize 的完整证据包', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'sgs-cua-test-'));
  const fakeShot = path.join(tmp, 'fake-shot.png');
  await fs.writeFile(fakeShot, Buffer.from('fake png bytes — not a real image, only path/width/heights are read by this unit test'));
  const image = { path: fakeShot, width: 800, height: 450, attachmentId: 'img-1' };
  const appInfo = { id: 's3-app-id', displayName: '三国志·战略版', identity: 'C:\\Games\\S3Client.exe', isRunning: true };
  const winInfo = { windowId: 'win-1', title: '三国志·战略版', bounds: { x: 10, y: 20, width: 800, height: 450 }, isOnScreen: true };
  const calls = [];
  const fakeWin = {
    windowId: 'win-1',
    getScreenshot: async () => image,
    getAccessibilityTree: async () => 'root window only',
    click: async (target, opts) => { calls.push([target, opts]); return { dispatched: true }; },
  };
  const fakeApp = { getWindows: async () => [winInfo, { windowId: 'tiny', title: '', bounds: { x: 0, y: 0, width: 1, height: 1 } }], getWindow: async (id) => fakeWin };
  const cua = {
    getCapabilities: async () => ({ platform: 'win32', sessionLocked: false, methods: ['getScreenshot', 'click'], keyboard: ['app'] }),
    listApps: async () => [appInfo],
    findApps: async (q) => q.toLowerCase().includes('s3client') ? [appInfo] : [],
    getApp: async (sel) => { assert.equal(sel, appInfo.id); return fakeApp; },
  };
  const run = await wf.createRun({ root: tmp, label: 'probe-测试', purpose: 'unit test' });
  assert.ok(fss.existsSync(path.join(run.dir, 'manifest.json')));
  const p = await wf.probeGame(cua, run);
  assert.equal(p.appId, appInfo.id); assert.equal(p.windowId, 'win-1');
  assert.equal(p.screenshot.width, 800); assert.equal(p.uia.textLength, 'root window only'.length);
  assert.ok(fss.existsSync(path.join(run.dir, p.screenshot.file)));
  assert.ok(fss.existsSync(path.join(run.dir, 'probe.json')));
  assert.ok((await fs.readFile(path.join(run.dir, p.uia.file), 'utf8')).includes('root window'));

  const o = await wf.recordObservation(run, { page: 'city', pageLabel: '主城', screenshot: p.screenshot, path: ['entry','city'], elements: [
    { label: '武将', kind: 'tab', box: [100,100,200,200], confidence: .95, clickable: true },
    { label: '尚书台', kind: 'button', box: wf.pixelsToRelativeBox([5,5,20,10],800,450), confidence: .8 },
  ]});
  assert.equal(o.elements.length, 2); assert.equal(o.index, 1);
  await assert.rejects(() => wf.recordObservation(run, { page: 'x', elements: [{ label:'x', box:[0,0,1001,2] }] }));

  const edge = await wf.recordEdge(run, { from: 'city', to: 'shangshutai', action: 'click', targetLabel: '尚书台', box: [100,100,200,200], verified: true, screenshotBefore: p.screenshot.file, screenshotAfter: p.screenshot.file });
  assert.equal(edge.verified, true);
  const ext = await wf.recordExtract(run, 'tactic', { name: '不战蚀谋', rawText: '测试原文', source: '尚书台', confidence: 'high', unresolved: [] });
  assert.ok(fss.existsSync(ext.file)); assert.ok(wf.toPosix(path.relative(run.dir, ext.file)).startsWith('extracts/tactics/'));

  const hit = await wf.clickNormalized(fakeWin, 500, 500, { waitMs: 1 });
  assert.deepEqual(calls[0], [[500, 500], { normalized: true }]);
  assert.equal(hit.screenChanged, false);
  await assert.rejects(() => wf.clickNormalized(fakeWin, 1000, 500, { waitMs: 1 }));

  const report = await wf.finalizeRun(run, { summary: '测试摘要', findings: ['见到主城'], openQuestions: [], next: ['进入尚书台'] });
  assert.ok(fss.existsSync(report)); assert.ok((await fs.readFile(report, 'utf8')).includes('测试摘要'));
  assert.equal((await wf.openRun(run.dir)).manifest.status, 'complete');
  assert.deepEqual(await wf.runCounts(run), { observations: 1, edges: 1 });
  await fs.rm(tmp, { recursive: true, force: true });
});

test('项目技能、参考文档、策略、未验证地图和 targets 都已在仓库中', async () => {
  const skill = await fs.readFile(path.join(ROOT, '.agents/skills/san-sim-cua/SKILL.md'), 'utf8');
  assert.match(skill, /^---\r?\nname: san-sim-cua\r?\n/m);
  assert.ok(skill.includes('computer-use'));
  assert.ok(skill.includes('cua/action-policy.json'));
  assert.ok(skill.includes('cua/targets.json'));
  for (const f of ['semantic-tree.md', 'extraction.md', 'evidence.md']) assert.ok(fss.existsSync(path.join(ROOT, '.agents/skills/san-sim-cua/references', f)));
  const policy = JSON.parse(await fs.readFile(path.join(ROOT, 'cua/action-policy.json'), 'utf8'));
  assert.equal(policy.mode, 'readonly_plus_reversible_whitelist'); assert.deepEqual(policy.reversibleWhitelist, []);
  assert.ok(policy.explicitlyForbidden.some((x) => x.includes('充值')));
  const map = JSON.parse(await fs.readFile(path.join(ROOT, 'cua/game-map.json'), 'utf8'));
  assert.equal(map.status, 'partially-verified');
  assert.ok(map.knownHints.shangshutai && map.knownHints.general_codex && map.knownHints.alliance_report_search);
  for (const key of ['city', 'friends', 'shangshutai']) assert.equal(map.pages[key]?.verified, true, key);
  assert.ok(map.edges.length >= 3);
  for (const e of map.edges) {
    assert.equal(e.verified, true, `${e.from}->${e.to}`);
    assert.ok(map.pages[e.from] && map.pages[e.to], `${e.from}->${e.to}`);
    assert.equal(e.box.length, 4);
  }
  assert.ok(map.edges.some((e) => e.from === 'city' && e.to === 'friends' && e.targetLabel === '好友'));
  const targets = JSON.parse(await fs.readFile(path.join(ROOT, 'cua/targets.json'), 'utf8'));
  const wiki = JSON.parse(await fs.readFile(path.join(ROOT, 'public/data/wiki.json'), 'utf8'));
  assert.equal(targets.generalTargets.length, wiki.dataQuality.missingInSim.generals.length);
  assert.equal(targets.tacticTargets.length, wiki.dataQuality.missingInSim.tactics.length);
  assert.equal(targets.equipmentTargets.length, wiki.dataQuality.missingInSim.equipment.length);
  assert.ok(targets.priorities.length >= 5);
});

test('证据目录被 ignore，证据文件不会在 git 变更里意外出现（结构检查）', async () => {
  const gi = await fs.readFile(path.join(ROOT, '.gitignore'), 'utf8');
  assert.ok(gi.includes('cua/evidence/*')); assert.ok(gi.includes('!cua/evidence/.gitkeep'));
});

test('CUA 截图按真实字节格式命名：WebP 源即使没有扩展名也保存为 .webp', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'sgs-cua-image-test-'));
  try {
    const src = path.join(tmp, 'cua-object-without-extension');
    const bytes = Buffer.concat([Buffer.from('RIFF'), Buffer.from([1, 0, 0, 0]), Buffer.from('WEBP'), Buffer.from('fake')]);
    await fs.writeFile(src, bytes);
    const run = await wf.createRun({ root: tmp, label: 'image-format' });
    const meta = await wf.saveScreenshot(run, { path: src, width: 10, height: 10 }, 'probe');
    assert.match(meta.file, /\.webp$/);
    assert.equal(meta.width, 10); assert.equal(meta.height, 10);
    assert.deepEqual(await fs.readFile(path.join(run.dir, meta.file)), bytes);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test('askShangshutai：一次调用串起 点击输入 → typeText → 发送 → 保存问答前后截图', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'sgs-cua-ask-test-'));
  try {
    const src = path.join(tmp, 'cua-shot.webp');
    await fs.writeFile(src, Buffer.concat([Buffer.from('RIFF'), Buffer.from([1, 0, 0, 0]), Buffer.from('WEBP')]));
    const image = { path: src, width: 1722, height: 1002 };
    const calls = [];
    const fakeWin = {
      getScreenshot: async () => image,
      click: async (target, opts) => { calls.push({ type: 'click', target, opts }); return { dispatched: true }; },
      typeText: async (text) => { calls.push({ type: 'type', text }); return { dispatched: true }; },
    };
    const run = await wf.createRun({ root: tmp, label: 'ask' });
    const res = await wf.askShangshutai(run, fakeWin, '修身', { waitMs: 1, settleMs: 0 });
    assert.equal(res.query, '修身');
    assert.deepEqual(calls.map((c) => c.type), ['click', 'type', 'click']);
    assert.equal(calls[1].text, '修身');
    assert.deepEqual(calls[0].target, wf.boxCenter(wf.SHANGSHUTAI_LAYOUT_1722x1002.inputBox));
    assert.deepEqual(calls[2].target, wf.boxCenter(wf.SHANGSHUTAI_LAYOUT_1722x1002.sendBox));
    assert.ok(fss.existsSync(path.join(run.dir, res.typed.file)));
    assert.ok(fss.existsSync(path.join(run.dir, res.after.file)));
    await assert.rejects(
      () => wf.askShangshutai(run, { ...fakeWin, getScreenshot: async () => ({ ...image, width: 800, height: 450 }) }, 'x'),
      /1722x1002/,
    );
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test('holdToReveal：按下后等 holdMs，在松开前截图，并在 finally 抬起', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'sgs-cua-hold-test-'));
  try {
    const src = path.join(tmp, 'cua-shot.webp');
    await fs.writeFile(src, Buffer.concat([Buffer.from('RIFF'), Buffer.from([1, 0, 0, 0]), Buffer.from('WEBP')]));
    const image = { path: src, width: 1722, height: 1002 };
    const events = [];
    const fakeWin = {
      getScreenshot: async () => image,
      mouseMove: async (target) => { events.push(['move', target]); return { dispatched: true, hoverRoute: 'window-message' }; },
      toggleMouse: async (button, direction) => { events.push([direction]); return { dispatched: true }; },
    };
    const run = await wf.createRun({ root: tmp, label: 'hold' });
    const res = await wf.holdToReveal(run, fakeWin, [801, 381, 58, 50], { holdMs: 1, hoverMs: 0 });
    assert.deepEqual(events, [['move', [1429, 407]], ['down'], ['up']]);
    assert.match(res.screenshot.file, /hold-reveal-held\.webp$/);
    assert.ok(fss.existsSync(path.join(run.dir, res.screenshot.file)));
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test('captureLogSequence：连续滚到相同底屏即停，并按顺序写 manifest', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'sgs-cua-logseq-test-'));
  try {
    const a = path.join(tmp, 'frame-a.png');
    const b = path.join(tmp, 'frame-b.png');
    await fs.writeFile(a, Buffer.from('frame-a'));
    await fs.writeFile(b, Buffer.from('frame-b'));
    let scrolls = 0;
    const fakeWin = {
      getScreenshot: async () => ({ path: scrolls === 0 ? a : b, width: 1722, height: 1005 }),
      scroll: async () => { scrolls++; return { dispatched: true }; },
      click: async () => ({ dispatched: true }),
    };
    const run = await wf.createRun({ root: tmp, label: 'logseq' });
    const res = await wf.captureLogSequence(run, fakeWin, {
      label: 'truth-test-log', scrollCalls: 2, waitBetweenScrollsMs: 0, settleMs: 0, maxFrames: 10,
    });
    assert.equal(res.frames.length, 3);
    assert.equal(res.uniqueFrames, 2);
    assert.equal(res.stopReason, 'stable-screen');
    assert.equal(scrolls, 4);
    assert.ok(fss.existsSync(path.join(run.dir, res.manifestFile)));
    for (const f of res.frames) assert.ok(fss.existsSync(path.join(run.dir, f.file)));
    const manifest = JSON.parse(await fs.readFile(path.join(run.dir, res.manifestFile), 'utf8'));
    assert.deepEqual(manifest.frames.map((f) => f.index), [0, 1, 2]);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});
