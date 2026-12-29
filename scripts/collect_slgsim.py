#!/usr/bin/env python3
"""Collect the public SLGSIM simplified-Chinese encyclopedia into a dated local snapshot.

Usage:
  python3 scripts/collect_slgsim.py --out data/raw/slgsim-2026-12-02

The collector is deliberately polite: bounded concurrent requests, retry/backoff,
an on-disk HTML cache for resumable runs, and a manifest with source URLs and hashes.
Only publicly served pages are read; no login or hidden endpoint is used.
"""
from __future__ import annotations
import argparse, concurrent.futures, datetime as dt, hashlib, json, os, random, re, sys, time
from pathlib import Path
from urllib.parse import urljoin, urlparse, unquote
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

from bs4 import BeautifulSoup

BASE = "https://sanzhan.slgsim.com"
INDEX = {
    "generals": "/zh-hans/generals/",
    "tactics": "/zh-hans/tactics/",
    "equipment": "/zh-hans/equipment/",
    "advisors": "/zh-hans/advisors/",
    "teams": "/zh-hans/teams/",
}
UA = "sangoku-sim-wiki-research/0.1 (personal, non-commercial; source attribution on every record)"
SNAPSHOT_DATE = "2026-12-02"


def get_text(node, sep=" ", default=""):
    return re.sub(r"\s+", " ", node.get_text(sep, strip=True)).strip() if node else default


class Fetch:
    def __init__(self, cache: Path, workers=4):
        self.cache = cache
        self.cache.mkdir(parents=True, exist_ok=True)
        self.workers = workers
        self.stats = {"fresh": 0, "cache": 0, "failed": 0}

    def _cached_path(self, url):
        return self.cache / (hashlib.sha256(url.encode()).hexdigest() + ".html")

    def fetch(self, url, force=False):
        p = self._cached_path(url)
        if p.exists() and not force:
            self.stats["cache"] += 1
            return p.read_text("utf-8")
        last = None
        for i in range(4):
            try:
                req = Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml"})
                with urlopen(req, timeout=30) as r:
                    b = r.read()
                s = b.decode("utf-8")
                p.write_bytes(b)
                self.stats["fresh"] += 1
                return s
            except (HTTPError, URLError, TimeoutError, OSError) as e:
                last = e
                time.sleep((2 ** i) * 0.7 + random.random() * 0.2)
        self.stats["failed"] += 1
        raise RuntimeError(f"fetch failed: {url}: {last}")

    def many(self, urls):
        out = {}
        with concurrent.futures.ThreadPoolExecutor(max_workers=self.workers) as ex:
            futs = {ex.submit(self.fetch, u): u for u in urls}
            for i, f in enumerate(concurrent.futures.as_completed(futs), 1):
                u = futs[f]
                out[u] = f.result()
                if i % 50 == 0 or i == len(urls):
                    print(f"  fetched {i}/{len(urls)} (fresh={self.stats['fresh']} cache={self.stats['cache']})", flush=True)
        return out


def soup_of(html):
    return BeautifulSoup(html, "lxml")


def canonical(soup, path):
    c = soup.find("link", rel="canonical")
    return c.get("href") if c else urljoin(BASE, path)


def path_id(url):
    return unquote(urlparse(url).path.rstrip("/").split("/")[-1])


def facts_strip(section):
    strip = section.find("div", class_=re.compile(r"cn-(?:detail-strip|tactic-facts-strip|team-facts|tactic-facts)"))
    if not strip:
        return {}, []
    return strip


