# J3 - BiasGuard regression gate and production monitoring

Plan only; no repo file changed. Paths relative to /home/user/caprazmansetfinal. Method from the DataRobot monitoring skills
(methods only): baseline-vs-current drift with bands <0.15 / 0.15-0.30 / >0.30, service stats, per-call tokens/model/cost
attributes, health states, alerts. Built with stdlib Python + GitHub Actions.

## Goal
1. A cheap gate in CI that replays recorded BiasGuard cases on every change to `biasguard/` prompts, cards or model
   and fails the PR when results get worse. Live (paid) replay only on demand.
2. Monitoring of each BiasGuard run: verdict drift per card/outlet/bloc, refusal and invalid-JSON rates, tokens and
   cost per run, model/provider pin recorded and checked.
3. A short alert list with thresholds and an owner action for each.
## Why (grounded in the repo)
- The model is read from `BIASGUARD_MODEL` and never guessed (`biasguard/providers.py:181-183`). Nothing pins it:
  the env var can change without any file in the PR changing. Prompts carry a version string
  (`providers.py:18`, `PROMPTS_VERSION`) but it is bumped by hand.
- Three passes: selector, advocate, skeptic (`providers.py:302,362`; `engine.py:626-648`). Final status comes from
  the pair of verdicts: both `supported` -> confirmed, one `supported` -> `reviewer_disagreement`, one `uncertain` ->
  `needs_context`, else `suppressed`.
- The recorded runs are the only ground truth we have, and the human label store is EMPTY:
  `validation/reference/labels.jsonl`, `replay.jsonl`, `versions.jsonl` all have 0 lines. So the existing promotion
  gate (`validation/learning/promotion.py:14-20`, "missing metric is a failure", line 22-30) cannot pass today.
  The gate here must work without human labels and hand over to the promotion gate once labels exist.
- Recorded runs were produced by Claude Code agents, not a provider (`biasguard/AGENT_REVIEW.md:3-6`), so
  `runs/bg82` and `runs/bgm82` hold reviewer outputs (`reviews/advocate|skeptic/<event>.json`, `selections/`,
  300 review files in bgm82) but NO token usage or model id. `FileReviewer` (`biasguard/news.py:82-100`) replays
  those files through the real engine with zero network, and fails closed on a missing or non-JSON file.
- Run shape is degenerate: bg82 supported=0 / uncertain=387; bgm82 supported=1 / uncertain=17 (`runs/*/biasguard.json` summary), so
  a supported-rate metric is useless; gate on status transitions, quote verification, schema validity.
- CI today is offline, read-only, secret-free, and a test enforces that: `tests_repo/test_ci.py:25-28` asserts
  `contents: read` and no `secrets.` anywhere in `checks.yml`. Any paid job must live in a separate workflow file.
- `tests_repo/test_ci.py:10-19` lists the commands every suite must have in `checks.yml`; a new suite needs a line
  there and in the test.
- Existing replay scorer: `validation/learning/replay.py:92-113` (kept_present / lost_present / kept_absent /
  still_shown_absent / reintroduced_absent / errors, per card). Reuse it; do not write a second scorer.
## Design
### A. Three tiers
| Tier | What runs | LLM calls | Where / when |
|---|---|---|---|
| 0 Offline | recorded reviewer files -> `BiasGuard.analyze` via `FileReviewer`, compared with committed golden baseline | 0 | `checks.yml` job `biasguard-gate`, every PR |
| 1 Cassette | live selector+advocate+skeptic on the frozen subset, responses cached by hash | only cache misses | `biasguard-replay.yml`, `workflow_dispatch` |
| 2 Full | 150-event run then `promote-check` | full run | local/dispatch, before promotion |

Tier 0 catches engine/adjudication, schema (`schemas.py`), card edits that change the `card_id` enum or condition counts, quote
verification, routing. It cannot catch a worse prompt or model (recorded outputs do not change), so it computes a fingerprint (C)
and fails when the fingerprint changed without a committed passing Tier 1 result. That is what blocks a model/prompt change for free.
### B. Frozen replay subset
- 40 events from bg82 + 20 from bgm82, stratified: every card with >=3 events, all `needs_human` / `reviewer_disagreement` /
  `supported` / `downgraded` events, 10 random `suppressed`. Ids + text sha256 in `validation/reference/golden/subset.json`
  (text is in `runs/*/inputs.jsonl`).
- Baseline = adjudication that recorded files produce today, committed as `golden/baseline.json` (<200 KB).
- When labels arrive (`replay-build`), add `expect: present|absent` and use the existing scorer as primary metric.
### C. Detector fingerprint
`fingerprint = sha256(PROMPTS_VERSION + sha of _system_prompt/_selector_system_prompt output for each role +
sha of biasguard/data/*.json cards + model id + response_format/token params + MAX_CANDIDATES)`. The runs already
store a partial one: `summary.detector = {card_hash, prompts_version, max_candidates}` (bgm82 summary). Extend it
with `prompt_hash` (hash of rendered system prompts, so a prompt edit without a version bump is still caught) and
`model` + `model_snapshot`. Tier 0 fails if fingerprint != `golden/last_gated_fingerprint` AND there is no
`golden/results/<fingerprint>.json` with `pass: true`. That is what makes "model or prompt changed" blocking
without paying anything in CI.
### D. Metrics, thresholds, "worse"
Comparison is candidate vs baseline on the same subset. "Worse" = any hard metric fails, or any soft metric
breaches its warn band twice in a row (CI annotation only for soft).

