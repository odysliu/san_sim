# 任务 51 · RGC-3 批次：50 份大汉弓武将组合战报

> 这是当前跨 DSH 的最高优先级任务。**先读** `docs/CALIBRATION_LOOP.md`（RGC-3 完整算法）与 `cua/tasks/50_calibration_loop.md`；本文件只定 50 份批次的选样和验收，不重复算法细节。**先完成 `CALIBRATION_LOOP.md §9` 的输入适配**（任意阵容→引擎参数、每将起始兵力、士气、装备/城建等）；未适配就先把战报抄全并记 `BLOCKED_INPUT`，不能静默丢字段硬模拟。
>
> 批次进度：`calibration/batches/RGC3-DAHANGONG-50/batch.json`（当前 queued）。

## 目标

用 RGC-3 的「选1份 → 抄全 → 模拟分布 → 门禁比较 → 每轮修1个根因 → 最多3轮」算法，处理 **50 份不同的「大汉弓」武将组合真实同盟战报**，汇总重复出现的模拟漏洞并修正引擎。

**大汉弓 = SP·曹操 + SP·卢植 + SP·貂蝉（这三名武将上同一队）。**
不限定攻/守、红度高低、装备、士气、胜负、是否鏖战；不限定主将位置，实际谁主将都按战报读。若两方都是大汉弓，任取一方为 A，另一方照读。

## 1. 选样（固定规则，先定后看）

1. 主城 → 战报 → 只看同盟 → 右上搜索 →「战报搜索」；武将里选 `SP·曹操`、`SP·卢植`、`SP·貂蝉`（界面显示为准，最多3名）；部队兵种/战斗胜负/战报范围全部「不限」→ 搜索。
2. 结果按时间倒序：**一条一条扫**。可计入 = 某一方三人正好是这三位且能打开**完整详细战报**（含逐回合与统计）；先接受的先编号 `RGC3-DHG-001` … `RGC3-DHG-050`。
3. 跳过要写理由，写 `selection.json`：`重复 reportKey / 三将不全 / 无详细战报 / 字段读不全 / 之前已 NOT_CONVERGED`。`reportKey` 由“时间+地点+双方三将+结果”组成，防同一条因入口不同重复计。
4. **不按红度、胜负、装备好坏、是否残兵来挑**；不以“这份看起来能对上”为标准换样。若条件不符或读不全，跳过原因留档，继续按列表取下一份。
5. 到 50 份为止。若全列表扫完仍不足 50，停止并在 batch.json 与报告里写 `reached: N`, `shortfall: 50−N`；不许重复、编造或把不完整战报算进 50。

## 2. 每份战报要做的事

按 RGC-3（`docs/CALIBRATION_LOOP.md`）执行，至少留下：

- `calibration/cases/RGC3-DHG-NNN/selection.json` — 候选行、reportKey、被拒理由、选中依据、截图指针。
- `input.json` — 双方 6 将的等级/红度/位置/兵种适性/属性/加点、自带+2学习战法、3兵书、4栏装备与特技、军师技；每将入场兵力、伤兵（有则记）、友/敌方士气、兵种营/城建/阵营等全部准备回合加成；完整逐回合文字、每将“发动/杀敌/救援”统计；实际结果/回合/结束原因；`keyMechanisms`、`confidence`、`unresolved`。
- **缺任何必需字段 → 该份不可进入模拟**（写 `BLOCKED_INPUT` 或返回重读）；不准用 wiki 补空。当前引擎未支持的字段列入 `inputSupport` / `INPUT_GAP`，先补适配再模拟。
- `iter-01.json`、`iter-02.json`、`iter-03.json` — 每轮：引擎 sha、input hash、seedBlockId、N=2000 的分布指标、`evaluateGates` 门禁结果、诊断的根因、补丁引用。**每份最多3轮**；达到门禁就冻结 `PASS@i`；第三轮仍不过 → `NOT_CONVERGED`，不磨第4轮。
- `report.md` — 结论、三轮数值、根因/修改文件/证据原文、未解决。
- 完成后立刻在 `calibration/ledger.jsonl` 追加一行：`{at, caseId, reportKey, lineup, result, passAt, engineSha, topGaps}`。

## 3. 50 份之后：汇总并改引擎

- 把重复出现的根因汇总到 `calibration/batches/RGC3-DAHANGONG-50/modelFindings.json`；每项至少：
  `{findingId, symptom, gate, evidenceCaseIds, actualQuoteRef, hypothesis, changedFiles, tests, status, confidence}`。
- 优先级：影响份数多、能由战报原文证实的机制缺失/错误 > 数值系数误差 > 个例如随机偏差。不要为了单个报告写 `if (reportId)` 或硬编码常数。
- 每个修复：改最小；补/改测试；`npm test` 通过；重跑之前 PASS 的 case 作为回归；重新跑新战报（未参与调参）作 blind check。
- 完成定义：50 份都走完 RGC-3（PASS 或 NOT_CONVERGED 或 BLOCKED_INPUT）；ledger 50 条；modelFindings 有结论；有修改的提交都已带证据和回归。**目标是找并修漏洞，不追求 50 份都 PASS。**

## 4. 触发与顺序

- 这是 `NEXT_TASKS.md` 最高优先级任务，编号 `W-RGC3-50`（见 `cua/next-tasks.json`）。
- 需要先补的输入适配是此任务的 Phase 0；`CALIBRATION_LOOP.md §9` 已列出。
- 等 main DSH 做完 Phase 0 / 可运行 harness 后再批量；Windows 可先做第一批候选选择与输入抄录，状态与进度都写 `batch.json`。
- 中间状态可交给 main DSH；每次只更新该目录与 ledger，不改与本次无关的数据。
