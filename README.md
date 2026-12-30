# 三战演武录 · 资料库与战斗模拟

《三国志·战略版》非官方玩家研究工具：一边是可逐字段标记/评论的 Wiki，一边是社区拆解模型的确定性战斗沙盘。

- 站点：<https://sgs.liulesi.cc/> · 备用短链：<https://sg.liulesi.cc/>（同一站点）
- GitHub：<https://github.com/odysliu/san_sim>
- 源码只读镜像（Git dumb HTTP）：<https://sgs.liulesi.cc/git/sangoku-sim.git>。克隆用 `git -c http.version=HTTP/1.1 clone https://sg.liulesi.cc/git/sangoku-sim.git`（Cloudflare HTTP/2 上 Git 的 dumb clone 会卡，显式 HTTP/1.1 可通；见 `deploy/DEPLOYMENT.md`）。
- 首轮战报（5 路 × 10 场）：<https://sgs.liulesi.cc/results>
- 资料质量与缺口：<https://sgs.liulesi.cc/data>
- 标记总览：<https://sgs.liulesi.cc/review>
- 来源与许可：<https://sgs.liulesi.cc/sources>

> 非官方、非商业研究工具；不是游戏服务器，不保证与游戏内战报逐字一致。资料与模型来自公开社区，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

> **接手先读**：[HANDOFF.md](HANDOFF.md)（背景、目标、已拍板决策、现状、Windows DSH 下一步）。新的模拟校准主算法：[docs/CALIBRATION_LOOP.md](docs/CALIBRATION_LOOP.md)（RGC-3）。当前最高优先级任务：**W-RGC3-50**（50份大汉弓战报）——[cua/tasks/51_batch_50_dahangong.md](cua/tasks/51_batch_50_dahangong.md)。

> **2026-12-30 更新（含兵书进阶红度）**：主将阵亡即分胜负（副将仍有兵也败）；8 回合双方主将均存活＝平。旧 50 场的 `11:39`（剩余兵力“判胜”）已废弃；加入兵书进阶红度（50 级每红 3%，伤害按红度差、治疗按自身红度）后重算的 50 场是 **大汉弓 4 胜 4 负 42 平**（8 场因主将阵亡提前结束，8 场副将还有兵）。详见 [docs/RESULTS.md](docs/RESULTS.md)、[docs/RED_STAR_ADVANCE.md](docs/RED_STAR_ADVANCE.md)；背景与规则依据见 [docs/BATTLE_GAP_ANALYSIS.md](docs/BATTLE_GAP_ANALYSIS.md)，后续数据任务见 [NEXT_TASKS.md](NEXT_TASKS.md)。

## 第一阶段交付

| 目标 | 落地 |
|---|---|
| 可标记/评论区 wiki | 280 名武将（三略库 257 + 模拟快照补 23）、467 条战法（417 + 50）、113 条装备特技（111 + 2）、63 条军师技、1336 支推荐阵容；另收 73 条兵书、20 条缘分、136 套可推演模板（131 可跑）。逐条保留来源与置信度标签（公开整理 / 补充占位）。详情页的每个属性/效果/来源字段都有「＋标」，整条目另有评论区。匿名昵称可写，浏览器保留删除凭据；支持 `/review` 总览与 CSV 导出。 |
| 满红大汉弓 5 路 × 10 场 | 同一套大汉弓分别对皇马枪、法官盾、五谋骑、麒麟弓、香香吴骑，各 10 场，共 50 场。每场有可复现种子、逐回合文字战报、逐武将伤害/治疗/发动统计。 |

**首轮结果（2026-12-30 规则修正 + 兵书进阶红度；胜 · 平 · 负）**

| 对阵 | 大汉弓胜 | 平 | 大汉弓负 | 平均余兵 汉/对 | 战损交换 敌损/我损 |
|---|---:|---:|---:|---:|---:|
| 大汉弓 vs 皇马枪 | 0 | 10 | 0 | 25,484 / 25,829 | 0.92 |
| 大汉弓 vs 法官盾 | 0 | 10 | 0 | 18,442 / 27,580 | 0.21 |
| 大汉弓 vs 五谋骑 | 0 | 9 | 1 | 16,083 / 20,673 | 0.67 |
| 大汉弓 vs 麒麟弓 | 0 | 9 | 1 | 14,497 / 24,262 | 0.37 |
| 大汉弓 vs 香香吴骑 | 4 | 4 | 2 | 17,169 / 14,978 | 1.17 |
| **合计** | **4** | **42** | **4** | — | — |

