---
name: san-sim-cua
description: "Windows DSH 专用：用内置 Computer Use 操作《三国志·战略版》官方 PC 客户端（S3Client.exe/EJOY2DX）的只读工作流：窗口探测、截图/视觉语义树、相对坐标点击、多层菜单导航、尚书台/武将名鉴/联盟战报搜索/详细战报采集与本地证据包。Use when on Windows and asked to operate the 三战 PC client, inspect game UI, verify missing wiki data, or collect battle reports."
---

# 三战演武录 · Windows DSH CUA 工作流

**当前只面向 Windows 11 x64 的 DSH + 官方 PC 客户端 S3Client.exe。** 这不是独立 exe；运行时全靠 DSH 内置的 `cua_run_code` / `cua` 对象。它不读内存、不注入、不抓包、不调用游戏内部接口。

> 开始前：**先调用 `skill("computer-use")` 轻量读取官方 CUA 规则并照做**；本页是叠加的游戏专用流程，不替代它。若 CUA 说 `sessionLocked`、UAC/授权被拒、权限不可用，停下并如实报告。

## 0. 先读这些（每一轮开始）

- `cua/action-policy.json` — 动作边界；**只读导航 + 可逆动作白名单（当前空）**。
- `cua/game-map.json` — 公开资料的未验证入口线索和已确认页面图；`knownHints` 不是事实，`pages`/`edges` 才是待积累的真机证据。
- `cua/targets.json` — 要优先核对的缺失项（87 将 / 132 战法 / 44 特技等）。
- `references/capabilities.md` — **真机验证过的能力/路径与效率优化（先看）**：尚书台统一查询三类、长文切换+拖拽、名鉴、联盟战报搜索、`askShangshutai` helper。
- `references/semantic-tree.md`, `references/extraction.md`, `references/evidence.md` — 元素、提取物、证据包格式。
- `cua/tasks/00_probe.md` 是入口；不要一上来点菜单。

## 1. 关于 S3Client 的已知事实（要复核，不当万能假设）

公开社区实测（`Xushengqwer/AutoFetch` 的 `docs/TECHNICAL_DEEP_DIVE.md`，2026-10）称官方 PC 端是 `S3Client.exe`，游戏引擎 EJOY2DX，窗口类名 `EJOY2DX`：
- 只有一个顶层窗口，内部没有 Win32 子控件；`S3Client.exe` 未链接 UIAutomationCore/oleacc，Windows UI Automation 读不到内部元素。
- 窗口不是全屏、可拉伸，不能写死像素坐标；用**相对坐标 + 每次重新截图**。
- 游戏若以管理员身份运行，普通权限的 DSH/helper 可能被 UIPI 拦。不要尝试绕过；请用户按 DSH 官方文档处理权限（或在同权限级别运行）。Windows CUA 不支持 WSL。

因此：**先用 `probeGame()` 查一次 `getAccessibilityTree()`**。如果 UIA 真的给出了内部节点，可以额外保存；如果只有窗口壳（预计如此），就改用**视觉语义树**（截图上的 label+kind+box）作为“界面元素”。不能把视觉树称作原生无障碍元素，也不能凭空声称 UIA 读到了东西。

## 2. 安全边界（硬规则）

- **只读导航**可直接做：打开菜单/页签、展开/收起、滚动、筛选、输入搜索关键词、打开战报/详情、返回。
- **可逆玩法动作必须先在 `cua/action-policy.json -> reversibleWhitelist` 中逐类获批**；没列入的不点。目前为空。
- **永远禁止**：充值/购买/兑换/花元宝等；招募抽卡；聊天/邮件/好友申请；同盟管理；发兵、出征、驻守、扫荡、打野、征兵、城建升级、委任、战斗结算；任何删除；输入密码/验证码/密钥。若误入要在点击前停下。
- 缺数据怎么办：**先截图、写下看到什么、停下问用户；不要为了拿到信息点可疑按钮。**
- 任何点击前：有当前截图；有带 `box` 的 observation；目标 label/kind 清楚且 `confidence >= .75`。一次只点一个。点后等 650–900ms，再看 after 截图。
- 不要连点、不要回放 uncertain input；`WINDOW_CHANGED` / `SCREENSHOT_REQUIRED` / `STALE_SNAPSHOT` 后先 fresh observation。`USER_ACTIVE` 就暂停让用户操作。
- 只用当前选的游戏窗口；不以脚本方式直接 `SendInput`/Win32 合成点击，不调用其他程序的界面。`cua.getApp` 的应用授权由用户决定；被拒绝就停。
- 截图会包含游戏昵称/联盟等；只写本地 `cua/evidence/`（.gitignore 忽略），不自动上传到站点。

