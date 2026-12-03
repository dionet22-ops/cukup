# Batch 1 (2026-11-30, Claude orchestrator): close core-flow gaps, then checkpoint 6.3

Credit check before batch: kiroween2026 1339.4 / 4000 used (stop threshold 3200).
Independent verification by Claude in a clean cloud copy before this batch (working tree snapshot 30 Nov):
- frontend `vitest run`: 87 files, 713 tests passed, exit 0; `npm run lint` exit 0; `build` exit 0; `build:demo` exit 0 (chunk 579 kB warning).
- backend `pytest -q`: exit 0 (458 tests); ruff check had 4 E501 and 5 files unformatted -> fixed by Claude (formatting + one comment shortened, no logic change); ruff check and format --check now clean.
- Playwright vs demo build: 8/10; smoke and touch-target specs still expect the old /app = Bulan ini (to be updated in group 9).

Do ONLY the items below, in order, then stop and summarise. No git commands, no dev servers, no unrelated refactors, money math stays in the Engine.

1. **Portions double-count (P0, money).** The Engine multiplies the household factor (2 adults + 2 children = 3000 permille) by `portions`, i.e. portions = multiples of the whole family's meal. But `data/seed/demo_household.json` demo schedule uses `portions: 4` (persons), so every demo slot costs 4x the family meal (sayur lodeh Rp73.683 per cook instead of Rp18.421; weekly estimate Rp1.079.475 instead of about a quarter of that). Fix the data, not the formula: demo schedule portions = 1; new slots default to 1. In the UI, label portions honestly as a multiple of the family meal, e.g. "1× porsi keluarga (2 dewasa, 2 anak)" / "2× porsi keluarga", never "4 porsi" meaning people. Apply to Beranda, Dapur SlotCard, PortionsControl, Detail ("Estimasi untuk 1× porsi keluarga"), Rencana saved card. Regenerate the demo bundle and update affected tests to the Engine's new outputs (do not hardcode numbers in production code). Add a unit test that the demo schedule's per-cook cost equals the dish's family cost from `/dishes/cost`.

2. **Demo date anchor (P0, first impression).** In demo mode Dapur opens on today's real week (30 Nov) and shows "Belum ada menu di minggu ini", while Beranda already uses "Hari demo: Senin, 2 November 2026 (contoh)". In demo mode, use one demo "today" (2026-11-02) for Dapur's initial week/day, Beranda Menu hari ini and Daftar, with the visible "(contoh)" label. Personal mode keeps the real clock.

3. **Daftar vs Minggu consistency (Req 13.6).** Without a Saved_Schedule, `/app/minggu` shop view still shows the old plan-based list while `/app/daftar` is empty. Make them consistent: with no Saved_Schedule both show the same empty state with a CTA "Atur jadwal di Dapur"; with a Saved_Schedule both read the same needs query. Keep the swap/undo flow of Rencana working.

4. **Stock confirmation in demo.** The demo bundle has no request with `owned`, so confirming a stock subtraction in demo shows OfflineMiss. Add bundle entries for the demo's stock-confirm case (generate through `scripts/make_demo_bundle.py` from the Engine) or, if the request space is too large, show a clear demo message "Dalam mode demo, pengurangan stok hanya contoh untuk [items]" with no invented numbers. Add a test.

5. **Tunda lagi keeps the original date.** "Tunda lagi" overwrites `createdAt`. Keep `createdAt` (original save date) and add `coolingStartedAt` (or equivalent) for the new 7-day window; migrate old items in memory only. Show both dates in detail ("Disimpan 2 Nov · tunggu sampai 16 Nov"). Test it.

6. **Small UX fixes.** (a) Beranda shows two headers (app shell logo + Beranda logo/"Keluarga Demo"): keep one. (b) Settings icon in the shell header is a sun; use a gear or remove it since Profil is in the bottom nav. (c) Add id/en display name for commodity "telur" (fallback warning in tests). (d) Tunda form note says "Cukup tidak membukanya" but the detail does open the shop link in a new tab: reword to "Tautan hanya disimpan di perangkat ini. Cukup tidak mengambil harga dari toko."

7. **Checkpoint 6.3.** Run touched frontend tests (`npx.cmd vitest run <paths>`), then `npm.cmd run lint`, then `npm.cmd run build:demo`, one command at a time; for backend changes run `python scripts/hooks/engine_guard.py tests/unit` and read `test_output.txt` (do not treat RUNNING or TIMEOUT as pass). Mark 6.3 done only on evidence. Append a dated entry to docs/HACKATHON_LOG.md (2026-11-30) listing items 1-6, tests with exit codes, and remaining gaps. Then stop.
