# 任务 30 · 联盟战报搜索：按武将找战报

**只读目标**：进联盟/同盟战报 → 打开搜索 → 按武将筛出结果；保存搜索条件与结果列表证据；不点击任何会发兵/参战/消耗的按钮。

## 线索（未验证）

`cua/game-map.json -> knownHints.alliance_report_search`：同盟战报右上角放大镜 → 输入武将名（最多 3 名）→ 可选「部队兵种」「战斗胜负」「战报范围（己方/敌方）」→ 搜索。公开更新说明（2025-07-31/08-09）有这些字段，不代表 2026-12 当前 UI 完全相同；**截图为准**。

## 流程

1. `createRun({label:'alliance-report-search'})` 或续上次 run。
2. 逐层进入同盟/联盟战报；**只点可见页签/入口**。必要时滚动列表找「战报」页签。记录每一层 observation 与 verified 边。
3. 找放大镜或「搜索战报/查找武将」入口；点击前记录可见 label（或图标）和 box。打开筛选面板后截图并记录控件。
4. 选 1–3 个目标名（建议先用 `cua/targets.json` 的 missing general 或六大队伍的核心将如 `SP曹操` / `SP马超` / `SP荀彧`；输入名字要看清搜索输入框为空且焦点在其中）。
5. 设置可选的筛选（兵种/胜负/范围），点击搜索；观察是否出现结果。成功后截图存 `extracts/notes/`，保存 `recordExtract(run,"note",{name:"alliance-search-<query>", source:"联盟战报搜索", query, filters, resultCount, resultRows:[{date,outcome,opponent,generals,rawText}], screenshot, ...})`。
6. 可选：只点第一条结果的卡片 -> 去任务 40 打开详细战报；点之前截图记录，点后确认不是误触「出战」等按钮。若卡片有多个按钮，只点明确标着「战报/详情」的。

## 完成

- 有搜索前的战报主页 observation、筛选面板 observation、搜索后结果 observation、边和 extract。
- 如果还没找到入口：停在该页面，报告可见文字和未确认点，不盲探超过 3 次。
- 不把结果数量当完整样本；`resultRows` 只记当前屏幕可见的。
