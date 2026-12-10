# J1 - Measure BiasGuard accuracy on real headlines

Paths are relative to /home/user/caprazmansetfinal. "ITER" = docs/validation/ITERATIONS.md.

## Goal
Replace "behaviour only" evidence with a frozen, human-coded gold set of real events, and report per card:
blind precision (with lower bound), recall (pooled; per card descriptive), and verdict/tier calibration. The
numbers then drive card status (live / demoted / hidden) through the existing gate file.

## Why
- The lab is synthetic and "A lab result is not detector accuracy" (validation/README.md:17-25).
- Today's only labels are verify-pass: the reviewer sees the AI finding first, so it "is not accuracy, and says
  nothing about findings the AI missed" (validation/feedback/stats.py:1-5; ITER:87 lists anchoring as a known risk).
- 0 human reviews exist; README.md:22 says 257 AI onaylı, 182 waiting. (runs/bg/biasguard.json, pack 2026-11-14, has
  439 findings and 194 queue rows; runs/bg82 has 387 findings and 254 queue rows. Counts differ by run: see Open Q1.)
- Skewed counts make naive sampling useless. In runs/bg82/biasguard.json: framing-effect 133 + salience-bias 92 =
  225 of 387 findings; 5 cards have 13-27; 19 cards have 1-10. All 387 are `uncertain`, none `supported`
  (summary.supported=0), so "AI onaylı" means "left standing" (biasguard/routing.py:3-5).
- Media pass (runs/bgm82/biasguard.json) raised 18 findings, all from one of the 17 cards (episodic-framing); the other 16
  cards have zero findings. Their precision cannot be measured at all; only a gold-first pass can say whether they
  miss real cases.
- The tooling is mostly there: blind packets (validation/answerkey/packets.py), alpha (answerkey/agreement.py),
  blind precision plus outside-selection recall estimate (answerkey/behaviour_eval.py:18-33), gate (feedback/stats.py:44-60).

## Design

### Units and truth definition
- Item = event x card. Truth = "is the pattern present in the headline+lede text the detector saw?" (`present` yes/no/unsure,
  answerkey/record.py:39). Not intent, not whether the AI quote is nice. Truth is a property of the text, so a gold item
  stays valid for any later detector version on the same text (labels bind to pack + text hash, feedback/labels.py:1-5;
  docs/validation/DATA_CONTRACT.md "Binding").
- Frame: pack 2026-11-14, 150 events, 20-41 outlets each (median 24; from runs/bg82 `outlets`). Split by event, never by item
  (DATA_CONTRACT "Splits"). Findings in one event are correlated, so intervals use an event-cluster bootstrap, not plain Wilson.

### Two samples (the existing packet builder mixes both; split them)
Current `behaviour_packet` draws N events at random, shows all AI findings plus max(len(shown),2) random unflagged cards
(packets.py:36-48). Cards are not stratified, so head cards swamp it. Replace with two explicit samples:

| Sample | Purpose | Draw | Items |
|---|---|---|---|
| A, flagged | precision per card | framing-effect, salience-bias: 40 random findings each (80). Five mid cards (authority-bias, leveling-and-sharpening, in-group-bias, attentional-bias, anchoring-bias): census, ~100. 19 tail cards: census, ~62, reported pooled. Media: census, 18. | ~260 |
| A-decoy | hide the AI flag from coders | 130 same-card unflagged event x card pairs (about 1 decoy per 2 flagged), random from `selected` minus flagged | ~130 |
| B, gold-first | recall | 40 events fully coded against 24 cards (7 behavioural with >=13 findings + 17 media) | 960 |

- Stratification inside A and B: event-size tertile (outlet count; cut points from the 150-event distribution), bloc of
  the quoted outlets (sol/orta/sag/karisik, the DATA_CONTRACT slice; blocs come from lean <45 left, >55 right,
  pipeline/capraz_pipeline/config.py:19-21 and aix.py:197-199), and tier (ai_confident vs needs_human, 140 vs 247 in bg82).
  Allocate proportionally within a card; B stratifies events on size x dominant bloc, 40 events = ~13 per size tertile.
- Why decoys: with only flagged items, coders could infer "AI raised this" from which cards appear (a target leak). Items
  carry only item, event, card, name, definition, conditions (packets.py:46-47), no verdict, tier or ai_shown (that stays
  in the private key, packets.py:48), and items are shuffled (packets.py:49). Decoys and B's full shortlist remove the base-rate hint.

