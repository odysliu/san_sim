# RGC3-DHG-002 report

- 结论：**BLOCKED_INPUT**（iter-01，未进入模拟；`gates: null`，无 PASS/FAIL）。
- 时间/地点：2026-12-30 21:42:45，校场(1445,1257)；结果列表独立大卡片，非鏖战分组。
- 对阵：A（我方/防守，五谋骑 `SP·荀彧 / SP·郭嘉 / 荀攸`） vs B（敌方/进攻，大汉弓 `SP·貂蝉 / SP·卢植 / SP·曹操`，主将曹操）。
- 双方各 30000 入场（每将 10000），8 回合平；余兵 A 21348 / B 25601，合计 46949；伤兵 A 3106 / B 1153。
- 输入来源：truth-003 本场自己的配置（未用 001 配置替代）。B 界面视觉顺序为 貂蝉/卢植/曹操，按主将优先重排为 曹操/貂蝉/卢植（position 0/1/2）。
- 已记录：六将等级/红度（A 5/3/4，B 5/5/5）、战法等级与类型、兵书、装备名+特技、装备基础数值忽略、军师跳过、加点以回合1长按面板替代（`round1Panel`）、双方士气/城建/阵营/兵种营（B 弓兵营 Lv10）准备日志原文、逐将入场兵力与余兵。
- 适配结果：仅 **2 个学习战法未映射**：
  - `鉴时审势`（A 荀彧）：wiki 有三略库 2026-12-02 词条（主动，55%；使敌我主将造成伤害降低5%受智力影响，并使我军全体主动战法发动率提升5%受智力影响，可叠加，持续1-2回合），但引擎 `tactics_parsed.json` 无此战法 → 本轮 INPUT_GAP；
  - `五谋试试`（A 荀攸）：界面标注 `[推演]`；wiki / slgsim raw / 引擎快照均无该词条，效果文本尚未取得 → 本轮 INPUT_GAP（疑似剧本自定义推演战法，未核实）。
- 装备特技：truth-003 出现的 9 个原先未支持特技（躲闪/刚毅/明朗/雄姿/倔强/雍雅/护主/御策/治军）已加入 `data/curated/engine-equipment-supplement.json`，本轮 6 将全部映射成功。
- 未决（详见 `input.json.unresolved`）：SP·荀彧只见 3 件带特技装备，第4槽未取得；荀攸两条同名【斩马刀】分别带[妖气]/[幽影]按原样保留；统计首屏仅每将首行战法，`totalKills/totalHeals` 合计口径未定故保留 null；round1Panel 仅回合一；官方简略视图文本未人工逐行复核。
- 下一轮：补 `鉴时审势` 引擎数据（按 wiki 原文，待实现后回归）；从游戏只读入口/战法详情取得 `五谋试试` 的效果原文后再实现，随后重跑 iter-01（同 X、同 seed block）。

## 首轮记录

- `iteration`: 1
- `engineSha`: `55720b13e7663837b125e802a73f71fa32494a997e0379b8d84a189d4391b4ad`
- `inputHash`: `ada32910e46ebbaf90ef68aab70dd293949f3f9fc456bff7cd391f78e6cd027d`
- `seedBlockId`: `rgc3-block-20261230-2000`（N=2000，待模拟）
- `result`: `BLOCKED_INPUT`；`diagnosis.blocker`: `INPUT_GAP`
- `errors`: `A[0] SP·荀彧: tactic not mapped: 鉴时审势`；`A[2] 荀攸: tactic not mapped: 五谋试试`
- 没有模拟，不产生 gates/pass。
