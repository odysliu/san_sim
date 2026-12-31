# 三战演武录 · 项目交接手册

**最后更新**：2026-12-31 10:15 CST（Asia/Shanghai）——Windows DSH 第 37 轮交接
**仓库**：<https://github.com/odysliu/san_sim>
**线上站点**：<https://sg.liulesi.cc/>（同站别名 <https://sgs.liulesi.cc/>）
**当前接力对象**：另一台 Windows 11 x64 机器上的 DSH（用官方 Computer Use 调试/采集游戏）

> 新来的 DSH：先读本文件，再读 `AGENTS.md`，然后在 Windows 上先加载内置 `computer-use` 技能和本项目 `san-sim-cua` 技能，按 `cua/tasks/00_probe.md` 做**不点击**的首次探测。先看，不要先动。
> 本项目是《三国志·战略版》非官方玩家研究工具，不是发行商产品。

> **2026-12-30 当前第一任务**：**W-RGC3-50** — 用 RGC-3 读取 **50 份大汉弓（SP·曹操 / SP·卢植 / SP·貂蝉）** 武将组合战报并修模拟算法漏洞。任务书 [cua/tasks/51_batch_50_dahangong.md](cua/tasks/51_batch_50_dahangong.md)，进度模板 `calibration/batches/RGC3-DAHANGONG-50/batch.json`，交接清单 `NEXT_TASKS.md` / `cua/next-tasks.json`。

> **2026-12-30 新校准算法**：用一份真实战报走三轮「读到全部输入→模拟→分布比较→只修一个根因」的闭环：见 [docs/CALIBRATION_LOOP.md](docs/CALIBRATION_LOOP.md)（RGC-3）。Windows 执行入口 [cua/tasks/50_calibration_loop.md](cua/tasks/50_calibration_loop.md)；阈值 `calibration/loop.config.json`；比较器 `calibration/evaluate.mjs`。旧的 `NEXT_TASKS.md` 只保留待取数据，不再作为调参步骤。


> **2026-12-30 09:30 最新审阅（main DSH）**：Windows 昨晚的 7 个提交已 pull（`c2ebf57`）。结论：CUA 菜单/真机抽查跑通，但两场真值都 `comparative:false`，还不足以校准模拟。**已确认旧引擎胜负规则错位**：游戏主将阵亡即分胜负、8 回合双方主将活着=平；旧引擎是全员死才 kill、否则按余兵选判胜。旧 50 场按主将存亡**事后重分类**为 1 胜 7 负 42 平（不是重跑）。**下一步先读 [NEXT_TASKS.md](NEXT_TASKS.md) 与 [docs/BATTLE_GAP_ANALYSIS.md](docs/BATTLE_GAP_ANALYSIS.md)**；§9 旧“下一步”已被 NEXT_TASKS 取代。机器清单：`cua/next-tasks.json`；最新 `npm test` 31/31。
> **2026-12-30 11:55 更新**：已按真实规则修正引擎并重跑；随后补入 **兵书进阶红度**（50级每红3%：伤害按红度差、治疗按自身红度），用同种子重算 50 场：**4胜4负42平**（8场主将阵亡提前结束，8场副将仍活着；旧 11:39 已废弃）。`docs/RESULTS.md`、首页/结果页已更新；详见 [docs/RED_STAR_ADVANCE.md](docs/RED_STAR_ADVANCE.md)。

---

## 0. 最新接力状态（2026-12-31 10:15 CST，Windows DSH 交接给主 DSH）

> **2026-12-31 18:10 最新（Windows DSH，覆盖本节下面旧进度）**：按用户“先采集另外5份战报”的指示，已在同盟战报搜索（SP曹操/SP貂蝉/SP卢植；兵种不限、胜负不限、**战报范围=仅敌方**）中采集 **006–010** 五份新鲜 PvP；每份都存了 summary/stats、完整详细日志（OCR 拼接 444–921 行）、六将预览、按用户提示从准备日志读兵书/装备、回合1六将长按面板，并建了 case input/truth/selection/iter/report。**005 仍按用户指示跳过（不计 accepted/usable）**。
>
> - **批次进度**：`candidateScanned=10`、`accepted=9`、`extracted=9`、`iterationsRun=12`、`pass=0`、`notConverged=4`、`blockedInput=5`、**`usableCount=4`**。**选样口径警示**：本轮为剔除大量城防守军/駐城部队，用了「仅敌方」而非正式50份规则的「不限」；应否把006–010计入正式50份，需主 DSH 确认；batch 已有 `freshSet` 记录，selection.json 也逐份写明。
> - **006**（truth-20261231-006，水路，A吴周泰/孙尚香/凌统 18522→7881，B大汉弓 17373→15949，3回合周泰阵亡，B胜）：按原文补入凌统「**三千世界[推演]**」后 G0 通过；三轮（同2000种子 `rgc3-block-20261231-2000`）均 FAIL → **NOT_CONVERGED**。P(B胜)=0.89、回合中位6 vs 实际3、总余兵23777.5 vs 23830（过）、杀敌20648 vs 20353（过）、治疗7362.5 vs 9314（失败）——B SP·貂蝉实际余兵1344/治疗3469，模型2000场中位余兵0/治疗0（低兵貂蝉过早阵亡）；另有水战/战船未建模、G7 mechanismCoverage 未评估。无安全单点修复，按 RGC-3 不跑第4轮。
> - **007**（truth-20261231-007，水路，A蜀SP关羽/马岱/SP法正 18078→10883，B大汉弓 24720→17373，8回合平）：G0 缺 法正「会心一[推演]」（原文已取：S主动50%；我方武力最高单体35%会心1回合、90%概率必中2回合、+50武力2回合）与 马岱「斩马刀[锋啸]」特技 → **BLOCKED_INPUT**。
> - **008**（truth-20261231-008，水路，A吴甘宁/程普/太史慈 26022→3494，B大汉弓 27408→23556，8回合甘宁阵亡，B胜）：G0 缺 太史慈「破阵一十二[推演]」（原文已取：S突击40%；普攻后我方武力最高单体39%破阵1回合；对敌方统率最低单体147%兵刃）与「太玄生符[轻盈]」「卷毛赤兔马[迅疾]」特技 → **BLOCKED_INPUT**。39%破阵是数值化破阵，现有 pierce 为布尔，不能静默近似。
> - **009**（truth-20261231-009，空地，A群袁术/公孙瓒/SP袁绍 30000→14213，B大汉弓 30000→28527，3回合袁术阵亡，B胜）：**双方30000满兵，comparative=true（新增满兵样本，truth 总数10、comparativeReports=2）**；G0 缺 袁术「破阵二十二[推演]」原文、公孙瓒第三兵书（日志只见 九变/诱敌之策/速战）、以及 黄骠马[轻盈]/文绣披[祝福]/思召刀[号令] 特技 → **BLOCKED_INPUT**。
> - **010**（truth-20261231-010，7级木材，A吴周泰/凌统/孙尚香 17604→5828，B大汉弓 28511→25878，3回合周泰阵亡，B胜）：**B曹操/貂蝉/卢植均4红（本场特有）**；G0 缺 凌统「兵刃二十[推演]」（原文已取：S主动50%；敌方兵力最低单体300%兵刃）与「爪黄飞电[迅疾]」特技 → **BLOCKED_INPUT**。
> - **引擎/结果**：引擎文件未改，sha256（LF）仍 `dcc31d46024d984a3994bf16232a8bdb71e37be68d74cb9625575aa848598558`（本地 CRLF raw `e4cfff21…`，iter/ledger 用 raw）；锁定总体仍 **5胜3负42平**；`npm test` **46/46**、`npm run typecheck` 通过。
> - **赛季机制口径（用户补充 2026-12-31）**：本赛季有自定义技能的特殊技能——[推演]战法属赛季自定义战法/词条系统（对应「龙舆争衡」），**不是 wiki 漏录**；以后 G0 以该场战报「查看」原文为准、按实例保留词条，同名是否同效逐场核对。详见 [calibration/notes/2026-12-31-season-custom-tactics.md](calibration/notes/2026-12-31-season-custom-tactics.md)。
> - **下一步**：① 按原文补 会心一/破阵一十二/破阵二十二/兵刃二十 与 006–010 未映射装备特技，并补 009 第三兵书；② 重跑 007–010；③ 006 的根因是低兵貂蝉保护/离月治疗与水战机制，需和现有 离月/桃园结义/水淹七军 锚点一起做最小机制包；④ 请主 DSH 确认「仅敌方」freshSet 是否计入正式50份。

