---
type: "session"
date: "2026-12-07T12:41:53.219493+00:00"
question: "What is the state of the Çapraz Manşet weekly release session (2026-12-05..07) and what is left?"
contributor: "graphify"
outcome: "useful"
source_nodes: ["site_js_loader_start", "pipeline_capraz_pipeline_narratives_candidates", "pipeline_capraz_pipeline_ingest_ingest", "pipeline_capraz_pipeline_build_review_keys", "biasguard_test_news"]
---

# Q: What is the state of the Çapraz Manşet weekly release session (2026-12-05..07) and what is left?

## Answer

Session 2026-12-05..07 (branch claude/gallant-noether-sz2o7v), state at hand-off.

Shipped: month on-demand loading (site/js/loader.js recentOnly + hashchange reload, ?all forces every month; core ST outlet totals in build.py; notices()/clusters() skip unloaded events; tests site/tests/months.cjs + artifact.cjs; OpenSpec change load-months-on-demand). Ingest: until-* merged collector files read first (CNN Türk time fix); service pages dropped (ingest.service_page, daily.check_no_loss subtracts them). Method page notes the 1 Sep–4 Dec backfill (14 outlets capped at 30/day). Artifact v11 published (data through 4 Dec).

In progress — weekly AI review + Anlatı (runbook docs/ops/scheduled-runs.md weekly section):
- BiasGuard select: all 146 events OK in runs/bg9 and runs/bgm9.
- Review tasks: runs/{bg9,bgm9}/tasks/review/{advocate,skeptic}/batch-000..014. Done (checked by agents): advocate 000–006, skeptic 000–004. Remaining: skeptic 005, 006 (templated output was deleted; redo), advocate/skeptic 007–014. Check: python3 runs/check_out.py runs/<run> review <batch> <role>.
- Agents: Sonnet, 5 at a time, prompt must forbid templates/boilerplate; one agent templated skeptic 006 and was discarded. Two runs hit the 5-hour usage limit.
- Anlatı w13 (21–27 Kasım) and w14 (28 Kasım–4 Aralık): 70 events coded, validated, finalized (commit bb6da86).
- Next: finish reviews -> rerun daily release (pipeline: python3.13 -m capraz_pipeline.daily) -> all tests incl. smoke (smoke failed only because AA had <5 reviews: YZ line needs cov>=5) -> commit 'weekly: AI review and Anlatı w13–w14' with public/ + data -> publish artifact https://claude.ai/artifact/HqTtSNGaw4D4spWpFpB4rq in batches (refresh live index.html first, newest month first, core+page last, read back meta.built).
Open for the user: scheduled tasks need both repos added on claude.ai; scraper PR aylinunel/turkish-news-scraper#18 unmerged.

## Outcome

- Signal: useful

## Source Nodes

- site_js_loader_start
- pipeline_capraz_pipeline_narratives_candidates
- pipeline_capraz_pipeline_ingest_ingest
- pipeline_capraz_pipeline_build_review_keys
- biasguard_test_news