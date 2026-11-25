# Data sources (Task 0 findings, 2026-11-14)

Checked by Claude in the browser on 2026-11-14. Re-verify before any public launch.

## 1. Satu Data Indonesia (data.go.id), Badan Pangan Nasional
- Datasets found: "Rata-rata Harga Pangan Bulanan Tingkat Konsumen **Provinsi**" and "... Tingkat Konsumen **Nasional**" (also Produsen variants).
- Formats offered: CSV, JSON, XLSX.
- Latest edition listed: **"Update Harga Juli 2026"** → roughly a 4-month lag vs. today.
- Access label: **"Terbatas" (restricted)**. Download likely needs a data.go.id login/request. License terms not confirmed.
- Detail pages could not be opened directly (SPA returns 404 on deep links); needs a logged-in manual check by Dion.

## 2. Bank Indonesia PIHPS (bi.go.id/hargapangan)
- Daily traditional-market prices per province, widely cited by media (e.g. 12 Nov 2026: cabai rawit merah Rp103,500/kg national avg).
- Export/terms not verified yet.

## Decision for the hackathon (Dion + Claude)
- The demo uses **two pinned monthly snapshots** (prev + now) for one province (Banten), stored in `data/prices/banten/<YYYY-MM>.json`, built from **publicly displayed** Bapanas/PIHPS averages and labeled with source + date in each file. No scraping, no restricted downloads.
- Ingredients not covered by official data (e.g. asam jawa, labu siam, kacang panjang) use `reference_prices.json` estimates, always shown with an "estimate" badge.
- `scripts/import_prices.py` stays source-agnostic (CSV/JSON in → canonical snapshot out) so an official feed can be plugged in later once access/license is confirmed.

## Open items
- [ ] Dion: log in to data.go.id, check whether the "Terbatas" Bapanas datasets can be downloaded and under which license.
- [ ] Check PIHPS terms of use for redistribution.

## Pinned demo snapshots (added 2026-11-14)
- `data/prices/nasional/2026-10.raw.json`: PIHPS national average, 13 Oct 2026 (via ANTARA).
- `data/prices/nasional/2026-11.raw.json`: PIHPS national average, 12 Nov 2026 (via Suara.com).
- 21 commodities, copied verbatim from the articles (URLs inside each file). Demo "province" is `nasional` (national average) because these are the figures we can cite.
- Real movers in this window: cabai merah keriting +12.3%, bawang merah +17.6%, beras medium I +5.4%, while cabai merah besar −14.0%, cabai rawit hijau −12.6%, ayam −2.9%, telur −2.7%. That gives an honest, data-backed swap story (keriting → merah besar).
- Ingredients not covered by PIHPS (tempe, tahu, sayur, santan, bumbu) need prices from Dion's own market (user-provided) before they enter `reference_prices.json`. Kiro must not invent them.

## Reference prices for non-PIHPS ingredients (added 2026-11-14)
- 14 of 16 filled from government market-price portals: **SIHARTAPASTI Kota Tangerang** (14 Nov 2026, averages across reporting markets) and **DataKu Salatiga** (13 Nov 2026) for tempe and kangkung per kg. Source, date and market count are stored in each entry's `basis_note`; low-confidence entries (single market) are flagged.
- Still null (never estimated): **kecap manis** (only a suspicious 60 ml listing) and **daun salam** (not listed).
- These are point-in-time reference estimates (`as_of: 2026-11`) shown in the app with an "estimate" badge; users can override with their own market price.

## Working hours per month for "hours of work" (added 2026-11-24)
- Default **173 hours per month**. Source: Keputusan Menteri Tenaga Kerja dan Transmigrasi **KEP.102/MEN/VI/2004** sets the hourly wage as 1/173 of the monthly wage, https://jdih.kemnaker.go.id/peraturan/detail/289/keputusan-menteri-ketenagakerjaan-nomor-102-tahun-2004 (confirmed by Dion + Claude, 2026-11-24).
- Used by Tunda Dulu (`hours_of_work`). Users can edit the value in onboarding step 5. The figure is shown as an estimate based on the household income entered.
