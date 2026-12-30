# RGC-3 gate/open-question notes · 2026-12-30

- **G5/G6 aggregation still undefined (user decision)**: record raw per-general and per-tactic `kills/heals` first; do not treat sums as authoritative. `evaluateGates` now fails `damage`/`healing` when actual totals are null/undefined instead of comparing `null` as 0. Runner's `totalKills/totalHeals` are explicitly provisional convenience totals.
- **G3/G4 denominator ambiguity**: `docs/CALIBRATION_LOOP.md` §2.2 sample uses `actual.startTotal=30000, remainTotal=18456` (A-side only), while `runner.mjs` currently emits total over both sides (`startTotal=60000`, `remainTotal=remainA+remainB`). Must choose one definition and update docs/evaluator before using G3 to PASS a real case. Do not silently conflate.
- **completeness default**: `evaluateGates` keeps backward-compatible `actual.completeness ?? 1`; when building real `iter` records, write an explicit computed `completeness` and `inputSupport` instead of relying on this default.
- **G7 mechanismCoverage** is reviewer-assigned 0–1 (not auto-computable yet); case must document exact `keyMechanisms` text and how coverage was scored.
