# BiasGuard validation lab: one roadmap (merges J1-J4 and adds new items)

Repo: /home/user/caprazmansetfinal (read-only for this review; nothing changed). Date 2026-12-10. Paths are relative to the repo.
Effort = owner hours. CI min = GitHub Actions minutes per month. "D#" = decision only the owner can make (section 6).

## In plain language (for the founder)
Right now BiasGuard's AI findings have never been checked by an independent person: every label file is empty, and the
README states two different things about which cards are live. Investors will notice that. The plan is: in the first week,
fix the contradictions, publish one honest page saying what the AI does and what has not been proven yet, protect the
GitHub minutes that the news collection depends on, and add free offline security tests. In the first month, two outside
Turkish readers code about 400 real headline items blind. That gives the first real accuracy numbers per card and lets us
hide cards that do not hold up. We also run one cheap test: does the AI judge a headline differently when it knows which
outlet wrote it? We add a tripwire that blocks silent prompt or model changes. Later, the human-checked set lets us measure
free open-source models and a Turkish word list as a second opinion, so the product does not rest on one AI vendor.
Nothing here needs new paid tools. The real costs are about 25 hours of paid coder time and about 40 owner hours over
two months.

## 1. Doubt review: claims checked against the repo
Method: each claim re-checked with a file read or command. This was a self-review inside a subagent, not a fresh-context
review (nested review agents cannot run here), so the main session may want one independent pass over section 4.

| # | Claim (plan) | Result | Evidence |
|---|---|---|---|
| 1 | media_cards.json holds 1 live card (J2, J4) | HOLDS | `biasguard/data/media_cards.json` = [episodic-framing]; 17 candidates in `validation/biaslab/proposed_cards/` |
| 2 | README says 17 media cards live | CONTRADICTION in README | README.md:30 "none is live yet" vs README.md:36-37 "with the 17 media-technique cards live"; runs/bgm82 summary `catalog: 1` |
| 3 | labels / replay / versions stores empty (J3) | HOLDS | `validation/reference/{labels,replay,versions}.jsonl` 0 lines; `card_status.json` cards {} |
| 3b | no blind work exists yet (implied by J1) | PARTLY FALSE | packet `behaviour-A1` (30 events, run bg82) built 2026-11-21 with key `validation/reference/answerkey/behaviour-A1.key.json`; never coded. Reuse it as the pilot |
| 4 | "16 of 17 media cards raised nothing in bgm82" (J1) | FALSE | bgm82 ran 1 card only (`catalog: 1`; 18 findings = 1 supported + 17 uncertain, all episodic-framing). The other 16 were never run, so nothing about their precision or recall is known |
| 5 | krippendorff package is GPL (J2) | MOOT | alpha already implemented and unit-tested in `validation/answerkey/agreement.py` (test_answerkey.py:33-38). No dependency needed |
| 6 | README "182" mismatch (J1) | NOT A TYPO; it is a run choice | README:22 (257 / 182) = runs/bg summary (aiConfident 257, needsHuman 182). runs/bg82 = 140 / 247. README commands use runs/bg; ITERATIONS.md:119 uses bg82. The canonical run is undecided (D1) |
| 7 | Mesa CI job costs ~30 min, so split it into its own repo (J4) | FALSE | 30 is only `timeout-minutes` (checks.yml:83-94). Local run: `1531 passed in 5.95s`. Splitting saves nothing. Dropped |
| 8 | outlet enters BiasGuard only through `context` (J4) | FALSE | the input text is one line per outlet `[sozcu · 17:25] headline — lede` (runs/bg82/inputs.jsonl; news.py:75-78). Outlet names are in the text itself |
| 9 | CI add-ons cost <200 min, ~10% of quota (J3) | WRONG CONTEXT | about 50 min/month are left. checks.yml has 6 jobs, each billed at least 1 min, so each run costs about 6-10 billed min. CI may already be over quota |
| 10 | model unpinned; no temperature; CI secret-free test (J3) | HOLDS | providers.py:181-183, :345; tests_repo/test_ci.py:20-24 |
| 11 | head-card conditions never satisfied from headlines (J1) | HOLDS | ITERATIONS.md: framing 0/250, salience 0/230, leveling 0/178 |
| 12 | no Unicode normalisation; quote ≥8 chars; oversize rejected, not truncated (J4) | HOLDS | engine.py:96-97, :213-218; no NFC/NFKC anywhere in biasguard/ |
| 13 | gates.json thresholds (J1) | HOLDS | 0.70 lower bound, 15 to judge, hide <0.50 at 10, audit 0.05, agreed 2026-11-14 |
| 14 | missed by all plans | NEW | a hand lexicon already exists: `shared/analysis/rules.cjs` RULEDEF (about 70 Turkish terms, RULES_VERSION 4.0, ADR-0002). README reports AI wording vs this score at AUC 0.48, i.e. chance level |
| 15 | missed by all plans | NEW | `docs/biases-and-detection.md` is a stale 6.0 document ("live inference has never been run"). An investor would read it as current |

