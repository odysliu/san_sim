# NEXT_TASKS · 三国志·战略版 跨 DSH 交接清单

> **2026-12-30 起的新主线**：模拟校准按 [docs/CALIBRATION_LOOP.md](docs/CALIBRATION_LOOP.md) 的 RGC-3 算法执行（每份战报最多3轮）。Windows 执行入口 [cua/tasks/50_calibration_loop.md](cua/tasks/50_calibration_loop.md)。下面的数据收集清单仍有效，但「怎么用战报优化模型」以 RGC-3 为准。

**更新**：2026-12-31 10:15 CST（Asia/Shanghai，Windows DSH 第 37 轮交接）
**审阅基线**：Windows DSH 的 `c2ebf57`（已 pull 到此工作区）
**机器可读版**：`cua/next-tasks.json`（含全部低置信名单、未解析项、剩余目标名单、假设与验收）
**差距分析**：[docs/BATTLE_GAP_ANALYSIS.md](docs/BATTLE_GAP_ANALYSIS.md)

> 这份清单是当前两个 DSH 之间唯一的任务板。旧的 `HANDOFF.md §9` 下一步已被本文件覆盖。Windows DSH 完成后在本文件/ JSON 更新状态即可。

> **2026-12-30 11:55 状态更新（main DSH）**：`M-P0-04` 已完成（真实胜负规则），随后补入 **兵书进阶红度**（50级每红3%；伤害按红度差、治疗按自身红度，详见 [docs/RED_STAR_ADVANCE.md](docs/RED_STAR_ADVANCE.md)）。同种子重跑50场：**4胜4负42平**（8场提前结束，8场副将仍有兵）。`data/derived/results.json`、`docs/RESULTS.md`、首页与结果页已全部更新；旧11:39废弃，旧事后分类归档 `data/archive/game-rule-reclassification-pre-fix.json`。下面 §4、§7 的旧“事后”表述是修规前记录；剩余任务仍是先取同条件真实战报。

> **2026-12-31 状态更新（Windows DSH）**：**W-P0-01 完成**。`truth-20261230-003_dahangong-vs-wumouqi-30000` 已写入 `data/curated/battle-truth-reports.json`：2026-12-30 21:42:45、校场(1445,1257)，五谋骑（防守）对大汉弓（进攻），双方各3将×10000＝**30000 vs 30000**，8回合平；`comparative:true`。`roundsText` 为官方“简略”视图**全量700行**（8回合、48个武将行动回合，末屏“平局！”），`preparationLog` 172行；六将末次兵力与统计页6项全部一致。采集/OCR/对齐证据在本地 `cua/evidence/20261230-134435Z-rgc3-ui-3general`（截图不入库），反思见 `calibration/notes/2026-12-31-wp001-reading-reflections.md`。**W-P0-02 也已完成**（同一场 truth-003，逐将配置与回合1长按面板见下）；W-RGC3-50 仍只正式落盘1份 BLOCKED_INPUT（`usableCount=0`）。