def parse_general(html, url):
    s = soup_of(html)
    art = s.select_one("article.cn-hero-detail")
    head = s.select_one(".cn-detail-head")
    if not art or not head:
        raise ValueError(f"general parse missing: {url}")
    name = get_text(s.select_one(".cn-detail-head h1"))
    subtitle = get_text(s.select_one(".cn-detail-head p"))
    season_el = s.select_one(".cn-detail-head > div > span")
    season_text = get_text(season_el)
    m = re.search(r"统御\s*(\d+)", subtitle); cost = int(m.group(1)) if m else None
    m = re.search(r"(\d+)星", subtitle); rarity = int(m.group(1)) if m else None
    faction = art.get("data-camp") or get_text(s.select_one(".cn-detail-head p")).split(" ")[0]
    sections = {get_text(h): h.find_parent("section") for h in s.select("main h2") if h.find_parent("section")}
    basic = {}
    if "基础信息" in sections:
        strip = facts_strip(sections["基础信息"])
        if strip:
            labels = [get_text(x) for x in strip.find_all("span", recursive=False)]
            vals = [get_text(x) for x in strip.find_all("strong", recursive=False)]
            basic = dict(zip(labels, vals))
    stats = {}
    if "六维属性" in sections:
        strip = facts_strip(sections["六维属性"])
        if strip:
            labels = [get_text(x) for x in strip.find_all("span", recursive=False)]
            vals = strip.find_all("strong", recursive=False)
            for label, val in zip(labels, vals):
                stats[label] = {"initial": num(val.get("data-initial")), "growth": num(val.get("data-growth")), "level50": num(val.get("data-level50")), "display": get_text(val)}
    affinity = {}
    if "兵种适性" in sections:
        strip = sections["兵种适性"].select_one(".cn-tendency-strip")
        if strip:
            labs = [get_text(x).replace("兵", "") for x in strip.find_all("span")]
            vals = [get_text(x) for x in strip.find_all("strong")]
            affinity = dict(zip(labs, vals))
    tactics = []
    for block in s.select(".cn-tactic-block"):
        title = block.select_one(".cn-tactic-title")
        role_el = title.select_one(".cn-tactic-role") if title else None
        name_el = title.select_one("strong") if title else None
        facts = {}
        for x in block.select(".cn-tactic-facts > span"):
            sm = x.find("small"); b = x.find("b")
            if sm and b: facts[get_text(sm)] = get_text(b)
        img = block.select_one("img")
        tactics.append({
            "role": get_text(role_el), "name": get_text(name_el), "kind": facts.get("种类"),
            "rate": facts.get("发动率"), "effectText": get_text(block.find("p")),
            "icon": img.get("src") if img else None,
        })
    variants = []
    for fig in s.select(".cn-variant-gallery figure"):
        im = fig.find("img")
        variants.append({"caption": get_text(fig.find("figcaption")), "image": im.get("src") if im else None})
    avatar = s.select_one(".cn-detail-head img")
    return {
        "id": path_id(url), "name": name, "sourceUrl": url, "source": "slgsim",
        "faction": faction, "rarity": rarity, "cost": cost, "season": basic.get("赛季") or season_text,
        "hasCollection": "有典藏" in season_text, "stats": stats, "affinity": affinity,
        "tactics": tactics, "avatar": avatar.get("src") if avatar else None,
        "variants": variants,
        "raw": {"subtitle": subtitle, "seasonLine": season_text, "basic": basic},
    }


def num(v):
    if v is None or v == "": return None
    try:
        f = float(v); return int(f) if f.is_integer() else f
    except Exception: return None


