from fastapi import APIRouter
from app.core.config import settings
from app.db.qdrant import get_qdrant_client

router = APIRouter(tags=["Health"])


@router.get("/health")
async def health_check():
    qdrant_ok = False
    vector_count = 0
    try:
        qc = get_qdrant_client()
        cols = [c.name for c in qc.get_collections().collections]
        qdrant_ok = True
        if settings.QDRANT_COLLECTION in cols:
            info = qc.get_collection(settings.QDRANT_COLLECTION)
            vector_count = info.points_count or 0
    except Exception:
        qdrant_ok = False

    has_llm_key = bool(
        (settings.LLM_PROVIDER == "gemini" and settings.GEMINI_API_KEY)
        or (settings.LLM_PROVIDER == "openai" and settings.OPENAI_API_KEY)
        or settings.LLM_PROVIDER == "ollama"
    )

    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "qdrant_mode": settings.QDRANT_MODE,
        "qdrant_ready": qdrant_ok,
        "indexed_vectors": vector_count,
        "llm_provider": settings.LLM_PROVIDER,
        "llm_model": settings.LLM_MODEL,
        "llm_configured": has_llm_key,
        "embedding_provider": settings.EMBEDDING_PROVIDER,
    }
