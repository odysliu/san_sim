# 来源、字段与已知差异

## 快照

| 源 | 快照 | 本仓库里的落盘 | URL |
|---|---|---|---|
| 三略库 SLGSIM 陆服简体 | 标注 2026-12-02，2026-12-29 采 | `data/raw/slgsim-2026-12-02/{generals,tactics,equipment,advisors,teams}.json` + `manifest.json` | <https://sanzhan.slgsim.com/zh-hans/> |
| bestcy/sg-web | commit `982dfc5`（2026-12-15） | `data/sources/sg-web-2026-12-15/catalog.json`、`engine/*.json` | <https://github.com/bestcy/sg-web> |
| easychiu/sgs-pei-jiang | commit `4ffeea4`（2026-08-11）经 sg-web 的 `engine.js` | `third_party/sgs-pei-jiang-engine.js` | <https://github.com/easychiu/sgs-pei-jiang> |
| evancho/sgsz-planner | commit `616609d` | sg-web 数据整合来源 | <https://github.com/evancho/sgsz-planner> |
| linmulu/sanguodata | commit `f0a2a20` | 头像/名称补充来源 | <https://github.com/linmulu/sanguodata> |

## 每条记录保留

- 三略库：`sourceUrl`（详情页 canonical）、`snapshotDate`、`fetchedAt`、`origin`。
- 补充：`origin=sg-web-supplement`、`source=sg-web`、快照日期。
- 页面显示原始页链接和「主快照 / 补充 / 可推演 / 仅查阅」。

## 合并规则

- 主键/别名：`SP·曹操`↔`SP曹操`↔`SP 曹操`（去掉间隔点、空白）；已显式列出的别名并入同一人：朱俊→朱儁、马云禄→马云騄、曲义→麴义、朱恒→朱桓、锺繇→钟繇、麋竺→糜竺。
- 战法别名：`戮力同心`→`勠力同心`（社区模板错字）。
- 用 sg-web 补：23 个主库外的武将（含无双系列占位/零值）、50 条主库外战法（多为内政/低星/校场战法）、2 条装备特技。
- 不使用相似度猜测；未匹配项列在 `dataQuality.missingInSim`。

## 已知数据异常（请继续标）

- 三略库 `SP·卢植` 的「赛季」字段是 `S1`，与 SP 武将上线时间不符；页面保留原值并应被标记。
- 三略库用「汉」重新归类了不少原群/魏武将（如 SP曹操、SP卢植、SP貂蝉、SP皇甫嵩、SP朱儁、貂蝉、华佗等），旧 sg-web/引擎是魏/群。本轮用三略库值并写 `factionPatches`；若版本不符请在阵营字段标。
- sg-web 的 136 模板有 5 套不能按严格解析跑（缺将或元数据），所以显示 131/136。不是 136 全部可跑。
- 73 条兵书/20 条缘分来自 sg-web 旧快照，未从三略库取得对应原文；部分兵书 effectText 空。缘分只有结构化原语，不是官方文字。
- 三略库装备特技 111 条中 44 条尚未被旧引擎识别（包括御策、治军、雍雅、治军等新特技），所以能跑 69 条；不能因为「只查」认为数据错误。
- 队伍条目中 1004 支有「加点未注明/兵书未注明」等缺口（三略库源条目本身没写，不是我们删了）；保留原样并标黄。
- 程序性日志有部分繁体→简体翻译残留（如「餘量」）；主战斗数值不受影响，战报文字可对照原句。若要求逐字准确，可标在战报相关页面的评论里（暂未实现 battle 的字段标注，只在评论区汇总）。

## 采集器

`scripts/collect_slgsim.py`:
- 从每个分类索引页取链接，然后抓取详情页（257+417+111+63+1336 页）。
- 4 worker，30 秒超时，重试 4 次指数退避，HTML 缓存（`data/.cache/slgsim`）方便断点续跑。
- 只读公开网页；无登录、无隐藏 API。
- 产出 manifest：URL 列表、条数、SHA-256 与 fetchedAt。完整 fetchedAt 在每条记录中。

`data/.cache/slgsim` 不提交（.gitignore），但重跑可直接复用；2026-12-29 当日全量请求约 2077 次。
