# Cukup — demo video script (target 2:45, hard limit < 3:00)

Rules for this video
- Every rupiah figure on screen comes from the running demo build (engine output). The figures below were read from the static demo on 2026-12-01; if the app shows something else, the app wins.
- App shots: phone size 390×844 (clean footage recorded with Playwright from the static demo, or a real phone). Kiro scenes: screen recording of the Kiro IDE. English voice-over, English subtitles burned in.
- No copyrighted music, no third-party logos or screenshots of news sites. Price facts appear as our own text cards with source and date.

| # | Time | Visual | Voice-over (EN) |
|---|---|---|---|
| 1 | 0:00–0:10 | Black screen, text cards one by one: "Shallots +17.6%" · "Curly red chili +12.3%" · "Salary +0%". Caption: *Bank Indonesia PIHPS, Oct→Nov 2026.* | "This month in Indonesia, shallots went up eighteen percent. Chili, twelve. Salaries? Zero." |
| 2 | 0:10–0:22 | Landing page (desktop), then "Try the demo family". | "Families don't need a lecture on saving. They need a check-up that finds where the month leaks, and a home that fixes it. That's Cukup, Indonesian for *enough*: make your family's money enough." |
| 3 | 0:22–0:35 | Beranda: money hero "Sisa uang bulan ini" Rp12,908,642 with the split bar, then "Cek kesehatan uang": envelope short Rp91,358 with the swap saving Rp148,956; schedule vs budget; Tunda; Tagihan "Segera". | "Cukup opens on money, not menus: what's left this month, and a check-up where every line is a fact plus one fix. What isn't built yet says so." |
| 4 | 0:35–0:55 | Dapur opens on the Resep tab: grid of 8 dish photos with the engine's cost per cook. Scroll; the three dishes without a kecap manis price say "Estimasi belum lengkap". Tap Telur Balado → ingredients with official / estimate badges → Cara masak. | "Dapur is a recipe book that knows prices. Every dish is costed for this family, ingredient by ingredient, from official market data. If a price is missing, Cukup says so instead of guessing." |
| 5 | 0:55–1:10 | Mode masak: step 1 → 2 → 3 → 4, one step per screen. | "Then it cooks with you, one step at a time." |
| 6 | 1:10–1:30 | "Tambah ke jadwal" sheet: Selasa, Pagi (empty) → "Masukkan ke draf" → draft bar shows the impact → "Simpan jadwal" → "Lihat daftar kebutuhan". Jadwal card shows Budget Rp1,300,000 · Estimate · Actual spend. | "Add it to the week as a draft and see the effect before you save. Budget, plan estimate and actual spend never mix." |
| 7 | 1:30–1:42 | Daftar: green total card, grouped needs, tick an item. | "The saved week becomes one needs list. Ticking is a checkmark, not a purchase." |
| 8 | 1:42–2:05 | Harga & tukar: ▲Rp20,503 with ingredient bars → swap card "Ayam Goreng Bumbu Kuning → Tempe Goreng Bumbu Kuning", potential Rp148,956 → Terima (the dish name follows the swap). Quick cuts: Uang (Kurang Rp91,358 card), Tunda (wish waits 7 days), Barangku → listing "bukan uang yang diterima". | "When prices rise, the engine finds the smallest swap that brings the month back. Wishes wait seven days. And what the kids outgrew can go to a neighbour; a listing price is never counted as income." |
| 9 | 2:05–2:35 | Kiro IDE montage: steering `rules.md` ("the LLM never calculates money") → a spec (requirements, design with 17 properties, tasks) → Engine Guard and Secret Sentry hook entries firing in chat → a failing property test → the orchestrator log entry with the latest test counts and Playwright runs green. Overlay: **Rp14,823 (AI hand-math) vs Rp14,821 (engine)**. | "We built it spec-first with Kiro: seven specs, hooks that run tests and scan for secrets on every save, and property tests that prove a draft never leaks into the saved plan and a listing never becomes money. When Kiro's own hand-math disagreed with the engine by two rupiah, the spec decided." |
| 10 | 2:35–2:45 | Logo + tagline over the Beranda screen. Text: "Indonesia → Southeast Asia → anywhere that publishes food prices." | "Cukup. Make your family's money enough. Downgrade the bill, not your life." |

## Shots to capture
- [x] App footage at 390×844 from the static demo (cukup-demo-footage.zip: 01-landing … 10-barangku-jual)
- [ ] Kiro: steering panel with `rules.md` and `money-engine.md`
- [ ] Kiro: `.kiro/specs/superapp-v1` requirements → design (Properties 1–17) → tasks 55/55
- [ ] Kiro: chat showing "Run Command Hook — Engine Guard / Secret Sentry"
- [ ] `docs/HACKATHON_LOG.md` verification entry (2026-12-01)
- [ ] The Rp14,823 vs Rp14,821 test (from git history, commit d7e56d6)
