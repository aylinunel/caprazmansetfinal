## Why

The page downloads every month's headlines at start (24 MB of article packs, plus 21 MB of link packs fetched 1.5 s
later) and keeps about 300 MB in the heap. Each day adds ~6 MB. Phones already struggle, and every new month makes
the first visit slower even for readers who only open today's events.

## What Changes

- When the first page is home, or an event inside the last 30 days, the loader starts the app with `core` plus the
  months that cover the last 30 days. Opening any other page reloads it once with every month.
- The start-up aggregates that read every headline (`STAT`: per outlet count, political count, mean, per-day count)
  come from a new small core key `ST`, computed by the pipeline. The numbers stay season-wide.
- Link (`u-`) and summary (`l-`) packs load only for months already loaded, never all at once.

## Capabilities

### New Capabilities
- `site-data-loading`: which data the page loads at start, which it loads later, and the rule that season-wide
  numbers never depend on how many months are loaded.

### Modified Capabilities
<!-- none -->

## Impact

- Changed: `site/js/loader.js`, `site/js/app.js` (`STAT` from `ST`), `site/js/turkish-layer.js` (`notices`,
  `clusters` skip events whose articles are not loaded), `pipeline/capraz_pipeline/build.py` (core key `ST`),
  `site/tests/artifact.cjs` and `smoke.cjs` (open pages with every month); new `site/tests/months.cjs`.
- Not changed: pack format, file names, artifact publish order.
- Out of scope: the artifact's 256 MB per-version limit. Every month is still published; this change only stops the
  page from loading them all. That limit needs its own decision (fewer link/summary months, or a second artifact).
- No new dependencies.
