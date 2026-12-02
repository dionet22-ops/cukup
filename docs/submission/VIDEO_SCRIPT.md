# Cukup — demo video script (target 2:45, hard limit < 3:00)

Rules for this video
- Every rupiah figure on screen comes from the running demo build (engine output). The figures below were read from the static demo on 2026-12-01; if the app shows something else, the app wins.
- App shots: phone size 390×844 (clean footage recorded with Playwright from the static demo, or a real phone). Kiro scenes: screen recording of the Kiro IDE. English voice-over, English subtitles burned in.
- No copyrighted music, no third-party logos or screenshots of news sites. Price facts appear as our own text cards with source and date.

| # | Time | Visual | Voice-over (EN) |
|---|---|---|---|
| 1 | 0:00–0:10 | Black screen, text cards one by one: "Shallots +17.6%" · "Curly red chili +12.3%" · "Salary +0%". Caption: *Bank Indonesia PIHPS, Oct→Nov 2026.* | "This month in Indonesia, shallots went up eighteen percent. Chili, twelve. Salaries? Zero." |
| 2 | 0:10–0:22 | Landing page (desktop), then "Try the demo family". | "Families don't need a lecture on saving. They need a home that runs on enough. That's Cukup, Indonesian for *enough*." |
| 3 | 0:22–0:37 | Beranda: greeting, "Buka Dapur", the 8-module grid, Menu hari ini (Telur Balado Rp14,821 per cook). Tap a "Segera" tile → honest "coming soon" sheet. | "One home screen for the whole household: the kitchen, the needs list, money, a pause before impulse buys, and things to pass on. What isn't built yet says so." |
| 4 | 0:37–1:00 | Dapur: three numbers — Budget Rp1,300,000 · Plan estimate Rp261,053 · Actual spend "no records yet". Week calendar, tap Tuesday. | "In the kitchen, three numbers never mix: your budget, the estimate of what you planned to cook, and what you actually spent. An estimate is never counted as money spent." |
| 5 | 1:00–1:20 | Slot card → "Lihat bahan": ingredient lines with Official / Estimate badges. Back. "Ganti menu" → pick another dish → draft bar shows the change before saving → "Simpan jadwal". | "Every dish is priced per ingredient for this family, with official market prices. Change a menu and you see the effect first, as a draft. Nothing changes until you save." |
| 6 | 1:20–1:35 | Daftar: needs list grouped by aisle, total from the engine. Tick an item. | "The saved week becomes one needs list. Ticking an item is just a checkmark, not a purchase." |
| 7 | 1:35–1:50 | Dapur → "Harga & tukar": monthly estimate from favourite dishes Rp1,391,358 vs budget Rp1,300,000 → swap tempe for chicken in ayam goreng bumbu kuning, "Potensi hemat Rp148,956" → Terima → "Batalkan" and "Kembali ke Dapur". | "When the month runs over, the engine finds the smallest swap that brings it back: tempe instead of chicken in one dish, about a hundred and forty-nine thousand rupiah, and you can undo it." |
| 8 | 1:50–2:05 | Tunda: add a wish with a link, "wait 7 days" label. Barangku: Kereta bayi (Contoh) → Tawarkan → price labelled "bukan uang yang diterima". | "Wishes wait seven days before you decide. And the stroller your kids outgrew can go to a neighbour. A listing price is not counted as money you received." |
| 9 | 2:05–2:35 | Kiro IDE montage: steering `rules.md` ("the LLM never calculates money") → a spec (requirements, design with 17 properties, tasks) → Engine Guard and Secret Sentry hook entries firing in chat → a failing property test → the orchestrator log entry with 1,095 tests and 27 Playwright runs green. Overlay: **Rp14,823 (AI hand-math) vs Rp14,821 (engine)**. | "We built it spec-first with Kiro: five specs, hooks that run tests and scan for secrets on every save, and property tests that prove a draft never leaks into the saved plan and a listing never becomes money. When Kiro's own hand-math disagreed with the engine by two rupiah, the spec decided." |
| 10 | 2:35–2:45 | Logo + tagline over the Beranda screen. Text: "Indonesia → Southeast Asia → anywhere that publishes food prices." | "Cukup. Downgrade the bill, not your life." |

## Shots to capture
- [ ] App footage at 390×844 from the static demo (Playwright recording, scenes 2–8)
- [ ] Kiro: steering panel with `rules.md` and `money-engine.md`
- [ ] Kiro: `.kiro/specs/superapp-v1` requirements → design (Properties 1–17) → tasks 55/55
- [ ] Kiro: chat showing "Run Command Hook — Engine Guard / Secret Sentry"
- [ ] `docs/HACKATHON_LOG.md` verification entry (2026-12-01)
- [ ] The Rp14,823 vs Rp14,821 test (from git history, commit d7e56d6)
