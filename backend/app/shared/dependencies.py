"""Request-scoped dependencies shared by every feature."""

from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends

from app.config.settings import Settings, get_settings
from app.shared.database import connect
from app.shared.errors import ForbiddenError


def get_connection(
    settings: Annotated[Settings, Depends(get_settings)],
) -> Iterator[sqlite3.Connection]:
    """One SQLite connection per request, closed afterwards."""
    connection = connect(settings.database_path)
    try:
        yield connection
    finally:
        connection.close()


def require_demo_mode(settings: Annotated[Settings, Depends(get_settings)]) -> None:
    """Reset and on-demand SLA runs exist only in demo mode (Part D6.2)."""
    if not settings.demo_mode:
        raise ForbiddenError("This action is only available in demo mode.")


Connection = Annotated[sqlite3.Connection, Depends(get_connection)]
AppSettings = Annotated[Settings, Depends(get_settings)]