def parse_tactic(html, url, card=None):
    s = soup_of(html)
    article = s.select_one("article.cn-tactic-detail")
    h1 = s.select_one("article.cn-tactic-detail h1")
    if not article or not h1: raise ValueError(f"tactic parse missing: {url}")
    name = get_text(h1)
    hp = get_text(article.select_one("header p"))
    parts = [x.strip() for x in hp.split("·")] if "·" in hp else [hp]
    kind = parts[0] if parts else None; grade = parts[1] if len(parts) > 1 else None
    secs = {get_text(h): h.find_parent("section") for h in article.select("h2") if h.find_parent("section")}
    facts = {}
    sec = secs.get("基础信息")
    if sec:
        strip = sec.find("div", class_=re.compile(r"cn-tactic-facts-strip"))
        if strip:
            facts = dict(zip([get_text(x) for x in strip.find_all("span", recursive=False)], [get_text(x) for x in strip.find_all("strong", recursive=False)]))
    def section_text(label, cls=None):
        x = secs.get(label)
        if not x: return ""
        t = x.select_one(cls) if cls else None
        return get_text(t or x)[len(label):].strip() if not t else get_text(t)
    effect = get_text(secs.get("战法效果")) if secs.get("战法效果") else get_text(article.select_one(".cn-tactic-description"))
    if effect.startswith("战法效果"): effect = effect[len("战法效果"):].strip()
    tags = [get_text(x) for x in article.select(".cn-tactic-detail-tags span")]
    src_sec = secs.get("战法来源") or article.select_one(".cn-tactic-detail-source")
    source_text = get_text(src_sec) if src_sec else ""
    src_kind = get_text(src_sec.select_one("b")) if src_sec and src_sec.select_one("b") else ""
    heroes = []
    if src_sec:
        for a in src_sec.select(".cn-tactic-hero-links a"):
            heroes.append({"name": get_text(a), "href": a.get("href")})
    c = card or {}
    return {
        "id": path_id(url), "name": name, "sourceUrl": url, "source": "slgsim",
        "kind": kind, "grade": grade, "rate": facts.get("发动率") or c.get("rate"),
        "tags": tags, "special": c.get("special") == "yes" if c else None,
        "effectText": effect, "sourceKind": src_kind, "inheritedFrom": heroes,
        "sourceText": source_text, "rank": c.get("rank"),
    }


def parse_equipment(html, url):
    s = soup_of(html)
    h1 = s.select_one(".cn-tactic-detail h1")
    if not h1: raise ValueError(f"equipment parse missing: {url}")
    name = get_text(h1)
    art = s.select_one(".cn-equipment-special-detail")
    hp = get_text(art.select_one("header p")) if art else ""
    secs = {get_text(h): h.find_parent("section") for h in art.select("h2")}
    facts = {}
    sec = secs.get("适配关系")
    if sec:
        vals = [get_text(x) for x in sec.select(".cn-tactic-facts-strip strong")]
        if len(vals) >= 3: facts = {"specialType": vals[0], "slot": vals[1], "exclusive": vals[2]}
    fields = {}
    for x in art.select(".cn-equipment-special-fields > div"):
        fields[get_text(x.find("dt"))] = get_text(x.find("dd"))
    eff = get_text(art.select_one(".cn-tactic-description"))
    return {"id": path_id(url), "name": name, "sourceUrl": url, "source": "slgsim", "headline": hp,
            **facts, "fields": fields, "effectText": eff}


def parse_advisor(html, url):
    s = soup_of(html)
    art = s.select_one("article.cn-adviser-detail")
    h1 = art.select_one("h1") if art else None
    if not h1: raise ValueError(f"advisor parse missing: {url}")
    hp = get_text(art.select_one("header p")); element = art.get("data-element")
    secs = {get_text(h): h.find_parent("section") for h in art.select("h2")}
    facts = {}
    sec = secs.get("基础信息")
    if sec:
        strip = sec.select_one(".cn-tactic-facts-strip")
        if strip: facts = dict(zip([get_text(x) for x in strip.find_all("span", recursive=False)], [get_text(x) for x in strip.find_all("strong", recursive=False)]))
    full = get_text(art.select_one(".cn-tactic-description"))
    summary_el = art.select_one(".cn-adviser-short-effect")
    fields = {}
    for x in art.select(".cn-adviser-fields > div"):
        fields[get_text(x.find("dt"))] = get_text(x.find("dd"))
    story = get_text(art.select_one(".cn-adviser-story"), sep="\n")
    hero = art.select_one("header a")
    return {"id": path_id(url), "name": get_text(h1), "sourceUrl": url, "source": "slgsim",
            "headline": hp, "element": element, "cost": facts.get("计略点"), "stamina": facts.get("策力"),
            "effectText": full, "summary": get_text(summary_el), "fields": fields, "story": story,
            "hero": get_text(hero) if hero else None, "heroHref": hero.get("href") if hero else None}