规则：一方主将兵力归零，该方立即失败（副将是否活着都不影响结果）；8 回合结束双方主将都活着＝平，不比剩余兵力。已结束的 8 场全是主将阵亡提前结束，8 场结束时副将仍有兵。另按 50 级兵书进阶红度（每红 3%，伤害按红度差、治疗按自身红度）计入，详见 [docs/RED_STAR_ADVANCE.md](docs/RED_STAR_ADVANCE.md)。旧的 `11:39` 已不再使用。逐场表见 [docs/RESULTS.md](docs/RESULTS.md)。

## 第二阶段 · Windows DSH CUA 工作流

用户选择：**只做 Windows DSH 的 CUA 工作流**，不交独立 exe（2026-12-29）。入口文档：[docs/WINDOWS_CUA.md](docs/WINDOWS_CUA.md)，项目 skill：[.agents/skills/san-sim-cua/SKILL.md](.agents/skills/san-sim-cua/SKILL.md)。

- 目标客户端：官方 PC 客户端 `S3Client.exe`（EJOY2DX，可伸缩非全屏窗口）。公开社区实测称其只有顶层窗口、没有内部 UIA 控件；真机先用 `probeGame` 复核。
- 语义：`cua/san_sim_cua.mjs` + 项目 skill + 任务模板（`cua/tasks/00_probe.md` → 尚书台 → 武将名鉴 → 联盟战报搜索 → 详细战报）。
- 数据：`cua/targets.json` 由质量报告生成 87 武将 / 132 战法 / 44 特技等缺失目标；`cua/game-map.json` 的公开攻略 hints 标为未验证，只有真机 `verified:true` 的证据边才能进入 `pages/edges`。
- 安全：只读导航直接允许；`cua/action-policy.json -> reversibleWhitelist` 当前为空；充值/抽卡/聊天/发兵/征兵/删除等明确禁止。证据包写 `cua/evidence/<runId>/`，默认被 gitignore、不自动上传。
- Windows 11 x64 + DSH Computer Use（官方建议 PTC 模式；`cua_run_code` 也可）；不支持 WSL。应用授权、UAC、管理员权限都会拦，不能绕。
- 首次探测从 `cua/tasks/00_probe.md` 开始，**不点击**；无截图证据不要猜菜单路径。

## 口径

- **资料主快照**：三略库 SLGSIM，陆服简体，2026-12-02（257 武将 / 417 战法 / 111 装备特技 / 63 军师技 / 1336 推荐阵容）。每条记录保留原始页 URL 与采集时间。
- **模拟快照**：bestcy/sg-web 2026-12-15 整合的社区模型数据（193 可推演武将、335 可推演战法、136 模板），引擎来自 easychiu/sgs-pei-jiang（10509 行 JS）。
- **默认战场**：PK 通用，不启用任何剧本特殊加成、治军、推演战法、军师技、九八、天气或装备特技；士气 100。
- **满配基线**：Lv50、5 红、每人 10000 兵、满战法、满兵书、兵营 Lv10、同阵营三人 +10%、城建 +20。50级+5红折算每人 100 点自由属性。
- **配速代理**：无装备基线不能复刻速度装备白值，所以只做了三处少量属性点代理并逐条写明：大汉弓 SP卢植 10 统→速、五谋骑 SP荀彧 30 智→速、香香吴骑 孙尚香 5 武→速。凌统自带先攻，前3回合仍由凌统先动，第4回合起孙尚香先动（种子 20261229 已验证）。
- **阵营校正**：按三略库 2026-12-02 的阵营值修正旧模拟快照（如 SP曹操/SP卢植/SP貂蝉/SP皇甫嵩归汉）。因此皇马枪是混编（SP皇甫嵩汉、SP马超/许攸群），**不触发**同阵营 +10%。旧快照里的群标签已覆盖。详见结果文件 `factionPatches`。
- **首轮种子**：`20261229 … 20261238`，五路共用同一组种子。相同请求重复跑可得到相同结果。
- **未计入**：装备特技、军师技、九八、天气、守方建筑、剧本；模型固定 `CITY=20` 与士气 100。互动沙盘还可选红度、兵营等级、场数、起始种子；第一版不支持自由换将/换战法/换兵书/选装备。

## 本地运行

```bash
npm install
npm run build          # 重跑 50 场 → 合并资料 → vite build
npm start              # http://127.0.0.1:8794 （需先 build）
npm test               # 31 项数据/模拟/评论/CUA helper/真机战报资料/规则复核/红度/校准门禁 回归测试
npm run typecheck
```