> **2026-12-31 18:10 最新状态（Windows DSH，覆盖下面的旧进度）**：
> - 用户指示：跳过 005；先采集另外 5 份战报。已采 **006–010** 五份新鲜 PvP（summary/stats、完整日志、六将预览、准备日志兵书/装备、回合1六面板），并落库 case/input/selection/truth/iter/report。
> - **进度**：`candidateScanned=10`、`accepted=9`、`extracted=9`、`iterationsRun=12`、`pass=0`、`notConverged=4`、`blockedInput=5`、`usableCount=4`。**选样偏差警示**：本轮用「战报范围=仅敌方」剔除 PvE，正式50份规则要求「不限」；是否计入正式50份需主 DSH 确认（batch.freshSet/selection.json 已记录）。
> - **006**：补 凌统「三千世界[推演]」后 G0 通过；三轮 FAIL → NOT_CONVERGED（P(B胜)=0.89、回合中位6 vs 3、总余兵23777.5 vs 23830过、杀敌20648 vs 20353过、治疗7362.5 vs 9314失败；低兵SP貂蝉模型余兵0/治疗0；水战未建模）。
> - **007/008/009/010**：G0 BLOCKED_INPUT。新推演战法：007 会心一、008 破阵一十二、009 破阵二十二（原文未取）、010 兵刃二十；另有 007/008/009 及010孙尚香未映射装备特技；009 还缺公孙瓒第三兵书。**009 是双方30000满兵，truth comparative=true（新增满兵样本）**；010 的 B 三将均4红。
> - **truth 现共 10 份、comparativeReports=2**；引擎未改（sha LF dcc31d46…），锁定结果 5胜3负42平；`npm test` 46/46、typecheck 通过。
> - **赛季机制口径（用户补充）**：本赛季有自定义技能的特殊技能；[推演]战法是赛季自定义战法/词条，不是wiki漏录。G0以该场「查看」全文为准，按实例登记，同名是否同效需逐场核对；见 [calibration/notes/2026-12-31-season-custom-tactics.md](calibration/notes/2026-12-31-season-custom-tactics.md)。
> - **下一步**：补 4 个推演战法原文/装备特技/009 兵书 → 重跑 007–010；006 需查低兵貂蝉保护/治疗 + 水战机制；请确认 freshSet 口径。005 仍不计 accepted/usable。

> **2026-12-31 10:15 最新状态（Windows DSH 第37轮，覆盖上面的旧进度）**：
> - **P0**：W-P0-01/W-P0-02 已完成；W-P0-04 已删除；**唯一剩余 P0 = W-RGC3-50**。
> - **W-RGC3-50 进度**：`accepted=4`、`extracted=4`、`iterationsRun=9`、`pass=0`、`notConverged=3`、`blockedInput=1`、**`usableCount=3`**（`calibration/batches/RGC3-DAHANGONG-50/batch.json`）。
>   - 001 blocked_input（旧口径）；002 NOT_CONVERGED（truth-003，仅G4）；003 NOT_CONVERGED（truth-004；修 非攻制胜 + 桃园结义独立判定；iter-03 damage25815 vs 55314 / healing15113 vs 35931 / perUnit A貂蝉+B关羽失败；`inputHash 7598e1ca…`）；004 NOT_CONVERGED（truth-005，第二场，第3回合关羽阵亡A胜；马岱红度已由误记4红更正为**0红（5黄星）**并重跑：全8回合平、remain34750 vs 34675通过、kill24306 vs 16073、heal14391.5 vs 4099、perUnit A貂蝉5447 vs 7838 / B关羽6136.5 vs 0失败；`inputHash 6df96e11…`；iter-02/03 同引擎确认轮）。
> - **当前引擎**：sha256 `dcc31d46024d984a3994bf16232a8bdb71e37be68d74cb9625575aa848598558`；锁定结果 **5胜3负42平**；`npm test` **45/45**、`typecheck` 通过；工作区干净；最新提交见 `git log -2`（253227f + 本轮交接提交，已 push origin/main）。
> - **下一份进行中：RGC3-DHG-005**（尚未建 case）：鏖战4场**第一场**，2026-12-30 **21:31:35**，空地(1054,1069)，**平**，**双方各30000满兵**（comparative=true 候选）；B 玩家 `聚義｜贤弟`，关羽4红/马岱0红/法正5红。证据 run `cua/evidence/20261230-184538Z-rgc3-dhg005-first`：summary/stats、**917行完整日志**（准备194+回合723，8回合，末行平局）、150帧OCR/stitch。已读：remainTotal 47658、totalKills 57076、totalHeals 44734、A伤兵185/B伤兵2673；六将统计与逐来源伤害。**尚未做**：回合1六个长按面板（游戏停在第一场详细战报「回合一」顶部；顺序 法正→关羽→马岱→卢植→曹操→貂蝉），以及 `RGC3-DHG-005` 的 selection/input/iter-01..03/report、truth-006、ledger/batch/modelFindings。
> - **交接入口**：详见 [HANDOFF.md](HANDOFF.md) §0 与 [calibration/notes/2026-12-31-rgc3-dhg005-inprogress.md](calibration/notes/2026-12-31-rgc3-dhg005-inprogress.md)（含005完整实际数据与下一步命令/坐标提示）。
> - **未解根因**：`离月 overflowDiv=10000` 占位、`桃园结义` 我军累计溢出治疗量缩放（team-wide聚合+独立reset）、`水淹七军` 多实例DoT/决战；需用 003/004/005 三份锚点共同校准，**不要为单份战报调常数**。
> - **数据踩坑**：红度要放大看星色（黄=0红，橙红=进阶）；马岱第一/第二场0红、第三场5红；游戏内是普通「马岱」（无SP徽章），003 input 的 `SP·马岱` 为误读已冻结（适配器兼容别名），004 已更正为 `马岱`/0红。