> **2026-12-31 16:56 用户指示更新**：**跳过 RGC3-DHG-005，不再找回面板/不建正式 case**；batch 仍 `accepted=4/usableCount=3/iterationsRun=9`。005 已采 summary/stats/详细日志（本地 run）继续作为机制锚点；已生成 `calibration/anchors/overflow-anchors-003-004-005.{md,json}`（003/004/005 离月/桃园结义/水淹七军逐次触发、水攻/决战、逐回合治疗，总量与统计页对齐）。下一步按主 DSH 路线做最小资料包→机制修复，不再卡 005 输入。


> **10:30 主 DSH 路线重排**：先补「当前三根因的最小资料包」，不是先全量清 87/131/30 缺口。顺序：005输入→补离月/桃园结义/水淹七军锚点→修机制→用005满兵验证→继续扫50。详见 [docs/NEXT_STEPS_2026-12-31.md](docs/NEXT_STEPS_2026-12-31.md)。

> 本节覆盖后面旧段落中的进度数字；旧文保留作历史。更细的 005 证据见 [calibration/notes/2026-12-31-rgc3-dhg005-inprogress.md](calibration/notes/2026-12-31-rgc3-dhg005-inprogress.md)。
> 本节覆盖后面旧段落中的进度数字；旧文保留作历史。更细的 005 证据见 [calibration/notes/2026-12-31-rgc3-dhg005-inprogress.md](calibration/notes/2026-12-31-rgc3-dhg005-inprogress.md)。**给主 DSH 的单页 HTML 回望（37 轮：学到了什么 / 还差什么 / 待确认什么）**：[docs/RGC3-rounds-review-2026-12-31.html](docs/RGC3-rounds-review-2026-12-31.html)。**给主 DSH 的单页 HTML 回望（37 轮：学到了什么 / 还差什么 / 待确认什么）**：[docs/RGC3-rounds-review-2026-12-31.html](docs/RGC3-rounds-review-2026-12-31.html)。

- **P0**：`W-P0-01`、`W-P0-02` 已完成；`W-P0-04` 已从任务板删除。**唯一剩余 P0 = `W-RGC3-50`**（50 份大汉弓战报）。
- **批次进度**（`calibration/batches/RGC3-DAHANGONG-50/batch.json`）：`candidateScanned=5`、`accepted=4`、`extracted=4`、`iterationsRun=9`、`pass=0`、`notConverged=3`、`blockedInput=1`、**`usableCount=3`**。
- **已完成 case**：
  - `RGC3-DHG-001`（truth-001）：旧口径残兵局 `BLOCKED_INPUT`，`usable=false`。
  - `RGC3-DHG-002`（truth-003，满兵 30000 vs 30000）：三轮 **NOT_CONVERGED**；iter-03 仅 G4 每将余兵失败。已修 离月 evtTarget、承天靖世统率防御。
  - `RGC3-DHG-003`（truth-004，鏖战4场第三场 21:41:30，残兵）：三轮 **NOT_CONVERGED**；iter-01 基线 FAIL；iter-02 修 `非攻制胜`（友军触发 + 武力最高者过滤 + 按造成伤害者武力缩放）；iter-03 修 `桃园结义` 三分支独立判定（`choicesIndependent`）。iter-03：总余兵/机制/结局/回合通过；杀敌 25815 vs 55314、治疗 15113 vs 35931、perUnit A貂蝉/B关羽失败。`inputHash=7598e1ca…`。
  - `RGC3-DHG-004`（truth-005，鏖战4场第二场 21:34:36，残兵，第3回合关羽阵亡→A胜）：三轮 **NOT_CONVERGED**，iter-02/03 为同引擎确认轮。**第37轮复核更正**：马岱为普通马岱（无SP徽章）且为 **5黄星=0红**（不是4红）；关羽4红/法正5红。更正后重跑：outcome P(A胜)=0（2000场全8回合平）；总余兵 34750 vs 34675（误差75，通过）；杀敌 24306 vs 16073；治疗 14391.5 vs 4099；perUnit A貂蝉5447 vs 7838、B关羽6136.5 vs 0失败。`inputHash=6df96e11…`。
- **当前引擎**：`third_party/sgs-pei-jiang-engine.js` sha256=`dcc31d46024d984a3994bf16232a8bdb71e37be68d74cb9625575aa848598558`；锁定模拟结果 **5胜3负42平**（桃园结义独立判定后）；`npm test` **45/45**、`npm run typecheck` 通过。
- **最新提交**：`253227f`（RGC3-DHG-004 truth-005 初版）+ 本次交接提交（见 `git log -2`；已推送 origin/main）。工作区干净。
- **下一份进行中：`RGC3-DHG-005`（尚未建 case）**
  - 「鏖战4场」**第一场**：2026-12-30 **21:31:35**，**空地(1054,1069)**，**平**，**双方各 10000×3 = 30000 vs 30000 满兵**（`comparative=true` 候选）。
  - A 大汉弓 5/5/5 红；B 蜀 SP·关羽（主将，4红）/ 马岱（0红，5黄星，普通）/ SP·法正（5红），玩家 `聚義｜贤弟`。
  - 证据 run：`cua/evidence/20261230-184538Z-rgc3-dhg005-first`（本地、不入 git）。已取：summary/stats 截图、**917 行完整日志**（准备194 + 回合723；8回合，末行平局）、150 帧 OCR/stitch；红度放大图。
  - 已读出：startTotal 60000、remainTotal 47658、totalKills **57076**、totalHeals **44734**；A 25954/伤兵185、B 21704/伤兵2673；六将统计与逐来源伤害（离月9883、桃园结义3226、水淹七军23963+决战3743、承天靖世7090、以寡敌众1431、密计诛逆584+337、齐射435、普攻6384）见 005 进行中记录。
  - **尚未做**：第一场回合1六个长按面板（游戏停在详细战报「回合一」顶部；行动顺序 法正→关羽→马岱→卢植→曹操→貂蝉）、`RGC3-DHG-005/selection.json/input.json/iter-01..03/report.md`、truth-006、ledger/batch/modelFindings 更新。
- **核心未解根因（按优先级）**：
  1. `离月` 的 `overflowDiv=10000` 是占位；实际 003 离月 4336、004 第3回合 7027 击杀关羽，模型量级/目标远不足。
  2. `桃园结义`「我军累计溢出治疗量」缩放（`tactics_parsed.json` `_todo`）：需 team-wide 溢出聚合 + 独立 reset；影响 A 曹操伤害与貂蝉/卢植治疗。
  3. `水淹七军` 多实例持续伤害/决战：004/005 中远高于模型。
  这三个缺口导致 003/004 damage/healing 与 perUnit 失败；005 是第三个可用于共同校准的样本。**不要为单份战报调占位常数**；需用多份锚点一起校准。
