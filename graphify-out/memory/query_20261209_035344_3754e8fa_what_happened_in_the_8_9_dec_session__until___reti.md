---
type: "session"
date: "2026-12-09T03:53:44.057372+00:00"
question: "What happened in the 8-9 Dec session (until-* retirement, ingest dedup rank, daily release)?"
contributor: "graphify"
outcome: "useful"
source_nodes: ["ingest.py", "daily.py", "collector_files", "check_no_loss"]
---

# Q: What happened in the 8-9 Dec session (until-* retirement, ingest dedup rank, daily release)?

## Answer

Session 2026-12-08/09 (Çapraz Manşet daily release after the collector retired until-*).

- Collector (aylinunel/turkish-news-scraper, backfill-data) merged PR #18 on 8 Dec (48 slots, remembers checked pages, skips service pages) and deleted data/until-2026-11-20 and until-2026-12-04 (855dcb6). Method page §2.2 notes the 8 Dec change and the CNN Türk correction (site/js/app.js).
- pipeline/capraz_pipeline/ingest.py now reads raw exports only (collector_files skips until-*) and reproduces what until-* did:
  - cnnturk_time(): CNN Türk rss records with +00:00 under recent/<stamp> before 20261121T1923 or run-<id> < 44941214451 move back 3 h (e15c47a).
  - _rank(): per story keep the copy with the earliest day, then the longer summary, then a titled copy; ties keep the first read (c5e8f6f). First-copy-wins had changed text in 74 of 150 reviewed events and would have dropped their AI reviews. With _rank a fresh ingest equals until-2026-12-04 exactly (623,424 stories).
- daily.check_no_loss compares live article ids across all months, so a story moving across a month border is not a loss (ad65baa).
- Lesson: before swapping a data source, diff the review inputs (runs/bg9/inputs.jsonl vs HEAD) and check kept/to_review in the daily log; a big to_review means text changed. Never commit a release whose refresh_runs removed many review files; restore runs/ public/ data/ docs from HEAD and rerun.
- Release 7 Dec: 656,735 articles, 142/150 reviews kept, 8 normal turnover; tests all green; committed a8e915f; artifact https://claude.ai/artifact/HqTtSNGaw4D4spWpFpB4rq v15–16, 23 data files hash-checked. Scraper session told about the rank.

## Outcome

- Signal: useful

## Source Nodes

- ingest.py
- daily.py
- collector_files
- check_no_loss