## 0. 先看这四行

- 昨晚已证明 **CUA 工作流能走通**：20 页/28 verified 边、19 条游戏内观察、5/5/5 个实体与 wiki 对上、详细战报路径走通。
- **现在有1条双方满兵基准**：3 条真实战报中，001/002 仍 `comparative:false`（001 是 969 vs 30000 的残兵；002 是 30000 vs 15569）；**003 为双方各30000入场、8回合平的 `comparative:true`**，可作为 W-P0-01 基准（官方简略视图全量；W-P0-02 逐将配置已完成，详细buff仍待补）。
- **已修的最大口径错误**：主将阵亡即分胜负，8 回合双方主将活着＝平。旧引擎「全员死才结束，否则按剩余兵力判胜」已撤销，50场按新规则**用原种子重跑**，再加兵书进阶红度后原为4胜4负42平；**最新引擎（RGC-3修复后）为5胜3负42平**（原11:39废弃）。
- 当前首要任务仍是 **W-RGC3-50**：按 RGC-3 跑 50 份大汉弓组合战报并修漏洞（见下）。W-P0-01/W-P0-02 已补上双方满兵基准与逐将配置；红度后的 4:4:42 是模拟结果，不是真实校准。

## 2026-12-31 下午路线重排（先看）

> **2026-12-31 16:56 用户指示**：**跳过 RGC3-DHG-005（不再找回其面板/不建 case、不计入 accepted/usable）**。005 已采 summary/stats/917行日志保留本地并已用于 `calibration/anchors/overflow-anchors-003-004-005.{md,json}`（003/004/005 三场逐次触发锚点）。下一步：基于锚点补「离月/桃园结义/水淹七军」机制并回归，不等待 005 输入。


**结论**：先补「当前校准阻塞的最小资料包」，不是把 87 将/131 法/30 特技全量补齐再模拟。当前三根因（离月溢出、桃园结义团队溢出、水淹七军多实例）的法术文本已在库，缺的是机制建模/公式锚点。**先完成 005 输入 → 补这三项机制与锚点 → 修模型 → 用 005（满兵、未用）验证 → 再继续扫 50 份。** 002/003/004 三轮已冻结（只作锚点/回归，不当新 PASS）。详见 [docs/NEXT_STEPS_2026-12-31.md](docs/NEXT_STEPS_2026-12-31.md)。

## 当前最高优先级 · W-RGC3-50（2026-12-30 新增）