def parse_team(html, url, card):
    s = soup_of(html)
    art = s.select_one("article.cn-team-detail")
    if not art: raise ValueError(f"team parse missing: {url}")
    h1 = art.select_one("h1"); head = art.select_one(".cn-team-detail-head")
    name = get_text(h1)
    p = art.select_one(".cn-team-detail-head > div > p") or art.select_one(".cn-team-detail-head p")
    summary = get_text(p)
    body_nodes = art.select_one(".cn-team-detail-head").find_all("p")
    if len(body_nodes) > 1: summary = get_text(body_nodes[-1])
    tier = get_text(head.select_one(".cn-team-tier"))
    score = None
    for b in head.select("b"):
        m = re.search(r"(\d+)\s*分", get_text(b));
        if m: score = int(m.group(1)); break
    facts = {}
    for d in art.select(".cn-team-facts > div"):
        st = d.find("span"); sg = d.find("strong")
        if st and sg: facts[get_text(st)] = get_text(sg)
    members = []
    for c in art.select(".cn-team-member-card"):
        h2 = c.select_one("h2 a") or c.select_one("h2")
        role = get_text(c.select_one(".cn-team-member-role"))
        rows = []
        for row in c.select("dl .cn-team-member-row"):
            dt = get_text(row.find("dt")); dd = row.find("dd")
            links = [{"text": get_text(a), "href": a.get("href")} for a in (dd.select("a") if dd else [])]
            grade = None
            sm = dd.find("small") if dd else None
            if sm: grade = get_text(sm)
            val = get_text(dd)
            if grade and val.endswith(" " + grade): val = val[:-len(grade)-1].strip()
            rows.append({"label": dt, "value": val, "links": links, "grade": grade})
        members.append({"role": role, "name": get_text(h2), "href": h2.get("href") if h2 and h2.name == "a" else None, "rows": rows})
    # normalize useful member fields
    for m in members:
        r = {x["label"]: x for x in m["rows"]}
        m["tactics"] = [x["value"] for k, x in r.items() if k.startswith("战法") and x["value"]]
        m["bingshu"] = r.get("兵书", {}).get("value")
        m["points"] = r.get("加点", {}).get("value")
        m["alternatives"] = r.get("替代", {}).get("value")
        m["extraRows"] = [x for x in m["rows"] if x["label"] not in ("战法 1", "战法 2", "兵书", "加点", "替代")]
    return {"id": path_id(url), "name": name, "sourceUrl": url, "source": "slgsim", "tier": tier, "score": score,
            "summary": summary, "season": facts.get("赛季"), "faction": facts.get("国别"), "troop": facts.get("兵种"),
            "members": members, "listUrl": url}


def list_links(html, kind):
    s = soup_of(html)
    if kind == "generals": sel = "a.cn-hero-card"
    elif kind == "tactics": sel = "a.cn-tactic-card-title"
    elif kind == "equipment": sel = "a[href*='/zh-hans/equipment/']"
    elif kind == "advisors": sel = "a.cn-adviser-card-title, a[href*='/zh-hans/advisors/']"
    elif kind == "teams": sel = "a.cn-team-card-title"
    else: raise ValueError(kind)
    seen, out = set(), []
    for a in s.select(sel):
        href = a.get("href") or ""
        if not href.startswith(f"/zh-hans/{kind}/"): continue
        u = urljoin(BASE, href)
        if u == urljoin(BASE, INDEX[kind]) or u in seen: continue
        if len(urlparse(u).path.rstrip("/").split("/")) < 4: continue
        seen.add(u); out.append(u)
    return out


