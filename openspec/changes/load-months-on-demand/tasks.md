## 1. Pipeline
- [x] 1.1 `build.py`: core key `ST` (per outlet n, political, sum of v, per-day counts); test against the article pack

## 2. Loader
- [x] 2.1 `loader.js`: start with the last 30 days' months on home and recent events; reload with every month on any other page; `?all` switch
- [x] 2.2 `cmUrls` / `cmLedes`: only the loaded months

## 3. App
- [x] 3.1 `STAT` from `D.ST` with the old loop as fallback
- [x] 3.2 `notices` and `clusters` skip events whose articles are not loaded

## 4. Tests
- [x] 4.1 `artifact.cjs` opens a page that loads every month
- [x] 4.2 `months.cjs`: home and a recent event match a full load text for text and fetch no older pack; leaving home reloads with every month; an old event loads every month
- [x] 4.3 smoke (`?all`), blind, logic, pipeline tests pass; heap measured before and after on home