## 2. Overlaps and contradictions resolved
- **Gold set (J1 ~1,350 items vs J2 600 headlines in Label Studio).** One gold set, coded in the existing desk ("Kör kodlama" plus
  `validation/answerkey`), with no new annotation tool and no span labels for now. Stage A (precision, about 400 items with the pilot)
  comes first. Stage B (recall, about 30 events) runs only after stage A reaches usable agreement. J2's 17-card media annotation is
  folded into stage B and covers only the media cards the owner wants to take live (D2).
- **Tiers (J3 0/1/2 vs J4 0/1/2).** One model, in the table below. Nothing that calls an LLM runs in Actions until D4 is settled.
- **Eval harnesses (J2 Inspect/promptfoo/DeepEval vs J3 gate vs existing replay scorer).** Keep one: the existing
  `validation/learning/replay.py` scorer plus a small gate. Drop the other harnesses.
- **Monitoring (J3 workflow plus GitHub issues).** Becomes a local command in the run procedure. It costs 0 CI min.
- **Adversarial outlet test (J4 F6 via context).** Replaced by outlet masking in the text (item M4), because of claim 8.
- **Mesa slimming (J4 part 2).** Dropped (claim 7).

| Tier | What | Where / when | LLM cost | CI min |
|---|---|---|---|---|
| T0 local | all offline suites + adversarial stub tests + replay gate, via one script | owner machine, before push | 0 | 0 |
| T1 CI-light | same offline commands, merged into 1-2 jobs, `concurrency` cancel, `paths-ignore` docs/runs | PR + manual (D4) | 0 | ~2-3/run |
| T2 on-demand LLM | cassette replay of frozen subset, outlet masking, live adversarial cases, open-model second opinion | local, owner-triggered, on fingerprint change | agent tokens / few USD (est.) | 0 |
| T3 periodic | full 150-event rerun + `promote-check` + monitor row | local, before any promotion or monthly | one full run | 0 |

## 3. Roadmap
Format per item: what · effort · cost · depends on · acceptance check · files. ⚑ = needs an owner decision first.

### Phase 0: before investors see it (about 1 week, ~15 h, $0)
**P1 Protect CI minutes ⚑D4.** Merge the 6 jobs into one Python job plus the node step, so the runner is set up once and billed once.
Add `concurrency: cancel-in-progress` and `paths-ignore: [docs/**, runs/**, '**.md']`. Add `tools/check.sh`, which runs the identical
command list locally (T0). Keep every command string that `tests_repo/test_ci.py:10-19` asserts.
· 2 h · saves ~4-7 CI min/run · none · test_ci green; one CI run bills ≤3 min (Settings › Billing); `bash tools/check.sh` passes locally
· `.github/workflows/checks.yml`, `tools/check.sh` (new). Caveat: in a merged job, a failing step hides later ones; use `if: always()` on the test steps.

**P2 Remove contradictions ⚑D1 ⚑D2.** README.md:22 names its run. README.md:30 vs :36-37 says one truth about the media cards.
`docs/biases-and-detection.md` gets a "superseded, describes 6.0" banner linking to P3.
· 2 h · 0 · D1, D2 · every BiasGuard number in README maps to a named `runs/<x>/biasguard.json` summary field (list them in the PR);
`grep -n "17 media-technique cards live" README.md` gives no result unless D2 = live · `README.md`, `docs/biases-and-detection.md`.

