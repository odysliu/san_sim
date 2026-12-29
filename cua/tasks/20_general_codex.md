# 任务 20 · 武将名鉴：属性/兵种适性/战法

**只读目标**：从主界面进入「武将 → 名鉴」，找一个 `cua/targets.json -> generalTargets` 里的目标武将，保存名鉴显示的字段与原文。

## 线索（未验证）

`cua/game-map.json -> knownHints.general_codex`：公开攻略说沙盘主界面底部「武将」→ 页面左下角「名鉴」；名鉴可按阵营/品质/统御/兵种适应筛选、右上搜索；点卡片可看六维、成长、兵种适性、自带/传承战法。**先看截图找字，找不到就报告，不能盲点。**

## 流程

1. 续上次 run 或新建 `createRun({label:'general-codex'})`。
2. 逐层点击（每次：截图 → 记录 observation → 点相对坐标中心 → 看 after → 写 verified 边）。
3. 进入名鉴后命名页 `general_codex`，拍一张当前列表图并记录可见 top-level 入口。
4. 选中一个目标：优先 `cua/targets.json` 的 5 星 target（例如 `SP·公孙瓒`、`SP·潘凤`），或用户指定名。使用可见搜索框输入准确全名（例如 `SP·公孙瓒`，注意间隔点）。搜索后确认结果确为该武将，不确认就停止点击。
5. 打开武将详情。将画面/滚动页上的以下内容分别记录：姓名、阵营、星级、统御、赛季（若有）、等级/初始/成长/50级六维（页面能看到的都记，勿推测）、兵种适性（骑盾弓枪器械）、自带战法名/类型/发动率/效果原文、传承战法、缘分、任何「兵书/加点」区。看不清写 `null` 并备注。
6. 每张关键截图都 `saveScreenshot` 并在 `recordExtract(run,"general",{name,fields,source:"武将名鉴", screenshots:[…], rawText:[…], observedAt, confidence})` 保存；字段名建议用 `references/extraction.md` 的中文 key。
7. 返回列表/主界面（用可见返回），记录回退边。可换第二个目标，但一次只做一个。

## 完成

- `extracts/generals/<name>.json` 有 `name`、`fields`、`screenshot(s)`、`source`、`confidence`、`unresolved`。
- 任何与 wiki 现有值不同的地方在 `diffFromWiki` 里写明，不直接改 wiki。例：`{field:"season", wiki:"S1", observed:"PK"}`。
- 未看清、页面不提供、被遮挡的字段必须入 `unresolved`。不要从 wiki 抄答案填空。
