# 任务 10 · 尚书台：说明/规则原文

**只读目标**：进入尚书台，确认一次它对一个武将/战法的回答样式，并把它按原文保存为证据。**不要输入任何带账号信息的文本，不要聊天。**

## 已知未验证线索

`cua/game-map.json -> knownHints.shangshutai`：公开攻略说主城界面 → 左下角「好友」→「尚书台」→ 输入关键词，能查武将/战法/状态。**以真机截图为准**；入口文字找不到就停下报告，不盲点。

## 建议流程

1. 先执行/读取任务 00 的 run；如果已有一个 run，可用 `openRun(runDir)` 续上；否则 `createRun({label:'shangshutai'})`。
2. 每次点之前：截图 → `recordObservation` 写当前页元素（含入口的 label + box）→ 算 box 中心 → 使用 `clickNormalized(win, cx, cy)` **或** `clickElement(run, win, box)` → 等 650–900ms → 看 after 截图 → `recordEdge` 写 `from/to/targetLabel/box/screenshotBefore/screenshotAfter/verified:true/note`。
3. 进入后先命名页面 `shangshutai`。找输入框，确认它标着「尚书台/请输入」之类的占位或提示，再输入一个目标词。可以一次只输一个词：先从 `cua/targets.json -> tacticTargets` 里取一个**非内政、S 级**战法，或先查用户指定的词。
4. 输入：点击输入框 →（若键盘输入不可用，先确认焦点）`win.typeText("…")` 或 `win.pressKey`/`paste`。发送后截图；等待回答完全出现（必要时 1–2 次间隔抓图）。
5. 把回答中的**完整原文**写入 `recordExtract(run, "note", {name, source:"尚书台", query, rawText, lines:[…], screenshot, observedAt})`，并在 observation 里保留关键文本。不要自行润色；若被截断，滚动/翻页后再抓并标 `partial:true`。
6. 至少完成：1 个目标战法词条的完整回答；若用户在场，再对 1 个目标武将、1 个机制词（如「先攻」）做同样保存。
7. 返回：点可见「返回」或用确认过的返回方式（不要连点 Esc 猜），确认回到列表/主城，记录回退边。

## 成功标准

- `navigation.edges.jsonl` 里有 verified 的进/出尚书台边。
- `extracts/notes/` 有原文字段、查询词、截图路径、时间。
- 对不能确认的文字用 `confidence` 或 `partial` 标明；不知道就写不知道。
