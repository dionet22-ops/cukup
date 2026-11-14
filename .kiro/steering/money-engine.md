---
inclusion: fileMatch
fileMatchPattern: "backend/app/engine/**"
---

# Engine-specific guidance (loaded only when editing engine files)

- No imports from `fastapi`, `sqlmodel`, `httpx`, or any I/O library inside `engine/`.
- No `float` anywhere in this package. If you need a ratio, use permille `int`.
- All public functions are pure and deterministic: same inputs → identical outputs (including ordering). Break ties by stable ids.
- Use `div_round_half_up` from `engine/money.py` for every division. Never use `round()`, `/`, or `math.ceil` on money.
- Every public function gets: a docstring stating units of each argument, at least one unit test, and at least one Hypothesis property in `tests/property/`.
- Return dataclasses (frozen) rather than dicts; serialization happens in `api/`.
- Totals must reconcile: a total equals the sum of its displayed lines, exactly.
