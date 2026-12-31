# RGC-3：用一份真实联盟战报做三轮闭环校准（完整算法）

**版本 1 · 2026-12-30** · 机器阈值：`calibration/loop.config.json` · 执行任务：`cua/tasks/50_calibration_loop.md` · 首批 50 份大汉弓批任务：`cua/tasks/51_batch_50_dahangong.md` · 比较器：`calibration/evaluate.mjs`

> 这取代靠“列缺失项→一次性补资料→凭感觉调参”的旧优化办法。现在每份战报都是一个有输入的测试用例：**CUA 选战报 → 抄全输入 → 模拟 → 与详细战报比较 → 修一个根因 → 再模拟**，每份战报最多循环 3 次。目标是让模拟的**分布**能覆盖真实战报，而不是精确复现某一次的随机数。

## 0. 一句话算法

```
给定武将组合 L：

  R ← CUA_SELECT(L)                 # 联盟战报搜索里取一份，先冻结证据
  X ← EXTRACT_COMPLETE(R)           # 所有可见输入 + 详细战报；缺一项不模拟
  for i = 1 … 3:
      S_i ← SIMULATE(X, fixed_seeds, N=2000)
      G_i ← COMPARE(X.actual, S_i)   # 离散结果 + 分布区间，不是逐位相等
      record(iter=i, input=X, sim=S_i, gates=G_i)
      if G_i.pass: PASS@i; break
      D_i ← DIAGNOSE(X, S_i, G_i)   # 找到最低层的一个根因
      if D_i is blocking or needs new evidence: stop; record NOT_CONVERGED
      P_i ← SMALLEST_PATCH(D_i)      # 只动一个根因，优先数据、其次引擎
      apply + tests + regression
  # 3 轮用完仍不过 → NOT_CONVERGED，冻结，不改第 4 次
  # 全部结束 → 另取新战报做 out-of-sample，不算在校准循环里
```

**同一份战报内的 3 次迭代 = 同一个 X、同一组随机种子、同一实际结果**；只改模型。**不能**在半路换一份更好看的战报。三轮后不继续磨同一份。

## 1. 输入：给定武将组合 L

L 可以是锁定的六套阵容之一，也可以是用户给的任意三名武将。最少写清：三名武将名、谁是主将、兵种（若已知）。不必预先填战法/红度——那些从战报读。

**选战报的固定规则（先定规则，再看结果）：**

1. 主城 → 战报 → 只看同盟 → 右上角搜索 →「战报搜索」→ 选武将（最多 3 名，取 L 的三名）→ 兵种/胜负/范围先用「不限」→ 搜索。
2. 结果列表按**时间倒序**扫描；跳过：本组合已用过的报告、没有「详细战报」、缺任一方武将、明显只有残兵/缺页/结构不完整、上次已判 NOT_CONVERGED 的同一份。
3. 取**第一条满足完整性门槛**的未用报告。若有多条同时满足，取列表最上面那条；把被跳过的候选和原因一起记入 `selection.json`。**不允许看完模拟结果再挑另一份**（反挑样本偏差）。
4. 优先“新鲜/独立遭遇”的战报；如果用了「鏖战第 N 场」或残兵局，不拒绝但必须把每将入场兵力、伤兵、系列场次读全；否则模拟输入不完整，拒绝该报告。
5. 允许 0 条结果的情况：记 `NO_REPORT`，不调模型。

选战报的 CUA 坐标、页面名和当前已验证路径在 `cua/game-map.json` 与 `cua/tasks/30_alliance_report_search.md`；不要使用未验证坐标。

## 2. 提取：所有输入 + 实际结果（没有就不模拟）

每项的原始值与截图路径要一起存。**能读到但模型未支持，也要记；不能默默丢掉。** 字段不清写 `null` + `unresolved`，不得用 wiki 的推荐值补。

### 2.1 必须抄全（完整性门槛 = 100%）

