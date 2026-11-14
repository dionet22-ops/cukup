# Hackathon Log — Cukup (Kiroween 2026)

Proof of work created during the Kiroween 2026 submission period (30 Oct – 4 Dec 2026). Newest entries at the bottom.

## 2026-11-13
- Read Kiroween rules and judging criteria; chose category **Frankenstein** + Best Startup bonus.
- Validated the problem: Nov 2026 food price spikes (PIHPS: cabai rawit merah Rp103,500/kg, +7.4% d/d) and the "downgrade lifestyle" discussion on Threads/X.
- Defined product concept "Cukup" (micro-apps: Dapur, Radar Pasar, Dompet, Tunda Dulu) on one deterministic engine.
- Wrote Kiro steering (product, tech, structure, rules, money-engine) and the `cukup-engine` spec (requirements, design, tasks). No application code yet.

## 2026-11-14
- Verified Kiro hook and steering formats against kiro.dev docs; added command hooks `engine-guard` and `secret-sentry` (+ scripts in `scripts/hooks/`).
- Created private GitHub repo `cukup` (Apache-2.0). Added `docs/MILESTONES.md` with credit budget per milestone.
- Kiro reviewed the engine requirements (10 findings, saved in `docs/reviews/`); decisions applied by Kiro to requirements/design/tasks (Req 11–13 added, change log in design.md).
- Task 0 done: data sources checked (`docs/DATA_SOURCES.md`). Bapanas monthly datasets exist (latest Jul 2026) but are marked restricted; demo will use pinned public snapshots.
- Task 1 done (Kiro spec task execution): `backend/` scaffolded with uv (FastAPI, SQLModel, pytest, Hypothesis, ruff), `/health` endpoint + 2 unit tests passing. Engine Guard and Secret Sentry hooks fired during the task.
- Learned: Kiro's agent shell on Windows PowerShell 5 garbles chained commands; added a steering rule (one command per call, no `&&`).
- Task 2 done: `engine/money.py` (integer round-half-up, no floats) + unit tests + Hypothesis property P1 (up to 10,000 examples per property). Full suite green (31 tests).
- Added a reliable test runner for Windows (`python scripts/hooks/engine_guard.py` → `test_output.txt`) after Kiro's terminal echo kept hiding results; rule added to tech.md steering.
