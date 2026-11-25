# Cukup — Devpost write-up (draft)

> Category: **Frankenstein** · Bonus: **Best Startup** · Built with **Kiro IDE**
> Figures marked `{…}` are filled from the final demo run. Do not hand-type numbers.

## Inspiration
In November 2026 Indonesian food prices moved fast and unevenly: shallots +17.6% and curly red chili +12.3% in a month, while large red chili fell 14% (Bank Indonesia PIHPS national averages). Families cook the same dishes out of habit, so one dish can quietly break the monthly budget while a near-identical one gets cheaper. Social media was full of "downgrade lifestyle" stories — and of backlash against preachy frugal-living advice. We wanted a tool that adapts the menu, not the family's dignity.

## What it does
Cukup ("enough" in Indonesian) re-prices a family's actual meals every month at the ingredient level and finds equivalent swaps that keep taste and nutrition while bringing the month back under budget.
- **Dapur (Kitchen):** cost per dish for *your* household, month-over-month change, the exact ingredients that drove it, curated swaps, and a month plan inside the budget with the fewest changes.
- **Radar Pasar:** weekly movers for the ingredients you actually use.
- **Dompet:** income, fixed installments and "Breathing Room".
- **Tunda Dulu:** a 7-day pause for impulse buys, priced in hours of work.
No bank connection and no daily logging; onboarding is five questions.

## How we built it (the Frankenstein)
We stitched together pieces that don't normally meet: a **manufacturing bill-of-materials costing engine**, **government commodity price feeds** (PIHPS), a **deterministic budget optimizer**, and an **AI explainer that is not allowed to compute numbers** — in one mobile household app. Stack: FastAPI + SQLModel + Hypothesis (Python), React + Tailwind PWA.

## How we used Kiro
- **Steering as a contract.** `rules.md` makes money rules non-negotiable (integer rupiah, engine-only math, sandbox only, no secrets). `money-engine.md` uses `fileMatch` so engine-specific rules load only when Kiro edits engine files. `product.md` carries the market strategy (Indonesia → SEA → anywhere prices are published), so the engine stays market-agnostic.
- **Spec-driven, then challenged.** We wrote `cukup-engine` requirements in EARS form, then asked Kiro to review them against product and rules *before* design. It found 10 gaps (missing shopping list and market-movers functions, undefined planner tie-break, snapshot-ID stability, number-guard normalization…). We accepted 8, partially accepted 1, and rejected one proposal (a 1-rupiah minimum) because it would invent money. Kiro then updated requirements, design and tasks with a change log.
- **Task execution.** Each engine task ran from the spec task list ("Start task"), with progress tracked in `tasks.md`.
- **Hooks that cost nothing.** Engine Guard (PostFileSave → unit tests) and Secret Sentry (PostFileSave → secret scan) are shell-command hooks, so they spend zero credits while running constantly. A Hackathon Logger records progress.
- **Property-based testing as the safety net.** Hypothesis properties cover rounding error bounds (P1), totals equal sum of lines (P2), monotonic portion scaling (P3), exact driver decomposition (P4), positive-only swaps (P5), budget feasibility (P6/P7) and **prefix monotonicity of the planner** (P8: a bigger budget always yields a prefix of the smaller budget's change list).
- **The moment that proved the approach.** Writing the costing fixture, Kiro hand-computed telur balado for our demo household as **Rp14,823**; the engine returned **Rp14,821**. Kiro had rounded per adult portion and multiplied by three; the spec applies the portion factor inside each line before rounding. The test failed, the spec decided, and the test — not the money — was fixed and documented.
- **Spec-driven vs vibe coding.** Engine: spec-first, because money must be exact and auditable. UI: `{fill: generated from a one-paragraph prompt → Kiro spec}` to move fast on layout.
- **Adapting Kiro to a real Windows machine.** PowerShell 5 garbled chained commands in the agent shell, so we added a steering rule (one command per call) and a single test-runner entry point that writes UTF-8 results to a file Kiro reads back.

## Challenges
- Official monthly price datasets exist but are access-restricted and lag ~4 months; we pinned two publicly reported PIHPS snapshots and labeled every price with its source.
- Ingredients without official prices (tempe, vegetables, coconut milk) are entered from the user's own market and badged as such — never estimated by the AI.
- Credit budgeting: shell-command hooks and fast per-file test runs kept Kiro usage low.

## Accomplishments
- A deterministic engine where every rupiah on screen is reproducible from a pinned snapshot ID.
- `{n_tests}` tests and properties, all green.
- An honest demo built on real November 2026 market data.

## What we learned
Spec-first + property tests turn an AI coding agent into a careful accountant: the agent writes the code, the spec and the tests decide what is true.

## What's next
Malaysia (same word, same kitchen) and the Philippines; household goods per unit of use; "cook vs buy"; preloved hand-me-downs between neighbors; employer and cooperative plans.