- [ ] **W-RGC3-50 按 RGC-3 读取 50 份大汉弓武将组合战报，修正模拟算法漏洞**
  - 目标组合：**SP·曹操 / SP·卢植 / SP·貂蝉**（同一队，任意攻守/红度/装备/胜负都收）。
  - 数据源：同盟战报→战报搜索（3 个武将）→ 时间倒序扫，取前 50 份完整、未重复的合格战报；按 `cua/tasks/51_batch_50_dahangong.md` 的选样规则，不挑好看的结果。
  - 方法：**docs/CALIBRATION_LOOP.md 的 RGC-3**。每份战报：读全输入（每将等级/红度/装备/士气/战法/兵书/入场兵力等）→ 每轮 2000 次分布模拟 → G0–G7 门禁比较 → 每轮只修一个根因 → 同份最多3轮（PASS@i 或 NOT_CONVERGED）。50 份结果写 `calibration/ledger.jsonl`；批次进度 `calibration/batches/RGC3-DAHANGONG-50/batch.json`。
  - 汇总：重复根因写入 `calibration/batches/RGC3-DAHANGONG-50/modelFindings.json`；每个修复必须带证据案例、测试与旧 PASS 回归。目标不是 50 份都 PASS，而是**找出并修正漏洞**。
  - 前提：先做 `CALIBRATION_LOOP.md §9` 的输入适配（任意阵容、每将起始兵力、士气、装备/城建分项等）。没适配的字段记 `INPUT_GAP`，不静默默认。
  - 验收：50 份（不足则记录 reached/shortfall）各自的 input/iter-01..03/report 与 ledger 行齐全；至少输出可复现的 modelFindings 与相应代码/数据修复；`npm test` 通过。
  - 执行文件：`cua/tasks/51_batch_50_dahangong.md`；进度模板：`calibration/batches/RGC3-DAHANGONG-50/batch.json`。

## 1. 清单：按优先级

标记约定：`[ ]` 待做；`[~]` 进行中；`[x]` 做完了。Owner：**W** = Windows DSH，**M** = main DSH（本机/macOS）。

### P0 —— 没有这些，不能比较

- [x] **W-P0-01 取双方入场满兵的“同条件”真实战报 — 2026-12-31 完成**
  - 目标：从同盟战报搜索逐条打开，找**双方各 30000 入场**、**不是鏖战残兵**、**第一场/独立遭遇**的战报；先取任意一路能对上的（优先 大汉弓 vs 皇马枪 / 法官盾），至少 1 条 `comparative:true`。
  - 不要：拿 `鏖战N场` 的第 N 场残兵充当满兵样本；不要把“我方30000、对方残兵”算 `comparative`。
  - 验收：`battle-truth-reports.json` 新增 report：`comparative:true`、`startTroopsA=30000`、`startTroopsB=30000`、`outcome/resultBySide`、`rounds`、`time`、完整 `roundsText`、`screenshots`、`confidence`、`unresolved`。
  - 依赖：无。
  - 已完成：`truth-20261230-003_dahangong-vs-wumouqi-30000`；`time=2026-12-30 21:42:45`，`startTroopsA/B=30000`，`remainA/B=21348/25601`，`woundedA/B=3106/1153`，`outcome=平`、`rounds=8`、`comparative:true`、`roundsTextPartial:false`、`confidence=high`。详见 `data/curated/battle-truth-reports.json` 和 `calibration/notes/2026-12-31-wp001-reading-reflections.md`。

- [x] **W-P0-02 补齐一条战报的完整配置 — 2026-12-31 完成**（与 W-P0-01 同一场 truth-003）
  - 对双方 3 将逐人：学习战法 2 个、兵书 3 本、加点、等级/红度、兵种适性、装备栏与全部特技、军师技（若页面有）、主将是谁。
  - 看不到就写 `unresolved`；**绝不能从 wiki 抄来填空**。
  - 验收：`teamsA/teamsB` 每将都有完整字段；截图或原文与每个值对应；`confidence` 与实际。
  - 依赖：W-P0-01。
  - 口径更新（用户2026-12-31）：军师跳过；装备基础数值忽略，装备特技保留；加点页不可用时以回合日志长按的每将回合属性面板替代（本轮取回合1、尚未行动时值）。
  - 已完成：`truth-003` 六将均有 `level/redStars/isSP/faction/cost/stamina/position/aptitudes/attributes/growth/learnedTactics[2]/tactics[3]/bingshuSchool/bingshu[3]/equipment[]/points/round1Panel/evidence`。红度按本场预览复读为 A `5/3/4`、B `5/5/5`（此前“全部5红”已更正）；不再用001配置顶替。唯一缺口记入 `unresolved`：SP·荀彧只见3件带特技装备；荀攸日志有两条同名斩马刀([妖气]/[幽影])；`points:null`（以 round1Panel 替代）；军师跳过。

