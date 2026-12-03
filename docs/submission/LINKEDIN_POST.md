# LinkedIn post (Best Startup bonus) — draft

Food prices in Indonesia don't move together. In November, shallots went up 17.6% and curly chili 12.3% in a month, while large red chili fell 14% (Bank Indonesia PIHPS). Most families cook the same dishes out of habit, so one dish quietly breaks the budget.

So I built **Cukup** ("enough" in Indonesian), a family super app for living on enough without feeling poorer:

- Dapur: plan the week's meals and see what each dish costs for *your* family, ingredient by ingredient, from official market prices
- Daftar: one needs list from the plan (a checklist, not a shopping cart)
- Tunda: wait 7 days before an impulse buy
- Barangku: pass on what the kids outgrew

One rule shaped everything: **the AI never calculates money.** Every rupiah comes from a deterministic engine with 462 backend and 1,402 frontend tests, including property-based tests that prove, for example, that a draft never leaks into the saved plan and a resale listing is never counted as income.

Built spec-first with Kiro (AWS) for the #Kiroween 2026 hackathon: 6 specs, hooks that run tests and scan for secrets on every save, and steering rules the agent can't override.

Try the demo family (fictional data, no login): {LIVE_URL}

#KiroweenHackathon26 #Kiro #BuildInPublic #Fintech #Indonesia
