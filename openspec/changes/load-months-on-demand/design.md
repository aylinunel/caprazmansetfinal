## Context

`loader.js` loads `core.bin` and every `a-YYYY-MM.bin`, joins them into `D.A`, then runs `app.js`. `app.js` builds
`ART`, `POL`, `POLBY` and `STAT` from `D.A` at start, and 13 route functions loop over `D.A`
(`kuMean`, `kuKeys`, `renderQueue`, `deviceStats`, `topicHeat`, `valueProfile`, `timingProfile`, `corpusExample`,
`fold5`, outlet top headlines, `v3noticeRows`, `v3scrub`, `v3outletNoticeTabs`), plus 3 uses in v7 `kurum.js` and
`oruntu.js`. Sizes on 2026-12-01: core 3.4 MB; article packs 4.0 / 5.7 / 14.4 MB; link packs 3.6 / 5.1 / 12.7 MB.

## Goals / Non-Goals

Goals: the home page, Olaylar and recent event pages work with core plus the newest month; no season-wide number
changes with how much is loaded; the code that reads `D.A` stays as it is, just called later.
Non-goals: rewriting route functions to work on partial data; changing pack formats; the 256 MB artifact limit.

## Decisions

1. **Append, don't replace.** `cmMonths(list)` loads missing months, unpacks them as today, pushes into `D.A` and
   updates `ART`, `POL`, `POLBY` in place. Callers keep their references. One promise per month, so two pages
   asking at once load each month once; a failed load resets that month's promise so it can be retried.
2. **Route-level wait, not per-function.** The router knows which routes need all months (a small list next to
   the route table). Before rendering one, it awaits `cmAll()` and shows a status line. The 13 functions stay
   synchronous. Simpler than making each one async, and only one place can forget.
3. **`STAT` from core.** It is needed on almost every page (outlet names, counts), so it must not wait for months.
   The pipeline already has every article; it writes `ST` = `{outlet: [n, pol, sum, {day: n}]}` (~72 × 90 entries).
   `app.js` reads `ST` when present and falls back to the loop, so old packs still work.
4. **Event pages** compute months from the event's first and last article date (already in `E`), then
   `cmMonths(those)`.
5. **Fragile shared state.** `FOLD5` (search index) and other caches built from `D.A` are cleared when months are
   added.

## Risks / Trade-offs

- A route missing from the "needs all months" list renders with only the newest month and shows wrong totals,
  silently. Mitigation: a smoke test opens every route with only the newest month loaded and compares key
  numbers to a run with `cmAll()` first.
- Visitors who open a season-wide page first see one extra wait. Total data is the same as today.
- Saving today is ~40% of the first load (November is the biggest month). It grows each month.
