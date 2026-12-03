# Cukup — execution control, 29 November 2026

## Authorization and target

Dion authorized continuing implementation through Kiro on the laptop, with quality, usability, useful functionality, and submission readiness by 3 December 2026. Do not promise market traction without user testing. Existing no-public-deploy/no-merge restrictions remain until separately authorized.

## Credit guard

Last observed Kiro account dashboard: bonus kiroween2026, 1031.37 used / 4000 total; 2968.63 remaining. Free plan credits: 50 used / 50 covered. This is the last observed snapshot, not a live balance.

Conservative stop threshold: bonus usage reaches 3200 / 4000 (80% of original bonus), leaving 800 credits. This is stricter than spending 80% of the remaining balance. Recheck before starting a batch and after each checkpoint. No top-up or plan upgrade. Stop earlier if balance cannot be verified or the next batch would risk crossing the threshold. Never launch all remaining tasks unattended.

At the threshold, preserve work and report outcomes; use local implementation/testing through Gep or resume with Claude when available. Do not consume the reserve without Dion's decision.

## Batches and quality gates

1. Baseline: TypeScript error in modules.property.test.ts, then existing schedule/API/property tests (task 2.4).
2. Dapur: schedule store, calendar, budget vs actual, editable draft, cost preview, save/discard, existing price analysis retained.
3. Ingredients and Daftar: quantities/units, portion basis, stock confirmation, saved-schedule aggregation and checklist. No draft leakage, no implicit purchase transactions.
4. Tunda optional safe link, cooling/evaluation flow; Belanja closed on every entry route.
5. Barangku/Jual simulation only if core flow is stable, clearly device-only. Keep Stok Rumah/Tagihan as honest coming-soon features.
6. Visual review: cream/green/sage style, mobile and desktop, meaningful states and back navigation, no fake prices/listings. Validate completed flows in Chrome and run relevant tests/builds.
7. Submission preparation: working demo, clear product story, evidence of Kiro usage, video/write-up checklist. Actual publishing/submission needs its applicable authorization.

Target a functional release candidate by 1 December, leaving 2 December for fixes and submission assets. Initial effort estimate: 6–10 active hours for core implementation, 2–4 for validation/demo/submission preparation; not a guaranteed completion time.

## Session state

- Native Computer Use connection failed before any new task was sent to Kiro. A recovery through the available desktop runtime also failed. User asked to reconnect Computer Use and keep Kiro open/unlocked.
- Repository access still works. Gep is handling the narrow baseline fix/test while waiting; no Kiro task has been launched and no new Kiro credits have intentionally been consumed.
- Task 1.3/1.8: added an explicit error when the regex route capture is undefined. This fixes TypeScript narrowing without silently skipping a malformed match or weakening registry assertions.
- Tests are recorded below when complete. Do not treat pending commands as passes.

## Resume prompt for Kiro (send only after connection and balance verification)

Continue superapp-v1 from the existing working tree. Read docs/handoff/2026-11-28_GEP_TO_CLAUDE.md and this execution-control file. Do not recreate completed work. Check current source and task states. First verify the baseline fix and existing task 2.4 tests, then implement tasks 2.5–2.8 as one bounded batch. Preserve all prior local changes. Keep money math in the existing engine, draft separate from saved schedule, and demo separate from personal data. Explain the household-multiplier meaning of portions honestly. No invented estimates, no production deploy, no git mutations, no paid changes, no unrelated refactors. Run relevant checks and update HACKATHON_LOG/task statuses based on evidence. Stop after this batch with a concise report so credit usage and UX can be reviewed before continuing.


## Verified checkpoint

TypeScript check passed (exit 0). Registry tests passed (5/5). Computer Use retry after Dion reopened Kiro still failed; a runtime reset did not restore it. No Kiro task was started. Targeted backend tests have no completed result yet.
