# LinkedIn post (Best Startup bonus) — draft

Food prices in Indonesia don't move together. In November, shallots went up 17.6% and curly chili 12.3% in a month, while large red chili fell 14% (Bank Indonesia PIHPS). Most families cook the same dishes out of habit, so one dish quietly breaks the budget.

So I built **Cukup** ("enough" in Indonesian): make your family's money enough. It's a money check-up and home assistant that finds where the month leaks and fixes it at home:

- Beranda: money left this month, and a check-up where every line is one fact plus one fix (no investment or credit advice)
- Dapur: plan the week's meals and see what each dish costs for *your* family, ingredient by ingredient, from official market prices
- Daftar: one needs list from the plan (a checklist, not a shopping cart)
- Tunda: wait 7 days before an impulse buy
- Barangku: pass on what the kids outgrew

One rule shaped everything: **the AI never calculates money.** Every rupiah comes from a deterministic engine with 479 backend and 1,413 frontend tests, including property-based tests that prove, for example, that a draft never leaks into the saved plan and a resale listing is never counted as income.

Built spec-first with Kiro (AWS) for the #Kiroween 2026 hackathon: 7 specs, hooks that run tests and scan for secrets on every save, and steering rules the agent can't override.

Try the demo family (fictional data, no login): https://cukup.bydion.id

#KiroweenHackathon26 #Kiro #BuildInPublic #Fintech #Indonesia
