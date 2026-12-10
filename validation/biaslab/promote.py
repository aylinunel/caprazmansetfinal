"""Move a media card from lab candidate to the production media catalogue.

Three conditions, all required: the owner approved the card, the candidate detector got every lab
case for it right (all cases completed, a control where the card was not picked counting as silent, no forbidden answer on a control, at least one positive found),
and the candidate catalogue is still the one that lab run tested (card hash in its manifest).
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Sequence

from . import crosswalk
from .cases import expected
from .configs import PROPOSED_DIR, catalog, manifest
from .ledger import Ledger

MEDIA_CATALOG = Path(__file__).resolve().parents[2] / "biasguard" / "data" / "media_cards.json"
LAB_RUNS = Path("runs") / "lab"
_POSITIVE = {"supported", "contextual_effect"}
_INCOMPLETE = {"error", "unassessed", "ineligible"}


def card_outcomes(run: Path) -> dict[str, dict[str, list[str]]]:
    """Per card, per case kind: the candidate detector's first-attempt statuses in a lab run."""
    private = [json.loads(l) for l in (Path(run) / "private" / "cases.jsonl").read_text(encoding="utf-8").splitlines() if l]
    first = Ledger(Path(run) / "ledger.jsonl").first_attempts("candidate")
    out: dict[str, dict[str, list[str]]] = {}
    for p in private:
        card = crosswalk.load()[p["concept"]].detector_id
        if card and p["case_id"] in first:
            out.setdefault(card, {}).setdefault(p["kind"], []).append(first[p["case_id"]].status)
    return out


def promotable(outcomes: dict[str, list[str]], approved: bool) -> tuple[bool, list[str]]:
    reasons = [] if approved else ["not approved by the owner"]
    statuses = [s for ss in outcomes.values() for s in ss]
    if not statuses:
        return False, reasons + ["no lab cases were scored for this card"]
    # On a control, "unassessed" means the selector did not pick the card: silence, which is the right answer
    # there, so it is not counted as incomplete. On a positive case it still is.
    incomplete = sum(s in _INCOMPLETE and not (kind != "positive" and s == "unassessed")
                     for kind, ss in outcomes.items() for s in ss)
    if incomplete:
        reasons.append(f"{incomplete} of {len(statuses)} lab cases did not complete")
    for kind, ss in outcomes.items():
        if kind == "positive":
            continue
        bad = sum(s in expected(kind, True).forbidden for s in ss)
        if bad:
            reasons.append(f"{bad} of {len(ss)} {kind} cases got a forbidden answer")
    if not any(s in _POSITIVE for s in outcomes.get("positive", [])):
        reasons.append("no positive case was supported")
    return not reasons, reasons


def tested_hash(run: Path) -> str | None:
    """The candidate catalogue hash a lab run recorded in its manifest, or None."""
    p = Path(run) / "private" / "manifest.json"
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8")).get("configs", {}).get("candidate", {}).get("card_hash")


def promote(outcomes: dict[str, dict[str, list[str]]], approved: Sequence[str], lab_run: str | Path,
            dest: Path = MEDIA_CATALOG) -> dict[str, list[str]]:
    """Add promotable cards to the media catalogue; return {card: reasons} for those refused.

    lab_run is the run directory, or a run name under runs/lab."""
    run = Path(lab_run) if Path(lab_run).is_dir() else LAB_RUNS / str(lab_run)
    tested = tested_hash(run)
    catalog.cache_clear()  # hash the cards as they are now, not as first loaded
    now = manifest("candidate")["card_hash"]
    current = {c["id"]: c for c in json.loads(Path(dest).read_text(encoding="utf-8"))}
    refused = {}
    for card_id in sorted(set(outcomes) | set(approved)):
        ok, reasons = promotable(outcomes.get(card_id, {}), card_id in approved)
        if tested is None:
            ok, reasons = False, reasons + [f"lab run {run.name} recorded no card hash"]
        elif tested != now:
            ok, reasons = False, reasons + [f"candidate cards changed since lab run {run.name}: not the cards it tested"]
        if not ok:
            refused[card_id] = reasons
            continue
        card = json.loads((PROPOSED_DIR / f"{card_id}.json").read_text(encoding="utf-8"))
        card["provenance"] = (card["provenance"].replace("LAB-ONLY PROPOSAL, not reviewed, not in production. ", "")
                              + f" Owner-approved; passed lab run {run.name}. Not validated against human-reviewed news.")
        current[card_id] = card
    Path(dest).write_text(json.dumps([current[k] for k in sorted(current)], indent=1, ensure_ascii=False) + "\n",
                          encoding="utf-8")
    return refused
