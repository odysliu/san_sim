# 第三方资料、引擎与许可提醒

本站不是《三国志·战略版》官方站点。游戏名称、角色、图标、文本等权利归原权利人所有。以下项目只用于非商业玩家研究，按公开页面/公开仓库引用并尽量逐条保留来源 URL；**本轮快照未在以下 Git 仓库中发现可再发布的明确许可证文件**。如要商用、公开转载整库或再分发，请先联系原作者/权利人。

## 资料主源：三略库 SLGSIM（陆服简体）

- URL: <https://sanzhan.slgsim.com/zh-hans/>
- 快照日期标注: 2026-12-02；抓取日期: 2026-12-29
- 采集内容: 257 武将、417 战法、111 装备特技、63 军师技、1336 推荐队伍。
- 本仓库/网页：`data/raw/slgsim-2026-12-02/*.json`（派生快照，非整页转载），每条保留 `sourceUrl`。
- 站点 robot.txt 的 Content-Signal: search=yes, ai-train=no, use=reference（抓取时）。本项目不是训练用途，只作参考型玩家资料库。
- 许可状态：未见可复制的开放许可证；仅非商业引用，若权利人要求可移除/转私密。

## 可推演模板、兵书、缘分、机制文档：bestcy/sg-web

- URL: <https://github.com/bestcy/sg-web>
- 提交: `982dfc5452bdf4043c485243da1f25f0bd02df6c`（2026-12-15）
- 本仓库使用：`data/sources/sg-web-2026-12-15/catalog.json`（136 套模板、73 兵书、20 缘分、27 剧本与 formulaDoc），`engine/*.json` 适配数据。
- 许可：仓库中未找到 LICENSE；README 仅称免费社区工具。非商业研究使用。

## 战斗引擎与战法原语：easychiu/sgs-pei-jiang

- URL: <https://github.com/easychiu/sgs-pei-jiang>
- 提交: `4ffeea47af1b086a53bdefa831e2f9c14cf333ec`（2026-08-11）
- 本仓库使用：`third_party/sgs-pei-jiang-engine.js`（10509 行，来自 sg-web 的 `public/engine/engine.js`）与 `data/sources/sg-web-2026-12-15/engine/*` 的解析数据；另附 30+ 种效果原语与注释中的校准锚点。
- 许可：仓库中未找到 LICENSE；README 自称非官方社群工具、免费使用。非商业研究使用。

## 其他上游

- evancho/sgsz-planner <https://github.com/evancho/sgsz-planner>，提交 `616609d9d49c7b74ae8d17e0ae54f90f8929b1fc`（sg-web 模板与赛季规则来源）。
- linmulu/sanguodata <https://github.com/linmulu/sanguodata>，提交 `f0a2a20f74b9790a07de2b12167618d1866639ca`（早期简体规范名与头像）。
- 游戏官方公开图片/文本的 URL 出现在 `sourceUrl`/`avatar`/`icon` 中；本站没有声索其版权。

## 引擎完整性与断点

- 本仓库未修改引擎核心算法；只在模拟入口按三略库 2026-12-02 的阵营值覆盖了旧快照中的阵营（如 SP曹操 → 汉、SP皇甫嵩 → 汉），以及把社区模板里的部分错字/别名做了去重（例如 戮力同心 → 勠力同心，朱俊 → 朱儁）。这些修复逐条列在 `data/derived/results.json -> factionPatches` 或构建脚本的别名表中。
- 数据和引擎是社区拆解，不是官方服务端；缺失、旧版本、近似与错误均可能。页面「＋标」用于让玩家指出它们。
- 如你是权利人或作者并希望更正署名/移除内容，请联系站点所有者；可立即改为私密或下架。