### Sample size and precision argument
- Gate arithmetic (one-sided 95% Wilson lower bound, feedback/stats.py:14-19, bound 0.70 from validation/reference/gates.json:5),
  smallest passing counts I computed: 14/15, 18/20, 22/25, 26/30, 33/40, 48/60. So a card needs a true precision of ~0.85-0.9 to
  pass at n=15-30, and ~0.82 at n=40. Ruling out "below 0.70" with n=40 needs observed >=82%.
- Two-sided 95% half-width at p=0.8: +-14pp at n=30, +-12pp at n=40, +-10pp at n=60. n=40 is the economic point for the two head
  cards; going to 60 buys 2pp for 40 more items.
- Mid cards cannot exceed n=13-27 (census): for those, a pass is possible only at >=14/15, 22/25 ...; fewer than 15 gold items stays
  "unjudged" (gates.json min_reviews_to_judge=15; stats.py:52-53). That is honest, not a failure of the plan. Tail cards: pooled estimate only.
- Recall: item-level prevalence in B is unknown. If a card is present in ~20% of 40 events (8 positives), recall CI is about +-0.3 (exact
  binomial). So per-card recall is descriptive only and never gates; pooled recall for "behavioural" and "media" (tens of positives, +-0.1) is the
  reported and gating-adjacent number. B supersedes the weak outside-selection estimate (`missed_est`, behaviour_eval.py:32) for cards in the shortlist.
- Seed and design are fixed and recorded before coding (`--seed`, packets.py:36); a packet never changes after creation (packets.py:77-78).

### Coders, agreement, adjudication
- Two independent blind coders from outside the project, slots with different letters (e.g. B1, C1; A1 is the derived narrative-coder slot,
  record.py:12; same-letter slots mean "same coder, second pass", __main__.py:62). They code in the desk "Kor kodlama" (ITER:119); they must not
  be shown the public event pages first (the AI findings are public, ITER:120, so blindness holds only inside the desk).
- Coder instructions: headline+lede only, definition + all necessary conditions must hold, `unsure` allowed (record.py:13) but unsure rate is reported
  per coder (target <10%).
- Agreement targets (floor already in code: MIN_ITEMS=30, MIN_ALPHA=0.67, record.py:15):
  alpha >= 0.75 and >= 80% raw agreement for each catalogue (behavioural, media); per card report percent agreement and positive-agreement,
  because alpha is unstable at low prevalence and returns None if only one value is used (agreement.py:23,30).
  If a catalogue is under 0.67, recode after codebook revision; the card family stays "unjudged" until usable (`behaviour-eval --status` refuses until `present` is usable, ITER:126).
- Calibration pilot first: 60 items coded by both, alpha computed, disagreements discussed, codebook fixed. Pilot items are discarded from the test set.
- Intra-coder: each coder re-codes 30 items after 14 days (`--repeat`, packets.py:55-67; ITER:124).
- Adjudication: disputed items are today dropped (`gold()` returns `disputed`, record.py:104-112; behaviour_eval.py:19). Dropping hides exactly the hard cases and inflates precision.
  Instead the owner adjudicates each dispute seeing only the card, text and the two codings (no AI flag, tier or verdict), writes `adjudicated` rows
  (new slot, e.g. Z1) to codings.jsonl with a one-line reason. Report disputes-resolved count and a sensitivity bound treating unsure/dropped as all-yes / all-no.

### Codebook updates
- Behavioural cards' conditions often cannot be satisfied from a headline: framing effect 0/250, salience 0/230, leveling 0/178 conditions satisfied (ITER:106-109).
  A coder following the full conditions would answer "no" almost always, making the card look wrong because the scope is wrong. Add a "headline-scope"
  clause per card: which conditions are judged from text, and when `unsure` is the right answer. Decide first whether such a card stays a headline card at all.
- Add per card 2 positive and 2 negative anchor examples in Turkish, taken from dev events (not from the test sample); media cards already carry two shared non-examples
  (docs/validation/media-cards-for-review.md:7-9) and "describes text, not intent".
- Narrative codebook is `approved:false` (data/reference/narrative_codebook.json:2); out of scope here, but approve before anyone cites narrative agreement.
- Version the codebook (hash in the packet) so changes after pilot are traceable.

