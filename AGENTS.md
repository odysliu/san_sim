# 三战演武录 · 项目提示

- 这是《三国志·战略版》非官方资料库与 PK 通用战斗模拟器。站点 https://sg.liulesi.cc/ 。
- **任何新会话/接力先读根目录 `HANDOFF.md`**（完整背景、已拍板决策、现状与下一步），再看 **`NEXT_TASKS.md`**（当前跨 DSH 交接清单+低置信清单）与 `docs/BATTLE_GAP_ANALYSIS.md`；再按需读 `docs/WINDOWS_CUA.md`。
- 新的模拟校准算法是 `docs/CALIBRATION_LOOP.md`（RGC-3：一份战报三轮闭环）；Windows 执行入口 `cua/tasks/50_calibration_loop.md`。
- Windows DSH 的游戏 CUA 工作流在 `.agents/skills/san-sim-cua/SKILL.md`；先加载内置 `computer-use` 技能，再读它。其入口任务：`cua/tasks/00_probe.md`。规则见 `cua/action-policy.json`、`cua/game-map.json`、`cua/targets.json`。
- 没有真机证据的菜单路径只能称「未验证线索」；只读导航优先，可逆玩法动作需逐类白名单。不要读内存、注入、抓包。
- 每次代码/资源改动：按仓库 `README.md` 跑测试，`git add`/`commit` 并 push 到 `github` remote（`odysliu/san_sim`）。不要提交 `cua/evidence/` 里的截图原包。
