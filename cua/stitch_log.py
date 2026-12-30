#!/usr/bin/env python3
"""Stitch overlapping OCR'd log screenshots into one line sequence.

Input is the JSON produced by cua/ocr_log.py.  Screens use a fixed line
pitch, so consecutive screens are aligned by finding the row offset that
maximizes fuzzy line matches.  Every overlapping observation is retained;
the best-scored/most-complete observation wins for each global line.

Usage:
  python cua/stitch_log.py RAW.json OUT.json --section rounds=31:126
Each --section START:END is a half-open range into RAW["images"].
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
from collections import defaultdict


def group_rows(box_lines: list[dict]) -> list[dict]:
    """Group OCR boxes on one visual line, sorted left-to-right."""
    ordered = sorted(box_lines, key=lambda ln: (ln["box"][1] + ln["box"][3]) / 2)
    groups: list[dict] = []
    for ln in ordered:
        yc = (ln["box"][1] + ln["box"][3]) / 2
        if groups and abs(yc - groups[-1]["yc"]) < 20:
            groups[-1]["parts"].append(ln)
        else:
            groups.append({"yc": yc, "parts": [ln]})
    rows = []
    for g in groups:
        parts = g["parts"]
        # Ignore OCR of tiny decorative glyphs or the '查看图表' button when
        # the rest of the line is already present.
        useful = []
        for p in parts:
            t = p["text"]
            if re.fullmatch(r"[0-9８8!?.。…~—\-]{1,8}", t) and p["box"][0] < 400:
                continue
            useful.append(p)
        if not useful:
            continue
        useful.sort(key=lambda p: p["box"][0])
        rows.append(
            {
                "yc": g["yc"],
                "text": " ".join(p["text"] for p in useful),
                "score": min(p["score"] for p in useful),
                "parts": useful,
            }
        )
    return rows


_NAME_ALIASES = {
    "荀或": "荀彧", "苟或": "荀彧", "苟彧": "荀彧", "荀彧": "荀彧",
    "荀威": "荀彧", "苟成": "荀彧", "荀成": "荀彧", "荀域": "荀彧",
    "荀攸": "荀攸", "苟攸": "荀攸", "旬低": "荀攸", "旬1仅": "荀攸",
    "句攸": "荀攸", "苟优": "荀攸", "荀优": "荀攸", "旬攸": "荀攸",
    "郭嘉": "郭嘉", "貂蝉": "貂蝉", "卢植": "卢植", "曹操": "曹操",
}
_NAMES = ["荀彧", "荀攸", "郭嘉", "貂蝉", "卢植", "曹操"]


def canon(text: str) -> str:
    """Normalize OCR noise enough for matching/display without changing facts."""
    text = text.replace("［", "[").replace("］", "]").replace("（", "(").replace("）", ")")
    # An occasional OCR slip turns the opening square bracket into 【 while
    # leaving the closing bracket as ].  Repair only that bracket pair, then
    # run the normal name canonicalization below.
    text = re.sub(r"^【([^】\]\[]+)\]", r"[\1]", text)

    def name(m: re.Match[str]) -> str:
        s = m.group(1)
        if s in _NAME_ALIASES:
            return "[" + _NAME_ALIASES[s] + "]"
        best = max(_NAMES, key=lambda n: difflib.SequenceMatcher(None, s, n).ratio())
        if difflib.SequenceMatcher(None, s, best).ratio() >= 0.5:
            return "[" + best + "]"
        return "[" + s + "]"

    text = re.sub(r"\[([^\[\]]{1,5})\]", name, text)
    text = text.replace("兵战一", "兵战-").replace("协力一", "协力-")
    # OCR look-alikes confirmed against the original screenshots / in-game
    # tactic names.  Do not use the wiki to fill missing data: these are
    # unambiguous glyph confusions on lines that were fully read.
    text = text.replace("上兵代谋", "上兵伐谋").replace("上乓代谋", "上兵伐谋")
    text = text.replace("勤力同心", "勠力同心").replace("戮力同心", "勠力同心")
    text = text.replace("【力同心】", "【勠力同心】")
    text = text.replace("「威摄」", "「威慑」").replace("「威」", "「威慑」")
    text = re.sub(r"\s+", "", text)
    return text


def clean_display(text: str) -> str:
    """Canonical display text: full-width Chinese punctuation, tidy header."""
    text = canon(text)
    text = text.replace("(", "（").replace(")", "）")
    # OCR often drops a lone closing parenthesis at the end of a numeric
    # snapshot.  Every damage/heal line uses exactly one such pair.
    if text.count("（") == text.count("）") + 1 and re.search(r"（\d+$", text):
        text += "）"
    # Action headers combine the name and right-aligned statistics.
    m = re.fullmatch(r"(\[[^\[\]]+\])行动回合兵力(\d+)杀敌(\d+)救援(\d+)(?:查看图表)?", text)
    if m:
        return f"{m.group(1)}行动回合  兵力 {m.group(2)}  杀敌 {m.group(3)}  救援 {m.group(4)}"
    # Decorative left-column glyph occasionally bleeds into a section title.
    text = re.sub(r"^.城池建筑加成$", "城池建筑加成", text)
    text = re.sub(r"^[8８]{3,}", "", text)
    text = text.replace("[预备]]效果", "[预备]」效果")
    return text


def similarity(a: str, b: str) -> float:
    return difflib.SequenceMatcher(None, a, b).ratio()


def quality(row: dict) -> float:
    text = row["text"]
    score = row.get("score", 0.0)
    yc = row.get("yc", 400)
    # Balanced delimiters and residence in the middle of the viewport are
    # stronger signals of a complete, uncropped observation than raw
    # OCR confidence alone.
    balance = 0
    for left, right in [("[", "]"), ("【", "】"), ("「", "」"), ("(", ")"), ("（", "）")]:
        if text.count(left) == text.count(right) and text.count(left) > 0:
            balance += 1
    safe = 1.0 if 248 <= yc <= 915 else 0.0
    return score * 10 + balance * 2 + safe * 3 - abs(yc - 580) / 1000


def stitch_range(images: list[dict]) -> tuple[list[dict], list[dict]]:
    pages = [group_rows(im["lines"]) for im in images]
    observations: dict[int, list[dict]] = defaultdict(list)
    stats = []
    prev = None
    prev_start = 0
    total = 0
    for idx, page in enumerate(pages):
        if prev is None:
            start = 0
            total = len(page)
            stats.append({"page": idx, "start": start, "shift": None, "rows": len(page)})
            prev = page
            prev_start = 0
            for j, row in enumerate(page):
                observations[j].append({**row, "page": idx})
            continue

        A, B = prev, page
        if not A or not B:
            raise RuntimeError(f"empty page near {idx}")
        best = None
        for d in range(0, len(A)):
            overlap = min(len(A) - d, len(B))
            if overlap < 2:
                continue
            pairs = [(A[d + j], B[j]) for j in range(overlap)]
            # A wheel scroll is a rigid vertical translation.  Correctly
            # paired rows therefore have an (almost) constant pixel delta,
            # even though action-header rows make the line pitch vary.
            # Without this check a repeated phrase such as "恢复了兵力"
            # can align to the wrong row and poison all following pages.
            dys = [a["yc"] - b["yc"] for a, b in pairs]
            dys_sorted = sorted(dys)
            med_dy = dys_sorted[len(dys_sorted) // 2]
            consistent = sum(1 for dy in dys if abs(dy - med_dy) <= 6)
            geometry_ratio = consistent / overlap
            strong = sum(1 for a, b in pairs if similarity(canon(a["text"]), canon(b["text"])) >= 0.75)
            total_score = sum(
                max(0.0, similarity(canon(a["text"]), canon(b["text"])) - 0.55) * len(canon(a["text"]))
                for a, b in pairs
                if a["score"] >= 0.8 and b["score"] >= 0.8
            )
            # Combine text evidence with rigid-shift geometry.  A single OCR
            # mistake on one row should not disqualify the correct shift,
            # while the strong cubic geometric weight prevents a repeated
            # phrase from beating the true alignment near a round end.
            weighted = total_score * (geometry_ratio ** 3)
            key = (weighted, strong, overlap, -d)
            if best is None or key > best[0]:
                best = (key, d, strong, overlap, total_score)
        if best is None:
            raise RuntimeError(f"could not align page {idx}")
        _, d, strong, overlap, score = best
        start = prev_start + d
        if start < 0:
            raise RuntimeError(f"negative start at page {idx}")
        # A valid continuation either overlaps existing rows or begins at
        # exactly the next unobserved row.
        if start > total:
            raise RuntimeError(f"gap before page {idx}: start={start} total={total}")
        for j, row in enumerate(B):
            g = start + j
            observations[g].append({**row, "page": idx})
        total = max(total, start + len(B))
        stats.append(
            {
                "page": idx,
                "start": start,
                "shift": d,
                "rows": len(B),
                "strong_overlap": strong,
                "overlap": overlap,
                "score": round(score, 2),
                "page_prev": idx - 1,
                "prev_rows": len(A),
            }
        )
        prev = B
        prev_start = start

    rows_out = []
    for g in range(total):
        obs = observations.get(g, [])
        if not obs:
            rows_out.append({"global": g, "text": "", "score": 0, "obs": []})
            continue
        # Sort by quality so the best observation is first.
        obs_sorted = sorted(obs, key=quality, reverse=True)
        winner = obs_sorted[0]
        rows_out.append(
            {
                "global": g,
                "text": winner["text"],
                "score": round(winner.get("score", 0.0), 4),
                "page": winner.get("page"),
                "yc": round(winner.get("yc", 0), 1),
                "obs": len(obs),
                "variants": [{"page": o.get("page"), "text": o["text"], "score": o.get("score")} for o in obs_sorted[:3]],
            }
        )
    return rows_out, stats


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("raw")
    ap.add_argument("out")
    ap.add_argument("--section", action="append", required=True, help="NAME=START:END (half-open)")
    args = ap.parse_args()
    raw = json.load(open(args.raw, "r", encoding="utf-8"))["images"]
    out: dict = {"sections": {}}
    for spec in args.section:
        name, rng = spec.split("=", 1)
        start, end = (int(x) for x in rng.split(":"))
        rows, stats = stitch_range(raw[start:end])
        for r in rows:
            r["display"] = clean_display(r["text"])
        out["sections"][name] = {
            "range": [start, end],
            "line_count": len(rows),
            "empty_rows": sum(1 for r in rows if not r["text"]),
            "rows": rows,
            "display": [r["display"] for r in rows],
            "stats": stats,
        }
        print(
            f"{name}: pages={end - start} rows={len(rows)} empty={out['sections'][name]['empty_rows']} "
            f"max_shift={max((s['shift'] or 0) for s in stats)}"
        )
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print("wrote", args.out)


if __name__ == "__main__":
    main()
