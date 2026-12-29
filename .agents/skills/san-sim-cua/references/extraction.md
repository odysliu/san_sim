# 提取物字段（extracts/）

所有结构写 `cua/evidence/<runId>/extracts/<kind>/<name>.json`，用 `recordExtract(run, kind, record)` 存盘。
每条记录至少带：`name/title`、`source`（页面入口名）、`screenshots`（run 内相对路径列表）、`observedAt`、`confidence`（high/medium/low）、`unresolved`（没读到的字段数组）、`diffFromWiki`（与 wiki 的差异，可选）。

## general（武将名鉴）

```json
{
  "name": "SP·公孙瓒",
  "source": "武将名鉴",
  "fields": {
    "faction": "群", "rarity": "5星", "cost": "6", "season": "PK",
    "stats": {"武力": {"initial": 90, "growth": 2.0, "level50": 202.3}},
    "affinity": {"骑":"S","盾":"A","弓":"B","枪":"A","器械":"C"},
    "innateTactic": {"name":"…","kind":"…","rate":"…","text":"原文…"},
    "inheritedTactic": {"name":"…"},
    "bonds": ["…"]
  },
  "screenshots": ["screenshots/….png"],
  "rawText": ["画面原文行…"],
  "confidence": "medium",
  "unresolved": ["成长曲线遮住的部分"],
  "diffFromWiki": [{"field":"season","wiki":"S1","observed":"PK"}]
}
```
未显示的字段写 `null` 或放 `unresolved`，不要从 wiki 复制填空。

## tactic / note（尚书台）

```json
{
  "name": "不战蚀谋",
  "query": "不战蚀谋",
  "source": "尚书台",
  "kind": "指挥",
  "grade": "S",
  "rate": "100%",
  "rawText": "完整回答原文，保留换行…",
  "screenshots": ["screenshots/….png"],
  "partial": false,
  "confidence": "high",
  "unresolved": []
}
```

## battle_report（联盟战报/详细战报）

```json
{
  "title": "战报标题/编号",
  "battleId": "页面能看到的编号，没有就 null",
  "time": "页面显示的时间或 null",
  "outcome": "胜|败|平|未知",
  "rounds": 8,
  "teamsA": [{"name":"SP·曹操","level":50,"red":5,"troop":"弓","tactics":["桃园结义","刚柔并济"],"bingshu":["三军之众","统军","久战"]}],
  "teamsB": [{"name":"SP·马超","level":50,"red":5,"troop":"枪","tactics":["…"],"bingshu":[]}],
  "summaryStats": {"remainA": 24567, "remainB": 25227, "lossA": 5493, "lossB": 4773},
  "roundsText": ["逐回合原文或无数据就 null"],
  "screenshots": ["screenshots/….png"],
  "source": "联盟战报搜索 → 详细战报",
  "searchQuery": {"generals":["SP·曹操"],"filters":{"troop":"不限","outcome":"不限","scope":"不限"}},
  "confidence": "medium",
  "unresolved": ["某武将被裁掉的红度"],
  "diffFromWiki": []
}
```
- `teamsA`/`teamsB` 的顺序按画面（我方/敌方）；不确定谁是我方就写 `side:"unknown"`。
- 不要把“推荐搭配”、别人的阵容说明当成这场战报的已装备内容。
- 图片裁切导致缺口：记 `unresolved`，不要脑补。
