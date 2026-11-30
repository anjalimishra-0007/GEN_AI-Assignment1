from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import (
    analytics,
    auth,
    chat,
    concepts,
    conversations,
    documents,
    health,
    notes,
    practice,
    settings as settings_router,
    workspaces,
)
from app.core.config import settings
from app.db.qdrant import init_qdrant
from app.db.session import init_db


@asynccontextmanager
async def lifespan(_: FastAPI):
    await init_db()
    await init_qdrant()
    yield


def create_app() -> FastAPI:
    app = FastAPI(
        title="LUMINA Study Studio API",
        description="Hybrid RAG Study Workspace & Adaptive AI Tutor",
        version="1.0.0",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    prefix = "/api/v1"
    app.include_router(health.router, prefix=prefix)
    app.include_router(auth.router, prefix=prefix)
    app.include_router(workspaces.router, prefix=prefix)
    app.include_router(documents.router, prefix=prefix)
    app.include_router(conversations.router, prefix=prefix)
    app.include_router(chat.router, prefix=prefix)
    app.include_router(practice.router, prefix=prefix)
    app.include_router(concepts.router, prefix=prefix)
    app.include_router(notes.router, prefix=prefix)
    app.include_router(analytics.router, prefix=prefix)
    app.include_router(settings_router.router, prefix=prefix)

    return app


app = create_app()