**战报元数据**：战斗时间、地点、攻方/守方、`series`（鏖战 N 场第几场，没有就独立遭遇）、实际结果（胜/负/平）、回合数、结束原因（主将阵亡/8回合平）。
**双方每将**（A/B 共 6 名，按画面主将位，而不是按输出高低）：
- 武将名、位置（主将/副将）、等级、**红度 0–5**、兵种及适性（S/A/B/C）；
- 属性：面板/已分配点（能读到的武力/智力/统率/速度；读不到就记 `null` 并尽量从详情/加点页读）；
- 2 个学习战法 + 自带战法、每个战法等级（是否满级）；兵书 3 本（主/副/副）；
- 装备 4 栏的全部装备名+**全部特技**；有属性数值也要抄；
- 军师技/军师（若无则 `null`，不要默认 none）；任何“典藏/动态/红度皮肤”之类；
- **入场兵力**（每将）；若有伤兵，也记。
**双方战场状态**：兵种、兵营等级/加成、城建相关可见加成（兵战、武库、太学、弓兵营…）、同阵营/科技、士气数值、季节/剧本/天气/九八/地利；准备回合里出现的所有“强化效果”原句优先整段保存（别只留摘要）。
**实际战斗**：
- 完整逐回合文字（行动顺序、普攻/战法/状态/伤害/治疗/兵力）；
- 统计首屏：每个武将的发动/杀敌/救援，主要战法逐项统计；
- 结果页的“胜负/平”原文、回合标签、伤兵、战功等（与胜负判断相关）。
**来源**：截图相对路径、观察时间、模型置信度（high/medium/low）、未读出的字段 `unresolved`。**partial=true 的战报不进入模拟循环**（先回去把画面读全）。

### 2.2 结构化输入（`case.input.json`）

```json
{
  "schemaVersion": 1,
  "caseId": "rgc3-YYYYMMDD-<slug>",
  "lineup": ["SP·曹操", "SP·卢植", "SP·貂蝉"],
  "actual": {
    "outcome": "D", "rounds": 8, "endReason": "draw_after_8",
    "startTotal": 30000, "remainTotal": 18456,
    "units": [
      {"side": "A", "name": "SP·曹操", "position": "主将", "level": 50, "redStars": 5,
       "startTroops": 10000, "remainTroops": 9135, "kills": 2152, "heals": 0}
    ],
    "totalKills": 0, "totalHeals": 0,
    "keyMechanisms": ["承天靖世→威慑", "国之桢干→倒戈"]
  },
  "sides": {
    "A": {"affiliation": "attacker|defender", "troopType": "弓", "morale": 104.4,
          "buildingBuffs": {}, "members": [
            {"name": "SP·曹操","position": 0,"level": 50,"redStars": 5,
             "aptitude": "S","attributes": {"force": null,"intel": null,"command": null,"speed": null},
             "innateTactic": "承天靖世","learnedTactics": ["桃园结义","刚柔并济"],
             "bingshu": ["三军之众","统军","久战"],
             "equipment": [{"slot": "武器", "name": "…", "special": "…", "stats": {}}],
             "startTroops": 10000,"wounded": null,"advisor": null}
          ]},
    "B": {"affiliation": "defender", "...": "同样结构"}
  },
  "evidence": {"runId": "…", "screenshots": ["screenshots/…"], "extractedAt": "…", "confidence": "high", "unresolved": []}
}
```

统一约定：**A = 战报里被我们称为“我方”的一侧；B = 对面**（不固定为攻方）。`outcome` 用 A 视角：`A`=A胜、`B`=B胜、`D`=平。`actual` 从游戏原文读取，不填模拟值。`keyMechanisms` 只收能指名道姓的机制原文（例“威慑使弓腰姬失效”）。

**输入适配**：把中文名映射到引擎 id（wiki 的 `sim.engineName`、bingshu、equipment 等）。映射失败/引擎不支持的字段写到 `unsupportedInputs[]`，按第 4 节作为一个缺口，**不得丢掉该字段悄悄模拟**。当前需先确认：每将起始兵力、士气、装备基础属性/特技、军师技、城建分项。已有字段支持情况逐项写进 case 的 `inputSupport`。

## 3. 模拟：分布而不是单种子

- 一次迭代跑 **N = 2000** 场独立模拟（可先 500 快速看，但门的判定用 2000）。**同一份报告的 3 次迭代用同一组种子**（common random numbers，减方差），在 `seeds.json` 记录 `seedBlockId`。不要按“这次结果不满意”换种子。
- 输入 X 来自同一份 case；**模拟环境固定**：同样的引擎 commit/hash、字典版本、兵书数据。
- 分布结果至少汇总：`P(A胜)/P(B胜)/P(平)`，回合数中位数与 5–95 分位，双方总余兵中位数/分位，双方总杀敌/救援中位数/分位，每将余兵中位数/分位；可选：top 战法发动次数、首回合行动顺序。
- **不要用 simulation 的某个 seed 去等于 actual**；actual 是随机分布的一次抽样。用分布比较。
- 用 `SGZ.simulate`（不取 trace 的批量路径）跑 2000 次；需要代表日志/定位时再用 `SGZ.trace` 跑固定种子。记录每轮用到的引擎 sha（已有 `results.engineSha256` 机制）。
- 若 X 含 `unsupportedInputs` 非空：本轮只用来暴露缺口；不要为了“对上”先调整数值。先修输入适配，再进 gates。

