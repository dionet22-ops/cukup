# Cukup — demo video script (target 2:45, hard limit < 3:00)

Rules for this video
- Every rupiah figure on screen comes from the running app (engine output). Placeholders like `{plan_total_before}` are filled from the real demo run, never typed by hand.
- Real phone (or Chrome device mode 390×844) for the app; Kiro IDE for the build scenes. English voice-over, English subtitles burned in.
- No copyrighted music, no third-party logos. News headlines are shown as our own text cards with source + date, not screenshots.

| # | Time | Visual | Voice-over (EN) |
|---|---|---|---|
| 1 | 0:00–0:12 | Black screen, text cards appear one by one: "Shallots +17.6%" · "Red curly chili +12.3%" · "Rice +5.4%" · "Salary +0%". Small caption: *Bank Indonesia PIHPS, Oct→Nov 2026.* | "This month in Indonesia, shallots went up eighteen percent. Chili, twelve. Rice, five. Salaries? Zero." |
| 2 | 0:12–0:30 | Phone: Cukup splash, tagline "Downgrade the bill, not your life." | "Families don't need a lecture on saving. They need to know which of *their* dishes just got expensive, and what to cook instead without eating worse. That's Cukup — Indonesian for *enough*." |
| 3 | 0:30–0:45 | Onboarding: province, 2 adults + 2 kids, food budget Rp3,000,000, tap 8 favorite dishes. | "Two minutes, five questions, no bank login, no daily logging." |
| 4 | 0:45–1:05 | "This month" card: dishes ranked by change. Tap *telur balado* → driver breakdown: curly chili and shallot carry the increase. Each number shows a small "computed by engine" label. | "Cukup re-prices every dish at the ingredient level with official market prices. Telur balado went up `{telur_balado_delta_pct}` — and here's exactly which ingredients did it." |
| 5 | 1:05–1:25 | Swap card: curly chili → large red chili (−14% this month). Accept. Cost updates. | "Large red chili dropped fourteen percent. Same dish, same family, `{swap_saving}` less per month." |
| 6 | 1:25–1:45 | Month plan: before `{plan_total_before}` (over budget) → after `{plan_total_after}` with `{n_changes}` small changes; Breathing Room updates in Dompet. | "Then it plans the whole month inside the budget with the fewest changes to what the family already loves." |
| 7 | 1:45–1:55 | Radar Pasar weekly card + Tunda Dulu: "This stroller = `{hours}` hours of work." | "A weekly price radar for your ingredients, and a seven-day pause before impulse buys." |
| 8 | 1:55–2:30 | Kiro IDE montage: steering files (rules.md: *LLM never computes money*) → spec requirements in EARS → Kiro's review with 10 findings → task list with Start task → Engine Guard + Secret Sentry hooks firing → Hypothesis property tests → the failing test: **Rp14,823 (AI hand-math) vs Rp14,821 (engine, per spec)**. | "We built it spec-first with Kiro. Steering makes one rule non-negotiable: the AI explains, the engine calculates. Hooks run our tests on every save. Property-based tests prove the planner's guarantees. And when Kiro's own hand-math disagreed with the engine by two rupiah, the spec decided — and the test was fixed, not the money." |
| 9 | 2:30–2:45 | Map: Indonesia → Southeast Asia. Text: "Same engine. Any country that publishes prices." Pilot stat card `{pilot_stat}` (only if real). Logo + tagline. | "We start in Indonesia, then Southeast Asia — anywhere a government publishes food prices. Cukup. Downgrade the bill, not your life." |

## Shots to capture during the build (checklist)
- [ ] Steering panel incl. `money-engine.md` auto-included on an engine file
- [ ] Spec: requirements → design → tasks, "Start task"
- [ ] Engine Guard + Secret Sentry "Run Command Hook" entries in the Kiro chat
- [ ] `docs/reviews/2026-11-14-engine-requirements-review.md`
- [ ] The Rp14,823 vs Rp14,821 failing test + fix (re-create from git history if needed: commit d7e56d6)
- [ ] Final app run on phone with the pinned demo data
