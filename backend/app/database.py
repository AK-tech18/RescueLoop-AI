from collections import OrderedDict
import os
import threading
from fastapi import Request
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.config import settings
from app.security import sanitize_session_id

connect_args = {"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(settings.DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

_SESSION_LOCK = threading.Lock()
_SESSION_MAKERS: OrderedDict[str, sessionmaker] = OrderedDict()
_MAX_CACHED_SESSIONS = 50


def _get_session_maker(session_id: str) -> sessionmaker:
    """Return a cached sessionmaker for an isolated per-session SQLite database."""
    with _SESSION_LOCK:
        if session_id in _SESSION_MAKERS:
            _SESSION_MAKERS.move_to_end(session_id)
            return _SESSION_MAKERS[session_id]

        os.makedirs(settings.SESSION_DB_DIR, exist_ok=True)
        db_path = os.path.abspath(os.path.join(settings.SESSION_DB_DIR, f"{session_id}.db"))
        sess_engine = create_engine(
            f"sqlite:///{db_path}",
            connect_args={"check_same_thread": False},
        )
        Base.metadata.create_all(bind=sess_engine)
        maker = sessionmaker(autocommit=False, autoflush=False, bind=sess_engine)
        _SESSION_MAKERS[session_id] = maker

        while len(_SESSION_MAKERS) > _MAX_CACHED_SESSIONS:
            _, evicted_maker = _SESSION_MAKERS.popitem(last=False)
            evicted_bind = evicted_maker.kw.get("bind")
            if evicted_bind is not None:
                evicted_bind.dispose()

        return maker


def get_db(request: Request = None):  # type: ignore[assignment]
    """Yield a SQLAlchemy session (isolated per X-Session-ID when provided) and close cleanly."""
    session_id = sanitize_session_id(request.headers.get("x-session-id")) if request else None
    maker = _get_session_maker(session_id) if session_id else SessionLocal
    db = maker()
    try:
        yield db
    finally:
        db.close()
