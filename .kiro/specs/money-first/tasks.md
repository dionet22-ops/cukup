# Tasks: Money first (Batch C)

Brief: `docs/handoff/2026-12-03_BATCH_C_MONEY_FIRST.md` (read it first). Rules: no git, no deletions,
no dev servers, no Playwright runs. The agent shell on this laptop is unreliable: do NOT run test
suites or wait for the shell. Write code and tests, check editor diagnostics, then stop and summarise
the task. The orchestrator runs every suite (pytest, ruff, vitest, lint, build, bundle) in a clean cloud
copy and checks the boxes with evidence. If you cannot run `scripts/make_demo_bundle.py`, leave the
bundle; the orchestrator regenerates it.

- [x] 1. Data + engine `display_name` with unit and property tests (R1.1-R1.5)
      Evidence 2026-12-03 cloud copy: pytest 473 passed, ruff clean.
- [x] 2. API fields `display_name_id` / `display_name_en` wherever a dish is returned after swaps
      (plan, rencana, swaps, schedule cost/needs, dish cost/delta), backend API tests, demo bundle
      script updated (R1.3, R4.2)
- [x] 3. Frontend: types/zod accept the optional fields, one `dishName(item, lang)` helper, display
      names on swap card ("Ayam Goreng Bumbu Kuning → Tempe Goreng Bumbu Kuning"), Jadwal, Daftar,
      Beranda, detail header with "dari <original>" note; vitest (R1.6)
- [x] 4. Beranda money first: greeting line, money hero "Sisa uang bulan ini" with proportion bar,
      "Cek kesehatan uang" rows (fact + existing action, missing-data state, Tagihan "Segera"),
      "Hemat dari dapur" compact card, grid, Jual teaser; vitest; update e2e specs (R2)
- [x] 5. Landing hero + manifest copy; landing test (R3)
- [x] 6. HACKATHON_LOG 2026-12-03 entry for Batch C (what changed; tests "pending orchestrator") (R4.3)

Evidence for 2-6: docs/HACKATHON_LOG.md, 2026-12-03 Batch C independent verification.