Hard (block merge):
| Metric | Definition | Threshold |
|---|---|---|
| structural_failure_rate | events with `analysis_incomplete` or schema error / subset | <= baseline, and <= 2% |
| invalid_json_rate | `_parse_provider_json` failures (`providers.py:51-80`) / calls | <= 1% (Tier 1 only) |
| quote_verified_ratio | `quotesVerified/(quotesVerified+rejectedQuotes)` (summary fields) | >= 0.98 and not below baseline - 0.01 |
| unsupported_promotion | cards whose final status is stronger than baseline's (e.g. suppressed -> supported) with no human label | <= 2 per subset; any on a `requires_behavioral_evidence` card (`engine.py:275`) = fail |
| lost_present / reintroduced_absent (labelled cases) | existing scorer | thresholds as `promotion.py:14-20` (0 reintroduced; lost rate <= 5%) |
| selector_recall | baseline's selected card ids found in candidate selection / baseline selected | >= 0.90 per card with n>=10 |
| status_agreement | exact match of final status per (event, card) vs baseline | >= 0.85 overall; >= 0.75 per card (n>=10). Wider than label gate because baseline is itself an LLM output, not truth |
| advocate/skeptic disagreement rate | share of `reviewer_disagreement` | within baseline +/- 10 points |
| per-call refusal rate | `finish_reason` = content_filter / empty content (`providers.py:277-283`) | <= 1% |

Soft (warn): tokens per event +25% vs baseline; selector card-count mean shift > 1; verdict Jensen-Shannon
divergence (below, section F) > 0.15 on any card.
Statistics: with n=60 events a single flip is ~1.7 points, so thresholds above are count-based and the report
prints the exact counts. Never gate on a rate with fewer than 10 cases in the slice (matches
`promotion.py:52` `min_n=10`).
### E. No live LLM spend in CI
- `checks.yml` stays secret-free: Tier 0 only. Tier 1 uses a cassette: `CachingReviewer` (same `select`/`review` interface)
  stores response JSON by sha256(model, role, system prompt, user prompt, schema) under `golden/cassettes/<fingerprint>/`.
  A prompt edit invalidates calls using it, a card edit only batches with that card, a model change everything. Paid once
  per fingerprint by one person, then committed (gz, ~1-3 MB; event text is already public in `runs/`).
- No temperature is set (`providers.py:345`), so reruns differ: one run per event, thresholds are tolerances.
### F. Production monitoring (per run)
New `biasguard/monitor.py` (stdlib only): `python -m biasguard.monitor snapshot --run runs/bg82` writes one JSON
line to `runs/<name>/monitor.jsonl` plus appends to `validation/reference/monitor/history.jsonl`.
Row contents:
- Pin: `model`, `model_snapshot` (from `/models` metadata or response `model` field), `provider`, `owned_by`,
  `prompts_version`, `prompt_hash`, `card_hash`, `max_candidates`, `response_format`, `reasoning_shape`.
  Source: `provider_info()` (`providers.py:243-254`) and `last_call` (`providers.py:271-285`); already copied into
  the audit by `engine.py:498` and `_copy_call_metadata` (`engine.py:51`). Agent-produced runs record
  `provider: FileReviewer` and no model: the monitor writes `model: "claude-code-agent:<id>"` from a new
  `runs/<name>/RUN.json` the dispatcher must write (see Steps).
- Reliability: planned/completed/incomplete/notAttempted/breakerTripped (summary), failed calls by `failure`
  class (invalid JSON, schema, refusal/empty content, timeout, rate limit), retries, `finish_reason` counts
  (`length` = truncation).
- Cost: sum `usage.prompt_tokens/completion_tokens` per role from `last_call.usage`; cost =
  tokens x price table in `biasguard/data/prices.json` (price date recorded; prices are an input, not a guess).
  Per-event and per-run, plus tokens per verified quote.
- Distribution: for each of card, outlet, bloc: counts of final status
  (`supported / reviewer_disagreement / needs_context / suppressed`) and of advocate vs skeptic verdict.
  Card counts: `summary.cards`; outlet counts: `summary.outlets`; bloc: from `validation/learning/snapshot.py:34-44`
  (`_bloc_mix`, rows with `size`, bloc mix) - reuse the snapshot rows, do not recompute.
- Drift (DataRobot method: population stability vs a baseline window): baseline = last run with `pass: true`
  and same card_hash. Per slice compute Jensen-Shannon divergence of the status distribution and PSI; only for
  slices with n>=30 outlet-events (outlet slices are thin: 33 outlets in bgm82). Bands 0.15 / 0.30 as in the skill.
  Also track the null-mass: share of events with zero findings (a model that "stops seeing" bias shows here).
  Because bg82 is 0/387 supported, also track `uncertain -> suppressed` mass; a swing there IS the signal.