- [x] **W-P0-03 用多场战报复核胜负规则 — 用户已确认，无需复核（2026-12-30 21:41 CST）**
  - **用户明确确认**：“主将阵亡、副将仍有兵→败”“8 回合双方主将均活、余兵有差→平”两条均正确；本项不再安排多场复核。
  - 历史依据（仅留档）：`truth-001` 主将阵亡立即败；`truth-002` 8 回合，A 18456>B 10226 仍为平。规则已由 M-P0-04 入引擎（2026-12-30 11:40）。
  - 原计划（已取消）：找 ≥3 场「主将 0、副将仍有兵 → 败」；≥2 场「8 回合双方主将均活、余兵有差 → 平」。记录原文行/截图。
  - 已知：`truth-001` 主将阵亡立即败；`truth-002` 8 回合，A 18456>B 10226 仍为平。
  - 验收：证据加入 truth/notes；`NEXT_TASKS` 勾选并写结论。
  - 依赖：无。

- [x] **M-P0-04 按真实规则改模拟器并重新出报告**（2026-12-30 11:40 完成）
  - 已改 `third_party/sgs-pei-jiang-engine.js`：主将阵亡即结束并判对方胜；8 回合双方主将活＝平。用原种子重跑 50 场，结果 **1胜7负42平**；再加入兵书进阶红度后 **4胜4负42平**（8场提前结束，8场副将仍有兵）。
  - 结果字段：`winner: A/B/D`、`endReason`、`mainDeathSide`、`draws`、`winRateB`、`drawRate`；旧 `kill`/`killsA`/`judgementWinsA` 废弃。旧事后分类归档 `data/archive/game-rule-reclassification-pre-fix.json`。
  - 验收已过：`tests/data.test.mjs`、`tests/sim.test.mjs` 覆盖主将先死/8回合平/计票；`npm test` 31/31。

### P1 —— 校准前必须补的输入与证据

- [ ] **W-P1-01 抄全准备回合的加成**：武库、太学、兵战-武/谋/防/速、弓兵营、阵营科技等——真实 001 中它们比旧引擎的 `CITY=20` 细，且两边不同。要抄全，不要只抄摘要；说明哪些使双方不一致。验收：完整准备文本 + 与 engine baseline 的差值清单。
- [ ] **W-P1-02 核对锁定阵容核心战法的当前版本文本**：尚书台「满级效果查看」，逐条抽查 桃园结义/刚柔并济/承天靖世/雁行阵/先登死士/深藏若虚/勠力同心/离月/当锋摧决/速乘其利 等；记录满级数值、与 wiki 的 diff。旧引擎数据 (8-11) 比游戏当前 (1394.1942) 旧。
- [ ] **W-P1-03 核对低置信 75 条**：23 将 / 50 法 / 2 技（名单见 §2 / `cua/next-tasks.json`），逐条尚书台/图鉴核对；至少先做 5 星将和战斗类。每条要有新原文或“查无”；不要动三略库主快照。
- [ ] **W-P1-04 清 17 条游戏观察的 27 个 `unresolved`**：赛季、战法品质（尚书台不显示 S/A/B）、装备类型、同名歧义等；查不到就记“界面不显示 + 已尝试的入口”。重点：`SP·卢植` 赛季（三略库记 S1，仍异常）。
- [ ] **W-P1-05 继续清 `cua/targets.json` 剩余目标**：真机核对后剩 **83 将（22 个五星）/ 127 个战法条目（去重名字 126；其中主动53、指挥20、被动10、突击6、阵法6、内政32）/ 39 特技**。先做五星将和战斗战法，内政/低星低优先。注意有两条同名不同 ID 的「精·锋矢阵」，必须按效果/ID 区分。
- [ ] **W-P1-06 补齐 truth-002 的完整逐回合文字**：现在 `partial:true`，只有详情准备首屏与统计头部。重开该战报，滚完、分段截图/转写每回合及每将统计。验收：`roundsText` 全或明确缺口，`partial:false`。
- [ ] **W-P1-07 取一组「同条件、差一个因素」的对照**：例如同一队 有/无一件装备、不同兵书、不同红度。用于把装备/兵书/加点的影响与引擎偏差分离；每次只变一个因素。验收：至少 1 对差异，原始截图/时间。
- [ ] **W-P1-08 记录真实伤兵/兵力口径**：每将 `initialTroops`、`remaining`、`wounded`、`morale` 及“造成伤害不变”等原文；确认伤兵现在模型是否同义。当前 002 给的是 5042/1843，旧引擎不暴露同口径。
- [ ] **W-P1-10 真机验证兵书进阶红度**：从兵书/武将界面截原文（2% 还是 3%）；同一阵容同配置只改红度，取 `5红 vs 0红`、`5红 vs 5红`、`0红 vs 5红` 战报，确认是否差额制、是否治疗也加。当前实现：50级每红3%、伤害差额制、治疗自身红度；置信度见 [docs/RED_STAR_ADVANCE.md](docs/RED_STAR_ADVANCE.md)。