数据管线（全部可重跑）：

```bash
python3 scripts/collect_slgsim.py --out data/raw/slgsim-2026-12-02 --workers 4
node scripts/simulate.mjs
node scripts/build-data.mjs
npx vite build
```

- 采集器 `scripts/collect_slgsim.py`：只读公开三略库页面，有 HTML 缓存、有限并发、重试退避、manifest 哈希；每类都按固定详细页 URL 采集。
- 归一化 `scripts/build-data.mjs`：合并主快照与 sg-web 补充、别名（朱俊→朱儁、马云禄→马云騄等）、阵营一致性、模拟覆盖、质量报告。
- 推演 `scripts/simulate.mjs`：固定锁定阵容、同一组种子，输出 `data/derived/results.json` 与逐场 `public/data/battle-logs/*.json`。
- 互动 API `server/sim-core.mjs` 与 `server/index.mjs`：SQLite 评论/标记、`/api/simulate`，首轮 API 可精确复现每场结果（有回归测试）。

## 目录

```
data/raw/slgsim-2026-12-02/    三略库公开页面采集快照（general/tactics/equipment/advisors/teams）
data/sources/sg-web-2026-12-15/ catalog.json + engine/* 数据快照
data/curated/locked-lineups.json 六套锁定阵容、口径、来源与备注
data/derived/results.json        50 场摘要（无大段日志）
public/data/wiki.json            UI 读取的归一化资料
public/data/battle-logs/         50 个可直链战报 detail
scripts/                         采集、归一化、首轮模拟
server/                          静态站点 + SQLite 评论 API + 模拟 API
third_party/sgs-pei-jiang-engine.js  10509 行社区战斗引擎
src/                             React 19 + Vite 8 前端
tests/                           node:test 回归
deploy/                          本机 launchd 与 Cloudflare 隧道部署说明
```

## 评论区

- `POST /api/comments`，字段级与整条级；标记类型：有误 / 缺漏 / 来源 / 讨论。
- 不登录，匿名昵称；按 IP 摘要限流（30/分钟、400/天），正文 ≤800 字；纯文本保存、React 自动转义。
- 发布时返回一次性删除凭据，只存浏览器 localStorage；`DELETE /api/comments/:id` 校验 X-Delete-Token。
- 评论在 `data/comments.sqlite3`，不进 git。可 `GET /api/comments/export.csv` 导出。问题汇总 `GET /api/comments/summary`、`/review` 页面。
- 评论是待核对线索，不是自动改数据；修改资料仍需重新采集/更新数据文件。

## 已知限制与下一阶段建议

- 官方不公开完整公式，引擎是社区按战报实测反推；存在近似、旧值、未建模交互。**不能当真实胜率**。
- 主快照与模拟快照不是同一日：2019–2026 的版本差异会造成数值/技能文本不一致；页面用「主快照 / 模拟快照补充 / 可推演」标记区分。
- 当前只能模拟 193/280 武将、335/467 战法、69/113 特技；其余只可查。不可推演不等于资料错。
- 第一版互动沙盘没有自由换将/换战法/换兵书/装备；只可选 6 套锁定阵容或 131 套可推演模板、调红度/兵营/种子。
- 资料许可：多个公开仓库未见明确再发布许可证，当前按非商业引用并逐条署名；商用/再分发前须联系原作者。详见 THIRD_PARTY_NOTICES.md。
- 下一阶段应先让用户标出的错误回流（重新采集/差异审校），再补展示战法文本到引擎效果的逐条对照，补装备特技（含御策/治军/雍雅等）、任意自定义编队与更多随机种子统计。

## 主要路由

`/` 首页 · `/generals` · `/tactics` · `/equipment` · `/advisors` · `/teams` · `/bingshu` · `/bonds` · `/mechanics` · `/data` · `/sources` · `/review` · `/simulator` · `/results` · `/results/:matchup` · `/battle/:battleId` · `/search?q=`。

详细口径见 [docs/METHODOLOGY.md](docs/METHODOLOGY.md)，来源见 [docs/SOURCES.md](docs/SOURCES.md)，首轮摘要见 [docs/RESULTS.md](docs/RESULTS.md)。

## License

本仓库沿用 GitHub 仓库 `odysliu/san_sim` 初始提交所带的 **GNU Lesser General Public License v2.1**（见 `LICENSE`）。本项目的原创代码与文档按该许可提供；来自三略库、sg-web、sgs-pei-jiang 等的数据/引擎有各自的权属和许可限制，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)，不因本仓库的 LICENSE 而改变。
