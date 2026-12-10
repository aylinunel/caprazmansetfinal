"""Keeps docs/literature/references.bib well-formed and tied to the cards and code that use it."""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BIB = ROOT / "docs/literature/references.bib"
STAGES = {"stage-A-slant", "stage-B-events", "stage-C-wording", "stage-D-framing", "stage-E-topic-tone",
          "stage-F-statistics", "stage-G-robustness", "stage-H-dataset"}
THEMES = {"persuasion-taxonomy", "framing-theory", "tr-media-context", "llm-review"}
VERIFIED = {"doi", "arxiv", "title", "unchecked"}
# Cards with no verified literature anchor yet; remove a card from here once an anchor is added to the bib.
# Empty since selective-statistics got its (partial) anchor, Gigerenzer et al. 2007 and Moynihan et al. 2000.
KNOWN_GAPS: set[str] = set()
# usedby targets that are design documents outside the repo, not files.
DOC_TARGETS = {"turkish-dataset-design"}


def parse(text: str) -> dict[str, dict[str, str]]:
    """Minimal BibTeX reader: @type{key, field = {value}, ...} with balanced braces."""
    entries, i = {}, 0
    while (m := re.compile(r"@(\w+)\{([^,\s]+),").search(text, i)):
        depth, j = 1, m.end()
        while depth:
            depth += {"{": 1, "}": -1}.get(text[j], 0)
            j += 1
        body, fields, k = text[m.end():j - 1], {"ENTRYTYPE": m.group(1).lower()}, 0
        while (f := re.compile(r"\s*(\w+)\s*=\s*\{").match(body, k)):
            depth, v = 1, f.end()
            while depth:
                depth += {"{": 1, "}": -1}.get(body[v], 0)
                v += 1
            fields[f.group(1).lower()] = body[f.end():v - 1]
            k = v + 1  # skip the comma
        if m.group(2) in entries:
            raise ValueError(f"duplicate key {m.group(2)}")
        entries[m.group(2)] = fields
        i = j
    return entries


def split(v: str) -> set[str]:
    return {x.strip() for x in v.split(",") if x.strip()}


class LiteratureTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.text = BIB.read_text(encoding="utf-8")
        cls.bib = parse(cls.text)

    def test_every_entry_parses(self):
        self.assertEqual(len(self.bib), len(re.findall(r"^@\w+\{", self.text, re.M)))
        self.assertGreaterEqual(len(self.bib), 80)

    def test_required_fields_and_vocabularies(self):
        for key, e in self.bib.items():
            with self.subTest(key=key):
                for f in ("author", "title", "year", "keywords", "usedby", "verified"):
                    self.assertTrue(e.get(f, "").strip(), f"missing {f}")
                tags = split(e["keywords"])
                self.assertFalse(tags - STAGES - THEMES, "unknown keyword")
                self.assertTrue(tags & (STAGES | THEMES))
                self.assertIn(e["verified"], VERIFIED)

    def test_checked_entries_have_a_locator_and_unchecked_ones_say_why(self):
        for key, e in self.bib.items():
            with self.subTest(key=key):
                if e["verified"] == "unchecked":
                    self.assertTrue(e.get("note"), "unchecked entry needs a note")
                else:
                    self.assertTrue(e.get("doi") or e.get("url") or e.get("eprint"))
                if "doi" in e:
                    self.assertRegex(e["doi"], r"^10\.\d{4,9}/\S+$")

    def test_no_placeholder_left_from_the_review(self):
        self.assertNotIn("[verify", self.text)
        self.assertFalse([k for k in self.bib if k.startswith("unresolved-")])

    def test_usedby_paths_exist(self):
        for key, e in self.bib.items():
            for target in split(e["usedby"]):
                if "/" in target:
                    with self.subTest(key=key, target=target):
                        self.assertTrue((ROOT / target).exists())

    def test_every_card_has_a_literature_anchor(self):
        live = {c["id"] for c in json.loads((ROOT / "biasguard/data/media_cards.json").read_text(encoding="utf-8"))}
        candidates = {p.stem for p in (ROOT / "validation/biaslab/proposed_cards").glob("*.json")}
        anchored = set().union(*(split(e["usedby"]) for e in self.bib.values()))
        self.assertEqual((live | candidates) - anchored, KNOWN_GAPS)
        known = live | candidates | DOC_TARGETS
        unknown = {t for t in anchored if "/" not in t} - known
        self.assertFalse(unknown, "usedby names a card that does not exist")

    def test_persuasion_taxonomy_lineage_is_present(self):
        for key in ("piskorski-2023-semeval-task3", "piskorski-2023-acl-multifaceted", "piskorski-2023-jrc-guidelines",
                    "dasanmartino-2019-ptc", "dasanmartino-2020-semeval-task11", "dimitrov-2021-semeval-task6",
                    "piskorski-2024-checkthat-task3", "piskorski-2025-semeval-task10"):
            self.assertIn("persuasion-taxonomy", split(self.bib[key]["keywords"]))


if __name__ == "__main__":
    unittest.main()
