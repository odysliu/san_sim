# calibration/ — RGC-3 校准循环

**完整算法见 [../docs/CALIBRATION_LOOP.md](../docs/CALIBRATION_LOOP.md)**，阈值在 `loop.config.json`，纯比较器在 `evaluate.mjs`。

- `cases/`：每次实际报告一个目录。已有 `RGC3-DHG-001`（blocked_input）、`RGC3-DHG-002`（NOT_CONVERGED）、`RGC3-DHG-003`（NOT_CONVERGED）；不要提前造数据。
- `ledger.jsonl`：以后每个 case 结束时追加一行（caseId、reportId、结论、轮次、engineSha、pass gates）。
- `loop.config.json`：3 轮、2000 样本、门禁阈值（可调，但变化要记录）。
- 执行入口（Windows DSH）：`cua/tasks/50_calibration_loop.md`。
- 旧的 `NEXT_TASKS.md` 数据收集任务仍有效；新的校准算法先做「输入适配」再跑全字段战报。

- 首批批任务：`batches/RGC3-DAHANGONG-50/`（**50 份大汉弓组合战报**，W-RGC3-50，进行中）；任务书 `cua/tasks/51_batch_50_dahangong.md`。
- Phase 0 输入适配起点：`adapt.mjs` 的 `calibrationInputToFightArgs(input, wiki)` — 将任意三将的武将名/学习战法/兵书/加点/红度/`startTroops` 映射为引擎参数；缺字段与仍不支持字段（未知战法/特技、军师等）明确进 `errors`/`unsupportedInputs`，不从 wiki 偷偷补。引擎 `fight/trace/simulate` 已加尾端 `startTroopsA/startTroopsB` 可选数组（默认每将10000）。`tests/calibration-adapt.test.mjs` 覆盖。
- Phase 0 采样层：`runner.mjs` 的 `runCalibrationSeeds(input, wiki, seeds)` 用固定种子逐场调 `SGZ.fight`（collectStats=true），返回 `outcome/rounds/remain*/units[].rows` 与暂定合计，`makeSeedBlock()` 生成同案三轮共用种子块；`summarizeSamples()` 给分布中位数/5–95 分位与各将余兵/杀敌/救援汇总，`sha256Json()`/`readEngineSha()` 供 iter 记录。`tests/calibration-runner.test.mjs` 已用 2 个种子跑通；`iter-0i.json` 落盘、G0–G7 主流程与 ledger 组装仍是下一步。
- 迭代记录：`iteration-record.mjs` 的 `buildIterationRecord()` 调 `runCalibrationSeeds` + `evaluateGates` 生成 `iter-0i` 对象（engineSha/inputHash/seedBlockId/nSamples/gates/metrics/summary/diagnosis/patchRef/result），`writeIterationRecord()` 落盘；输入不完整返回 `result:'BLOCKED_INPUT'` 且 `gates:null`。`appendLedgerEntry()` 只是 ledger 追加的格式工具，正式写出须等人工给出 case 结论。
- 2026-12-31 新口径：`members[].round1Panel` 可替代 `alloc`（四维 `武力/统率/智力/速度` 或 `force/intel/command/speed`），由引擎在**第1回合开头（全局广播效果之后、行动顺序排序之前）**锚定，并按当前 `mods` 乘区反解差额；truth-003 trace 的回合1顺序因此与真值一致。`equipment[]` 的 `{name,special}` 映射为引擎 `eq[]`，未支持的特技仍显式记 `unsupportedInputs`。军师跳过的字段不要填非空 advisor。
- `data/curated/engine-tactics-supplement.json`、`engine-equipment-supplement.json`、`engine-bonds-supplement.json`：分别补 鉴时审势/五谋试试（游戏内只读战法预览原文）、9个装备特技、五谋臣缘分；由 `server/sim-core.mjs` 和 `scripts/simulate.mjs` 注入 buildPool，`scripts/build-data.mjs` 把战法/装备标为可模拟，不修改上游快照。
- 2026-12-31 truth-003 统计页补齐 G5/G6：`actual.totalKills = 双方六将（普攻杀敌+战法杀敌）之和`，`actual.totalHeals = 双方六将救援之和`；恒等式与截图见 `calibration/cases/RGC3-DHG-002/input.json.actual.statisticsPage`。
- 引擎机制修复：`healedFor()` 在 reactive applyEffects 时传入 `evtTarget:hurt`（离月减伤段 who:eventTarget 不再为空）；新增 `intelDefAsCommand` 效果与 curated `patches`（承天靖世主将条款：前3回合受谋略伤害35%概率改用统率作防御属性，`untilRound=e.dur` 不依赖残留 CUR_R）。
- `RGC3-DHG-002`（truth-003）三轮结束：iter-01 FAIL，iter-02（离月修复）FAIL，iter-03（承天靖世修复）仅 G4 每将余兵失败 → **NOT_CONVERGED**，冻结输入与种子；ledger/batch/modelFindings 已记录。G3/G5/G6 已进入门禁且 iter-03 通过。
- `RGC3-DHG-003`（truth-004，鏖战4场·第三场，残兵局）：iter-01 基线输入（新补 会心四十二/奇算/忠诚/守心/出奇/利爪）FAIL（damage/healing/perUnit）；iter-02 修 `非攻制胜`（友军触发 + `srcHighestStat` 武力最高者过滤 + `ofDamageScaleFromEventSource/evtSrc` 按造成伤害者武力缩放）后 totalRemain 也失败；iter-03 修 `桃园结义` 三分支独立判定（`choicesIndependent`）后 damage 24169→25815、healing 13272.5→15113，但三轮用尽 → **NOT_CONVERGED**（G-damage/G-healing/G-perUnit失败，A貂蝉/B关羽每将余兵超容差）。剩余根因：桃园结义「我军累计溢出治疗量」缩放未建模、水淹七军多实例DoT/决战、离月 overflowDiv 占位。证据 run `cua/evidence/20261230-181126Z-rgc3-dhg003-third-correct`（149帧详细日志+六将面板）。
- `RGC3-DHG-004`（truth-005，鏖战4场·第二场，21:34:36，B玩家 聚義｜贤弟，关羽4红/马岱0红/法正5红）：iter-01 基线（沿用当前引擎）outcome/rounds/damage/healing/perUnit 全失败（模型2000场全8回合平，实际第3回合关羽阵亡A胜；总杀敌24306 vs 16073、总治疗14391.5 vs 4099；A貂蝉/B关羽perUnit失败）；iter-02/03 为同引擎确认轮，三轮一致 → **NOT_CONVERGED**。逐来源实际：离月7027/桃园结义3348/水淹七军2082/承天靖世1196/齐射460/普攻1960；根因仍是离月overflowDiv占位与量级、桃园结义团队溢出缩放、水淹七军。证据 run2（68帧、416行日志：准备194+回合222）。`usableCount=3`。

