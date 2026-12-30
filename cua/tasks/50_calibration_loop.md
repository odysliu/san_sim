# 任务 50 · RGC-3：拿一份联盟战报做三轮闭环校准

> 首批批量任务见 **`cua/tasks/51_batch_50_dahangong.md`**（50份大汉弓组合战报，当前最高优先级 W-RGC3-50）。

**主文档（先读）**：`docs/CALIBRATION_LOOP.md`。本文件是 Windows DSH 的执行清单，不另定口径。阈值：`calibration/loop.config.json`。
这是只读采集 + 模拟 + 比较；不要为取数字点任何战斗/发兵/消费按钮；不要上传截图原包。

## 输入

给定武将组合 L（3名，主将位、兵种已知）。若用户没给，先从 `data/curated/locked-lineups.json` 选一套，例如「大汉弓」= SP·曹操 / SP·卢植 / SP·貂蝉。

## 一、选一份（先看选法，再看结果）

1. 按 `cua/tasks/30_alliance_report_search.md` 走：主城→战报→只看同盟→搜索→战报搜索→选 L 的三个武将（最多3名）→ 兵种/胜负/范围都「不限」→ 搜索。
2. 结果按时间倒序：取**第一条完整可用且本组合未用过的**报告。新建 `calibration/cases/<caseId>/selection.json`，写：
   `{candidateRows:[{time,outcome,location,enemyGenerals,accepted,why}], picked:{time,...}, reason:"按规则取第一条完整未用", screenshots:[...]}`
   - 跳过原因至少写：残兵不完整、缺一方武将、缺详细战报、重复用过、此前 NOT_CONVERGED。
3. **不要**看完模拟后回头换一份；选错了只能下一份重走三轮。

## 二、把一份战场读全 → input.json

按 `docs/CALIBRATION_LOOP.md §2` 逐项抄；建议把详情页/统计/准备/回合一/逐回合滚动都截图。**缺一项、partial=true、字段没读到 → 立即记 `NEEDS_DATA`，不能模拟。**
必备：双方6将（位次/等级/红度/兵种适性/属性或加点 /2学习战法+自带/3兵书/4装备栏+特技/军师技）、每将**入场兵力**、士气、全准备回合加成（武库/太学/兵战/弓兵营/阵营等）、完整逐回合原文、各将发动/杀敌/救援统计、结果/回合/结束原因。
字段不清写 null + unresolved，不用 wiki 填。

另外写 `inputSupport`（实际字段 → 引擎是否已支持）：
- 已知当前尚未端到端支持的：每将起始兵力、实际士气、城建分项、军师技、天气/九八/地利、典藏/动态、任意阵容的引擎输入适配器。先把它们列成 `INPUT_GAP`，不要用默认值偷偷替代。
- 若目前做不到完整模拟：把报告抄全、把缺口写清楚，`iter-01` 记 `BLOCKED_INPUT`；这部分数据即下轮要补的输入适配题。

## 三、三轮循环（同一份 X，同一组种子）

每轮：
1. 运行模拟分布（N=2000，同一 seed block；可用 `SGZ.simulate` 不开 trace 的批量路径）。
2. 用 `calibration/evaluate.mjs` 的 `evaluateGates(actual, sims)` 生成门禁对象，写 `iter-0i.json`：
   `{iteration, engineSha, inputHash, seedBlockId, nSamples, gates, metrics, diagnosis, patchRef, result}`
3. `pass==true` → `PASS@i`，冻结，停止调参。
4. 否则按 §5 的诊断降序，找**一个**根因：提取错→规则→缺机制→数值→随机；只做一个最小补丁（写 `patch.diff` 与证据行），跑 tests + 旧 PASS 回归，然后进入下一轮。
5. i=3 仍不过 → `NOT_CONVERGED`，写 top3 缺口，停止。**不要第4轮。** 不要在迭代中换战报或换 seed。

## 四、结束与交接

- 最终写 `calibration/cases/<caseId>/report.md`：PASS@i 或 NOT_CONVERGED、三轮根因、改了哪些文件、门禁数值、未解决/证据路径。
- 在 `calibration/ledger.jsonl` 追加一行：`{at, caseId, reportTime, lineup, result, passAt, engineSha, topGaps}`。
- 同组合的新报告（未用于调参）才是 out-of-sample；同组合建议 3 份，至少 2 份盲测 PASS 才算组合级通过。
- 给 main DSH 的回报只写结论和路径，不要改阈值/口径；要改就另开书面建议。

## 开始前的硬前提

`docs/CALIBRATION_LOOP.md §9` 清单：**先补任意数组的 `calibrationInputToFightArgs`，以及 startTroops/士气等输入适配**。在未支持之前，Windows 只需做第一步「选战报 + 全字段抄录」；不要把不支持的字段丢掉硬跑。