- [ ] **W-P1-09 查清楚“实际队伍是不是锁定的那套顶配”**：001 孙尚香带的是**裸衣血战+虎踞鹰扬**，旧锁定是**裸衣血战+百骑劫营**；001 SP曹操只确认到「承天靖世、刚柔并济」（没见到桃园结义）。之后对比只能把“输入相同”作为前提；不同就单独标 `diffFromLocked`。

- [x] **M-P1-03 已按调研补入兵书进阶红度**：50级每红3%（官方文案为2%，采用玩家50级实测）；伤害差额制、治疗按自身红度；仅已带兵书单位生效。`third_party/sgs-pei-jiang-engine.js`、两种调用端已透传 `redStars`；新测试待补；50场重算为4-4-42。调研文档 [docs/RED_STAR_ADVANCE.md](docs/RED_STAR_ADVANCE.md)。

### P2 —— 全量补全/维护（不挡当前校准）

- [ ] **W-P2-01** 余下低星将、内政战法、缺头像 23、1004 支队伍缺加点/兵书等质量尾项继续查（有证据才改；保持 `unresolved`）。
- [ ] **W-P2-02** 取得 `battleId`（若界面有）、更多历史赛季/更多同条件样本；给同一路凑 3–5 条后再谈胜率。
- [x] **M-P1-01** 网站/文档更新：结果页/首页/`docs/RESULTS.md`/`HANDOFF.md` 已更新为最新 5胜3负42平（含红度与 RGC-3 修复）；旧 11:39 标注废弃。已在本轮做。
- [ ] **M-P1-02** 新 truth 到齐后：补 `battle-truth` 结构、做同输入引擎对照、逐项定位再改引擎参数；每步加回归测试、commit/push。

## 2. 置信度低 / 尚未验证的库存（要收集；完整名单在 JSON）