- **踩坑/数据口径**：
  - 红度必须放大看星色：黄星=未进阶，橙红=进阶。**马岱：第一/第二场 0红（5黄），第三场 5红**；关羽：第一/第二场 4红（4橙+1黄），第三场 5红。
  - 游戏内为普通「马岱」（无SP徽章）；003 input 的 `SP·马岱` 为早期误读（冻结不改名，适配器有兼容别名）；004 已用正确名并更正红度。
  - 第二场（004）阵亡后法正686/马岱323 的“主将阵亡额外损失”计入损失但不计入敌方杀敌：A杀敌12628 = B损失12616 + B救援1021 − 1009。
  - 满兵/残兵、红度差异都按批次规则取用；`comparative` 只在双方满兵时 true。
- **下一步（主 DSH 接手即可）**：① 按 005 记录继续读回合1面板并建 case；② 跑 005 三轮（预计仍会暴露同一 overflow 缺口）；③ 用 003/004/005 三个锚点校准 离月/桃园结义 溢出与 水淹七军；④ 继续按时间倒序取 50 份（005 之后尚未扫描更早独立战报）。任务板以 `NEXT_TASKS.md` 与 `cua/next-tasks.json` 为准。

---

## 1. 一句话现状

- **第一阶段（已上线、公网验收）**：可逐字段标记/评论的 Wiki + PK 通用战斗模拟器 + 满红大汉弓对五队各 10 场的可复现战报，主站在 <https://sg.liulesi.cc/>。
- **第二阶段（已入库，真机只读采集已跑通 10/20/30/40，三类缺失目标 pilot 各 3 项完成，装备特技替代入口打通，游戏内观测已入 wiki，真实战报真值已入库）**：Windows DSH 的 CUA 游戏工作流（项目技能、helper、任务、未验证菜单提示、缺失目标、证据包协议）。2026-12-29 23:10 在 Windows 真机完成两次只读窗口探测；23:18 用户以管理员身份重启 DSH 后权限恢复，完成 好友→尚书台 的实际查询与提取，随后完成 武将→名鉴→武将详情、个人战报→同盟战报→战报搜索→郭嘉结果。23:42–23:57 完成缺失目标 pilot：武将/战法/装备特技各 3 项，验证 helper 后又抓 3 项。00:00–00:08 打通尚书台查不到的装备特技替代入口（库藏→装备→深衣→查看→**长按特技标签**，雍雅效果已拿到；货布商店珍奇物资可看 考工记注·雍雅 的获取说明）。00:13–00:26 将 19 条游戏内观测结构化存入 wiki（`gameObservation`），并打通同盟战报→详细战报并保存 2 场真实战报真值（含版本上下文，均标注非满兵基线）。已把 20 个页面 / 28 条 verified 边写入 `cua/game-map.json`，详见 §11.3。

---

## 2. 用户的原始目标

> 创作“三国志战略版”模拟器，模拟不同阵容战斗结果；先搜集所有角色的属性/兵种/兵书/技能/阵容、所有战法、所有宝物与特技；默认 PK 赛季，先不考虑剧本特殊加成；完整模拟战斗机制（指挥/被动/阵法/兵种/主动/突击、增伤/减伤/控制/状态、建筑/士气、技能联动）；先做信息收集与整理工具，整理成外部可访问的 Wiki；每一项有标记/评论区，用户会标出错资料。

第一阶段两个目标：
1. 可供标记/评论的资料库 Wiki。
2. 满红大汉弓分别对战满红皇马枪 / 法官盾 / 五谋骑 / 麒麟弓 / 香香吴骑，各 10 场模拟结果，外网可访问。

之后追加：
3. 代码提交到 <https://github.com/odysliu/san_sim>。
4. 做 Windows 下自动操作《三国志·战略版》官方 PC 端的工具：能读界面元素/多层菜单，能点尚书台、武将名鉴、联盟战报搜索等入口，采集说明/战报/详细战报；先做基础，真机再迭代。

---

## 3. 已确认的决策（不要重新问）

| 日期 | 问题 | 用户拍板 |
|---|---|---|
| 12-29 | 资料口径 | 2026-12 社区快照为底，官方核对；逐条标来源/置信度 |
| 12-29 | 六套阵容口径 | 我选一套主流顶配并公开锁定，用户可在 Wiki 评论纠错 |
| 12-29 | 标准战场 | 标准满配：满城建、无九八、士气 100（Lv50、5红、10000兵、满战法/兵书、兵营10；双方统一） |
| 12-29 | 站点方案 | `sgs.liulesi.cc` 接本机 Node+SQLite，经现有 Cloudflare 隧道 |
| 12-29 | 评论权限 | 公开读、匿名昵称写（昵称 + 限流 + 浏览器内删除凭据） |
| 12-29 | 目标客户端 | 官方 PC 桌面客户端 **S3Client.exe**，不是安卓模拟器 |
| 12-29 | 界面元素路线 | 视觉语义树为主，同时保留一次 UIA 探测（不依赖 UIA） |
| 12-29 | 桌面工具技术栈 | 先问了 DSH 官方 CUA → 用户最终选 **只做 Windows DSH 的 CUA 工作流**，**不交独立 exe**、不做 Python/C# 桌面程序 |
| 12-29 | 操作边界 | 只读 + 可逆玩法操作；**可逆玩法要逐类白名单**（当前白名单为空） |
| 12-29 | 数据回流 | 本地证据包，审后再入库；不自动上传 |
| 12-29 | 真机联调 | 用户另开 Windows 环境，在 Windows 起另一个 DSH 拉 GitHub 代码来调试修改 |

用户明确不喜欢「没先问就选方案」：选型/关键动作先给选项；本次已经拍板的别反悔，未拍板（如把哪些可逆动作加入白名单）继续问。

---

## 4. 第一阶段：已完成的东西

### 4.1 线上入口

- 首页 <https://sg.liulesi.cc/> / <https://sgs.liulesi.cc/>
- 首轮战报 <https://sg.liulesi.cc/results>（5 路 × 10 场）
- 标记总览 <https://sg.liulesi.cc/review>
- 数据质量 <https://sg.liulesi.cc/data>
- 模拟器 <https://sg.liulesi.cc/simulator>

> 刚刚新建 `sgs.liulesi.cc` 时这台 Mac 的 DNS 负缓存要等；`sg.liulesi.cc` 是当场验证过的备用短链。公网 1.1.1.1 / 8.8.8.8 能解析两者。

### 4.2 资料量与覆盖

| 类别 | 主快照 | 补充 | 合计 | 可推演/引擎已解析 |
|---|---:|---:|---:|---:|
| 武将 | 257 | 23 | 280 | 193 |
| 战法 | 417 | 50 | 467 | 335 |
| 装备特技 | 111 | 2 | 113 | 69 |
| 军师技 | 63 | — | 63 | 不计入本轮模拟 |
| 推荐阵容 | 1336 | — | 1336 | 131/136 套模板可跑 |
| 兵书 | 73（sg-web 快照） | — | 73 | 见引擎 |
| 缘分 | 20（sg-web 快照） | — | 20 | 见引擎 |

- **主快照**：三略库 SLGSIM 陆服简体（sanzhan.slgsim.com，标注 2026-12-02，2026-12-29 采）。每一条保留 `sourceUrl`。
- **模拟快照**：bestcy/sg-web 2026-12-15（136 模板、73 兵书、20 缘分、73 装备原语等）；引擎 `third_party/sgs-pei-jiang-engine.js`（easychiu/sgs-pei-jiang，10509 行社区拆解）。
- 合并规则/别名/已知异常/许可风险：见 [docs/SOURCES.md](docs/SOURCES.md)、[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)、[docs/METHODOLOGY.md](docs/METHODOLOGY.md)。

### 4.3 首轮固定基线

