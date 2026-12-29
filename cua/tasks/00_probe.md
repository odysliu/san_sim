# 任务 00 · 首次只读探测

**目标**：在 Windows 上找到官方 PC 客户端窗口，建立证据 run，抓下第一张截图与 UIA 探测结果；**不点击任何东西**。

## 准入

- 你在 Windows DSH、cwd 是本仓库根；已先调用 `skill("computer-use")` 读完官方规则。
- 用户已经在 Windows 上打开《三国志·战略版》官方 PC 客户端（`S3Client.exe`）。
- 读 `cua/action-policy.json` 与 `cua/game-map.json`。后者只是公开攻略的未验证提示。

## 步骤

1. 确认 `cua.getCapabilities()` 的 `platform` 是 `windows`（本机实测；旧文档写 `win32`）、`sessionLocked === false`。不是就停下报告。
2. 用 `cua.listApps()` / `cua.findApps("S3Client")` / `cua.findApps("三国志战略版")` 找候选；把候选的 id/displayName/identity 给用户看。`cua.getApp(...)` 会弹出应用授权：**先告诉用户要授权 S3Client，若拒绝即停止，不换路线。**
3. 在一个 `cua_run_code` 程序里运行（或等价地手动调 helper 的各函数）：

```ts
const path = await import('node:path');
const { pathToFileURL } = await import('node:url');
const wf = await import(pathToFileURL(path.join(process.cwd(), 'cua/san_sim_cua.mjs')).href);
const run = await wf.createRun({ label: 'probe', purpose: '只读首次探测' });
try {
  const p = await wf.probeGame(cua, run);
  inspect('capabilities', p.capabilities);
  inspect('windows', p.windows);
  inspect('probe', p.screenshot, p.uia);
  inspect(p.image);                // 让模型看当前画面
  await wf.recordObservation(run, {
    page: 'entry-unknown', pageLabel: '待命名画面', screenshot: p.screenshot,
    elements: [],                   // 你看完截图后按 references/semantic-tree.md 填
    note: '初探：尚未点击；下一步=命名当前画面与入口',
  });
  inspect({ runDir: run.dir, runId: run.runId, files: await wf.runCounts(run) });
} catch (e) {
  inspect('PROBE_FAILED', String(e?.stack ?? e));
}
```

4. 看 `inspect(p.image)`，把**当前画面**里已看清的文字/按钮/卡片写入一条 observation（可再用一次 `recordObservation`，或直接覆盖式追加），每个元素用 `box` = `[x,y,w,h]` 的 0–999 相对坐标（可直接 `pixelsToRelativeBox` 转）。不确定就留空/标低置信，不要猜。
5. 把 `p.uia.textLength` 与 UIA 树片段告知用户：若只有窗口壳（很可能），确认后续用视觉语义树；若居然有内部节点，保存其文本，但点击仍以最新截图为先。

## 完成

- `cua/evidence/<runId>/` 中有 `manifest.json`、`probe.json`、`screenshots/*.png`、`a11y-*.txt`、`observations.jsonl`。
- 给用户：run 目录、窗口标题/尺寸（**截图 width/height** 与 bounds）、候选应用、UIA 是否为空、当前画面命名与最多 5 个可见入口。
- 不向用户宣称已经知道菜单路径；只报告看图所见。
