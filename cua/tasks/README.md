# CUA 任务清单（Windows DSH）

先读项目 skill：`.agents/skills/san-sim-cua/SKILL.md`（并在它之前先读内置 `computer-use` 技能）。
然后按顺序做：

1. `00_probe.md` — 只读首次探测（不点击）
2. `10_shangshutai.md` — 尚书台原文
3. `20_general_codex.md` — 武将名鉴属性
4. `30_alliance_report_search.md` — 联盟战报搜索
5. `40_battle_detail.md` — 详细战报
6. `50_calibration_loop.md` — **RGC-3**：给定武将组合，选一份战报→全字段输入→模拟→分布比较→修一个根因；每份战报最多 3 轮。完整算法见 `docs/CALIBRATION_LOOP.md`。

每个任务都是“可以慢，但不可以猜”。真机与这些提示不符时，以截图为准并把它写进 `cua/game-map.json` 的 `pages`/`edges`（或先写 run 证据）。
