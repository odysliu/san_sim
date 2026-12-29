# 本地证据包

每次运行由 `createRun()` 建在 `cua/evidence/<runId>/`（该目录默认被 .gitignore 忽略，不上传、不入库）：

```
manifest.json              # run 元数据 + 文件清单 + 选择的应用/窗口/能力
probe.json                 # getCapabilities、listApps/findApps候选、窗口列表、UIA 树长度
screenshots/*.png          # 截屏原图（CUA 返回 Image.path 复制过来的）
a11y-*.txt                 # win.getAccessibilityTree 原文（通常是空的窗口壳）
observations.jsonl         # 视觉语义树（每张图一条）
navigation.edges.jsonl     # 已验证页面跳转（from/to/targetLabel/box/verified）
extracts/generals/*.json
extracts/tactics/*.json
extracts/notes/*.json
extracts/battle_reports/*.json
report.md                  # finalizeRun 的人类摘要
```

## 规则

- `screenshot.file` 使用相对 run 目录的 POSIX 路径（`screenshots/…png`）。`box` 始终是当前截图 0–999 千分位。
- 同一次点击的 before/after 都要保存（`clickElement` 会做成 `before-click`/`after-click` screenshots）。**无证据的边 `verified:false`**。
- `recordObservation` 失败时不要继续点击；先重新截图或修数据。
- 不把密码、验证码、账号凭据写进 evidence；如果画面弹出登录/支付/隐私页面，停止操作并拍照说明位置，不继续读隐私数据。
- 结束时用 `finalizeRun(run,{summary, findings, openQuestions, next})` 生成 `report.md`，并把 `run.dir` 与 `runCounts(run)` 给用户。
- 给主维护者回传：把整个 run 目录 zip 后给用户（`Compress-Archive -Path cua/evidence/<runId> -DestinationPath cua/evidence/<runId>.zip`）；不要自动上传到 sgs.liulesi.cc。
- 写回 repo 的应该是经过人工确认的 `cua/game-map.json` 边/页与 (可选) 结构化提取摘要；截图原包留在本地待审。
