from collections import deque
import hmac
import re
import threading
import time
from fastapi import HTTPException, Request

from app.config import settings

_SESSION_RE = re.compile(r"^[a-zA-Z0-9_-]{8,64}$")


def sanitize_session_id(raw: str | None) -> str | None:
    """Validate X-Session-ID header to prevent path traversal or oversized keys."""
    if not raw:
        return None
    cleaned = raw.strip()
    if _SESSION_RE.match(cleaned):
        return cleaned
    return None


class SlidingWindowLimiter:
    """Thread-safe in-memory sliding window rate limiter (60-second window)."""

    def __init__(self) -> None:
        self._buckets: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def allow(self, key: str, limit: int, window_seconds: float = 60.0) -> bool:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._buckets.setdefault(key, deque())
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                return False
            bucket.append(now)
            return True


_limiter = SlidingWindowLimiter()


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def check_ai_rate_limit(request: Request) -> None:
    """Enforce per-IP rate limit on AI planning/replanning endpoints."""
    if not settings.RATE_LIMIT_ENABLED:
        return
    ip = _client_ip(request)
    if not _limiter.allow(f"ai:{ip}", settings.RATE_LIMIT_AI_PER_MINUTE):
        raise HTTPException(
            status_code=429,
            detail="Rate limit exceeded for AI rescue planning. Please wait a minute and retry.",
        )


def check_write_rate_limit(request: Request) -> None:
    """Enforce per-IP rate limit on state-mutating endpoints."""
    if not settings.RATE_LIMIT_ENABLED:
        return
    ip = _client_ip(request)
    if not _limiter.allow(f"write:{ip}", settings.RATE_LIMIT_WRITE_PER_MINUTE):
        raise HTTPException(
            status_code=429,
            detail="Too many write requests. Please wait a moment and retry.",
        )


def check_groq_budget() -> bool:
    """Global per-minute circuit breaker to prevent uncontrolled Groq API consumption."""
    if not settings.RATE_LIMIT_ENABLED:
        return True
    return _limiter.allow("global:groq", settings.GROQ_MAX_CALLS_PER_MINUTE)


def verify_write_access(request: Request) -> None:
    """
    Prevent unauthorized modification of the shared operational workspace.
    Public demo users with a valid X-Session-ID operate on an isolated session DB.
    Requests without X-Session-ID are blocked when ALLOW_SHARED_WRITES is false,
    unless a valid X-Admin-Key is supplied.
    """
    session_id = sanitize_session_id(request.headers.get("x-session-id"))
    if session_id is not None:
        return
    if settings.ALLOW_SHARED_WRITES:
        return
    admin_key = request.headers.get("x-admin-key", "")
    if settings.ADMIN_API_KEY and hmac.compare_digest(admin_key, settings.ADMIN_API_KEY):
        return
    raise HTTPException(
        status_code=403,
        detail="X-Session-ID header required for isolated demo writes.",
    )