**低置信（confidence=low，= 旧 sg-web 补充占位，不是三略库主快照）75 条，真机目前 0 条复核：**
- 武将 23：`诸葛璟`、`无双曹丕`、`无双吕玲绮`、`无双星彩`、`无双关平`、`无双大乔`、`无双朱然`、`无双甄姬`、`无双小乔`、`张氏`、`沈姮`、`秦溪`、`柳沁`、`萧芷`、`陈翊`、`周劭`、`陈熙`、`苏信`、`皇甫宏`、`徐彦`、`杨琪`、`马禅`、`40Y吕布`。
- 战法 50：`三军之众`、`定军讨将`、`戮力上心`、`伐木精通`、`刺伤`、`包扎`、`博闻`、`垂惠万物`、`压制`、`奋发`、`巧匠`、`急驯`、`挑衅`、`挖采`、`挖矿精通`、`采石精通`、`挥砍`、`援救`、`放火`、`横扫`、`殿后`、`毒气`、`火攻`、`牵制`、`牵连`、`猛击`、`砍伐`、`破甲`、`种田精通`、`端庄持重`、`简政`、`谈心`、`识破`、`践踏`、`追伤`、`还击`、`重击`、`铸匠`、`斗智`、`麾军结阵`、`宜城之志`、`鸠毒`、`千里馈粮`、`暗潮汹涌`、`短兵相接`、`破军`、`守御`、`齐射`、`疾驰`、`负重`。
- 装备特技 2：`威名`、`坚定`。

**其他未验证（不是 low，但也不能当真）：**
- 19 条 `gameObservation` 的 `confidence=high` 是“抄录清楚”，不是二次独立复核；截图原包在 Windows 本地 `cua/evidence`（.gitignore），main DSH 看不到原图。需要二次目视或导出可核验指纹。
- 27 条 `unresolved` / 17 条 observation：例如 SP·卢植、SP·公孙瓒、SP·潘凤、刘焉、丁原的赛季（界面不显示）；5 条战法的 S/A/B 品质在尚书台看不到；部分装备卡没有类型/发动率；郭嘉搜索结果无总数。逐项在 `cua/next-tasks.json -> lowConfidence.unresolvedGameObservations`。
- 三略库“公开整理”（medium）的 257 将/417 法/111 技未逐项游戏核对。
- `SP·卢植` 赛季 S1 可疑；1004 队缺加点/兵书；23 将缺头像。
- `cua/targets.json` 的 87/132/44 是“未进模拟快照”，不等于错；本次核实 4 将/5 法/5 技后，仍剩 83/127条目(126 名)/39。

## 3. 真实战报的可用性判定（详见 BATTLE_GAP_ANALYSIS）

| 真值 | 入场 | 结果 | 可用于 | 不可用于 |
|---|---|---|---|---|
| `truth-20261230-001` 大汉弓 vs 香香吴骑 | A=969（仅曹操），B=30000；第5场 | A 败，1回合 | 主将阵亡即败、威慑/先攻/肉身铁壁等机制文本；装备文本 | 胜率、满兵伤害、阵容强弱 |
| `truth-20261230-002` 大汉弓镜像 | A=30000，B=15569；第1场 | **平**，8回合 | 8回合平局规则、伤兵/士气/奖励口径、自带战法头部统计 | 对等胜率、完整逐回合/伤害校准 |

- `comparativeReports=0`。`battle-truth-reports.json` 的 `comparative:false` 必须保持，直到双方满兵且配置齐全。
- 别拿 `truth-001` 的败去对旧模拟「大汉弓 vs 香香吴骑 5:5」；也别拿 `truth-002` 18456>10226 却平去证明旧“判胜”。

## 4. “模拟 vs 实际差得远”的已确认与待验证

**已确认（P0）**
1. （已修）胜负判定：主将阵亡即败；8 回合无主将阵亡＝平。旧引擎按剩兵选胜、主将死了还继续打；修规后用原种子重跑得到 **1胜7负42平**；再计兵书进阶红度后原为4胜4负42平，最新引擎（RGC-3修复后）为5胜3负42平，8场主将阵亡中8场副将仍有兵。旧11:39废弃。
2. 两场真值都不对等：969 vs 30000；30000 vs 15569。不能做校准统计。