## 4. 比较：门禁与误差（默认值，可调）

配置文件：`calibration/loop.config.json`。`calibration/evaluate.mjs` 是纯函数参考实现。
**相对误差一律以 actual 值为分母，`den=max(|actual|,1)`。** 2000 场里条件分布不足 50 条时用全体分布并告警。

| 门 | 判定 | 默认阈值 | 说明 |
|---|---|---:|---|
| G0 输入 | 必填字段齐全、`unresolved=[]`、映射成功=1 | 100% | 缺项就回 CUA 读，不模拟 |
| G1 结果 | `P_sim(实际胜/平/负) ≥ 0.20` | 20% | 不要求 modal；实际可以是更少见的一种，但不能在分布里是尾巴 |
| G2 回合 | `|实际回合 − median(同结果模拟回合)| ≤ 1` | 1 | 平局天然是 8；主将提前死的回合要接近 |
| G3 总余兵 | 实际总余兵 vs（同结果）模拟中位数，绝对误差 ≤ 实际入场总兵的 10% | 10% | 用总兵本身做分母，不以 30000 硬编码 |
| G4 每将余兵 | 每将：`|实际−中位| ≤ max(1000, 20%×该将入场兵)` | | 小兵力单位用 1000 保底，避免要求过高；6 将全查 |
| G5 总伤害 | 实际总杀敌（战报“杀敌”合计）vs 模拟同指标中位数 ≤15% 或绝对差≤500 | 15% | 先确认“杀敌”定义与统计合计来源 |
| G6 总治疗 | 实际总救援（治疗）vs 模拟中位数 ≤15% 或绝对差≤500 | 15% | 治疗为 0 时用绝对差 500 作保底 |
| G7 机制 | 关键机制零未解释差异：实际有名字的触发/状态/失效，模拟必须能出现；模拟独有的关键事件要解释 | 100% | **G1–G6 全过但 G7 不过也不算 PASS**；否则数字对上是巧合 |

`actual.mechanismCoverage`（0–1）由复核人按 `actual.keyMechanisms` 算：实际出现、能指名道姓的机制里，模拟能复现/解释的比例；1=全部有解释。`evaluate.mjs` 用它判 G7。**

“PASS@i” = 当轮 **G0–G7 全过**。记录所有门的结果与数值差，不要只写 final pass。

`damageAbsFloor` / `healingAbsFloor` 默认 500；实际值较小时用绝对差保底。
7 个门对应的是“上限”；即使通过了也应保留误差向量与是否 modal，供下一份战报比较。

**辅助诊断指标（不直接挡门）**：每将伤害/治疗、战法发动次数、前五来源的伤害占比、首回合行动顺序、关键状态持续回合、主要事件的首次发生回合。用 5–95%区间与中位数报告。

## 5. 诊断与补丁：找最低层的一个根因

按顺序下降；**每轮只制造一个可归因的补丁**：

1. **提取错误**：重读截图/数字，修正 X。这类不算模型改动，但迭代计数照记。
2. **合法性/规则**：结果分类、主将阵亡终止、回合数、行动顺序规则、触发/目标文字。先对游戏原文。
3. **机制缺失**：实际日志出现、模拟从未出现的 named skill / state / condition（例如技能效果解析缺失、目标类型错）。补数据或补引擎原语，**需要原文/规则引证**。
4. **数值口径**：机制已出现但幅度差：对照实际准备回合的属性/增伤文本，检查公式、系数、是否同一乘区。以中位数差为准，不凑个例。
5. **随机/统计**：若 G1 的 p 够但其它门因实际落到尾部不过——不要用“随机”当借口；只有 p<阈值才怀疑模型；保留差距报告。

**优先级取舍**：先用 G1→G2 的硬结构，过了再 G3/G4/G5/G6，最后 G7 排查“数字碰巧对上”。若 G7 指出未支持机制，优先补机制，不先调百分比。
**first divergence**：按回合对齐日志，找第一个实际有/模拟无（或反）的实质事件；这是主要线索。实际日志的顺序和用词不要改写成模型术语——存原文。