## 3. 首轮：只读探测（00_probe）

先让用户确认游戏窗口已开。每轮先用 `cua.getCapabilities()` 看 `platform` 为 `windows`（本机实测；旧文档写 `win32`）与 `sessionLocked === false`。

**权限级别**：实测 `S3Client.exe` 的 manifest 要求管理员，进程为 High，而 DSH/helper 是 Medium，`getAccessibilityTree()` 会报 `PERMISSION_DENIED ... only screenshots are allowed`。此时只允许截图，UIA 与窗口级点击会被拦；请用户选择是否以管理员级别启动 DSH（或让两者同级），**不要绕过权限**。

用 `cua_run_code` 的一个程序：

```ts
const path = await import('node:path');
const { pathToFileURL } = await import('node:url');
const wf = await import(pathToFileURL(path.join(process.cwd(), 'cua/san_sim_cua.mjs')).href);
const run = await wf.createRun({ label: 'probe', purpose: '只读首次探测' });
try {
  const p = await wf.probeGame(cua, run);   // 首次 cua.getApp 会触发应用授权
  inspect('capabilities', p.capabilities);
  inspect('windows', p.windows);
  inspect('probe', p.screenshot, p.uia);
  inspect(p.image);                         // 你亲眼看截图
  // 看完后按 references/semantic-tree.md 写 elements（初探可以只有 []）
  await wf.recordObservation(run, {page:'entry-unknown', pageLabel:'待命名画面', screenshot:p.screenshot, elements:[], note:'初探，未点击'});
  inspect({runDir:run.dir, runId:run.runId, counts:await wf.runCounts(run)});
} catch (e) { inspect('PROBE_FAILED', String(e?.stack ?? e)); }
```

- 如果 `probeGame` 报找不到应用：先 `cua.listApps()` 与 `cua.findApps('S3Client')` 给用户看候选；不要错选别的应用。
- 如果找不到可操作窗口、或截图/授权失败：结束该 run，给出现场报告；别自己找另一个游戏进程。
- `p.uia.textLength` 很小（通常 <200）→ 视觉语义树为主。把 `a11y-*.txt` 留着作证据。
- 读完图后，在 `recordObservation` 的 `elements` 中写你能确定的可见入口。每项 `{label,kind,box,confidence}`，`box` 用 0–999 千分位 box；可用 `wf.pixelsToRelativeBox([px,py,pw,ph], shot.width, shot.height)`。
- 在 PTC 模式里，把官方指引里拿到的同一个 `cua` 对象传给 helper 即可（helper 不依赖全局变量）。

## 4. 导航循环（所有菜单任务共用）

从已保存的 run 继续：`const run = await wf.openRun('cua/evidence/<runId>');`。CUA 句柄不能从磁盘恢复：重新 `cua.getApp(...)`/`app.getWindow(windowId)`；窗口列表可能变了，以新 `getWindows()` 为准。

1. **看**：`const shot = await wf.captureScreen(run, win, 'label'); inspect(shot.image);`
2. **标**：`await wf.recordObservation(run, {page, pageLabel, screenshot:shot.screenshot, path:[...], elements:[…]})`
3. **点**：选中一个已看清且 confidence≥.75 的元素 → `const hit = await wf.clickElement(run, win, box, {waitMs:700}); inspect(hit.after);`（内部已截 before/after）
4. **验**：after 画面真的变了才 `await wf.recordEdge(run,{from,to,targetLabel,box,verified:true,screenshotBefore:hit.beforeShot.file,screenshotAfter:hit.afterShot.file,note:''})`；没变写 `verified:false`，不要重复同一个点。
5. **记**：把需要的内容写 `recordExtract(...)`（见下）。
6. **回退**：用画面上的「返回/关闭」；不要按 Esc 猜。要回一层时也记录边。

