---
inclusion: always
---

# Product: Cukup

**Cukup** (Indonesian for "enough") helps families keep eating and living well when prices rise and salaries don't.

Tagline: **"Downgrade the bill, not your life."** (ID: *"Turun harga, bukan turun kelas."*)

## Problem
Food prices in Indonesia move fast and unevenly (e.g. in Nov 2026 bird's-eye chili hit Rp103,500/kg while large red chili fell 10%). Families cook the same dishes out of habit, so a dish can quietly blow the monthly food budget while a similar one stays cheap. Budgeting apps only track money already spent. Recipe apps ignore prices. Nobody re-prices a family's *actual* meals at the ingredient level.

## Market
Global ambition, staged rollout: **Indonesia first → Southeast Asia (Malaysia, Philippines, Vietnam, Thailand) → anywhere a government publishes food prices.** Keep the engine market-agnostic: currency, units, commodities and price sources are data, not code.

## Primary persona
Sari, Tangerang, 2 adults + 2 children, food budget Rp3,000,000/month, household income ~Rp20,000,000, fixed installments ~Rp4,000,000. Cooks 10–15 home dishes in rotation. Has no time to track expenses.

## What the product does
One deterministic engine (prices → per-unit normalization → recipe bill-of-materials costing → swaps → monthly plan → budget) powering small micro-apps:

| Micro-app | Job | Hackathon scope |
|---|---|---|
| **Dapur** (Kitchen) | Re-cost favorite dishes monthly, show cost drivers, suggest equivalent swaps, auto-plan a month of dishes within budget, weekly shopping list | MVP (hero) |
| **Radar Pasar** (Market Radar) | Weekly price movers for *my* ingredients in *my* province, and the rupiah impact on my menu | MVP |
| **Dompet** (Wallet) | Income, fixed installments, envelopes, "Breathing Room" | MVP |
| **Tunda Dulu** (Wait First) | 7-day cooling-off wishlist, price shown in hours of work | MVP |
| Rak Swap (Shelf Swap) | Household goods compared per ml/kg/use | Stretch, only if week 2 is on track |
| Energi, Ongkos Jalan, Peta Cicilan, Langganan, Lemari, Rapor | Energy, transport, debt map, subscriptions, minimalist inventory, monthly report | Roadmap only (README/pitch) |

## Product principles
1. **Enough, not less.** Never tell users to eat less. Taste family and protein are constraints, not variables to sacrifice.
2. **No shaming.** Copy says "prices changed, you adapt smartly". Avoid the words "boros", "irit", "hemat" in UI copy; prefer "cukup", "tukar pintar", "ruang napas".
3. **No logging required.** The app must be useful with zero manual entry after a ~2-minute onboarding. Manual entries (my market price, cooked-it ticks) are optional accuracy boosters.
4. **Numbers come from the engine.** Every rupiah figure shown is computed by code and labeled as such. AI only explains.
5. **Honest data provenance.** Every price shows its source badge: official / reference estimate / yours.
6. **Mobile-first PWA.** Built for a phone held in one hand at the market.

## Onboarding (≤ 5 questions)
Province (required), household adults/children (required), monthly food budget (required), favorite dishes picked from a visual gallery (required), income + installments (optional, ranges allowed). No bank connections.

## Out of scope for the hackathon
Real user data, bank/e-wallet integrations, live affiliate links, payments, nutrition or medical claims, investment advice.

## Demo success criteria
In under 3 minutes a judge sees: onboarding → "Sayur asam +38%, lodeh +4%" → cost-driver breakdown → swaps accepted → month plan back under budget → Breathing Room updated → Tunda Dulu "14 hours of work". All numbers traceable to engine output.