### Metrics per card
1. Blind precision = tp/(tp+fp) over A with Wilson lower (cluster-bootstrap alongside); reuse `measure` (behaviour_eval.py:18-33) after replacing the unflagged-extras logic with A-decoy/B.
2. Recall = tp/(tp+fn) over B, per card (descriptive), per catalogue (pooled); false-negative examples saved for error analysis.
3. Verdict/tier calibration: precision by `tier` (ai_confident vs needs_human; stats.py by_tier) and by advocate x skeptic verdict pair. The tier is a rule, not a
   probability (routing.py:3), so "calibration" = ordering and gap: is ai_confident precision above needs_human, by how much, with CI. A card where ai_confident <= needs_human has a broken rule. Reliability-diagram binning is not applicable (no scores).
4. Unsure rate, dispute rate, and "AI claims quote not in source" (rejectedQuotes=0 in both runs, so not a driver).

### Leakage and data hygiene (methods from the data-preparation skill, applied locally)
- Schema/validity check of every packet and codings file before use (`read_export` already rejects bad keys/values, packets.py:88-109).
- Duplicate check: dedupe items by (event, card) and near-duplicate headlines inside an event are one representative (config.py "Near-duplicate headlines"); no event in both dev and test.
- Frozen split: test = A + B events (sealed hash of packet ids); dev = everything else. `replay-build`, example building (`answerkey examples`, ITER:127)
  and card/prompt tuning may use dev only. After sealing, any prompt/card change that used test items makes the test set unusable for that decision. Keep a second "fresh" 40-event reserve for a final check (unused until a candidate passes promotion, ITER:20-31).
- Target leakage: coders never see ai_shown/tier/verdict (above). Outcome leakage: owner reviews of test items happen after sealing.
- Time leakage: labels apply to pack 2026-11-14 / snapshot 2026-11-14_behavioural_627740d135b3 (ITER:81) only.

### Owner reviews (validation/feedback) as labels, without anchoring bias
The owner sees the AI verdict, so those labels are verify-pass (labels.py outcomes verified/corrected/rejected; stats.py:1-5). Rules:
1. Never merge them into gold. Keep as a second stream "anchored". `import` already skips `blind__` keys (labels.py:283-284).
2. Order: gold items reviewed first, blind; the owner reviews them in the regular desk only after the packet is sealed.
3. Asymmetric use: an anchored `rejected` is strong evidence of a false positive (the pull is toward agreement), so anchored precision is an upper bound of true precision and
   anchored "hide" decisions (gates.json:7-8) stay conservative; anchored "eligible" is never granted from it alone.
4. Measure the anchoring itself: after sealing, the owner reviews ~60 test findings seen blind by coders; P(owner verified | gold no) = flip rate. Report it beside anchored precision; if >10%, discount anchored numbers.
5. The 5% audit (gates.json:9, biasguard/routing.py:30 in_audit_sample) is random within ai_confident and so is an unbiased sample of that tier: use it for tier calibration as an
   independent cross-check; needs_human reviews are a selected sample and used only for rejection evidence.
6. `seconds` is stored (labels.py:31-36): flag reviews faster than a floor (e.g. 3 s) as rubber-stamp and exclude from anchoring analysis.

## Steps with acceptance checks
1. Freeze frame. Snapshot (`python -m validation.learning snapshot`, ITER:11) and record pack, run, card hash. Check: snapshot id matches ITER:81 or the new one; counts in Open Q1 resolved.
2. Draw samples. Add a small `stratified` builder next to `behaviour_packet` (packets.py), seeded; write A, A-decoy, B packets and a private key (like `KEYS`, __main__.py:20). Check: rerunning with the same seed yields identical items (packets are immutable, packets.py:77); stratum counts match the table; no key field in packet JSON; tests in validation/tests/test_answerkey.py extended.
3. Codebook v1 + pilot (60 items, both coders). Check: alpha >= 0.67 on `present` over >= 30 double-coded items; anchors written for all 24 shortlist cards; changes logged.
4. Main coding by B1 and C1 (about 12 h each). Check: `python -m validation.answerkey import` accepts exports with no errors (packets.py:101-107); every item has 2 non-unsure or an explicit `unsure`.
5. Agreement report (`python -m validation.answerkey agreement`, __main__.py:30-41). Check: catalogue alpha >= 0.75 (floor 0.67); percent per card; unsure < 10%. Else revise codebook and recode only the affected card.
6. Adjudicate disputes (owner, blind to AI). Check: 100% of disputes have a Z1 row and a reason; sensitivity bounds computed.
7. Intra-coder repeat after 14 days (30 items each). Check: same-coder alpha >= 0.75.
8. Evaluate. Extend `behaviour_eval` (precision on A, recall on B, tier table, cluster bootstrap). Check: per card tp/fp/n, lower bound, tier gap; unit tests with a toy key; report written to docs/validation/reports/.
9. Gate (next section) and write `validation/reference/card_status.json` via `behaviour-eval --status`. Check: each live card has blind n >= 15 and lower >= 0.70; hidden/demoted cards disappear from public pages after `python -m biasguard.news pack`.
10. Anchoring study and owner-review integration (rules above). Check: flip rate reported next to anchored precision.
11. Record in ITER Observation Ledger; update validation/README.md sentence only if justified: replace "Real-world detector validity remains to be demonstrated" with the measured sentence including n and intervals.

