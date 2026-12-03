## Why

The page downloads every month's headlines at start (24 MB of article packs, plus 21 MB of link packs fetched 1.5 s
later) and keeps about 300 MB in the heap. Each day adds ~6 MB. Phones already struggle, and every new month makes
the first visit slower even for readers who only open today's events.

## What Changes

- The loader starts the app with `core` plus the newest month only. Older months load when a page needs them
  (`window.cmMonths(list)`, `window.cmAll()`), and are added to the same `D.A`, `ART`, `POL`, `POLBY` the app uses.
- The start-up aggregates that read every headline (`STAT`: per outlet count, political count, mean, per-day count)
  come from a new small core key `ST`, computed by the pipeline. The numbers stay season-wide.
- Pages that read the whole list (search, outlet pages, Örüntü, Karşılaştır, AI denetim queue, notice tables, value
  and timing profiles) wait for `cmAll()` with a "Önceki aylar yükleniyor…" line, then render as today.
- An event page loads only the months its headlines fall in.
- Link (`u-`) and summary (`l-`) packs load only for months already loaded, never all at once.

## Capabilities

### New Capabilities
- `site-data-loading`: which data the page loads at start, which it loads later, and the rule that season-wide
  numbers never depend on how many months are loaded.

### Modified Capabilities
<!-- none -->

## Impact

- Changed: `site/js/loader.js`, `site/js/app.js` (start-up aggregates, ~13 functions behind a route-level wait),
  `site/js/v7/kurum.js`, `site/js/v7/oruntu.js`, `pipeline/capraz_pipeline/site.py` (core key `ST`),
  `site/tests/artifact.cjs` (calls `cmAll()` first), `site/tests/smoke.cjs` routes still pass.
- Not changed: pack format, file names, artifact publish order.
- Out of scope: the artifact's 256 MB per-version limit. Every month is still published; this change only stops the
  page from loading them all. That limit needs its own decision (fewer link/summary months, or a second artifact).
- No new dependencies.