- Lv50、5 红（50级点 + 5红 = 100 自由属性点/将）、每将 10000 兵、满战法、满兵书、兵营 Lv10、城建满（武智统速 +20）、同阵营 3 人 +10%（混编不触发）、士气 100、**无九八、无剧本、无军师技、无装备特技**。
- 种子 `20261229..20261238`，五路共用；每场可从 `/battle/<battleId>` 看逐回合文字与统计。
- 无装备特技是统一公平口径，**不等于游戏内真正的“顶配”**；已在页面/`docs/RESULTS.md` 写明。
- 阵营按三略库 12-02 校正：大汉弓全汉 +10%；皇马枪是混编（SP皇甫嵩汉、SP马超/许攸群）**不触发** +10%。结果 `factionPatches` 有明细。
- 三处配速代理：大汉弓 SP卢植 +10速（90统）、五谋骑 SP荀彧 +30速（70智）、香香吴骑 孙尚香 +5速（95武）。凌统自带先攻：前3回合凌统先动，第4回合起孙尚香先（种子 20261229 验证）。
- **判定（2026-12-30 已修正并重算）**：主将阵亡即分胜负（即使副将仍有兵）；8回合结束双方主将均存活＝平，不再按剩余兵力判胜。另已补兵书进阶红度（50级每红3%，伤害按红度差/治疗按自身红度）。50 场最新结果 **5胜3负42平**；8场因主将阵亡提前结束，8场副将还有兵。社区模型不是官方服务器。

### 4.4 首轮结论

| 对阵 | 大汉弓 胜 / 平 / 负 | 平均余兵 汉/对 | 战损交换 |
|---|---:|---:|---:|
| 皇马枪 | 0 / 10 / 0 | 25,944 / 25,804 | 1.03 |
| 法官盾 | 0 / 10 / 0 | 20,369 / 27,725 | 0.24 |
| 五谋骑 | 0 / 8 / 2 | 16,467 / 23,543 | 0.48 |
| 麒麟弓 | 0 / 10 / 0 | 19,251 / 22,149 | 0.73 |
| 香香吴骑 | 5 / 4 / 1 | 20,038 / 14,448 | 1.56 |
| **合计** | **5 / 42 / 3** | — | — |

2026-12-31 引擎修复（RGC-3）后重算 50 场：**5胜3负42平**（8场主将阵亡提前结束，8场副将仍有兵）。旧 `11:39` 已废弃；完整阵容/逐场表见 [docs/RESULTS.md](docs/RESULTS.md)。

### 4.5 站点/工程

- 前端：React 19 + Vite 8（`src/`）。后端：Node HTTP + `node:sqlite`（`server/index.mjs`）；模拟核心 `server/sim-core.mjs`。
- 评论 API：`/api/comments`（GET/POST）、`/api/comments/summary`、`/api/comments/all`、`/api/comments/export.csv`、`DELETE /api/comments/:id`（需 X-Delete-Token）。
- 模拟 API：`POST /api/simulate`（6 套锁定 + 131 套可推演模板、红度0-5、兵营0/5/10、场数1-50、种子；默认不含装备）。
- SQLite：`data/comments.sqlite3`（被 ignore；当前 0 条评论）。评论 API 有 IP 摘要限流、纯文本转义、删除 token。
- 本机常驻：LaunchAgent `com.odys.sangoku-sim`（plist 在 `deploy/`，**不是**放在 `~/Library/LaunchAgents`，该目录 root 不可写；重启后运行 `deploy/ensure-server.sh`）；Cloudflare 隧道 `dsh` 的 ingress 有 sgs/sg → 127.0.0.1:8794。
- 只读 Git 镜像（附带，不是 GitHub）：`https://sg.liulesi.cc/git/sangoku-sim.git`；dumb HTTP 通过 Cloudflare HTTP/2 会卡，需 `git -c http.version=HTTP/1.1 clone ...`。
- GitHub 初始仓库带 **LGPL-2.1 LICENSE** 与一行 README；已把两段历史 merge（commit `de4d3b8`），随后所有提交在此之上。第三方数据/引擎的许可见 `THIRD_PARTY_NOTICES.md`，不等同于 LGPL。

### 4.6 验证与构建

```bash
npm install
npm run build        # simulate -> build-data -> build-cua-targets -> vite build
npm test             # 19 tests（数据 / 模拟 / 评论 API / CUA helper）
npx tsc --noEmit
npm start            # 127.0.0.1:8794（需先 build；线上服务已由 LaunchAgent 常驻）
```

最近一次确认：19/19 tests 通过；`/api/health` `{"ok":true,...}`；`public/data/wiki.json` 与公网内容 sha 一致（2026-12-29 22:30 左右）；本站 Git 镜像与 GitHub 均到 `99ce6ca`（提交本交接文件后会有新 commit，请 `git log -1`）。

---

## 5. 第二阶段：Windows DSH CUA 工作流

### 5.1 路线与边界

