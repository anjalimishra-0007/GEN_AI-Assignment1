from fastapi import APIRouter, Depends
from app.api.v1.deps import get_current_user
from app.core.config import settings
from app.models.models import User

router = APIRouter(prefix="/settings", tags=["Settings"])


@router.get("")
async def get_settings_info(user: User = Depends(get_current_user)):
    return {
        "user": {"id": user.id, "email": user.email, "name": user.name},
        "rag": {
            "llm_provider": settings.LLM_PROVIDER,
            "llm_model": settings.LLM_MODEL,
            "llm_key_configured": bool(
                (settings.LLM_PROVIDER == "gemini" and settings.GEMINI_API_KEY)
                or (settings.LLM_PROVIDER == "openai" and settings.OPENAI_API_KEY)
                or settings.LLM_PROVIDER == "ollama"
            ),
            "embedding_provider": settings.EMBEDDING_PROVIDER,
            "embedding_model": settings.EMBEDDING_MODEL,
            "embedding_dimension": settings.EMBEDDING_DIMENSION,
            "qdrant_mode": settings.QDRANT_MODE,
            "chunk_size_tokens": settings.CHUNK_SIZE_TOKENS,
            "chunk_overlap_tokens": settings.CHUNK_OVERLAP_TOKENS,
            "hybrid_alpha": settings.HYBRID_ALPHA,
            "default_top_k": settings.FINAL_TOP_K,
        },
    }