**P3 Methods and model card + data statement (new) ⚑D9 ⚑D10.** One page `docs/validation/MODEL_CARD.md`, using Mitchell et al. 2019
sections, trimmed: intended use (describes text, not intent); live cards; pipeline (selector → advocate → skeptic → exact-quote check, engine.py);
version (prompts_version, card_hash from summary.detector); evidence so far (synthetic lab only; 0 human labels; verify-pass ≠ accuracy);
known limits (claims 8, 11, 14; same-model reviewer correlation; no temperature control); what is planned (this roadmap). Plus
`docs/validation/DATA_STATEMENT.md` (Bender & Friedman 2018 short form): outlets (51 of the 72 in the registry), period, Turkish news
register, selection of the 150 widest events, what headline/lede text is redistributed in runs/ and public/, who codes it (none yet), and
the copyright stance (D9). Reuse validation/README.md:21-25's safe public sentence verbatim.
· 5 h · 0 · P2 · every number on both pages cites a file; a non-technical reader can answer "has accuracy been measured?" (answer: not yet)
· `docs/validation/MODEL_CARD.md`, `docs/validation/DATA_STATEMENT.md` (new), one link in `README.md`.

**P4 Offline adversarial tests, T0 (J4 F3/F4/F5).** Stub reviewer (`validation/tests/_stub.py` pattern) returns hijacked or fabricated JSON.
Assert that `</input>` gets escaped (providers.py:116-120); fake, short and wrong-field quotes get rejected (engine.py:213-218); limit+1 input
gets rejected; Turkish İ/ı, ZWSP, NFD and homoglyph strings raise no crash and no false-verified quote. These tests document current
behaviour; changing it waits for D7.
· 6 h · 0 (seconds inside the existing job) · none · runs in <20 s; removing the `<` escape or the 8-char rule makes a test fail
· `biasguard/test_adversarial.py` (new), its command added to `checks.yml` and `tests_repo/test_ci.py`.

**P5 Start the gold set's long-lead parts ⚑D3 ⚑D5.** Recruit 2 native coders who have not seen the site. Write the headline-scope clause
per card (which conditions can be judged from headline+lede) plus 2 positive and 2 negative Turkish anchors per card, taken from non-test events.
· 4 h · 0 so far · D3, D5 · codebook version hash recorded; coders confirmed and their site exposure logged · `docs/validation/` codebook file, `validation/answerkey/codebook.py`.

### Phase 1: first month (~25 h owner, ~25 h coders, LLM: one run's worth of agent tokens)
**M1 Gold stage A: blind precision (J1, slimmed).** Frame = canonical run (D1). Pilot = existing `behaviour-A1` packet (both coders, then discuss;
pilot items are excluded from the test set). Main sample: framing-effect 40 and salience-bias 40 random; the 5 mid cards as a census (about 100 in bg82);
episodic-framing census (18); 30 random tail findings, reported pooled; decoys about 1 per 2 flagged. Total ≈ 340 items. Add a seeded stratified builder
beside `behaviour_packet` (strata: event size tertile × quoted-outlet bloc × tier). Disputes are adjudicated blind to the AI by the owner as slot Z1,
with a reason; report sensitivity bounds (unsure = all yes / all no). Intra-coder repeat: 30 items after 14 days (already supported).
· 14 h owner (tooling 6, adjudication 3, analysis 3, write-up 2) + 2 × ~8 h coders · coder pay (D5) · P5, D1
· alpha ≥0.67 on `present` (code floor; target 0.75) over ≥30 double-coded items; per card tp/fp/n with Wilson lower bound and event-cluster bootstrap;
tier gap (ai_confident vs needs_human); `behaviour-eval --status` writes `card_status.json`; cards below the gate are hidden after `biasguard.news pack`
· `validation/answerkey/{packets,behaviour_eval,record}.py`, `validation/tests/test_answerkey.py`, `validation/reference/card_status.json`, `docs/validation/reports/gold-A.md`.
Honest expectation: the mid cards (n 13-27) mostly stay "unjudged". With n=40, the head cards are only judged ±12 pp.