**Patch 纪律**：
- 优先改数据（tactic_parsed.json / 白名单 / 参数）；改代码也要最小。
- 禁止 `if (reportId === …)`、禁止按单场调常数、禁止丢弃不支持字段。
- 每补丁要有：`hypothesis`, `evidence(原文行/截图)`, `changedFiles`, `before/after`, `tests`，并跑全部 `npm test`（26+）。
- **回归集**：此前 PASS 的 case 重新跑（同 seed block）必须仍 PASS；若不通过就回滚候选。`npm test` 不包含这些真实战报回放，所以还要显式跑 regression runner。
- **一旦 PASS，就冻结这份战报的 X 与种子**，不再为这份报告调参。

## 6. 每份战报的三轮硬规则

| 轮次 | 动作 | 结束条件 |
|---|---|---|
| iter 1 | 基线 `S1=simulate(X)`；过门则 PASS@1；否则按第5节找**一个**根因并打补丁 | 过门或进入 iter2 |
| iter 2 | 用同 X、同 seeds 重跑；比较；要么 PASS@2，要么再补一个根因 | |
| iter 3 | 同 seed 重跑；过→PASS@3；不过→`NOT_CONVERGED` | **停止**，写 top3 缺口，不磨第4轮 |

- **最多**三次模拟比较。若在 iter 3 的 compare 后还打了一个新补丁，必须再做一次验证 sim（叫 confirmation，不是第 4 轮调参）；若不动模型就不需要。
- 每轮都要写 `iter-0i.json`：`engineSha`, `X hash`, `seedBlockId`, `N`, `gates`, `metrics`, `diagnosis`, `patch`, `result`。
- 三轮后必定选一个结论：`PASS@1/2/3` 或 `NOT_CONVERGED`；不能写成“差不多了”。
- 同一组合换战报不重开这份报告的三轮预算；新一轮文件单独目录。

## 7. 防止过拟合与真正确认

- 同一份战报三轮是**发现/校准**，不是泛化证明；报告通过了只能叫“此 case 收敛”。
- 三轮完成（PASS 或 NOT_CONVERGED）后，才选**新的、未用过的**同组合战报做盲测（不改输入、不改阈值、不再看 detail 调参）。建议同组合 3 份，至少 2 份盲测 PASS 才算这个组合的组合级通过。
- 每次改模型后跑旧 PASS 回归；记录 `calibration/ledger.jsonl` 与 `CHANGELOG`。任何改数字的 commit 必须带对应 case id 的 before/after。
- 多份报告之后才能谈“模型整体校准”。单份的 4-4-42 之类数字只是模拟输出，不是真值。

## 8. 产物目录

```
calibration/
  loop.config.json
  evaluate.mjs                         # 纯函数门禁比较器（可供测试）
  ledger.jsonl                         # 所有 case 的结论一行一条
  cases/<caseId>/
    selection.json                     # CUA 候选、拒绝理由、取哪张
    input.json                         # 2.2 的结构；含 actual 与 sides
    evidence/                          # 只放路径清单；截图原包仍留 cua/evidence
    seeds.json                         # seedBlockId + 种子列表
    iter-01.json ... iter-03.json      # 门禁、分布、诊断、补丁
    report.md                          # 人类摘要：哪轮过、什么根因、未解决
    patch.diff                         # 本轮代码/数据改动的引用或存本地
```

`calibration/cases/` 已有四份实际战报：`RGC3-DHG-001`（旧口径 blocked_input）、`RGC3-DHG-002`（truth-003，三轮 NOT_CONVERGED）、`RGC3-DHG-003`（truth-004，鏖战4场第三场残兵局，三轮 NOT_CONVERGED）、`RGC3-DHG-004`（truth-005，鏖战4场第二场残兵局，三轮 NOT_CONVERGED）。不要捏造 case。

## 9. 开始前要补的输入适配（当前引擎的真实边界）

