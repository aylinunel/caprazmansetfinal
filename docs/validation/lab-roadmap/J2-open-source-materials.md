# J2 - Open-source materials to test and improve BiasGuard (plan)

Status: research plan only; no repo files changed. Date 2026-12-10. Verified = I opened the page/registry this session.
"U" = not verified (say so, do not assume). Licence flags: NC = non-commercial (blocks a future commercial use).

## 0. Findings that change the plan
- Turkish is rare. Verified: CheckThat! 2023 Task 2 (subjectivity) includes Turkish; CheckThat! 2023 Task 1 does NOT (Arabic/English/Spanish);
  SemEval-2023 Task 3 (23 persuasion techniques) does NOT (en, fr, de, it, pl, ru + es, el, ka). CheckThat! 2024/2025 subjectivity: no Turkish found.
- No public Turkish corpus labelled for propaganda or loaded language was found. Turkish technique validation must come from our own annotation.
- repo note: `biasguard/data/media_cards.json` holds 1 live card (episodic-framing). The 17 media cards are lab candidates in
  `validation/biaslab/proposed_cards/*.json` (ids below). Mapping targets those ids. Tell the owner if "17" was meant to be live.
- Existing `validation/mlbench` = TF-IDF (word+char) LogReg on our own human-coded headlines (blame level, frame category). New baselines plug in beside it.

## 1. Datasets
| # | Item (year) | URL | Licence | Lang / size | Fit | Card mapping |
|---|---|---|---|---|---|---|
| D1 | CheckThat! 2023 T2 subjectivity, Turkish (SUBJ/OBJ, tweet-derived sentences) | https://checkthat.gitlab.io/clef2023/task2/ ; data gitlab.com/checkthat_lab/clef2023-checkthat-lab (task2/data/subtask-2-turkish) | Not stated on page (U); CLEF lab data is normally research-use; ask organisers (TOBB ETU, Kutlu) | Turkish; size U (read from repo) | Only Turkish human labels for opinion vs fact. Tweets, not headlines: domain gap | `word-choice`, `loaded-language`, `spin` only as a coarse "is text opinionated" probe. No technique labels |
| D2 | CheckThat! 2024 T2 / 2025 T1 subjectivity (news sentences) | https://arxiv.org/pdf/2503.14828.pdf ; ceur-ws.org Vol-4038 | U | ar, bg, en, de, it (+ el, pl, ro, uk eval); no Turkish | Multilingual transfer test for D1-style probe | same as D1 |
| D3 | BABE (Spinde et al. 2021): 3,121 train + 1,000 test sentences, expert-labelled Biased/Non-biased, opinion level, biased words | https://huggingface.co/datasets/mediabiasgroup/BABE | HF card declares none (U); repo LICENSE not read - must check before use | English | Best word-level bias gold: `biased_words` spans test loaded wording | `loaded-language`, `word-choice` (span level); `spin` partial. Not framing |
| D4 | MBIC (inside BABE repo: 1,700 sentences, crowd + word marks) | https://github.com/Media-Bias-Group/Neural-Media-Bias-Detection-Using-Distant-Supervision-With-BABE | U (LICENSE file not read) | English | As D3; older, noisier | as D3 |
| D5 | MBIB (media-bias benchmark, many tasks) | https://huggingface.co/datasets/mediabiasgroup/mbib-base | CC BY-NC-ND 4.0 (verified) = NC, NO derivatives | English, >100k rows | Reading/eval only. Do not train on or redistribute | skip for product use |
| D6 | PTC-SemEval20 (SemEval-2020 T11): news articles, span-level propaganda techniques | paper arxiv.org/pdf/2009.02696 ; HF mirror huggingface.co/datasets/SemEvalWorkshop/sem_eval_2020_task_11 (needs registration) | "unknown" on HF/TFDS; registration-gated (U). Treat as research-only | English | Closest taxonomy to our media cards | Defensible: Loaded Language -> `loaded-language`; Name Calling/Labeling -> `labeling`; Appeal to Fear/Prejudice -> `fear-appeal`; Black-and-White Fallacy -> `false-dilemma`; Causal Oversimplification -> `causal-overclaim`; Straw Man -> `strawman` (HF merges Whataboutism/Straw Men/Red Herring: weaken). Doubt/Smears -> `ad-hominem` partial |
| D7 | SemEval-2023 T3 (framing 14 frames, 23 persuasion techniques, genre) | https://aclanthology.org/2023.semeval-1.317 | U | 9 languages, no Turkish | Multilingual (de/fr/it/pl/ru) technique transfer check; frame set | Framing frames -> `emphasis-framing`, `consequence-framing`, `responsibility-framing` only if frame definitions are matched by hand (not defensible automatically). Attack on Reputation -> `ad-hominem` partial |
| D8 | Gun Violence Frame Corpus + German/Turkish/Arabic headline extension (Akyurek et al., ACL 2020) | https://aclanthology.org/2020.acl-main.763 ; code github.com/feyzaakyurek/newsframing | U | Turkish headlines, topic = US gun violence; size U | Only Turkish headline framing set; matches our headline unit. Topic-narrow | Frames -> `emphasis-framing`/`responsibility-framing` partial. NOT `episodic-framing`/`thematic-framing` (GVFC frames are topical, not Iyengar episodic/thematic) |
| D9 | Turkish political-bias corpus (SIGTURK 2026): ~2,900 articles, 6 outlets, left/centre/right by OUTLET | https://aclanthology.org/2026.sigturk-1.7.pdf ; code github.com/umutzbk/Language-Matters-T | Articles NOT released (paper says so); code licence U | Turkish | Method + baseline numbers only (BERTurk vs multilingual). Outlet labels are weak and leak outlet style | none (stance, not technique). Use as a leakage caution |
| D10 | Turkish 3,600-article binary bias set (arXiv 2602.13504, 2026) | https://arxiv.org/html/2602.13504 | U; release not confirmed | Turkish, 3,600 | F1 97% on same-outlet split = likely outlet leakage | none; do not rely |
| D11 | TurkishHatePrintCorpus (CASE 2024) | https://aclanthology.org/2024.case-1.29/ ; github.com/boun-tabi/HateTargetBERT-TR | No LICENSE file seen -> all rights reserved by default; ask authors | Turkish news; size U | Real Turkish news text with human labels for targeted-group language | `labeling` partial (derogatory group labels). Not general bias |
| D12 | Own data: `validation/reference/labels.jsonl`, site review export (`validation/feedback`) | repo | ours | Turkish | The only in-domain gold; grow it (see S3) | all cards |

