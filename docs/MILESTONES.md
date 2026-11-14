# Milestones & Kiro credit budget (Kiroween 2026)

Budget: 4,000 hackathon credits (+50/month Free tier). Deadline: 4 Dec 2026 14:00 PT (5 Dec 05:00 WIB). Internal submit target: **3 Dec**.
Credits are fractional per request; real cost per task is unknown until measured. **Calibrate after Task 2** (read the Kiro usage dashboard) and re-plan.

| Milestone | Dates | Done when | Credit budget |
|---|---|---|---|
| M0 Foundation | 14–15 Nov | Repo + branch/PR flow, steering loaded, hooks fire, spec reviewed, credits requested | 150 |
| M1 Engine | 16–20 Nov | `cukup-engine` tasks 0–13 green, P1–P11 property tests pass, demo fixture via API | 900 |
| M2 Dapur end-to-end ✅ *submittable* | 21–24 Nov | PWA shell, onboarding, Dapur: cost cards, drivers, swaps, month plan within budget | 900 |
| M3 Radar + Dompet + Tunda | 25–28 Nov | Weekly movers, Breathing Room, 7-day wishlist with hours-of-work | 800 |
| M4 Polish | 29 Nov–1 Dec | LLM explainer + number guard (if provider chosen), i18n ID/EN, empty/error states, pilot numbers | 600 |
| M5 Submit | 2–3 Dec | Deploy (needs Dion's yes), video < 3 min, README, KIRO_USAGE.md, Devpost form, repo public (needs Dion's yes) | 200 |
| Reserve | — | Bugs, re-runs, surprises | 450 |

**Checkpoint 24 Nov:** if M2 is done and ≥ 1,800 credits remain → stretch: Rak Swap lite (≈150) and/or MCP price server (≈150), paid from reserve. If behind → cut LLM explainer (template stays) and Tunda.

## Credit-saving rules
- Default model **Auto** (1.0x). Routine edits/tests: **Qwen3 Coder Next** (0.05x) or **MiniMax M2.5** (0.25x). Use **Opus 5.5** (2.0x) only for the planner and hard bugs. Check which models your plan/region shows.
- One chat session per spec task; start fresh instead of letting context grow.
- Hooks are shell commands (0 credits). Only the Hackathon Logger uses an agent prompt.
- Ask Kiro for small diffs; don't regenerate whole files.
- Keep always-on steering short; it is sent with every request.
