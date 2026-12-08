"""Ingest collector output into the day store.

Accepts any directory holding ``articles.jsonl.gz`` / ``*.jsonl`` files in the collector's
format (``source, url, title, summary, published_at, method``) — the ``backfill-data`` branch of
``aylinunel/turkish-news-scraper``, a ``live.py`` export, or an older backfill. Records outside
``[since, until]``, without a parseable time, or without an http(s) URL are counted, not kept.
"""
from __future__ import annotations

import gzip
import json
import re
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from pathlib import Path

from .store import Store, article_id, local_day, local_minute

REQUIRED = ("source", "url", "title", "published_at")
# Auto-updating service pages (prayer times, league tables, weather, TV guides, stock quotes): their sitemaps re-date
# them on every fetch, so they read as daily headlines. Same rule as the collector (turkish-news-scraper#18, 1071215):
# stock quotes always go; a service-section page goes only when its path carries no article id or date (3+ digits).
SERVICE_SECTION = re.compile(r"/(?:hava-durumu|namaz-vakitleri|nobetci-eczane|puan-durumu|fikstur|burclar|yayin-akisi"
                             r"|canli-yayin|canli-izle)(?:/|$)", re.I)


def service_page(path: str) -> bool:
    return "/borsa/hisse/" in path.lower() or bool(SERVICE_SECTION.search(path) and not re.search(r"\d{3,}", path))



def _lines(path: Path):
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8") as fh:
        for line in fh:
            if line.strip():
                yield line


def collector_files(root: Path) -> list[Path]:
    # The collector's merged until-*/ folders only repeat the raw exports with CNN Türk's times fixed (cnnturk_time).
    return sorted(p for p in root.rglob("*") if p.is_file() and p.name.endswith((".jsonl", ".jsonl.gz"))
                  and not any(part.startswith("until-") for part in p.relative_to(root).parts))


def cnnturk_time(raw: dict, rel: Path) -> str:
    """CNN Türk's RSS labelled Türkiye time as GMT until the collector's fix (run 44941214451, 21 Nov 2026 19:23 UTC):
    exports written before it are 3 h late. Same rule the collector used to build its until-*/ folders."""
    t = str(raw["published_at"])
    parts = rel.parts[:-1]  # folders only; the root may be the collector checkout or its data/ folder
    stale = any(a == "recent" and b[:13] < "20261121T1923" for a, b in zip(parts, parts[1:])) or any(
        d.startswith("run-") and d[4:].isdigit() and int(d[4:]) < 44941214451 for d in parts)
    if stale and raw.get("source") == "cnnturk" and raw.get("method") == "rss" and t.endswith("+00:00"):
        return (datetime.fromisoformat(t) - timedelta(hours=3)).isoformat()
    return t


def ingest(store: Store, root: Path, since: str | None = None, until: str | None = None) -> dict:
    stats: Counter = Counter()
    # First copy wins: routes can disagree on the time zone by a few hours, and a shift near midnight would otherwise
    # store one story under two days. A copy more than a day earlier wins instead: sitemaps re-list old pages with a
    # new date, and the collector's recent/ folder sorts before its older runs. A stored record keeps its day.
    home = store.homes()
    seen: dict[str, tuple[str, dict]] = {}
    for path in collector_files(root):
        rel = path.relative_to(root)
        for line in _lines(path):
            stats["read"] += 1
            try:
                raw = json.loads(line)
            except json.JSONDecodeError:
                stats["unparsable"] += 1
                continue
            if any(not raw.get(k) for k in REQUIRED) or not str(raw["url"]).startswith(("http://", "https://")):
                stats["incomplete"] += 1
                continue
            if service_page("/" + str(raw["url"]).split("://", 1)[1].partition("/")[2].split("?")[0]):
                stats["non_news"] += 1
                continue
            raw["published_at"] = cnnturk_time(raw, rel)
            try:
                day, minute = local_day(raw["published_at"]), local_minute(raw["published_at"])
            except ValueError:
                stats["bad_time"] += 1
                continue
            if (since and day < since) or (until and day > until):
                stats["out_of_window"] += 1
                continue
            rid = article_id(raw["url"])
            rec = {
                "id": rid,
                "source": str(raw["source"]).strip().lower(),
                "url": str(raw["url"]).strip(),
                "title": " ".join(str(raw["title"]).split()),
                "summary": " ".join(str(raw.get("summary") or "").split()),
                "published_at": raw["published_at"],
                "day": home.get(rid, day),
                "method": raw.get("method") or "",
            }
            if rid in seen:
                stats["duplicate"] += 1
                t, kept = seen[rid]
                if datetime.fromisoformat(minute) < datetime.fromisoformat(t) - timedelta(days=1) and rid not in home:
                    rec["summary"] = rec["summary"] or kept["summary"]
                    seen[rid] = (minute, rec)
                else:  # a later copy may only fill a missing lede
                    kept["summary"] = kept["summary"] or rec["summary"]
                continue
            seen[rid] = (minute, rec)
    by_day: dict[str, dict[str, dict]] = defaultdict(dict)
    for _, rec in seen.values():
        by_day[rec["day"]][rec["id"]] = rec
    for day, recs in sorted(by_day.items()):
        added, total = store.merge_day(day, recs.values())
        stats["added"] += added
        stats["already_stored"] += len(recs) - added
    stats["days"] = len(by_day)
    total_path = store.dir.parent / "_ingest.json"
    total = Counter(json.loads(total_path.read_text())) if total_path.exists() else Counter()
    total.update({k: v for k, v in stats.items() if k != "days"})
    total_path.write_text(json.dumps(dict(total), sort_keys=True))
    return dict(stats)