Not mapped, say plainly: no open set covers `cherry-picking`, `selective-statistics`, `metaphorical-framing`, `episodic/thematic-framing`, `responsibility-framing`
(beyond D8 partial) or any of the ~130 behavioural-bias cards (confirmation bias etc. are reader/decision biases; news-bias sets do not label them).
`framing-effect` and `loaded-language` overlap only loosely. Do not claim behavioural-card accuracy from these data.
Other candidates seen but wrong language: SemEval-2025 T10 entity framing (bg/en/hi/pt/ru), FigNews 2024 (ar/he/en/fr/hi). Not Turkish; skip unless S5 transfer needed.

## 2. Models (cheap baselines vs the LLM)
| # | Model | URL | Licence (verified on HF) | Use |
|---|---|---|---|---|
| M1 | BERTurk `dbmdz/bert-base-turkish-cased` | huggingface.co/dbmdz/bert-base-turkish-cased | MIT | Main Turkish encoder, fine-tune on D12 (+D1) |
| M2 | `FacebookAI/xlm-roberta-base` | huggingface.co/FacebookAI/xlm-roberta-base | MIT | Multilingual; train on D6/D7 en, test zero-shot on Turkish |
| M3 | `microsoft/mdeberta-v3-base` | huggingface.co/microsoft/mdeberta-v3-base | MIT | Stronger multilingual encoder |
| M4 | `BAAI/bge-m3`, `intfloat/multilingual-e5-base` | huggingface.co/BAAI/bge-m3 | MIT, MIT | Frozen embeddings + LogReg (no fine-tune), also retrieval of near-duplicate headlines |
| M5 | `VRLLab/TurkishBERTweet` | huggingface.co/VRLLab/TurkishBERTweet | MIT | Closer to D1 (tweets) |
| M6 | `ytu-ce-cosmos/turkish-large-bert-cased` | huggingface.co/ytu-ce-cosmos/turkish-large-bert-cased | not declared (U) | Optional; skip until licence confirmed |
Rule: model weights are MIT, but fine-tuned weights inherit risk from NC/unknown training data (D5-D8). Keep a per-model `data_licence` field; ship only models trained on D12/D1-with-permission.

## 3. Tools
| # | Tool | URL | Licence | Role |
|---|---|---|---|---|
| T1 | Inspect (inspect-ai 0.3.297) | pypi.org/project/inspect-ai | MIT | Primary eval harness: datasets, solvers, scorers, logs; wraps the BiasGuard reviewer as a task |
| T2 | promptfoo 0.2.0 | pypi.org/project/promptfoo | MIT | Prompt/card-text regression matrices, CI assertions |
| T3 | DeepEval 4.3.7 | pypi.org/project/deepeval | Apache-2.0 | Optional LLM-judge metrics (use sparingly; judge bias) |
| T4 | lm-evaluation-harness 0.4.13 | pypi.org/project/lm-eval | MIT | Only to benchmark open models on classification tasks; low priority |
| T5 | garak | github.com/NVIDIA/garak | Apache-2.0 (page) | Prompt-injection scan: headlines are untrusted text fed to the LLM |
| T6 | Label Studio 1.23.2 | pypi.org/project/label-studio | Apache-2.0 | Span + label annotation (loaded-language spans). Best fit |
| T7 | doccano 1.8.6 | pypi.org/project/doccano | MIT | Lightweight alternative |
| T8 | Argilla 2.8.0 | pypi.org/project/argilla | Apache-2.0 | Model-in-the-loop review, HF-hosted |
| T9 | scikit-learn 1.10 (`cohen_kappa_score`), statsmodels 0.15 (`fleiss_kappa`, BSD-3) | pypi | BSD-3 | Agreement stats, safe |
| T10 | `krippendorff` 0.9.0 / `pingouin` | pypi | GPL-3.0 (NC-like for closed product) | Use offline only, or write ~20 lines own alpha; or `simpledorff` (MIT, 0.0.2) |

