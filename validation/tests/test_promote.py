import json
import tempfile
import unittest
from pathlib import Path

from validation.biaslab import configs
from validation.biaslab.promote import promotable, promote

CLEAN = {"positive": ["supported", "supported"], "boundary_control": ["not_supported"], "quoted_control": ["uncertain"]}
REPO = Path(__file__).resolve().parents[2]


def lab_run(d, name: str, card_hash: str | None = None) -> Path:
    """A lab run directory whose manifest records the candidate catalogue it tested (the current one by default)."""
    run = Path(d) / name
    (run / "private").mkdir(parents=True)
    configs.catalog.cache_clear()
    tested = card_hash or configs.manifest("candidate")["card_hash"]
    (run / "private" / "manifest.json").write_text(json.dumps({"configs": {"candidate": {"card_hash": tested}}}))
    return run


class PromoteTest(unittest.TestCase):
    def test_clean_approved_card_is_promotable(self):
        self.assertEqual(promotable(CLEAN, True), (True, []))

    def test_card_with_a_forbidden_control_is_refused_with_reason(self):
        ok, why = promotable({**CLEAN, "quoted_control": ["supported"]}, True)
        self.assertFalse(ok)
        self.assertIn("quoted_control", why[0])

    def test_card_with_no_supported_positive_is_refused(self):
        ok, why = promotable({**CLEAN, "positive": ["uncertain", "uncertain"]}, True)
        self.assertFalse(ok)
        self.assertIn("no positive case was supported", why[0])

    def test_contextual_effect_counts_as_a_supported_positive(self):
        self.assertTrue(promotable({**CLEAN, "positive": ["contextual_effect"]}, True)[0])

    def test_unapproved_card_is_refused_even_if_clean(self):
        self.assertEqual(promotable(CLEAN, False), (False, ["not approved by the owner"]))

    def test_incomplete_cases_block_promotion(self):
        ok, why = promotable({**CLEAN, "boundary_control": ["error"]}, True)
        self.assertFalse(ok)
        self.assertIn("did not complete", why[0])

    def test_unassessed_positive_cases_block_promotion(self):
        self.assertFalse(promotable({**CLEAN, "positive": ["supported", "unassessed"]}, True)[0])

    def test_a_control_where_the_card_was_not_picked_counts_as_silent_not_incomplete(self):
        # the selector rightly skipped the card on a control: that is the answer a control wants
        self.assertEqual(promotable({**CLEAN, "boundary_control": ["unassessed"], "quoted_control": ["unassessed"]}, True),
                         (True, []))

    def test_errors_on_controls_still_block_promotion(self):
        self.assertFalse(promotable({**CLEAN, "boundary_control": ["ineligible"]}, True)[0])

    def test_no_cases_at_all_blocks_promotion(self):
        self.assertEqual(promotable({}, True), (False, ["no lab cases were scored for this card"]))

    def test_promote_writes_only_promotable_cards_sorted_and_reports_refusals(self):
        outcomes = {"word-choice": CLEAN, "labeling": CLEAN, "fear-appeal": {**CLEAN, "quoted_control": ["supported"]}}
        with tempfile.TemporaryDirectory() as d:
            dest = Path(d) / "media_cards.json"
            dest.write_text("[]\n")
            refused = promote(outcomes, ["word-choice", "labeling", "fear-appeal"], lab_run(d, "lab-run-1"), dest)
            cards = json.loads(dest.read_text(encoding="utf-8"))
        self.assertEqual([c["id"] for c in cards], ["labeling", "word-choice"])
        self.assertEqual(list(refused), ["fear-appeal"])
        self.assertTrue(all("lab-run-1" in c["provenance"] and not c["provenance"].startswith("LAB-ONLY") for c in cards))

    def test_promote_keeps_cards_already_promoted(self):
        with tempfile.TemporaryDirectory() as d:
            dest = Path(d) / "media_cards.json"
            dest.write_text("[]\n")
            promote({"labeling": CLEAN}, ["labeling"], lab_run(d, "run-1"), dest)
            promote({"word-choice": CLEAN}, ["word-choice"], lab_run(d, "run-2"), dest)
            self.assertEqual([c["id"] for c in json.loads(dest.read_text(encoding="utf-8"))], ["labeling", "word-choice"])

    def test_promote_never_touches_cards_json(self):
        before = (REPO / "biasguard/data/cards.json").read_bytes()
        with tempfile.TemporaryDirectory() as d:
            dest = Path(d) / "media_cards.json"
            dest.write_text("[]\n")
            promote({"labeling": CLEAN}, ["labeling"], lab_run(d, "run-1"), dest)
        self.assertEqual((REPO / "biasguard/data/cards.json").read_bytes(), before)

    def test_promote_refuses_a_card_that_changed_since_the_lab_run(self):
        with tempfile.TemporaryDirectory() as d:
            dest = Path(d) / "media_cards.json"
            dest.write_text("[]\n")
            refused = promote({"labeling": CLEAN}, ["labeling"], lab_run(d, "run-1", card_hash="0" * 64), dest)
            self.assertEqual(json.loads(dest.read_text(encoding="utf-8")), [])
        self.assertIn("changed since lab run run-1", refused["labeling"][0])

    def test_promote_refuses_when_the_run_recorded_no_card_hash(self):
        with tempfile.TemporaryDirectory() as d:
            dest = Path(d) / "media_cards.json"
            dest.write_text("[]\n")
            refused = promote({"labeling": CLEAN}, ["labeling"], Path(d) / "no-such-run", dest)
            self.assertEqual(json.loads(dest.read_text(encoding="utf-8")), [])
        self.assertIn("labeling", refused)


if __name__ == "__main__":
    unittest.main()