- Health state per run: Healthy / Degrading / Unhealthy / Unknown (n too small), written into the row.
Where it runs: `biasguard-monitor.yml` on `push` to `main` when `runs/**/biasguard.json` changes, and
`workflow_dispatch`. Uses committed files only; no provider call. Report to the job summary + an artifact.
### G. Alerts
| Alert | Condition | Action |
|---|---|---|
| Model/prompt pin changed | model, snapshot or `prompt_hash` != last gated fingerprint, no gate result | block PR, run Tier 1 |
| Pin missing | run has no model id | fail; write RUN.json |
| Invalid JSON | > 1% of calls (warn 0.5%) | check JSON mode, `_parse_provider_json` |
| Refusal/empty | > 1% overall or > 5% on a card | inspect prompt |
| Truncation | any `finish_reason=length` | raise token cap (~2048, `providers.py:398-415`) |
| Breaker / completion | `breakerTripped` or completion < 95% (`promotion.py:19`) | rerun missing events |
| Verdict drift | JSD > 0.30 card n>=30 (warn 0.15) | check card hash first, diff sample |
| Outlet/bloc drift | same bands, n>=30, max 3 alerts/run | warn only, review sample |
| Quote verification | < 0.98 | evidence-integrity risk, high |
| Cost | tokens/event +50% or run cost > cap in `monitor.toml` | check max_candidates, prompt growth |
Delivery: one GitHub issue (label `biasguard-alert`, `issues: write` only in monitor workflow) and PR annotations.
## Steps with acceptance checks
1. Freeze subset + baseline (`python -m biasguard.gate freeze`). Check: sha256s match `inputs.jsonl`; baseline built twice is identical.
2. `fingerprint()`; extend `summary.detector` in `biasguard/news.py:apply` (~217). Check: one char changed in a prompt, a card or
   `BIASGUARD_MODEL` changes the hash; unchanged inputs keep it.
3. Tier 0 `python -m biasguard.gate check` + `biasguard/test_gate.py` (FileReviewer replay, metrics D). Check: broken recorded files
   (missing, bad JSON, wrong card_id) fail with a named metric; clean tree green in < 60 s.
4. Add job `biasguard-gate` to `checks.yml`, list its command in `tests_repo/test_ci.py:10-19`; keep `contents: read`, no secrets.
   Check: PR editing a prompt without a results file goes red.
5. `CachingReviewer` + `biasguard-replay.yml` (`workflow_dispatch`, inputs `subset`, `max_calls`, secret in environment `paid-replay`
   with required reviewer; writes `golden/results/<fingerprint>.json` artifact for a human to commit). Check: with a stub provider
   (`validation/tests/_stub.py`), second run makes 0 live calls; `max_calls` aborts.
6. Feed `candidate_replay` to `promotion.metrics_from` once labels exist; until then report "labels missing". Check:
   `validation/tests/test_promotion.py` green.
7. Make `last_call` always carry `usage` and the API-returned `model`; write `runs/<name>/RUN.json` (model, snapshot, git sha, times,
   dispatcher kind provider|claude-code-agent) for every run. Check: stub run yields a complete row; missing field fails snapshot.
8. `biasguard/monitor.py` (snapshot, drift, health, `monitor.toml`, price table). Check: JSD/PSI fixed-vector tests; n>=30 rule;
   bg82/bgm82 backfilled with usage `unknown` (not 0).
9. `biasguard-monitor.yml` + issue-on-alert. Check: synthetic drift fixture opens one issue, rerun updates it.
10. Add one row to the loop table in `docs/validation/ITERATIONS.md`. Check: `tests_repo` green.
## Cost
- Actions minutes (Linux 1x; private repo Free plan = 2,000 min/month, verify plan): Tier 0 ~1.5 min incl. setup (existing
  `biasguard` job caps at 10, `checks.yml:31-34`); ~40 PRs x 2 pushes ~120 min/month; monitor <30 min/month. Total <200, ~10% of
  quota. Use `timeout-minutes: 5` and `concurrency` cancel-in-progress.
- Tier 1 (assumption, measured in step 7 because runs recorded no usage): 60 events x ~4-8 calls = 250-500 calls, ~1M tokens, a few
  USD. Repeated only on fingerprint change; cassette makes unchanged parts free. Full run ~2.5x. Hard `max_calls` cap.
- Engineering ~4-5 days.
## Risks
- Baseline is LLM output, not truth: gate measures stability; labels are empty (`labels.jsonl` 0 lines). Report says "stable, unverified".
- Agent baselines differ from the production provider: first Tier 1 on the real model becomes that fingerprint's baseline.
- Non-determinism (no temperature) -> flaky diffs; tolerances, cassettes, one rerun before a human verdict.
- Degenerate distributions (bg82 supported=0): JSD with smoothing, n>=30 floor, no alerts below it.
- Fingerprint false positives (whitespace): `gate-waived` PR label with reason recorded.
- Paid workflow: environment with required approval, never fork PRs; `test_ci.py:25-28` reads only `checks.yml`, stays valid.
- Monitoring is retrospective over committed runs (no live stream); detects drift between runs only.
