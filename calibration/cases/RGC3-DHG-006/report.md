# RGC3-DHG-006 吴（周泰/孙尚香/凌统，攻） vs 大汉弓（守）

- **caseId**：RGC3-DHG-006（truth-20261231-006_dahangong-vs-zhoutai-sunshangxiang-lingtong-3r-win）
- **时间 / 地点**：2026-12-31 16:54:21 / 水路(1444,1257)
- **结果**：A 吴败；B 大汉弓胜；第3回合攻击方主将周泰阵亡（main_general_dead / A）
- **入场 / 余兵**：A 18522 → 7881（伤兵5488，士气91.60）；B 17373 → 15949（伤兵0，士气116.40）
- **合计**：总杀敌 20353；总治疗 9314
- **红度**：A 周泰/孙尚香/凌统均5红；B SP·曹操/SP·貂蝉/SP·卢植 均5红
- **inputHash**：862a75c89f6d2afa9af8b5c404d04b1b871fc3fd1df900bbc95468eef2772fb6
- **engineSha**（iter 01–03 相同，raw-file）：`e4cfff212099b2b6bb26ba4c59eaf4f95bad723951c91e382f0c192e214c5698`

## 选样

同盟战报搜索（SP曹操/SP貂蝉/SP卢植；兵种不限、胜负不限、**仅敌方**）时间倒序第1条；为剔除城防守军/駐城部队使用了「仅敌方」，与正式50份「不限」规则不同，已在 selection/batch.freshSet 记录，是否计入正式批次待主DSH确认。证据 run：`cua/evidence/20261231-094619Z-rgc3-dhg006`。

## 证据

- 总结/统计截图；详情全日志 **500 行**（准备193 + 3回合307）；六将预览；六将回合1长按面板；按用户指示兵书/装备从准备日志读取。
- **新战法**：凌统第三战法「三千世界[推演]」；已只读取得原文并加入 `data/curated/engine-tactics-supplement.json`（S主动50%；敌方兵力最低单体100%兵刃；敌方全体32%兵刃；敌方统率最低单体88%兵刃；均受武力影响）。
- 六将兵书/装备见 input；准备日志读完。存在未决：**水战/战船机制未建模**（引擎按主兵种 A骑/B弓近似）；G7 mechanismCoverage 未评估。

## 三轮（同输入、同引擎、同 2000 种子 `rgc3-block-20261231-2000`）

| 迭代 | 结果 | 关键门 |
|---|---|---|
| iter-01 | FAIL | input/outcome/totalRemain/damage 通过；rounds/healing/mechanisms/perUnit 失败 |
| iter-02 | FAIL（同引擎确认） | 同上 |
| iter-03 | FAIL（最终确认）→ **NOT_CONVERGED** | 同上 |

- P(B胜)=**0.89**，P(平)=0.11；实际 B胜 → G-outcome 通过。
- 回合中位 **6** vs 实际 3 → G-rounds 失败。
- 总余兵中位 **23777.5** vs 实际 23830（误差52.5）→ 通过。
- 总杀敌中位 **20648** vs 实际 20353 → 通过。
- 总治疗中位 **7362.5** vs 实际 9314 → 失败（B SP·貂蝉实际余兵1344、治疗3469；模型2000场中位余兵0、治疗0——低兵貂蝉在模拟中过早阵亡）。
- perUnit：A 周泰 0 vs 0 通过；A 孙尚香 4584.5 vs 3082（误差1502.5>1383.6）失败；A 凌统 5067.5 vs 4799 通过；B 曹操 7411 vs 7084 通过；B 貂蝉 0 vs 1344 失败；B 卢植 7114 vs 7521 通过（具体以 iter JSON 为准）。
- 机制门：actual.mechanismCoverage 未评估（null），故 G-mechanisms=false；不是通过。

## 诊断 / 结论

主差异不是单个常数，而是低兵 SP·貂蝉的生存/治疗/目标保护与水战机制未被建模；没有安全的单点引擎修复，按 RGC-3 不做第4轮，冻结为 **NOT_CONVERGED**。

## 产物

- `input.json`、`selection.json`、`iter-01..03.json`、`report.md`
- 本地证据：`cua/evidence/20261231-094619Z-rgc3-dhg006`（不入 git）