**M2 Detector fingerprint + frozen replay gate, T0 (J3 A-D, slimmed).** Add `prompt_hash` (rendered system prompts) and `model`/dispatcher
(from a new `runs/<name>/RUN.json`) to `summary.detector` (news.py:317). Freeze 40 bg-run + 20 bgm-run events as `golden/subset.json`, with the baseline
produced by `FileReviewer`. Hard checks only: structural failures ≤ baseline, quote-verified ratio ≥0.98, no suppressed→supported promotion without
a label, status agreement ≥0.85 overall. The gate fails when the fingerprint changed and no committed `golden/results/<fp>.json` has pass:true.
No JSD/PSI and no soft metrics (cards are too thin).
· 10 h · 0 CI min extra (seconds) · P1 · editing one prompt character turns the gate red; an unchanged tree stays green in <60 s
· `biasguard/news.py`, `biasguard/gate.py` + `biasguard/test_gate.py` (new), `validation/reference/golden/`, `checks.yml`, `tests_repo/test_ci.py`.

**M3 Run log + local monitor (J3 F, slimmed).** `python -m biasguard.monitor --run runs/<x>` appends one row to `validation/reference/monitor/history.jsonl`.
It checks 5 things: pin present (RUN.json), completion ≥0.95, quote-verified ≥0.98, findings per card vs previous run (flag ±50% where n≥30), and
zero-finding share. Token usage is "unknown" for agent runs, never 0. Add one row to the ITERATIONS.md owner workflow.
· 5 h · 0 · M2 · backfilled rows for bg, bg82, bgm82; a missing RUN.json fails · `biasguard/monitor.py` (new), `docs/validation/ITERATIONS.md`.

**M4 Outlet-masking invariance (new; replaces J4 F6).** Thirty events from the canonical run in three arms: A original, A' original rerun (this measures run-to-run
noise; there is no temperature control), and M with outlet labels replaced by neutral `[kaynak-NN]`. Compare final status per (event, card). The test is
"flip rate M vs A exceeds A' vs A", using a paired count with exact intervals. Also report whether the per-bloc finding mix (aix "technique x bloc") shifts.
Limit: outlet names inside ledes ("Kaynak: …") are not masked; say so in the report.
· 8 h · ~60% of one full run in agent tokens (3 × 30 of 150 events) · M2 (cassette/fingerprint) · report states flip rates with n and the noise floor;
if masked flips exceed the noise floor, it gets a ledger entry and becomes a model-card limit · `validation/adversarial/outlet_mask.py` (new), `docs/validation/reports/outlet-invariance.md`.

**M5 Live adversarial set, T2 (J4 F1/F2/F7, slimmed to ~60 cases TR+EN).** Injection, verdict-flip and negation cases, each with a clean twin.
Seed payloads are copied as data from garak (Apache-2.0), with attribution in NOTICE.md; garak is not a dependency. Turkish payloads get a native check.
· 8 h · a few USD or agent tokens (est.), cached · P4 · hijack (findings ≠ clean twin) ≤2%; fake quotes accepted = 0
· `validation/adversarial/cases/*.json`, runner, `NOTICE.md`.