**直接看到、尚未量化（P1）**
- 真实战法/装备/兵书/加点/军师技与锁定基线不齐：孙尚香 虎踞鹰扬 ≠ 百骑劫营；曹操只见 刚柔并济；001 装备：沉重/凝神/灵动/嘶风/冲阵；002 全场装备/兵书没读到。
- 加成细目：武库+10武、太学+10智、兵战武谋防+20/速+16或18、弓兵营全属性+10；旧引擎只有 CITY=20 + camp10 + 阵营10%。两边队伍的实际加成还不一样。
- 真实士气104.4/120 都“造成伤害不变”；旧模型固定100，基本一致，不背主要锅。
- 实际 002 的掉兵远大于旧的同兵镜像初跑（A失11544 vs 旧A失约2180），但配置不完全、B兵更少，不能归因；只说明要查。

**待验证猜想**
- 旧的战法解析数据（8-11）落后于当前客户端（12-02公告/1394.1942）；目前抽查 5 法一致。
- 兵书/加点/军师技/速度线未对齐；模型不模拟伤兵池口径；随机波动；攻守/营地/九八/天气/剧本等。都需要 W-P0/W-P1 补证后才能动引擎。

## 5. 可比战报最小采集契约（W-P0 验收）

1. 双方入场总计各 **30000**，不是鏖战残兵；写 `battleSeries`/第几场。
2. `outcome` / `resultBySide` 用游戏原文；`rounds` 用回合计；时间/攻守/地点。
3. 每边每将：等级、红度、主将位、兵种适性、学习战法 2 个、兵书 3 本、加点、装备栏+特技、军师技。
4. 准备回合全文：武库/太学/兵战/弓兵营/阵营等最终加成。
5. 完整逐回合文字 + 统计首屏（发动/杀敌/救援）；起始兵/余兵/伤兵/士气。
6. 每条有截图指针、`confidence`、`unresolved`；只有条件满足才 `comparative:true`。
7. 第一目标：先一条同条件战报；之后 3–5 条/路再谈统计。

## 6. Windows DSH 接手指令

1. 在 Windows clone 的 repo `git pull github main`（git remote：`github` 指向 odysliu/san_sim）。
2. 新会话先读根目录 `HANDOFF.md` → 本文件 `NEXT_TASKS.md` → `docs/BATTLE_GAP_ANALYSIS.md`；再加载 `computer-use` 和 `san-sim-cua`。
3. 从 **W-P0-01** 开始（W-P0-03 已按用户 2026-12-30 确认关闭，无需多场复核），保持 `cua/action-policy.json`；只读导航；不要点分享/回放/购买/再次挑战。
4. 完成一条：改 `data/curated/battle-truth-reports.json` 或追加 observation（保留 rawText/screenshot/置信度）；在 `cua/next-tasks.json` 里把 `status` 改 `done` 并附证据指针；跑 `npm test`；`git add/commit && git push github main`。
5. 复用自己的 Windows DSH：权限必须与 S3Client 同级（管理员）；UIA 只有窗口壳；每点击前重新截图，点击后确认（有1–2秒延迟）。
6. 交接时回报：`run.dir`、新增报告与文件、`npm test`、未完成/卡点。

## 7. 不要做

- 不要把 `1:7:42` 当作“已用真值校准”。它是规则修正后的模拟结果；真实同条件战报仍为0。
- 不要把 `truth-001`（969 入场的残兵）当 30000 对等数据；不要把 002 的平改写成 A 胜。
- 不要用 wiki 的值去填实际战报的空字段；看不到写 unresolved。
- 不要修改旧 50 场结果/种子/引擎快照来“凑实际战报”；先取证据再改模型。
- 不要把敏感昵称/账号截图上传公网；证据本地。

---

**附：数值与文件指针**
- 新首轮：`data/derived/results.json`（`overall={winsA:1,winsB:7,draws:42}`）。
- 旧事后分类归档：`data/archive/game-rule-reclassification-pre-fix.json`（修规前，非当前结果）。
- 真值：`data/curated/battle-truth-reports.json`；观察：`data/curated/game-client-observations.json`；地图：`cua/game-map.json`；目标：`cua/targets.json`。
- 主站结果页、首页、模拟器与 `docs/RESULTS.md`：最新引擎（RGC-3修复后）为5胜3负42平。旧11:39已废弃。
