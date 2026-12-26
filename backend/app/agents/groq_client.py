import json
import logging
from typing import Any

from groq import Groq

from app.config import settings
from app.security import check_groq_budget

logger = logging.getLogger("rescueloop.groq")


def _sanitize_error(exc: Exception) -> str:
    """Return a safe, key-free error description for logs."""
    msg = str(exc)
    if settings.GROQ_API_KEY and settings.GROQ_API_KEY in msg:
        msg = msg.replace(settings.GROQ_API_KEY, "[REDACTED]")
    return f"{type(exc).__name__}: {msg[:180]}"


SUPERVISOR_TOOLS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "assess_coordination_strategy",
            "description": (
                "Select coordination strategy and priority guidance for the RescueLoop AI pipeline "
                "based on meal count, expiry deadline, and any active disruption."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "strategy": {
                        "type": "string",
                        "enum": ["standard_dispatch", "urgent_replan", "halt_safety"],
                    },
                    "focus_note": {"type": "string"},
                },
                "required": ["strategy", "focus_note"],
            },
        },
    }
]


def run_supervisor_tool_call(context: dict[str, Any]) -> dict[str, Any]:
    """
    Invoke Groq with bounded timeout and structured tool calling.
    Returns execution metadata and falls back deterministically on any failure.
    """
    if not settings.GROQ_API_KEY:
        return {
            "llm_used": False,
            "model": None,
            "strategy": None,
            "summary": None,
            "error": "GROQ_API_KEY not configured",
        }

    if not check_groq_budget():
        return {
            "llm_used": False,
            "model": None,
            "strategy": None,
            "summary": None,
            "error": "Groq rate budget reached; deterministic fallback active",
        }

    models_to_try = [settings.GROQ_MODEL]
    if settings.GROQ_FALLBACK_MODEL and settings.GROQ_FALLBACK_MODEL != settings.GROQ_MODEL:
        models_to_try.append(settings.GROQ_FALLBACK_MODEL)

    try:
        client = Groq(
            api_key=settings.GROQ_API_KEY,
            timeout=settings.GROQ_TIMEOUT_SECONDS,
            max_retries=0,
        )
    except Exception as exc:
        err = _sanitize_error(exc)
        logger.warning("Groq client init failed: %s", err)
        return {"llm_used": False, "model": None, "strategy": None, "focus_note": None, "error": err}

    last_error = "Unknown Groq error"
    for model_name in models_to_try:
        try:
            response = client.chat.completions.create(
                model=model_name,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "You are the RescueLoop AI Supervisor Agent. "
                            "Call assess_coordination_strategy with the appropriate strategy. "
                            "Never claim food is safe without human verification, and never invent allocations."
                        ),
                    },
                    {"role": "user", "content": json.dumps(context)},
                ],
                tools=SUPERVISOR_TOOLS,
                tool_choice="auto",
                max_tokens=200,
                temperature=0.1,
            )
            msg = response.choices[0].message
            tool_calls = getattr(msg, "tool_calls", None) or []
            if tool_calls:
                args = json.loads(tool_calls[0].function.arguments)
                return {
                    "llm_used": True,
                    "model": model_name,
                    "strategy": args.get("strategy", "standard_dispatch"),
                    "focus_note": args.get("focus_note", ""),
                    "error": None,
                }
            last_error = f"Model {model_name} returned no tool call"
        except Exception as exc:
            last_error = _sanitize_error(exc)
            logger.warning("Groq supervisor tool-call failed on %s: %s", model_name, last_error)

    return {
        "llm_used": False,
        "model": None,
        "strategy": None,
        "focus_note": None,
        "error": last_error,
    }


def generate_plan_summary(payload: dict[str, Any], fallback_summary: str) -> dict[str, Any]:
    """Generate a concise 2-sentence plan summary via Groq, with sanitized fallback."""
    if not settings.GROQ_API_KEY:
        return {"summary": fallback_summary, "llm_used": False, "model": None, "error": "GROQ_API_KEY not configured"}

    if not check_groq_budget():
        return {"summary": fallback_summary, "llm_used": False, "model": None, "error": "Groq rate budget reached"}

    models_to_try = [settings.GROQ_MODEL]
    if settings.GROQ_FALLBACK_MODEL and settings.GROQ_FALLBACK_MODEL != settings.GROQ_MODEL:
        models_to_try.append(settings.GROQ_FALLBACK_MODEL)

    try:
        client = Groq(
            api_key=settings.GROQ_API_KEY,
            timeout=settings.GROQ_TIMEOUT_SECONDS,
            max_retries=0,
        )
    except Exception as exc:
        err = _sanitize_error(exc)
        logger.warning("Groq client init failed: %s", err)
        return {"summary": fallback_summary, "llm_used": False, "model": None, "error": err}

    last_error = "Unknown Groq error"
    for model_name in models_to_try:
        try:
            response = client.chat.completions.create(
                model=model_name,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "Summarize this computed food rescue plan in two concise sentences. "
                            "Never claim delivery or food safety certification. Only cite numbers present in the JSON."
                        ),
                    },
                    {"role": "user", "content": json.dumps(payload)},
                ],
                max_tokens=250,
                temperature=0.2,
            )
            content = (response.choices[0].message.content or "").strip()
            if content:
                return {"summary": content, "llm_used": True, "model": model_name, "error": None}
            last_error = f"Empty response from {model_name}"
        except Exception as exc:
            last_error = _sanitize_error(exc)
            logger.warning("Groq summary failed on %s: %s", model_name, last_error)

    return {"summary": fallback_summary, "llm_used": False, "model": None, "error": last_error}
