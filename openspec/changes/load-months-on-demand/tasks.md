## 1. Pipeline
- [ ] 1.1 `site.py`: write core key `ST` (per outlet n, political, sum of v, per-day counts); unit test against a loop over the articles

## 2. Loader
- [ ] 2.1 `loader.js`: start with the newest month; `cmMonths(list)` / `cmAll()` with one promise per month, retry on failure, append into `D.A`, `ART`, `POL`, `POLBY`
- [ ] 2.2 `cmUrls` / `cmLedes`: load `u-` / `l-` only for loaded months; extend as months are added

## 3. App
- [ ] 3.1 `STAT` from `D.ST` with the old loop as fallback
- [ ] 3.2 Route list "needs all months" + await `cmAll()` with a status line; clear `FOLD5` and similar caches on append
- [ ] 3.3 Event page: `cmMonths` for the event's months
- [ ] 3.4 v7 `kurum.js`, `oruntu.js` behind the same wait

## 4. Tests
- [ ] 4.1 `artifact.cjs`: call `cmAll()` before counting
- [ ] 4.2 New check: every route with one month vs all months shows the same key numbers; fresh home fetches no older packs
- [ ] 4.3 smoke, blind, logic, pipeline tests pass; heap measured before and after on the home page