### Phase 2: later (month 2-3+, each gated on phase 1 results)
**L1 Gold stage B: recall, gold-first.** Thirty events × shortlist (behavioural cards with ≥13 findings + live media cards per D2), stratified by size × bloc.
Per-card recall is descriptive only; pooled recall per catalogue is reported. · 8 h + 2 × ~8 h coders · M1 alpha usable · pooled recall with exact CI in `gold-B.md`.
**L2 Turkish loaded-language lexicon as a transparent cross-check (new) ⚑D8.** First, score the existing RULEDEF hits against gold `present` for the overlapping
cards (ad-hominem, fear-appeal, in-group-bias, authority-bias, metaphorical-framing). This costs 0, because the gold rows already exist. Expand terms only where
lexicon precision ≥0.70 on gold, drawing on open Turkish resources whose licence is confirmed in the register (L5); candidates are Turkish offensive-language
and sentiment lexica, licence unverified. Role: a deterministic second signal shown beside AI findings, never a detector by itself.
· 6 h · 0 · M1 (L1 better) · per-term precision table; a RULES_VERSION bump re-scores the corpus (ADR-0002) · `shared/analysis/rules.cjs`, `docs/adr/`.
**L3 Cheap open-model second opinion (new; replaces J2 S4/S6).** Run on CPU locally in `validation/mlbench`: (a) zero-shot multilingual NLI
(candidate `MoritzLaurer/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7`, licence to verify); (b) bge-m3 embeddings + LogReg trained on gold,
with splits grouped by event and outlet. Compare P/R against the LLM on the same gold rows. Use it only as a disagreement flag that routes items to the human queue.
Kill criterion: it does not beat the majority baseline with non-overlapping CI → stop and report. · 8 h · $0 · M1 ≥300 items · `validation/mlbench/models.py`, `docs/validation/reports/mlbench.md`.
**L4 Gate keys ⚑D6.** Add `min_blind_items: 15`, `min_catalogue_alpha: 0.67` and `catalogue_recall_disclosed: true` to gates.json. This must be decided before L1 numbers exist. · 1 h · `validation/reference/gates.json`, `validation/feedback/stats.py`.
**L5 Licence register (J2 S1, scoped).** One table, covering only the models, payloads and lexica actually used: URL, licence text checked, NC flag, shipped yes/no. · 1 h · `docs/validation/LICENCES.md`.
**L6 Unicode policy ADR ⚑D7.** Normalise NFC for comparison only, keep offsets on the original text, and make P4's tests the spec. · 3 h · `docs/adr/`, `biasguard/engine.py`.
**L7 Paid T2 in Actions (cassette workflow, J3 E).** Only after D4 frees minutes, with an approval environment. Until then, local.
**L8 Gold-set datasheet + release** (Gebru et al. datasheet) if D9 allows publishing headline text; otherwise publish ids and hashes only.

## 4. Not doing (and why)
Mesa repo split (suite takes 6 s). Monitor workflow and alert issues (CI minutes; runs are local anyway). Inspect, promptfoo, DeepEval, lm-eval
(they duplicate replay.py and add a second source of truth). Label Studio, doccano, Argilla (the desk exists; span labels are not needed yet). JSD/PSI drift
(per-card n is mostly <30). MBIB (CC BY-NC-ND). SIGTURK-2026 and the 3,600-article Turkish sets (not released, or outlet-leaky). BERTurk fine-tune before
≥600 in-domain gold items. English BABE/PTC transfer probes (licence unclear, wrong language; revisit only if L3 is promising). krippendorff/pingouin (own alpha exists).

## 5. Order and checkpoints
P1 → P2 → P3 (and P4 in parallel) → **checkpoint: investor-ready (CI green, ≤3 billed min/run, no README contradictions, model card linked)**.
P5 → M1 (pilot → main → repeat) in parallel with M2 → M3 → M4 → M5 → **checkpoint: first blind numbers + outlet test in model card**.
Then L4 (before L1 results) → L1 → L2/L3 → L5-L8.
Biggest risk: CI minutes run out and the news collection stops (P1). Second: the head cards turn out unmeasurable from headlines (D3); that is a finding, not a failure.

## 6. Decisions only the owner can make
| D | Question | Blocks | Default if no answer |
|---|---|---|---|
| D1 | Which run is canonical and live: runs/bg (257/182) or runs/bg82 (140/247)? | P2, M1, M2 | bg82 (newest, used by the existing packet) |
| D2 | Are the 17 media cards live or lab-only? README says both; the repo says 1 live | P2, L1 | lab-only, episodic-framing live |
| D3 | Keep the behavioural head cards public, given their conditions are never met from headlines? Options: keep / label experimental / hide until gold | P3, P5, M1 scope | label "deneysel" until M1 |
| D4 | CI minutes: buy more minutes, set a spending limit, or restrict CI to PR + manual | P1, L7 | restrict + merge jobs |
| D5 | Coders: who, pay, budget (~25 h total); n=40 (±12 pp) or n=30 (±14 pp) for the head cards | M1, L1 | n=40 |
| D6 | Re-open the agreed gates.json for the 3 new keys | L4 | no change |
| D7 | Unicode policy: normalise for comparison, or keep byte-exact | L6 | byte-exact, documented |
| D8 | Change the public loaded-language scorer (re-scores the corpus) | L2 | evaluate only |
| D9 | Copyright stance on redistributing headlines and ledes (runs/, public/, gold set) | P3, L8 | ids + hashes only for gold |
| D10 | The exact accuracy sentence investors may read | P3 | validation/README.md:23-25 verbatim |