当前 `SGZ.trace` 已经支持：武将/等级/红度（属性分配）、学习战法、兵书、兵种类型/适性、阵营、兵营、部分基建常量、装备（引擎参数，但当前 UI 未可选）。**当前不支持全部 actual 作为输入**：
- **每将起始兵力**（引擎固定每人 10000，且有 `START_TROOP` 上限/伤兵逻辑）——残兵战报必须用；要先加 `startTroops`。
- **实际士气**（引擎常量 100；真值有 104.4/120 但“伤害不变”，低于100才重要）。
- **城建分项/战区加成**（当前 `CITY=20` 粗粒度；真实见 武库/太学/兵战/弓兵营）。
- **军师技、典藏/动态、天气/九八/地利、专属装备基础数值**（当前没建模）。
- **任意武将组合的输入适配**：现有 `resolveLineup` 只接受 6 套锁定/136模板，无法直接用任意战报的 3 名将+战法+兵书+装备；要加一个 `calibrationInputToFightArgs(input)`（按 name→engineName 映射）。
- **装备特技完整解析**：当前 engine 有 equips_passed 接口，但攻略的“装备平加”/4栏/动态特技未必都在。

**每轮开始时若 `inputSupport` 有未覆盖字段**：把它作为 `INPUT_GAP` 记录，不把它偷换成默认值；这也是下一次优化的题目。第一批应先完成上面的输入适配，再跑一份全字段的 case。

> **2026-12-30 晚 Phase 0 进展**：`SGZ.fight/trace/simulate` 已加尾端可选 `startTroopsA/startTroopsB`（每将数组，默认仍 10000；0=开局空槽），旧调用结果不变（tests 34/34）。`calibration/adapt.mjs` 已能映射任意三将的武将名、学习战法、兵书、加点、红度、startTroops；装备/军师/属性面板仍显式 `unsupportedInputs`，不从 wiki 偷补。引擎实战模拟 runner 尚未接上。

