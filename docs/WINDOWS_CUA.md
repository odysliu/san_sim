# Windows DSH CUA 工作流（第二阶段入口）

> **2026-12-30：当前要做什么以根目录 [NEXT_TASKS.md](../NEXT_TASKS.md) 为准**（P0：先取双方入场各 30000 的同条件战报；低置信名单见 `cua/next-tasks.json`）。本文是路线与启动说明。

这是用户 2026-12-29 选的方案：**不交独立 exe，只做 Windows DSH 的 CUA 工作流**。它用 DSH 内置 Computer Use 在官方 PC 客户端里做只读探测与采集，产出本地证据包；等真机跑过再迭代菜单。

## 为什么不是 UIA 直接读

公开社区实测 [Xushengqwer/AutoFetch · TECHNICAL_DEEP_DIVE](https://github.com/Xushengqwer/AutoFetch/blob/main/docs/TECHNICAL_DEEP_DIVE.md)（2026-10）称：官方 PC 客户端 `S3Client.exe` 使用 EJOY2DX 引擎，窗口类 `EJOY2DX`，只有一个顶层窗口、内部 Win32 子控件树为 0，且未链接 `UIAutomationCore.dll`/`oleacc.dll`，所以 Windows UI Automation 读不到内部控件。**此结论必须在真机用 probe 复核**，不是我们已验证的事实。

因此路线是：
- 每次先用 `win.getAccessibilityTree()` 试一次并保存原树；如果是空壳，就转**视觉语义树**（截图上的文字、类型、0–999 相对 box、置信度、parent）。
- 截图与点击都走 DSH 的 `cua` 对象；不用 Win32 注入、不读内存、不抓包。
- 窗口非全屏、可伸缩：绝不写死像素坐标；每次重新截图、用相对坐标/框、在 box 上标置信度。

## 真机实测补充（2026-12-29，Windows 11 x64）

- `cua.getCapabilities().platform` 在本机返回 `windows`（旧文档写作 `win32`），`sessionLocked=false`，`keyboard=['window']`，`systemInput=true`，`appLevelAccessibility=false`；`getScreenshot()` 可用。
- `S3Client.exe` 的嵌入 manifest 含 `requestedExecutionLevel level="requireAdministrator"`：即使用户普通双击，进程也会以 **High (0x3000)** 运行；DSH 与 `dsh-cua-windows.exe` 是 **Medium (0x2000)**。此时 `win.getAccessibilityTree()` 返回空并报 `PERMISSION_DENIED: The window belongs to a process with higher privileges than the CUA helper; only screenshots are allowed`。只允许截图，UIA 与窗口级点击/键盘会被拦。**只能由用户决定让两者同级**（例如用户主动以管理员身份启动 DSH）；不要用 `useSystemInput` 等方式绕过。
- CUA `Image.path` 是不带扩展名的附件对象（内容是 WebP）；`saveScreenshot()` 已按字节魔数命名扩展名。
- 窗口 bounds 与截图尺寸不一致（实测 bounds 1945×1132 / 截图 1722×1002）；相对坐标/box 一律按截图尺寸换算。

## DSH 官方 CUA 要点（当前安装版 0.3.0-rc.4）

- Computer Use 支持 macOS 14+ 与 **Windows 11 x64**；**不支持 WSL**。
- Windows provider 使用 .NET helper + Windows UI Automation；用 DSH 的 `cua`/`cua_run_code` 对象。
- 官方建议 **PTC 模式**；`cua_run_code` 则直接用全局 `cua` 对象。两种方式使用同一对象 API。
- `cua.getApp` 会请求应用授权；`app.activate()` 会抢焦点，尽量先用窗口级截图/点击。`sessionLocked`、UAC、管理员权限/ UIPI 都不能绕过：停下并报告。
- Windows 下 `systemInput` 能力没开放；默认窗口级输入通常是可行路线，需真机确认。
- 官方文档：`docs/user/guide/computer-use.zh.md`、`docs/subsystems/computer-use.zh.md`（随 DSH 安装）。

## 仓库里的东西

| 文件 | 作用 |
|---|---|
| `.agents/skills/san-sim-cua/SKILL.md` | **项目 skill**，Windows DSH 启动新会话后会出现在 skill 目录里；描述里有 `san-sim-cua`。 |
| `cua/san_sim_cua.mjs` | 可 import 的 helper：run/证据包、截图复制、0–999 坐标、`probeGame`、`recordObservation`、`recordEdge`、`recordExtract`、`clickNormalized`、`finalizeRun`。 |
| `cua/action-policy.json` | 操作边界：只读导航可直接做；`reversibleWhitelist` 为空（可逆玩法要逐类获批）；禁用充值/抽卡/聊天/发兵等。 |
| `cua/game-map.json` | 公开攻略的**未验证**入口提示 + 待填 `pages/edges`。 |
| `cua/targets.json` | 当前 wiki 质量报告生成的 87 武将 / 132 战法 / 44 特技等缺失目标。 |
| `cua/tasks/00_probe.md` | 第一次只读探测 prompt 流程（不点击）。 |
| `cua/tasks/10_shangshutai.md` | 尚书台：说明原文。 |
| `cua/tasks/20_general_codex.md` | 武将名鉴：属性/适性/战法。 |
| `cua/tasks/30_alliance_report_search.md` | 联盟战报搜索。 |
| `cua/tasks/40_battle_detail.md` | 详细战报。 |
| `cua/evidence/` | run 输出目录；默认被 `.gitignore` 忽略，不回传服务器。 |
| `.agents/skills/.../references/` | 视觉语义树、提取物字段、证据包格式。 |

## Windows 上的启动步骤

```powershell
git clone https://github.com/odysliu/san_sim.git
cd san_sim
# 在这个目录开 Windows DSH 会话（Windows 11 x64；不是 WSL）
# 开启 DSH 的自动电脑操作；打开游戏 S3Client.exe，窗口别全屏
```

在 Windows DSH 里发送：

> 请先加载 `computer-use` 技能，再加载本项目 `san-sim-cua` 技能；读 `cua/tasks/00_probe.md`，做首次只读探测。游戏已经开了，窗口可拉伸。不要点击任何东西；先截图、试一次 UIA、建立 `cua/evidence` run，把 run 目录和看到的画面元素告诉我。需要应用授权就先问我。

第一次可能需要用户点 DSH 的应用授权（允许 S3Client）。**没有这一步就不动。**
`cua.getApp` 被拒绝、或游戏是管理员而 DSH 不是，都会失败；按 DSH 文档处理，不绕。

## 首次探测之后

把 Windows DSH 生成的 `cua/evidence/<runId>/`（`manifest.json`、`probe.json`、`observations.jsonl`、`screenshots/`）拿回来审阅。确认当前画面真实文字/布局后，再在 `cua/game-map.json` 的 `pages`/`edges` 写 verified 边——**不要从已知攻略提示直接抄进已确认地图**。

重新拉代码后，新会话的 skill 目录会包含 `san-sim-cua`；旧会话若没刷新，直接说“加载 san-sim-cua”或新开一个 session。若 skill 没有出现，检查 `.agents/skills/san-sim-cua/SKILL.md` 的 frontmatter 是否还在，并确认 cwd 是 repo 根。

## 还缺什么（真机才能迭代）

- 三个入口的当前 UI 路径：尚书台（公开攻略说 好友→尚书台）、武将名鉴（主城底部 武将 → 名鉴）、联盟战报搜索（同盟战报 → 右上角放大镜 → 武将名，最多 3，兵种/胜负/范围筛选）。
- 窗口截图实际尺寸、DPI、多个 window 时如何挑。
- 究竟有没有少量 UIA 节点；没有的话视觉语义树的实际识别质量。
- 每个任务的字段模板是否和当前界面一致（`references/extraction.md`）。
- 目前没有独立 OCR 管道：语义树是模型看截图写的；若要自动批量文字提取，真机确认后可再加 Windows OCR 模块。
