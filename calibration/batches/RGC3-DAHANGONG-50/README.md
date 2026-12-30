# RGC3-DAHANGONG-50

**任务**：按 `docs/CALIBRATION_LOOP.md`（RGC-3），对 **50 份**「大汉弓」武将组合（SP·曹操 / SP·卢植 / SP·貂蝉）的真实同盟战报做三轮闭环校准，汇总并修正模拟算法漏洞。

- **执行清单**：`cua/tasks/51_batch_50_dahangong.md`
- **进度文件**：同目录 `batch.json`（开始后更新；当前 `queued`）
- **每份 case**：`calibration/cases/RGC3-DHG-001` … `RGC3-DHG-050`
- **完成的标准**：50 份合格战报各完成 RGC-3 的三轮预算（或明确 NOT_CONVERGED/BLOCKED_INPUT），`calibration/ledger.jsonl` 有 50 条，汇总出 `modelFindings` 并有对应证据与修复。合格战报不足 50 时记实际数量与缺口，不用重复凑数。
- **入口**：`cua/tasks/51_batch_50_dahangong.md` 内含选样、读字段、每轮要写入的路径与完成标准。
