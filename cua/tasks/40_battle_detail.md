# 任务 40 · 详细战报：从一条战争记录抄实数据

**只读目标**：从联盟战报搜索的结果进入一条详细战报，保存双方阵容和逐回合/统计信息，作为校准模拟器的证据。

## 流程

1. 先完成任务 30；未完成时也可从已确认的「战斗记录/战报」入口进。
2. 在结果列表点开一条明确的「战报/详情」入口（不是「回放」「分享」等其它按钮）。用 `clickElement` + 前后截图 + `recordEdge` 记录。
3. 到详细页后拍第一张 screen；命名页 `battle_detail`。若页面有「详细战报」「统计」「回放」等切换，先点「详细战报/统计」。
4. 记录至少：
   - 结果：胜/败/平、回合数、发生时间（若显示）
   - 双方：每位武将名、等级、红度（若有）、兵种、战法（2 个）、兵书（若有）；不要把替代或推荐当已装备
   - 主要统计：总兵力、战损、伤害、治疗（屏幕有就抄，没就 null）
   - 逐回合文字（若页面显示）或「详细战报」的可视 text，保留原文；长文边滚边抓 screenshot，记录 `partial`。
5. 用 `recordExtract(run,"battle_report",{title, battleId?, time?, outcome, rounds?, teamsA, teamsB, summaryStats, roundsText, screenshots, source:"联盟战报搜索", searchQuery, observedAt, confidence, unresolved})` 写入。字段名见 `references/extraction.md`。
6. 返回列表，确认回退成功并记录回退边。

## 成功标准

- 能区分「战报概要」「统计页」「详细战报文字/回合日志」；至少保存其中两个层级的原始截图。
- 数据没有就写 null；不能用 wiki 或猜测补；与 wiki 的差异写入 `diffFromWiki`。
- 不准点「再次挑战」「回放分享到世界」「收藏」等有外部副作用的按钮。
