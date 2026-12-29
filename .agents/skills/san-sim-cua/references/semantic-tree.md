# 视觉语义树协议（EJOY2DX 无 UIA 子树时用）

> 这是**视频帧上的语义标注**，不是 Windows UIA 原生节点，也绝不会被当成真实 HWND 控件。不要声称它是系统的“无障碍树”。

## Observation

每张截图一条，追加到 `cua/evidence/<runId>/observations.jsonl`：

```json
{
  "index": 2,
  "page": "city",
  "pageLabel": "主城/沙盘",
  "screenshot": {"file":"screenshots/20261230-…-city.png","width":1600,"height":900},
  "elements": [
    {"id":"e1","label":"武将","kind":"tab","box":[400,920,80,60],"confidence":0.95,"clickable":true},
    {"id":"e2","label":"尚书台","kind":"button","box":[42,706,100,50],"confidence":0.9}
  ],
  "path": ["entry-unknown","city"],
  "note": "左侧竖排入口"
}
```

- `page` 是稳定的小写 slug（如 `city`、`friends`、`shangshutai`、`general_codex`、`alliance_reports`、`report_search`、`battle_detail`），**不是坐标**。
- `box` 是当前截图的 0–999 千分位 box：`x = 左像素/截图宽×1000`，`y = 上像素/截图高×1000`，`w,h` 同理。`pixelsToRelativeBox()` 可代算。`boxCenter()` 取中心。
- 允许的 `kind`：`button | tab | label | card | input | icon | dialog | panel | unknown`。系统菜单/文本块/标题都能标成 `label`/`panel`。
- 必填 `label` 为看见的原文；看不清就在 `note`/`label` 写 `[unclear]`，**别补成你希望它写的字**。`confidence` 0–1；`<0.75` 不要拿来点击；先重拍或让用户确认。
- 元素 id（`e1`…）只在当前 observation 里有效。每次点击前必须重新截图重新录 observation；不要跨页复用 id/box（页面布局可能随分辨率变化）。
- 可选 `parent` = 同 observation 的父元素 id；`clickable:true/false`；`note`。大面板可只标注可见入口，不必把所有文字都框出来。
- 层级关系用两类边表达： (a) `navigation.edges.jsonl` 的 `from→to`（页面/菜单层）； (b) 同一 observation 里元素的 `parent`（同一画面的面板结构）。

## 怎么从截图得到元素

1. `inspect(image)` 看整图；必要时放大裁切（如自己用 Node + sharp？不必；模型可凭已显示图像）。
2. 用“所见文字 + 功能”命名，如 `尚书台`、`武将`、`名鉴`、`搜索/放大镜`、`部队兵种`、`战报范围`、`详细战报`。
3. 用截图像素估框；记录 `confidence`。多字模糊就留 `[unclear]`。
4. 写 observation（`recordObservation(run, …)`）；不要从 wiki 猜游戏里应显示什么。

## 点击验证

1. 新截图 → 新 observation（包含要点的元素）。
2. `const {center} = boxCenter(element.box)` → `clickNormalized(win, center[0], center[1])`
3. 看 after 截图：页面是否变了？填 `recordEdge`，`verified:true` 仅当 after 画面明确变化（新标题/页签/弹窗）。没变就 `verified:false` 并停下或换方式，不要复读点击。
4. 若 UIA 其实暴露出有意义的节点（`probeGame` 报告 `textLength` 大、含 label），可额外保存 UIA text file；但 window-limited click/坐标仍必须来自最新截图。UIA 里读不到就是读不到，报告事实，不编造元素。