- **只做** Windows DSH 的 CUA 工作流；没有独立 Windows GUI/exe。运行时由 Windows DSH 提供 `cua_run_code` 全局 `cua`（或 PTC 模式里的同一个 cua 对象）。
- 官方 DSH 0.3.0-rc.4 文档：Computer Use 支持 macOS 14+ 与 **Windows 11 x64**，**不支持 WSL**；Windows provider 用 .NET helper + Windows UI Automation；建议 **PTC 模式**；`getApp` 会弹应用授权，拒绝就停；UAC/提权/管理员权限会拦，不能绕；Windows 下没有 `systemInput` 能力。
- 公开实测（[Xushengqwer/AutoFetch](https://github.com/Xushengqwer/AutoFetch) 的 `docs/TECHNICAL_DEEP_DIVE.md`，2026-10）：S3Client.exe 是 EJOY2DX，窗口类 `EJOY2DX`，仅一个顶层窗口、内部 Win32 子控件为 0、未链接 UIAutomationCore/oleacc → UIA 读不到内部元素。**真机必须用 `probeGame` 复核，不能当既成事实。**
- 因此：先试 `getAccessibilityTree` 并留证（大概率是窗口壳）；转**视觉语义树**：模型看截图，给每个可见入口写 `label/kind/box[0..999]/confidence/可选parent/clickable` 存入 `observations.jsonl`。不是系统原生无障碍节点，不许这么宣称。
- **窗口可伸缩、非全屏**：每次截图后点；坐标用 0–999 千分位 + `relative:true`；窗口改变大小就重新截图，旧 box 全部作废。
- 目前**没有独立 OCR 管道**：语义树是模型视觉读取截图的产物；真要自动批量文字提取，等真机确认后再加 Windows OCR。
- 数据：`cua/targets.json` 由质量报告生成：87 个武将、132 条战法、44 条特技等未进入模型目标；另有缺头像 23、队伍未注明字段 1004、`SP·卢植` 赛季 S1 可疑。
- 文档：总说明 [docs/WINDOWS_CUA.md](docs/WINDOWS_CUA.md)；项目 skill `.agents/skills/san-sim-cua/SKILL.md`；参考 `.agents/skills/san-sim-cua/references/{semantic-tree,extraction,evidence}.md`。
- 本地证据：`cua/evidence/<runId>/`（manifest、probe、screenshots、a11y、observations.jsonl、navigation.edges.jsonl、extracts、report.md）。**该目录被 .gitignore 忽略，不自动上传，不提交截图原包**。要回传用 zip 给用户。

### 5.2 必须修守的安全边界

读 `cua/action-policy.json`（硬规则）：
- 可无需再确认：只读导航（打开菜单/页签、展开折叠、滚动、筛选、在已确认的搜索框输入关键词、打开详情、回退），截图/探测。
- **reversibleWhitelist 当前为空**。用户选了“只读 + 可逆玩法操作”，但没逐类点名；要执行扫荡/打野等必须先向用户说明并取得同意后加入白名单，一次只做白名单项。
- 永远禁止：充值/购买/兑换/花元宝；抽卡/招募；聊天、邮件、好友申请；同盟管理；发兵、出征、驻守、扫荡、打野、征兵、城建升级、委任、战斗结算；删除；输入账号/密码/验证码。
- 误点风险：宁可停下问用户，不要为了导航去点语义不明的按钮。每次点击前必须当前截图 + 高置信标注；点后看新截图再决定。

### 5.3 Windows 上的启动（给接力 DSH）

1. Windows 11 x64（不是 WSL）有 DSH，游戏 `S3Client.exe` 已登录并打开、窗口可伸缩、未全屏。
2. 在 Windows DSH 会话里把 cwd 放在克隆的仓库根：
   ```powershell
   git clone https://github.com/odysliu/san_sim.git
   cd san_sim
   git log -1 --oneline
   ```
3. 确认 DSH 的自动电脑操作开启。新开会话让 skill 目录刷新（应看到 `san-sim-cua`）。
4. 先 `skill("computer-use")`，再 `skill("san-sim-cua")`，读 `cua/tasks/00_probe.md`；按它和 `SKILL.md` 做。
5. 可直接发这段给 Windows DSH：

   > 请先加载 `computer-use` 和 `san-sim-cua` 技能，按 `cua/tasks/00_probe.md` 做首次只读探测。游戏已经打开，窗口可拉伸。不要点击任何东西；先截图、探测一次 UIA、建立 `cua/evidence` 的 run，把 run 目录和看到的界面元素告诉我。需要应用授权就先问我。

6. 首次 run 只做 `probeGame(cua, run)` → 看一眼截图 → `recordObservation`（可以 elements 为空）→ 不点击。把 `run.dir`、`probe.json` 摘要（窗口 bounds、截图 width/height、UIA textLength）、candidate 列表和观察给用户。
7. **用户授权 `cua.getApp` 后**再进入菜单：先 10_shangshutai → 20_general_codex → 30_alliance_report_search → 40_battle_detail。顺序可按用户指定调整。
8. 每次点击后记录 verified 边；只有经过人工复核的真机验证结果才整理进 `cua/game-map.json` 的 `pages`/`edges`。`knownHints` 是公开攻略的未验证提示，**不能写进已确认图**。

### 5.4 交接时要向用户汇报

- 这次 run 目录、runCounts；当前 app/window/尺寸/候选列表；UIA 是否为空；观察到的画面元素（label/kind/box/置信度）；验证过的边；提取原文/字段；unresolved；下一步。
- 若失败：卡在哪一步，是窗口找不到、授权被拒、UIA 不可用、截图失败、UAC/提权还是别的。不要静默换路。
- 代码/文档改动用 `git add ... && git commit -m ... && git push github main`；如需更新站内镜像再 `git push origin main`（origin 是本机裸仓库）。证据包不要 add 到 git；不要提交 `data/comments.sqlite3`。

---

## 6. 现在尚缺 / 未完成

1. **真机探测、尚书台、武将名鉴、联盟战报搜索、三类缺失目标 pilot、装备特技替代入口、详细战报已完成**：管理员级 DSH 下 UIA 读到 730 字符窗口壳（无游戏内部控件），截图、点击、typeText 均成功；已验证 城市→好友→尚书台→城市、城市→武将列表→名鉴→SP·卢植详情→返回、城市→个人战报→同盟战报→战报搜索→郭嘉结果→城市、城市→更多→库藏→装备→货布商店/武将装备页、同盟战报→行展开→详细战报统计/逐回合（20 页 28 边）。`10_shangshutai` 已取得不战蚀谋/先攻/SP·卢植 三份提取物；`20_general_codex` 已取得武将列表/名鉴筛选/SP·卢植详情；`30` 已验证同盟战报搜索；pilot 抓了 武将 SP·公孙瓒/SP·潘凤/刘焉、战法 奋斧争先/先驱陷阵/固境恩民、装备特技 修身/御策/出奇（各3项），验证 helper 后又抓 定军斩将/丁原/刚毅；`雍雅` 在尚书台查不到，已用装备页长按标签 tooltip 取得“深衣专属，自身速度降低20%，智力提升3%”。提取物都在本机 `cua/evidence/`；`40` 已打通并保存 2 场真值（但不满足满兵30000基线可比）；SP·卢植赛季在所有查看过的页面都未显示，仍未核实。详见 §11。
2. **菜单入口待确认**：公开攻略称尚书台在「主城 → 左下角好友 → 尚书台」；武将名鉴在「主城底部 武将 → 左下角名鉴」；联盟战报搜索在「同盟/联盟战报 → 右上角放大镜 → 武将在最多3名 + 兵种/胜负/范围筛选」。当前 UI 可能已改，必须以截图为准。
3. **字段提取未核对**：五类模板（general/tactic/battle_report/note）尚未和真实界面逐项对照；真机后按 [extraction.md](.agents/skills/san-sim-cua/references/extraction.md) 改。
4. **没有独立 OCR**：视觉语义树靠模型看截图，尚未接 Windows OCR。高批量识别要后续加。
5. **可逆玩法白名单为空**：用户原则同意“只读 + 可逆玩法”，但具体动作还没点名；不要自行填。
6. **多窗口/多账号**：没有真机数据，`pickGameWindow` 默认取面积最大窗口；若多个窗口需用户确认选哪个。
7. 第一阶段已知残余：87 将/132 法/44 技未入模型；主/模拟快照不同日（12-02 vs 12-15）；部分兵书/缘分只有社区旧数据；没有装备特技/剧本/军师技；`SP·卢植` 赛季字段 S1 可疑；1004 队有未注明加点/兵书。
8. **本机 Mac 服务**：重启后若线上挂，运行 `deploy/ensure-server.sh`；DNS 负缓存可先用 `sg.liulesi.cc`；Cloudflare 隧道配置在 `~/.cloudflared/config.yml`（不在 repo 里）。
9. GitHub token 旧 HTTPS token 失效；已用 SSH 别名 `github-odysliu` 推送成功。若再遇到 push 权限问题，别去找新 token；问用户。

---

## 7. 文件地图（接力先看）

| 路径 | 看点什么 |
|---|---|
| `AGENTS.md` | 项目内 agent 的简短硬规则 |
| `HANDOFF.md` | 本文件：总状态/下一步 |
| `docs/WINDOWS_CUA.md` | Windows CUA 的方案、限制、启动 |
| `.agents/skills/san-sim-cua/SKILL.md` | 真正加载的工作流规则 |
| `.agents/skills/san-sim-cua/references/` | semantic-tree / extraction / evidence |
| `cua/tasks/00_probe.md` | 首个只读探测 prompt 流程 |
| `cua/tasks/{10,20,30,40}_*.md` | 尚书台 / 名鉴 / 联盟搜索 / 详细战报 |
| `cua/san_sim_cua.mjs` | helper（run、probe、截图、相对点击、observation、edge、extract、report） |
| `cua/action-policy.json` | 只读与可逆玩法硬边界 |
| `cua/game-map.json` | 未验证 hints + 待填 pages/edges |
| `cua/targets.json` | 缺失目标清单（87/132/44） |
| `cua/evidence/.gitkeep` | 证据根目录；其内容 ignore |
| `docs/RESULTS.md` | 首轮 5×10 表、六套锁定阵容、battleId |
| `docs/METHODOLOGY.md` | 数值口径、配速代理、阵营校正、引擎边界 |
| `docs/SOURCES.md` | 来源、别名、已知异常 |
| `README.md` | 项目总览、运行、路由、第一阶段交付 |
| `src/`、`server/`、`scripts/`、`tests/` | 网站、API、管线、回归测试 |
| `public/data/wiki.json`、`public/data/battle-logs/` | 生成的资料与 50 场完整战报 |
| `data/raw/slgsim-2026-12-02/` | 三略库采集快照 |
| `data/sources/sg-web-2026-12-15/` | 模拟快照（catalog + engine JSON） |
| `data/curated/locked-lineups.json` | 锁定六套阵容、来源、baseline、notes |

---

## 8. 提醒 / 不能踩的坑

- 不要把公开攻略的 `knownHints` 当已验证事实；不要凭印象写 `pages/edges`。
- 不要用固定像素坐标，不要假设窗口尺寸；每个点击前 retake screenshot，再用 `relative:true`。
- 不要为了“效率”自动连点、批量滚动、跳过 after 截图；`WINDOW_CHANGED`/`STALE_SNAPSHOT`/`SCREENSHOT_REQUIRED` 先重看。`USER_ACTIVE` 就暂停。
- 不要用内存读取、注入、Hook、抓包、游戏数据文件/缓存分析（AutoFetch 已证伪本地缓存；读内存/抓包是封号红线而且我们不做）。
- 不要用 `shell` 直接合成鼠标/键盘（Win32 代替 cua）——用户选了 DSH CUA；也不要绕过应用授权。
- 不要把 `data/comments.sqlite3`、`cua/evidence/*`、`*.log`、`node_modules` 提交。
- 不要以“已完全模拟官方服务器”宣传；数字是社区模型推演，不等于官方。
- 开工前先 `git status`；现有改动若不是你做的先停。保留用户的选择和历史；有选型问题先给选项问用户。

---

## 9. 下一步（按优先级）

> **2026-12-30：本节已被 [NEXT_TASKS.md](NEXT_TASKS.md) 取代。** 以那份为准。

> 2026-12-30 00:12 更新：`雍雅` 等尚书台未命中的装备特技，可从 主城更多→库藏→装备→搜索装备名→查看→武将装备页→**长按特技标签**（按住1.3秒，按住时截图）取得 tooltip；替代路径已写入 `references/capabilities.md` 与 `game-map`（17页23边）。`holdToReveal` helper 已实测。下一步：继续用 helper 抓更多缺失目标，或做 `40_battle_detail`。

1. **Windows DSH**：`git clone` → 新会话 → 读 `computer-use` + `san-sim-cua` → 跑 `00_probe`（只读）→ 回传 `cua/evidence/<runId>/` 摘要（截图、窗口信息、UIA textLength、候选）。
2. 根据首次截图：确认/修正 `game-map` 的可见入口与窗口选择；把当前页面元素填进 observations。
3. 逐步跑 `10_shangshutai`、`20_general_codex`、`30_alliance_report_search`、`40_battle_detail`；每步只读、保存原文、记录 verified 边。
4. 用真机返回的原文/差异去对照 `cua/targets.json` 和 wiki 的缺失字段；人工审核后再入库（不是自动导入）。
5. 真实入口稳定后，再考虑自动批量/OCR/可逆玩法白名单扩展；白名单需用户逐类确认。
6. 维护者合并前跑 `npm test`、`npm run build`；不要破坏首轮战报的可复现性（种子/锁定阵容/引擎快照 hash 保持原样）。

---

## 10. 当前环境与链接

- 工作目录：`/Users/odys/4-farm/sangoku-sim`（macOS 本机；Windows 端是另一个 clone，不要用此绝对路径作为 Windows 路径）
- GitHub: <https://github.com/odysliu/san_sim>（`github` remote；本机用 SSH host alias `github-odysliu`）
- 站点：<https://sg.liulesi.cc/> · <https://sgs.liulesi.cc/>；战报 `/results`；评论 `/review`；数据 `/data`；模拟器 `/simulator`；来源 `/sources`；机制 `/mechanics`
- 健康检查：`https://sg.liulesi.cc/api/health`（2026-12-29 23:01 CST 查：ok）
- 代码测试：`npm test` 19/19（2026-12-29 23:0x 的 HEAD `99ce6ca`）；此交接文件提交后的 head 以 `git log -1` 为准。

## 11. Windows 真机接力记录（2026-12-29 23:25 CST）

- 工作目录 `E:\dsh\san_sim`，接手时 HEAD `34ea563`；已 `npm install`，`node_modules` 在本地。
- 已完成两次**只读、零点击**的 `00_probe`：
  - `cua/evidence/20261229-150441Z-probe/`：observations 1（视觉标注 12 个入口）、edges 0；截图 1722×1004，windowId 395602。
  - `cua/evidence/20261229-151044Z-probe2/`：用户普通重开游戏后的复核；observations 0、edges 0；截图 1722×1002，windowId 985546。
  - 两个 run 都保存在本机且被 `.gitignore` 忽略，未上传。
- 两次都拿到截图；`win.getAccessibilityTree()` 均返回 `PERMISSION_DENIED: The window belongs to a process with higher privileges than the CUA helper; only screenshots are allowed`（a11y 文本 0 字符）。
- **权限实测**：`S3Client.exe` 嵌入 manifest 含 `requestedExecutionLevel level="requireAdministrator"`；其进程完整性 High (0x3000)，Explorer/DSH/`dsh-cua-windows.exe` 都是 Medium (0x2000)。用户即便“普通双击”也会被 manifest 提升。仅截图可用，UIA 与窗口级点击/键盘会被拦；不能绕过。
- **权限已解决**：用户于 23:18 左右以管理员身份重启 DSH。之后 UIA 返回 730 字符（只有窗口标题栏、最小化/最大化/关闭窗口壳；没有游戏内部控件），窗口级 `click` 与 `typeText` 成功。此前“普通重启”无效是因为 S3Client 的 manifest 自抬到 High；同级后即可操作。
- 已在 Windows 修好并验证：7 处 `new URL(import.meta.url).pathname` → `fileURLToPath(import.meta.url)`（`server/sim-core.mjs`、`scripts/simulate.mjs`、`scripts/build-data.mjs`、`scripts/build-cua-targets.mjs`、3 个测试文件）；`saveScreenshot()` 按字节魔数决定扩展名（CUA 源图为无扩展名 WebP）；`engineSha256` 对 LF 归一化后再哈希，避免 Windows CRLF 改哈希；CRLF 下的前导 frontmatter 正则已兼容。
- 验证结果：`npm test` **20/20**、`npm run typecheck`、`npm run build` 全通过（build 仅重写 generatedAt；已还原自动生成文件，不污染提交）。
- **管理员级 DSH 成功 run**：`cua/evidence/20261229-151800Z-admin-probe/` — observations 13、edges 3、extracts 3（`extracts/tactics/不战蚀谋.json`、`extracts/notes/先攻.json`、`extracts/generals/SP·卢植.json`），report.md 已生成；本机本地，未上传。
  - 已验证边：`city --好友--> friends`、`friends --发送（在尚书台会话输入查询词后）--> shangshutai`、`shangshutai --右上角X关闭--> city`。已写入 `cua/game-map.json` 的 `pages`/`edges`（status=partially-verified）。相对 box、证据 run 均记录在该文件。
  - 尚书台真机结果：查“不战蚀谋”得战法卡（指挥/100%/效果冲突无/自带武将无/传承出处SP公孙瓒/我军群体(3人)/增益）；默认显示一级数值 17.5%/2.5%，点“满级效果查看”后切换为 17.5%→35% / 2.5%→5%（链接变“一级效果查看”），与 wiki 的满级值 35%/5% 一致。查“先攻”得机制回答（与遇袭互相抵消；相关战法 八门金锁阵/工神/国士将风/白马义从/坐断东南/蓄势待发）。查“SP·卢植”得武将卡：汉/5星/御6；骑B 盾C 弓S 枪B 器械S；武力63(+1.04)、智力82(+2.07)、统率86(+2.05)、速度64(+0.55)、政治85(+1.76)、魅力81(+1.65)；武将战法国之桢干、传承战法雁行阵、缘分汉末职忠；“如何获取”页列卡包（名将卡包：完成皇图霸业杨奉救驾后解锁；皇图霸业EX卡包：纵横天下 英雄集结 英雄集结 其疾如风；赛季奖励卡包：无）。**尚书台没有显示赛季字段，SP·卢植赛季仍未核实。**
  - 跑完已点红色X关闭尚书台，画面回到沙盘主城；11 次点击全是只读导航/查询/页签，无禁止动作。
- **管理员级 DSH 成功 run 2（20_general_codex）**：`cua/evidence/20261229-152634Z-general-codex/` — observations 9、edges 6、extracts 1（`extracts/generals/SP·卢植-名鉴详情.json`）；report.md 已生成。
  - 已验证：主城底部“武将”→ 武将列表；列表底部“名鉴”→ 名鉴总览；筛选面板（品质/适性A以上/阵营/统御/类型/获得/动态形象；排序 类别/稀有/统御/阵营；**未见文字搜索框**）→ 勾选“汉”后 40/40；列表可见 SP·卢植 行（汉/等级1/统御6/已招募/骑B 盾C 弓S 枪B 器械S）；点行进入武将详情。
  - 武将详情（SP·卢植）：汉/SP、御6、5星、等级1、体力120/120、已招募；适性新增 水军C；六维/成长与尚书台一致；自带战法 S 国之桢干 等级1 指挥，描述“提升我军统率并获得倒戈和攻心”；另两格未学习；右侧 详情/装备/加点/军师/列传。**名鉴列表与武将详情也都没有赛季字段**。
  - 交互发现：点“武将”后页面切换有约 1–2 秒延迟；`clickElement(waitMs=900)` 的即 time afterShot 仍像主城，必须重新截图确认。详情右上角 X 回名鉴（筛选保留），名鉴右上角“返回”回武将列表，再“返回”回主城。全程只读，未点装备/加点/军师/列传/重塑/传承/兵书/求贤。
- **管理员级 DSH 成功 run 3（30_alliance_report_search）**：`cua/evidence/20261229-153237Z-alliance-reports/` — observations 7、edges 5、extracts 1（`extracts/notes/alliance-search-郭嘉.json`）；report.md 已生成。
  - 真机路径：主城左下“战报”→**个人战报**→右上“只看个人▼”下拉（仅两项：只看个人 / 只看同盟）→“只看同盟”→标题变**同盟战报**（加载约 2 秒）→右上“🔍搜索”→**战报搜索**弹窗→在武将头像区选**郭嘉**→（部队兵种/战斗胜负/战报范围均保持 不限）→点弹窗底部“搜索”→弹窗关闭，顶部出现绿色条件标签“郭嘉,...”+X，列表出现**同盟战报搜索结果**。右上“返回”直接回主城。
  - 已记录可见前两条结果（都 我方败、敌方 郭嘉/太史慈/吕布 均50级）：`2026-12-29 23:33:07` 空地(1258,1360)；`2026-12-29 23:27:54` 1级粮食(1259,1360)。**界面没有显示结果总数/分页计数**，未做批量滚动；未打开详细战报。
  - 战报搜索弹窗结构：武将结果展示 + 添加武将（最多可搜索3名武将）+ 阵营 全部/魏/蜀/吴/群/汉 头像网格；部队兵种 不限/骑兵/盾兵/弓兵/枪兵；战斗胜负 不限/仅胜利/仅失败/仅战平；战报范围 不限/仅己方/仅敌方；底部 搜索 / 上次搜索条件；右上红X。只有“武将”本次实际选了；其余筛选未逐项点。
  - 未点“全部标记已读”（会改已读状态）；全程只读导航。新增已验证页/边已写入 `cua/game-map.json`：personal_reports → alliance_reports → alliance_report_search → alliance_report_results → city。
- 下一步：`40_battle_detail`（从同盟战报搜索结果点一条战报的详细入口；注意不要点 分享/再次挑战）。`cua/game-map.json` 只写有真机证据的页/边，未验证的按钮不要提前写进地图。

### 11.1 缺失目标 pilot（2026-12-29 23:42–23:58 CST）

- run：`cua/evidence/20261229-154222Z-pilot-missing/`（18 observations、2 edges、9 extracts）：`extracts/generals/{SP·公孙瓒,SP·潘凤,刘焉}.json`、`extracts/tactics/{奋斧争先,先驱陷阵,固境恩民}.json`、`extracts/equipment/{修身,御策,出奇}.json`。全部只读取自尚书台；与 wiki 当前值核对：3 将的阵营/星级/统御/六维初值+成长/五兵种适性/战法名/缘分一致；3 法的 max 文本一致；装备中 `修身` 的括号措辞和 wiki 略不同（已写 `diffFromWiki`），`出奇/御策` 文本一致。赛季字段仍未在尚书台显示。
- 三类都可以用**尚书台同一个查询框**：武将卡给六维成长等；战法卡给类型/概率/冲突/自带/传承/适用/效果/目标等（默认一级数值，点「满级效果查看」显示 `a→b`，再点「一级效果查看」切回）；装备特技卡与战法同版式但没有满级链接，`自带武将` 位置显示“特技，珍品级装备可能携带”，文本常含“倚天剑专属，曹操装备时”等。
- 操作摩擦与优化（已写 `.agents/skills/san-sim-cua/references/capabilities.md`）：
  - 进入好友面板后**点左下角绿色竖排「尚书台」快捷入口**到干净的「热点」首页，再从底部输入框查询；不要依赖好友会话的旧滚动位置。此后可在同一问答窗口连续查询。
  - 发送后等约 1.5–2.5 秒再截图；`clickElement(waitMs=900)` 的“即 time” after 可能是旧画面（主城→武将 1–2 秒延迟）；`screenChanged` 可能只是计时器。
  - 长战法文本（固境恩民）在固定高度区被截断，需在文字区按住向上 drag（如 1050,500→1050,410）；`win.scroll` 会 `FOREGROUND_REQUIRED`、`app.activate` 会 `FOREGROUND_DENIED`；切回一级会回到顶部，需再 drag。`dragToReveal` helper 封装了前后截图。
  - 有歧义的关键词会弹“您是否想问”：`郭嘉`→郭嘉/SP郭嘉；`雍雅`→人名 顾雍/简雍（没返回装备特技卡，不算免费成功；换词或换入口）。`网络超时，请重新发送` 是该次 VPN 开启造成，**不是数据不存在**；用户关闭 VPN 后同一词条成功。
- 验证 helper 后的追加 run：`cua/evidence/20261229-155532Z-post-pilot/`（4 observations、1 edge、3 extracts）：`tactics/定军斩将.json`（base 98%/16% → max 196%/32%；主动/35%/兵刃群体/敌军群体3人/自带SP黄忠）、`generals/丁原.json`（汉/3星/御3；骑C盾C弓B枪C器械A；猛击自带+传承；缘分无；3星卡仅 基础信息/如何获取 两页签）、`equipment/刚毅.json`（被动/增益/自己/100%，“有1%概率不受敌军负面状态影响”）。
- 新 helper（`cua/san_sim_cua.mjs`，有 mock 测试）：`askShangshutai(run, win, query)` 一次完成「截图→点输入→typeText→存已输入→点发送→等待→存答案截图」，返回 before/typed/after 与 images；仍需人看截图，不做 OCR。默认布局只适用于 1722×1002（`SHANGSHUTAI_LAYOUT_1722x1002`），resize 后传 inputBox/sendBox。`dragToReveal(run, win, from, to)` 封装长文 drag。`npm test` 已到 **21/21**。
- 本轮范围：`cua/targets.json` 的三个结构化词条类（generalTargets / tacticTargets / equipmentTargets）。`dataFlags.missingAvatars`（23）与 `teamsWithMissingFields`（1004）不是词条类，这次没有抓；`40_battle_detail` 也未做。

### 11.2 装备特技替代入口：库藏/装备/货布商店 + 长按特技标签（2026-12-30 00:00–00:08 CST）

- 触发：`雍雅` 在尚书台只弹出人名候选（顾雍/简雍），非特技卡。用户提示可看 更多/包裹/装备/商店，并明确提醒**不要点错兑换**。
- run：`cua/evidence/20261229-155820Z-equipment-fallback/`（17 observations、8 edges、2 extracts：`equipment/雍雅.json`、`equipment/考工记注·雍雅（特技书）.json`）。
- 已走通（只读，未点购买/兑换/出售/回收/卸下）：
  - 主城底部「更多」→「库藏」→「装备」tab → 底部「装备名称」搜索 `深衣`。玩家持有两件深衣：`深衣（袁术，统率+9.37 魅力+3.25，特技 雍雅）`、`深衣（--，智力+3.64 政治+7.09，特技 荆棘）`。
  - 点深衣行展开：属性、flavor “上衣与下裳连体缝制的服饰，雍容典雅”，按钮 回收（灰）/查看（金）。点「查看」打开持有者(袁术)的 **武将 · 装备页**；右侧 详情/装备/加点/军师/列传。未点「卸下」。
  - **关键：长按特技标签约 1.3 秒 → 在按住状态下截图 → tooltip 原文**：“深衣专属，自身速度降低20%，智力提升3%”（与 wiki effectText 一致）。松开后 tooltip 消失：普通点击、短按、`click({holdMs})` 的 after 截图都抓不到。新增 `wf.holdToReveal(run, win, box, {holdMs:1300})` helper（mouseMove→left down→等→getScreenshot→finally left up），已真机成功（截图 `screenshots/20261229-160441Z-yongya-helper-held.webp`）并加 mock 测试；测试 **22/22**。
  - `库藏→货布商店→珍奇物资`：列表向上拖 3 次（drag 滚动）找到 `考工记注·雍雅`（8 考工残卷，限定兑换 2/3）。点卡片只开详情：库藏 0、类型 特技书、介绍“可对防具深衣使用，使用后获得雍雅特技（但是会清除该装备之前所拥有的特技），不会改变其原有属性。”、兑换次数 2/3、底部“购买”消耗 8（**没有点**）。该详情页不含雍雅具体数值；点文字里的橙色“雍雅”无反应；点弹窗外空白可关闭。`物资回收`/`购买`/`批量出售`/`回收`/`卸下` 全都没点。
  - 其他发现：库藏装备行里短按特技标签无反应；货布商店「返回」回库藏；装备「查看」看的是持有者武将的装备页；库藏右上「返回」回主城。`game-map` 新增 pages：more_menu、kucang_overview、kucang_equipment、general_equip_detail、huobu_shop、huobu_shop_zhenqi、huobu_shop_item；加入 8 条 verified 边（more→库藏→装备→查看→返回、库藏→货布商店→珍奇物资→考工记注·雍雅）。
  - 00:00 跨日游戏自动弹出「今日签到奖励」；用户单独允许一次「确认」但弹窗随后自己消失，我未点击它，也没有做其他签到操作。

### 11.3 资料库回填 + 同盟战报真值（2026-12-30 00:13–00:26 CST）

- **游戏内观测入库**：新增 `data/curated/game-client-observations.json`，共 19 条：general 6（SP·卢植基础/名鉴详情、SP·公孙瓒、SP·潘凤、刘焉、丁原）、tactic 5（不战蚀谋、奋斧争先、先驱陷阵、固境恩民、定军斩将）、equipment 6（修身、出奇、御策、刚毅、雍雅、考工记注·雍雅特技书）、note 2（先攻、搜索笔记）。每条带 fields/rawText/observedAt/evidenceRun/isMissingTarget；手游证据原包仍只在本地。`scripts/build-data.mjs` 已加载：`entity.gameObservation` 挂到 **5将+5法+5装备**（`wiki.dataQuality.gameVerification.counts.matched={generals:5,tactics:5,equipment:5}`），顶层 `wiki.gameObservations` 保留 19 条；`sources` 增 `game-client-2026-12-29`；`meta.gameClientVersion=1394.1942`。**未改写三略库原值/confidence**，差异如 `修身` 的“受统率智力较高一项影响”字样保留在 gameObservation 与 diffFromWiki 中。`tests/data.test.mjs` 新增真机观测回填测试。
- **详细战报采集（任务 40 已打通）**：run `20261229-161357Z-battle-reports-truth`，7 observations、5 verified edges、2 个 `battle_report` extracts。路径：主城→战报→只看同盟→搜索→汉 tab→点选 SP曹操→搜索→结果卡「鏖战N场」逐场行→点行展开→点中央胜/败/平进统计页→点底部「详情」进逐回合文字页（顶栏标签 准备、回合一…）。**不要点分享/收藏/回放**。这次没有购买/兑换/出售/回收/卸下等任何动作。文本栏可键入 SP卢植 但按 Enter 未成 chip，是否独立 AND 条件未验证；可复现的查询（selectedGenerals:["SP·曹操"], typedText:"SP卢植", filters all不限, 只看同盟）记在数据集 searchContext。游戏内每个“第N场”可能只是鏖战后的残兵局（兵力非30000），必须按总兵力判定可比性。
- **真值入库**：新增 `data/curated/battle-truth-reports.json`，2 场（`reports`，build 暴露为 `wiki.battleTruthReports`、`dataQuality.battleTruth={reports:2, comparativeReports:0}`）：
  - `truth-20261230-001_dahangong-vs-shaixiangwuqi`：鏖战5场·第五场，2026-12-30 00:10:23，营帐二(1051,1069)。我方防守（只 SP曹操带 969 入场，主将1回合被击溃，0/969，伤兵610，士气104）败；敌方进攻 孙尚香/凌统/周泰 各10000=30000，伤兵0，士气120，胜。敌方战法日志见 弓腰姬(威慑下失效)、裸衣血战、虎踞鹰扬、国士将风、肉身铁壁(增伤40.54%)；孙尚香行动行 兵力10000 杀敌969 救援0；末行“防守方主将[曹操]兵力为0，无法再战，攻击方胜利！”。同场 1 回合，细节日志已保存关键首/末屏且标 partial。**comparative:false**：残兵局，非30000公平样本；对手是锁定“香香吴骑”同名将但战法不同（裸衣血战/虎踞鹰扬），不能替代基线校准。
  - `truth-20261230-002_dahangong-mirror`：鏖战3场·第一场，00:08:59，同地点，平。我方进攻 30000（18456/30000，伤兵5042，士气104）对 守方镜像 15569（5155+5246+5168，10226/15569，伤兵1843，士气120），8回合（标签准备+回合1..8）。六维头部统计（自带战法发动/杀敌/救援）与战果（同盟经验+1014、战功+2027、门阀声望+142、威望+406）已录，逐回合原文只抓了详情准备首屏+结构（partial）。**comparative:false**：守方非满兵。
  - 每场都带 `versionContext`：`capturedAt=2026-12-30T00:19:22+08:00`、窗口标题 `三国志·战略版 电脑模拟器 1394.1942`、`clientVersionToken=1394.1942`、战报时间、当时所见的《三国志·战略版》12月2日维护更新公告标题（尚书台-热点，未取补丁号）、当前主/wiki快照日期。窗口版本标记≠官方补丁号，已在 noticeCaveat 写明。
- **能力/地图/测试**：`references/capabilities.md` 新增 §2.2（搜索→鏖战行→展开→统计→详情→滚动回退）并将 40 从“尚未验证”改为已验证；`cua/game-map.json` 增 pages `alliance_report_expanded`、`battle_detail_stats`、`battle_detail_log`，加 5 条 verified 边，现 20 页 28 边。`tests/data.test.mjs` 新增真值结构与版本字段/可比性限制测试；`npm test` **24/24**，typecheck 通过。两项后续空白：需另外筛双方或我方满30000 的更可比样本；需把完整逐回合文字与每将装备战法/兵书补齐（当前明确 partial/unresolved）。