## Gate: how results decide which cards stay live
Uses the agreed thresholds (validation/reference/gates.json; agreed 2026-11-14); I propose no change to them, only a new input.
| Blind result for a card | Status (feedback/stats.py:44-60) |
|---|---|
| n < 10 | unjudged (not live-eligible beyond current badge rules) |
| n >= 10 and precision < 0.50 | hidden |
| n >= 15 and Wilson lower < 0.70 | demoted |
| n >= 15 and lower >= 0.70 and catalogue alpha usable | eligible (live) |
- Blind precision supersedes verify-pass in card_status.json once written (ITER:126).
- Media cards with zero findings stay lab-only; promotion uses the existing lab gate (validation/README.md:82-90) plus B: a media card is promotable only if recall in B is not zero where positives exist
  and the catalogue-level recall is disclosed. Proposed (needs owner agreement, since gates.json is "agreed"): add `min_blind_items: 15`, `min_catalogue_alpha: 0.67`, and `catalogue_recall_disclosed: true` as new keys; do not add a recall floor until the first numbers exist.
- Promotion of detector versions still needs the promotion gate (ITER:23-31); gold events are excluded from replay tuning.

## Cost
Estimate (coder times from my assumptions; `seconds` in owner reviews can calibrate them after 30 items):
| Item | Hours |
|---|---|
| Items: A 260 + decoy 130 + B 960 = ~1350 | |
| Each coder: A+decoy 390 x 40 s = 4.3; B 40 events x 60 s + 960 x 15 s = 4.7; +30% overhead | ~12 each, 24 total |
| Pilot (60 items x 2 coders, discussion) | 4 |
| Intra-coder repeat 2 x 30 items | 1 |
| Adjudication ~15-20% disputes (~250 x 45 s) + notes | 4 |
| Codebook anchors: 24 cards x 15 min | 6 |
| Tooling + tests (stratified builder, adjudication, eval, report) | 10 |
| Analysis and write-up | 4 |
| Total | ~53 h (24 h paid or favour coders; ~29 h owner/dev) |
Calendar: ~5 weeks, since the repeat pass needs a 14-day gap (packets.py:55). Cheaper option: n=30 for head cards and B=30 events: ~38 h, intervals about +-14pp and per-card recall unusable.

## Risks
- Coders are not blind to the public AI findings (ITER:120): use people who have not seen the site; log exposure per coder; sensitivity analysis if the owner must code.
- Low prevalence makes alpha and recall unstable: pooled reporting, percent agreement beside alpha, no gate on per-card recall.
- Cards impossible from headlines (ITER:106-109) will be coded "no"/"unsure" and show low precision: the codebook scope clause decides this up front; low precision there may be a scope result, not a detector result, so report it separately.
- Same-model reviewers are correlated (ITER:88): gold is human, but the AI-vs-AI "disagreement" signal is not independent of gold.
- Test reuse: repeated tuning on test erodes validity; use the reserve set and freeze rules.
- Stratum sizes small (some size x bloc cells): collapse cells; report cluster-bootstrap intervals only for cells with >= 10 events (as in README.md:71 for the lab).
- Gate creep: changing agreed thresholds after seeing results; thresholds fixed in advance (ITER:85).

## Open questions
1. Which run is the denominator for "182 waiting"? README.md:22 says 182; runs/bg (439 findings, 194 queue) and runs/bg82 (387, 254) differ. Pick and freeze one.
2. Who are the two coders, at what pay, and have they seen the public site? Owner as second coder is cheaper but exposed.
3. Are headline+lede-only cards worth keeping where conditions are unsatisfiable (framing, salience, leveling)? Decide before the codebook.
4. Add the three gates.json keys above? gates.json is marked agreed; the owner must re-agree.
5. Is recall for the 16 silent media cards a precondition for promotion, or only disclosure?
6. Budget cut: accept n=30 head-card intervals (+-14pp) or pay for n=40?