def parse_cards(html, kind):
    s = soup_of(html); out = {}
    if kind == "tactics":
        for a in s.select("article.cn-tactic-card"):
            link = a.select_one("a.cn-tactic-card-title")
            if not link: continue
            u = urljoin(BASE, link.get("href"))
            meta = get_text(a.select_one(".cn-tactic-card-meta"))
            rate = None
            mm = re.search(r"发动率\s*([0-9.]+%)", meta)
            if mm: rate = mm.group(1)
            out[u] = {"name": get_text(link), "kind": a.get("data-type"), "grade": a.get("data-grade"),
                      "rank": a.get("data-rank"), "special": a.get("data-special"), "tags": a.get("data-tags"),
                      "rate": rate, "effect": get_text(a.select_one(".cn-tactic-card-effect"))}
    elif kind == "teams":
        for a in s.select("article.cn-team-card"):
            link = a.select_one("a.cn-team-card-title")
            if not link: continue
            u = urljoin(BASE, link.get("href"))
            title = get_text(link); top = get_text(a.select_one(".cn-team-card-top"))
            mm = re.search(r"(\d+)\s*分", top); tier = get_text(a.select_one(".cn-team-tier"))
            meta = get_text(a.select_one(".cn-team-card-meta"))
            members = [get_text(x) for x in a.select(".cn-team-member-identity, .cn-team-card-avatar")]
            out[u] = {"name": title, "tier": tier, "score": int(mm.group(1)) if mm else None,
                      "season": a.get("data-season"), "faction": a.get("data-faction"), "troop": a.get("data-troops"),
                      "search": a.get("data-search"), "meta": meta, "card": str(a)[:5000]}
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data/raw/slgsim-2026-12-02")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--only", nargs="*", default=None, help="generals tactics equipment advisors teams")
    ap.add_argument("--force", action="store_true", help="ignore HTML cache")
    args = ap.parse_args()
    out = Path(args.out); out.mkdir(parents=True, exist_ok=True)
    cache = Path("data/.cache/slgsim")
    fetch = Fetch(cache, args.workers)
    kinds = args.only or list(INDEX)
    manifest_path = out / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {"source": BASE + "/zh-hans/", "snapshotDate": SNAPSHOT_DATE, "fetchedAt": None, "kinds": {}}
    for kind in kinds:
        print(f"[{kind}] index", flush=True)
        idx_url = urljoin(BASE, INDEX[kind])
        idx_html = fetch.fetch(idx_url, force=args.force)
        links = list_links(idx_html, kind)
        print(f"[{kind}] links: {len(links)}", flush=True)
        cards = parse_cards(idx_html, kind) if kind in ("tactics", "teams") else {}
        pages = fetch.many(links)
        records = []
        for i, u in enumerate(links, 1):
            try:
                h = pages[u]
                if kind == "generals": rec = parse_general(h, u)
                elif kind == "tactics": rec = parse_tactic(h, u, cards.get(u))
                elif kind == "equipment": rec = parse_equipment(h, u)
                elif kind == "advisors": rec = parse_advisor(h, u)
                elif kind == "teams": rec = parse_team(h, u, cards.get(u))
                rec["fetchedAt"] = dt.datetime.now(dt.timezone.utc).isoformat()
                rec["snapshotDate"] = SNAPSHOT_DATE
                records.append(rec)
            except Exception as e:
                print("PARSE ERROR", u, repr(e), flush=True); raise
            if i % 100 == 0: print(f"[{kind}] parsed {i}/{len(links)}", flush=True)
        # sort deterministically by name/id
        records.sort(key=lambda x: (x.get("name") or "", x.get("id") or ""))
        (out / f"{kind}.json").write_text(json.dumps(records, ensure_ascii=False, indent=2), "utf-8")
        manifest["kinds"][kind] = {"index": idx_url, "count": len(records), "urls": links,
                                   "datasetId": f"slgsim-{SNAPSHOT_DATE}-{kind}", "fetchedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
                                   "sha256": hashlib.sha256((out / f"{kind}.json").read_bytes()).hexdigest()}
        print(f"[{kind}] wrote {len(records)}", flush=True)
    manifest["fetchedAt"] = dt.datetime.now(dt.timezone.utc).isoformat()
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), "utf-8")
    print("DONE", json.dumps({k: v["count"] for k, v in manifest["kinds"].items()}, ensure_ascii=False), fetch.stats)

if __name__ == "__main__":
    main()
