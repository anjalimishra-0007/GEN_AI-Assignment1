from pathlib import Path
from typing import Optional
from qdrant_client import QdrantClient
from qdrant_client.http.models import Distance, VectorParams

from app.core.config import settings

_qdrant_client: Optional[QdrantClient] = None


def get_qdrant_client() -> QdrantClient:
    global _qdrant_client
    if _qdrant_client is not None:
        return _qdrant_client

    if settings.QDRANT_MODE == "memory":
        _qdrant_client = QdrantClient(":memory:")
    elif settings.QDRANT_MODE == "remote":
        _qdrant_client = QdrantClient(
            url=settings.QDRANT_URL,
            api_key=settings.QDRANT_API_KEY or None,
        )
    else:
        Path(settings.QDRANT_LOCAL_PATH).mkdir(parents=True, exist_ok=True)
        _qdrant_client = QdrantClient(path=settings.QDRANT_LOCAL_PATH)

    return _qdrant_client


def reset_qdrant_client_for_tests(client: Optional[QdrantClient] = None) -> None:
    global _qdrant_client
    _qdrant_client = client


def ensure_qdrant_collection(client: Optional[QdrantClient] = None) -> None:
    qc = client or get_qdrant_client()
    existing = [c.name for c in qc.get_collections().collections]
    if settings.QDRANT_COLLECTION not in existing:
        qc.create_collection(
            collection_name=settings.QDRANT_COLLECTION,
            vectors_config=VectorParams(
                size=settings.EMBEDDING_DIMENSION,
                distance=Distance.COSINE,
            ),
        )


async def init_qdrant() -> None:
    ensure_qdrant_collection()
