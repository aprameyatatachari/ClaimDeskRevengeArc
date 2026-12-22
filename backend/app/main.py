"""ClaimDesk API: one backend for the customer app, the ops app and the judges' script."""

from __future__ import annotations

import asyncio
import contextlib
import logging
import sqlite3
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config.settings import Settings, get_settings
from app.features.admin.routes import router as admin_router
from app.features.admin.seed import load_seed
from app.features.admin_console.routes import router as admin_console_router
from app.features.agents import router as agents_router
from app.features.analytics.routes import router as analytics_router
from app.features.auth.routes import router as staff_router
from app.features.auth.seed import create_bootstrap_admin, load_demo_users
from app.features.claim_pdf import router as claim_pdf_router
from app.features.claims.routes_contract import router as contract_router
from app.features.claims.routes_customer import router as customer_router
from app.features.claims.routes_ops import router as ops_router
from app.features.customer_session.routes import router as customer_session_router
from app.features.quote_scan import router as quote_scan_router
from app.features.reference.routes import router as reference_router
from app.features.sla.routes import router as sla_router
from app.features.sla.scheduler import run_sla_forever
from app.shared.database import connect, create_schema, is_empty, transaction
from app.shared.errors import register_error_handlers

logger = logging.getLogger("claimdesk")


def initialise_database(settings: Settings) -> None:
    """Create the schema, and seed only when the database is new (Part D6.1)."""
    connection = connect(settings.database_path)
    try:
        create_schema(connection)
        if is_empty(connection):
            with transaction(connection):
                count = load_seed(connection, settings.data_dir)
            logger.info("Seeded a new database with %d claims", count)
        _create_first_accounts(connection, settings)
    finally:
        connection.close()


def _create_first_accounts(connection: sqlite3.Connection, settings: Settings) -> None:
    """Missing demo accounts in demo mode; otherwise the admin named in the environment."""
    with transaction(connection):
        if settings.demo_mode:
            created = load_demo_users(connection, settings.data_dir)
            if created:
                logger.info("Created %d demo accounts", created)
        elif create_bootstrap_admin(connection, settings):
            logger.info("Created the administrator named in CLAIMDESK_ADMIN_EMAIL")


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build the API. Tests pass their own settings; production reads the environment."""
    active = settings or get_settings()

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        initialise_database(active)
        job = None
        if active.sla_interval_seconds > 0:
            job = asyncio.create_task(run_sla_forever(active))
        yield
        if job is not None:
            job.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await job

    app = FastAPI(
        title="ClaimDesk API",
        version="1.0.0",
        description="Motor own-damage claims: filing, tracking, triage, SLA and ops analytics.",
        lifespan=lifespan,
    )
    app.dependency_overrides[get_settings] = lambda: active
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(active.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_error_handlers(app)
    for router in (
        contract_router,
        admin_router,
        sla_router,
        reference_router,
        customer_router,
        claim_pdf_router,
        ops_router,
        analytics_router,
        agents_router,
        quote_scan_router,
        staff_router,
        customer_session_router,
        admin_console_router,
    ):
        app.include_router(router)

    @app.get("/api/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


logging.basicConfig(level=logging.INFO)
app = create_app()