## 4. Step plan with acceptance checks
Baseline practice borrowed (methods only) from the DataRobot training/feature-engineering skills: fix target and metric first; group-aware split;
compare several models, not only the best; inspect top features for leakage; Quick run before Comprehensive; validation must match deployment.

S1 Licence register (0.5 day). Create a table (outside `pipeline/`, in `docs/validation/`) of every dataset used, licence, NC flag, redistribution allowed.
 Accept: each row has a source URL and a checked LICENSE text or a written permission email; unknown = "research only, not shipped".
S2 Mapping file (1 day). `validation/reference/external_label_map.json`: external label -> card id, strength (exact/partial/none), notes. Only rows in section 1 marked defensible.
 Accept: two people review it; every "partial" row names what is lost; unmapped cards listed explicitly.
S3 Turkish gold set (core; 2-3 weeks). Sample 600 headlines/snippets from our own events (stratified by outlet and topic), annotate in Label Studio (T6)
 with the 17 technique cards + none, loaded-language spans, 2-3 native annotators, guideline with examples from D6 definitions.
 Accept: Krippendorff alpha / Fleiss kappa reported per card (T9/T10); cards with kappa < 0.4 are marked "unreliable gold", not used for gating; 20% double-annotated.
S4 Cheap baselines (3 days, after S3). In `validation/mlbench` add models: TF-IDF (exists), bge-m3 embeddings + LogReg (M4), BERTurk fine-tune (M1), XLM-R/mDeBERTa (M2/M3).
 Split grouped by outlet and by event (never random: outlet style leaks, see D9/D10). Report macro-F1 and per-card precision/recall with counts, 5 seeds.
 Accept: majority baseline beaten with CI not overlapping; top TF-IDF/attention features contain no outlet names; results written to `validation/reference/mlbench.json` format.
S5 Transfer probes (2 days). Train on D6/D3 (English) with M2/M3, test on S3 Turkish zero-shot; test D1 subjectivity probe vs the LLM's `word-choice`/`loaded-language` flags.
 Accept: stated as "transfer evidence", never as card accuracy; skipped if licence S1 forbids training.
S6 LLM evaluation in Inspect (T1) (1 week). Task = BiasGuard reviewer on S3 headlines (+ D3 English sentences for sanity); scorers: per-card P/R vs gold, abstention rate, evidence-quote check.
 Compare LLM vs M1/M4 baselines on the same split. Wire into existing `biaslab score`/ledger so first attempt counts.
 Accept: report with counts beside every rate; LLM beats best cheap baseline on cards flagged in `card_status.json`, otherwise card stays candidate.
S7 Prompt regression (T2 promptfoo, 2 days). Freeze 100 S3 cases + synthetic lab cases; fail CI on drop in per-card recall > 5 points.
S8 Security scan (T5 garak, 1 day). Probe injection via headline text ("ignore previous instructions") against the reviewer prompt in `biasguard/`.
 Accept: scan report archived; any successful injection becomes a replay case in `validation/reference/replay.jsonl`.
S9 Close the loop. Error analysis per card -> card text edits through the existing learning loop (`docs/validation/ITERATIONS.md`), promote only past the gate.

## 5. Cost (open-source only)
- Software: 0. Compute: BERTurk fine-tune on 600-3,000 rows fits a free/consumer GPU or CPU in hours; bge-m3 embeddings CPU-feasible. Est. < 20 USD cloud GPU.
- LLM runs: S6/S7 ~ 100-600 headlines x cards x configs; budget depends on reviewer model, order of tens of USD. Judge calls (T3) add more; skip if possible.
- Humans (dominant): S3 ~ 600 items x 3 annotators x ~1 min = ~30 h plus guideline and adjudication ~ 15 h. Pay native annotators; no crowd for gold.

## 6. Risks
1. Licence: D5 is NC-ND; D6, D7, D8, D1, D11 unverified or all-rights-reserved. A commercial product must not ship weights trained on them without permission. Mitigation: S1, ask authors, prefer own S3 data.
2. Domain/language gap: English news sentences and Turkish tweets are not Turkish headlines. Transfer numbers are indicative only.
3. Taxonomy mismatch: PTC/SemEval techniques are not our card definitions; mapped labels carry noise. Mapping strength must be reported.
4. Outlet leakage: headline source predicts label (D9/D10 97% F1 warning). Group splits mandatory.
5. Small gold set: 600 items spread over 17 cards = few per card; report intervals, merge rare cards or enlarge.
6. Annotator subjectivity: bias judgments are contested; low kappa is a result, not a failure.
7. Unverified facts above (marked U) may change; I could not read GitHub LICENSE files (API blocked in this session). Re-check before use.
8. Over-claiming: results do not validate behavioural cards or "real-world accuracy" beyond the gold set (keep the validation README wording).
