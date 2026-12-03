"""llm.py — LLM explainer interface (stub). No vendor SDK, no network.

The provider is not decided yet. A concrete provider supplies an `LLMClient` (anything with
`complete(prompt) -> str`). Until one is wired, `LLMExplainer` raises `LLMUnavailable` and the
service falls back to the template. The LLM only sees engine facts and returns prose; every
reply passes the number guard before it is shown.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Protocol

PROMPT_VERSION = "explain_v1"
_PROMPT_PATH = Path(__file__).parent / "prompts" / f"{PROMPT_VERSION}.txt"


class LLMUnavailable(Exception):
    """Raised when no LLM client is configured or the client fails."""


class LLMClient(Protocol):
    """Minimal text-completion client a concrete provider must implement."""

    def complete(self, prompt: str) -> str:  # pragma: no cover - interface
        ...


class LLMExplainer:
    """Explainer backed by an injected LLM client. Provider label: "llm"."""

    provider = "llm"

    def __init__(self, client: LLMClient | None = None) -> None:
        self._client = client

    def build_prompt(self, kind: str, facts: dict[str, Any], lang: str) -> str:
        """Fill the versioned prompt with canonical facts JSON (no PII, no computed values)."""
        template = _PROMPT_PATH.read_text(encoding="utf-8")
        facts_json = json.dumps(facts, sort_keys=True, separators=(",", ":"), ensure_ascii=True)
        return (
            template.replace("{kind}", kind).replace("{lang}", lang).replace("{facts}", facts_json)
        )

    def explain(self, kind: str, facts: dict[str, Any], lang: str = "id") -> str:
        """Ask the LLM for an explanation.

        Raises:
            LLMUnavailable: No client configured, or the client raised.
        """
        if self._client is None:
            raise LLMUnavailable("no LLM provider configured")
        prompt = self.build_prompt(kind, facts, lang)
        try:
            return self._client.complete(prompt)
        except Exception as exc:  # provider failures must never break the API
            raise LLMUnavailable(f"LLM client failed: {type(exc).__name__}") from exc
