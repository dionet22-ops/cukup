"""service.py — Provider selection, number guard, template fallback (Req 8.2, 8.4, 8.5)."""

from __future__ import annotations

import logging
import os
from dataclasses import dataclass
from typing import Any

from app.explain.guard import check
from app.explain.llm import LLMExplainer, LLMUnavailable
from app.explain.template import TemplateExplainer

logger = logging.getLogger("cukup.explain")

PROVIDER_ENV = "EXPLAINER_PROVIDER"


@dataclass(frozen=True)
class Explanation:
    """Explanation text with its provider label.

    Attributes:
        text:     Text to show.
        provider: "template" or "llm".
    """

    text: str
    provider: str


def configured_provider() -> str:
    """Return the provider requested by EXPLAINER_PROVIDER ("template" by default)."""
    value = os.environ.get(PROVIDER_ENV, "template").strip().lower()
    return value if value in ("template", "llm") else "template"


def explain(
    kind: str,
    facts: dict[str, Any],
    lang: str = "id",
    llm: LLMExplainer | None = None,
    provider: str | None = None,
) -> Explanation:
    """Explain engine facts, guarded.

    Args:
        kind:     One of template.KINDS.
        facts:    Engine output as plain data.
        lang:     "id" or "en".
        llm:      LLM explainer to use when provider == "llm" (default: unconfigured stub).
        provider: Override for EXPLAINER_PROVIDER ("template" or "llm").

    Returns:
        Explanation. With provider "llm" the LLM text is returned only if the number guard
        accepts it; on any failure or rejection the template text is returned instead.

    Raises:
        EngineValidationError: Unknown kind/lang or facts missing fields (from the template).
    """
    template = TemplateExplainer()
    fallback = template.explain(kind, facts, lang)  # validates kind, lang and facts

    chosen = provider if provider is not None else configured_provider()
    if chosen != "llm":
        return Explanation(text=fallback, provider="template")

    explainer = llm if llm is not None else LLMExplainer()
    try:
        text = explainer.explain(kind, facts, lang)
    except LLMUnavailable as exc:
        logger.info("explainer fallback to template: %s", exc)
        return Explanation(text=fallback, provider="template")

    verdict = check(text, facts)
    if not verdict.ok:
        logger.info("explainer fallback to template: guard rejected (%s)", verdict.reason)
        return Explanation(text=fallback, provider="template")
    return Explanation(text=text, provider="llm")
