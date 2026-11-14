---
inclusion: always
---

# Hard rules (always apply, never override)

1. **Money math in code only.** Integer rupiah, computed by `backend/app/engine/`, always covered by tests (unit + property-based). The LLM never calculates, estimates, or invents numbers; it only reads engine output.
2. **Sandbox only.** If any payment or Neraca/PayPal integration is ever touched, use sandbox credentials only. No real customer data; seed data is fictional.
3. **No secrets in git.** Only `.env.example` with placeholder values. Never write real keys, tokens, or passwords into any file. Never print secrets in logs or chat.
4. **Never push to `main`.** Work on a feature branch (`feat/...`, `fix/...`, `chore/...`) and open a PR. The owner (Dion) merges.
5. **No deploys, paid resources, or repo visibility changes** without an explicit "yes" from Dion in the chat for that specific action.
6. **Credentials are typed by Dion.** Never ask Dion to paste passwords or API keys into the chat; ask him to put them in his local `.env`.
7. **Original assets only.** Images/icons are original or generated. Never copy code or assets from Dion's other repositories (including Neraca+). This is a new project created during the Kiroween 2026 submission period.
8. **Log progress.** After each meaningful change, append a dated entry to `docs/HACKATHON_LOG.md` (YYYY-MM-DD, what was built, which spec/task).
9. **Spec first.** No new feature code without a spec in `.kiro/specs/<feature>/` and a task that references it.
10. **No health or financial advice claims.** The app shows computed prices and plans; it does not give medical, nutrition, or investment advice.

# Working agreements for the agent
- Before editing, state which spec task you are executing.
- Keep changes small: one task per commit when practical.
- If a requirement is ambiguous or data is missing, stop and ask; do not guess numbers or data sources.
- When a property test fails, show the minimal falsifying example Hypothesis found before fixing.
