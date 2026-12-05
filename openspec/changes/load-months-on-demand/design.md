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

1. **Reload instead of appending.** The app builds about a dozen caches from `D.A` (search index, notice table,
   event details, copy clusters…). Patching each when months arrive is fragile. So a page that needs older months
   reloads with every month (`hashchange` listener added by the loader before the app's own), and `D.A` never
   changes while the app runs. The browser cache makes the reload cheap.
2. **Allow-list, not deny-list.** Only home (`/`) and an event whose first and last headline fall in the loaded
   months start with recent months. A page missing from the list is slower, never wrong.
3. **Recent = the months covering the last 30 days**, so the first days of a month still have the previous one.
4. **`STAT` from core.** The pipeline writes `ST` = `{outlet: [n, pol, sum, {day: n}]}`. Without `ST` (old packs) the
   loader loads every month, as before.
5. **Season-wide shared functions** (`notices`, `clusters`) skip events whose articles are not loaded. Recent-only
   pages show only events whose articles are all loaded, so what they show is unchanged (checked by `months.cjs`).
6. **`index.html?all`** loads every month at start. Tests that hop between pages in one tab use it.

## Risks / Trade-offs

- A recent-only page that shows a season-wide number computed from `D.A` would show a partial one. `months.cjs`
  compares home and a recent event page with a full load, text for text; a new recent-only route must be added there.
- The reload costs one extra load for visitors who go from home to a season-wide page: what every visit costs today.
- Measured on home (2026-12-05 data): 72.4 → 47.9 MB served in the first 6 s, heap 376 → 263 MB, ready 4.1 → 3.0 s.