坐标：`boxCenter(box)` 得到 `[cx,cy]`，`clickNormalized(win,cx,cy)` 使用 `normalized:true`（2026-12-30 起 DSH CUA API；旧的 `relative:true` 会报 "Use normalized instead of relative for window coordinates"）。**窗口一定要每次重新截图后再点**；窗口尺寸改变后旧 box 全部失效。一次任务不超过 12 次点击；连续 3 次没有新信息就停下报告。

## 5. 四类目标（详细步骤在 cua/tasks/）

- `00_probe.md` — 只读首次探测。
- `10_shangshutai.md` — 尚书台：主城左侧好友入口 → 输入战法/武将/状态关键词 → 保存回答原文。来源是未验证攻略。
- `20_general_codex.md` — 武将名鉴：主城底部「武将」→「名鉴」→ 找 target → 拍属性/适性/战法。保存 `extracts/generals/`。
- `30_alliance_report_search.md` — 联盟战报搜索：战报右上角放大镜、按武将（最多 3）、兵种/胜负/范围筛选；保存搜索条件与列表证据。
- `40_battle_detail.md` — 详细战报：从结果点卡片/详细战报，保存双方阵容、结果、统计与逐回合原文到 `extracts/battle_reports/`。

公共规则：**只抄看到的内容，不从 wiki 填答案。** 页面没有的写 `null` 并记入 `unresolved`；与 wiki 不同写 `diffFromWiki`。截图保存每个关键页面；最终用 `finalizeRun(run,{summary,findings,openQuestions,next})` 写 `report.md`。

## 6. 证据包与回传

- 每次 run 在 `cua/evidence/<runId>/`。`manifest.json` 是索引；`observations.jsonl`、`navigation.edges.jsonl`、`extracts/`、`screenshots/` 是证据；`report.md` 是摘要。
- **默认只留本地，不自动上传**。用户要求回传时把整个 run 目录 zip（`Compress-Archive`）或列出路径。截图可能包含账号昵称/同盟信息：不要发到公共网站。
- 只有真机验证过的图边才整理进 `cua/game-map.json` 的 `pages`/`edges`（用相对坐标 box，没有像素绝对坐标）。可以只提交这个 JSON 和摘要；证据包由用户审阅。
- 提交前跑 `npm test`（会验证 helper 与 targets）与 `npm run typecheck` 不适用于此项也可；有 repo 改动按用户要求 commit/push（`git remote -v` 里 `github` 是 https://github.com/odysliu/san_sim）。

## 7. 结束时要给用户

1. `run.dir` 与 runCounts；2. 当前窗口 title、截图尺寸、候选列表、UIA 是否为空；3. 见了哪些画面/页面，verified 边有哪些；4. 提取了哪些原文/字段；5. 哪些看不清/unresolved；6. 下一屏最值得做什么。**没有验证过的路径不要写成地图事实。**

## 8. 校准主线（2026-12-30 起）

模拟校准不是继续挑缺失清单，而是按 **RGC-3** 跑：`docs/CALIBRATION_LOOP.md`（完整算法）→ `cua/tasks/50_calibration_loop.md`（Windows 执行清单）。流程：给定 3 将组合 → 联盟战报搜索取一份、按固定规则不可挑菜 → 读全所有输入与详细战报 → 模拟多份（N=2000，随机分布）→ 用 `calibration/evaluate.mjs` 的门禁比较 → 只改一个根因 → 同一份战报最多 3 轮。阈值在 `calibration/loop.config.json`。**当前先补输入适配（每将起始兵力、士气、装备/建筑分项、任意阵容映射）；不支持的字段不能静默丢。**