- 2026-12-31 锚点与初版桃园团队溢出：`calibration/anchors/overflow-anchors-003-004-005.{md,json}` 逐次列出 离月/桃园结义/水淹七军（含决战）伤害与逐回合治疗，总量与统计页对齐。引擎新增 `strike.overflowScale`（teamOverflow 求和 + 成功后全队重置）；`桃园结义` 两伤害分支接 `overflowScale(div=5000 _est)`（只为初版接线，**未校准**；003桃园中位2082→2398 仍远低于实际11176，004 2298→2665 vs 实际3348，005代理2688 vs 实际3226；锁定总体5-3-42不变）。`npm test` 45/45。RGC3-DHG-005 按用户指示跳过正式 case（证据仅作锚点，不计 accepted/usable）。

- **2026-12-31 晚 fresh 006–010**：追加五份新鲜 PvP（同盟战报、仅敌方筛选，与正式50份不限口径有偏差待确认）；summary/stats/完整日志/六将预览/准备日志兵书装备/回合1六面板已存本地证据并落 truth（总数10、comparativeReports=2）。`RGC3-DHG-006` 补「三千世界[推演]」后G0通过，三轮 FAIL → NOT_CONVERGED（P(B胜)=0.89、回合中位6 vs 3、治疗7362.5 vs 9314、B低兵貂蝉模型余兵0/治疗0）；`RGC3-DHG-007..010` 在G0 BLOCKED_INPUT（会心一/破阵一十二/破阵二十二/兵刃二十、未映射装备特技、009第三兵书缺失）。详情见各 case `report.md`、`calibration/batches/RGC3-DAHANGONG-50/modelFindings.json`（F16）与 `HANDOFF.md` §0。
- **赛季自定义战法口径（用户补充 2026-12-31）**：本赛季有自定义技能的特殊技能；006–010 的 `[推演]` 战法属赛季自定义战法/词条系统（非 wiki 漏录），G0 以该场「查看」全文为准、按实例登记；详见 `calibration/notes/2026-12-31-season-custom-tactics.md`。