> **2026-12-31 RGC-3 新口径适配**：按用户指示，加点页不可用时改读回合日志长按面板、装备基础数值忽略但装备特技保留、军师跳过。
> - `SGZ.fight/trace/simulate` 尾端新增可选 `firstTurnStatsA/firstTurnStatsB`（每将 `{force,intel,command,speed}` 数组）。`fight` 在**第1回合开头（全局广播效果之后、行动顺序排序之前）**把六将四维锚定到观察面板（追加 9999 回合的差额 statAdd，并按当前 `mods` 乘区反解，避免兵书/战法百分比再次放大）；之后回合正常结算增减益。未传时旧行为完全不变。truth-003 的首回合顺序因此与真值一致。
> - `calibration/adapt.mjs` 接受 `members[].round1Panel`（中文/英文四维皆可）作为 `alloc` 的替代；有面板时允许 `alloc` 为空。旧 `alloc` 输入继续兼容。`equipment[]` 现在按 `{name,special}` 映射为引擎 `eq[]`；引擎或 wiki 尚未支持的 特技 仍写 `unsupportedInputs`，不会静默省略。
> - 首轮面板是“该将回合开始、尚未行动”的观察值，不是原始自由加点页；G0 应继续保留 `unresolved`，盲测时不改阈值。
> - 补充数据：`data/curated/engine-tactics-supplement.json` 已按游戏内只读战法预览原文补 鉴时审势（主动55%；敌我主将伤害-5%受智力；我军全体主动率+5%受智力；可叠；1-2回合，引擎新增 durMin/durMax）与 五谋试试（推演；主动50%；80%缴械敌方速度最高1回合；治疗我方兵力最低100%；敌方兵力最低88%谋略伤害）。`engine-equipment-supplement.json` 补9个装备特技；`engine-bonds-supplement.json` 补五谋臣（4.5%奇谋、前2回合先攻）。三个文件由 server/simulate 注入 buildPool，wiki 只把可模拟项标 supported。
> - G5/G6 口径（truth-003 统计页六将汇总）：`totalKills = 双方六将（普攻杀敌+战法杀敌）之和`；`totalHeals = 双方六将救援之和`。2026-12-31 truth-003 得 A 23092/14063、B 22715/18693，合计 45807/32756。
> - **RGC3-DHG-002（truth-003）三轮结论**：iter-01 基线 `FAIL`（G3/G4/G5不过）；iter-02 修 `healedFor()` 未传 `evtTarget:hurt` 导致离月减伤段（who:eventTarget）静默失效；iter-03 依据游戏原文实现承天靖世主将条款（前3回合受谋略伤害35%概率改用统率作防御属性，新原语 `intelDefAsCommand` + curated `patches`）。iter-03 后 G0/G1/G2/G3/G5/G6/G7 全过，仅 G4 每将余兵失败（A郭嘉/B曹操/B卢植超容差），按三轮上限结案 **NOT_CONVERGED**；修正 untilRound 不依赖残留 CUR_R 后同种子 confirmation 仍 FAIL。详见 `calibration/cases/RGC3-DHG-002/report.md`。
> - 下一轮候选根因：桃园结义「伤害及治疗受我军累计溢出治疗量影响，触发后重置累计进度」（引擎 `_todo` 未建模，且缺团队级公式锚点）；A 方谋略伤害仍偏高。
> - **RGC3-DHG-003（truth-004）三轮结论**：iter-01 基线 `FAIL`（damage/healing/perUnit）；iter-02 修 `非攻制胜`（原仅持有者自身伤害触发且按持有者武力缩放；改为友军触发、`when.srcHighestStat:"force"` 只由我军武力最高者造成兵刃伤害触发、`ofDamageScaleFromEventSource`+`opt.evtSrc` 按造成伤害者武力缩放），B 法正治疗 963→2062、总治疗 13272.5→14256；iter-03 修 `桃园结义` 三分支独立判定（新增 `t.choicesIndependent`，40% 逐分支掷骰），damage 24048→25815、healing 14256→15113，三轮用尽结案 **NOT_CONVERGED**（总余兵 iter-03 通过；damage/healing/perUnit 失败，A貂蝉3983 vs 2309、B关羽8098 vs 4447）。剩余：桃园结义「我军累计溢出治疗量」缩放（需 team-wide 溢出聚合+独立 reset）、水淹七军多实例DoT/决战伤害、离月 overflowDiv 占位；逐来源实际锚点见 `calibration/cases/RGC3-DHG-003/report.md`。另：第三场输入中马岱曾误记为 `SP·马岱`（复核预览实为普通马岱、无SP徽章），适配器保留 `SP·马岱 → 馬岱` 兼容别名，004 使用正确名 `马岱`；`奇算` 新增 `nativeEffectRateBonus`（自带战法效果判定 +3 个百分点，含刚毅 blockRate）。
> - **RGC3-DHG-004（truth-005）三轮结论**：第二场（21:34:36，B 玩家 聚義｜贤弟；关羽4红/马岱0红/法正5红；B 为普通马岱，非 SP）。实际第3回合 B 主将关羽兵力0→A胜；总杀敌16073/总治疗4099、入场47658/余34675。iter-01 基线（当前引擎）FAIL：2000场全部8回合平（P(A胜)=0）、rounds中位8 vs 3、damage 24306 vs 16073、healing 14391.5 vs 4099、totalRemain 通过（34750 vs 34675，误差75）、perUnit A貂蝉5447 vs 7838/B关羽6136.5 vs 0失败；iter-02/03 为同引擎确认轮（三轮记录一致）→ **NOT_CONVERGED**。逐来源实际伤害：离月7027（R3一击击杀关羽）/桃园结义3348/水淹七军2082/承天靖世1196/齐射460/普攻1960。根因：离月 overflowDiv=10000 占位、溢出伤害量级/目标无法复现7027首击；桃园结义团队溢出缩放未建模；水淹七军多实例/决战；主将提前击杀未复现。详见 `calibration/cases/RGC3-DHG-004/report.md`。

## 10. 结束时要交付

一份可复查的 case：`PASS@i` 或 `NOT_CONVERGED` + 哪3个根因 + 改了哪些文件 + 每条证据原文/截图 + 全部 gate 数值 + 剩余风险。另有一条更新到 `calibration/ledger.jsonl`。不要只说“优化得差不多了”。

> - **2026-12-31 锚点/初版桃园团队溢出**：新增 `calibration/anchors/overflow-anchors-003-004-005.{md,json}`（003/004/005 逐次离月/桃园结义/水淹七军伤害、水攻/决战、逐回合治疗；总量与统计页对齐）。引擎 `strike.overflowScale` 初版：teamOverflow=allies.healOverflowAccum 求和，伤害×(1+Σ/div)，成功后全队 healOverflowAccum 归零；`桃园结义` 两伤害分支 div=5000（`_est` 未校准）。120种子中位：003桃园2082→2398（实际11176）、004 2298→2665（实际3348）、005代理2688（实际3226）；锁定总体5胜3负42平不变。**003的桃园实际值异常高于004/005，提示累计口径或另缺因素，禁止对单场调div**。RGC3-DHG-005 按用户 2026-12-31 16:56 指示跳过正式 case（证据仅作锚点、不计 accepted/usable）。
