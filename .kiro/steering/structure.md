---
inclusion: always
---

# Structure

```
cukup/
├── .kiro/
│   ├── steering/          product, tech, structure, rules, money-engine (fileMatch)
│   ├── specs/             one folder per feature: cukup-engine, dapur, radar, dompet, tunda
│   └── hooks/             agent hooks (created in Kiro UI, committed)
├── backend/
│   ├── app/
│   │   ├── engine/        PURE domain logic: money.py, units.py, prices.py, costing.py,
│   │   │                  swaps.py, planner.py, budget.py  (no I/O, no FastAPI imports)
│   │   ├── explain/       explainer providers, number guard, prompts/
│   │   ├── api/           FastAPI routers (thin: validate → call engine → serialize)
│   │   ├── db/            SQLModel tables, repositories, seed loader
│   │   └── main.py
│   └── tests/
│       ├── unit/
│       └── property/      Hypothesis tests, one file per engine module
├── frontend/
│   └── src/
│       ├── microapps/     dapur/, radar/, dompet/, tunda/  (each self-contained)
│       ├── components/    shared UI (MoneyText, SourceBadge, EngineLabel, ...)
│       ├── lib/api.ts     typed API client
│       └── i18n/          id.json, en.json
├── data/
│   ├── seed/              commodities.json, recipes.json, swap_rules.json, demo_household.json
│   └── prices/            <province>/<YYYY-MM>.json snapshots
├── scripts/               import_prices.py, make_demo_data.py
├── docs/
│   ├── HACKATHON_LOG.md   dated progress log (proof of in-period work)
│   └── KIRO_USAGE.md      write-up material: specs, hooks, steering, PBT, MCP, lessons
├── README.md
├── LICENSE
├── .env.example
└── .gitignore
```

## Rules of placement
- Money math lives only in `backend/app/engine/`. Routers, explainers and the frontend never compute money; the frontend only formats integers it receives.
- Each micro-app owns its folder in `frontend/src/microapps/` and talks to the backend only via `lib/api.ts`.
- New feature → new spec folder in `.kiro/specs/<feature>/` before code.
- Seed data is fictional household data plus public price data. No real customer data anywhere.
