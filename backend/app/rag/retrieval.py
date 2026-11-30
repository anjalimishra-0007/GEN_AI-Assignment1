from dataclasses import dataclass
import re
import time
from typing import Any, List, Optional
from qdrant_client.http.models import FieldCondition, Filter, MatchAny, MatchValue, PointStruct
from rank_bm25 import BM25Okapi
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.qdrant import ensure_qdrant_collection, get_qdrant_client
from app.models.models import Document, DocumentChunk
from app.rag.embeddings import embed_texts


@dataclass
class RetrievedPassage:
    chunk_id: str
    document_id: str
    document_title: str
    section_title: str
    content: str
    semantic_score: float
    lexical_score: float
    combined_score: float
    token_count: int


def _tokenize_bm25(text: str) -> List[str]:
    return re.findall(r"[a-z0-9]{2,}", text.lower())


async def index_chunks_to_qdrant(
    chunks: List[DocumentChunk],
    document_title: str,
) -> None:
    if not chunks:
        return
    qc = get_qdrant_client()
    ensure_qdrant_collection(qc)
    vectors = await embed_texts(
        [f"{document_title} | {c.section_title}\n{c.content}" for c in chunks]
    )
    points = [
        PointStruct(
            id=chunk.id,
            vector=vec,
            payload={
                "chunk_id": chunk.id,
                "document_id": chunk.document_id,
                "workspace_id": chunk.workspace_id,
                "document_title": document_title,
                "section_title": chunk.section_title,
                "chunk_index": chunk.chunk_index,
                "token_count": chunk.token_count,
                "content": chunk.content,
            },
        )
        for chunk, vec in zip(chunks, vectors)
    ]
    qc.upsert(collection_name=settings.QDRANT_COLLECTION, points=points)


def delete_document_from_qdrant(document_id: str) -> None:
    qc = get_qdrant_client()
    ensure_qdrant_collection(qc)
    qc.delete(
        collection_name=settings.QDRANT_COLLECTION,
        points_selector=Filter(
            must=[FieldCondition(key="document_id", match=MatchValue(value=document_id))]
        ),
    )


async def hybrid_retrieve(
    db: AsyncSession,
    workspace_id: str,
    query: str,
    top_k: int = 5,
    document_ids: Optional[list[str]] = None,
) -> tuple[List[RetrievedPassage], dict[str, Any]]:
    t0 = time.perf_counter()

    # Load workspace chunks for BM25 lexical scoring + title lookup
    stmt = (
        select(DocumentChunk, Document.title)
        .join(Document, Document.id == DocumentChunk.document_id)
        .where(DocumentChunk.workspace_id == workspace_id)
    )
    if document_ids:
        stmt = stmt.where(DocumentChunk.document_id.in_(document_ids))
    rows = (await db.execute(stmt)).all()

    if not rows:
        return [], {
            "retrieval_latency_ms": round((time.perf_counter() - t0) * 1000, 2),
            "candidate_count": 0,
            "returned_count": 0,
            "hybrid_alpha": settings.HYBRID_ALPHA,
            "embedding_provider": settings.EMBEDDING_PROVIDER,
            "passages": [],
        }

    chunk_map: dict[str, tuple[DocumentChunk, str]] = {
        chunk.id: (chunk, doc_title) for chunk, doc_title in rows
    }

    # 1. Semantic search in Qdrant
    [query_vec] = await embed_texts([query])
    qc = get_qdrant_client()
    ensure_qdrant_collection(qc)

    must_conditions = [
        FieldCondition(key="workspace_id", match=MatchValue(value=workspace_id))
    ]
    if document_ids:
        must_conditions.append(
            FieldCondition(key="document_id", match=MatchAny(any=document_ids))
        )

    semantic_hits = qc.query_points(
        collection_name=settings.QDRANT_COLLECTION,
        query=query_vec,
        query_filter=Filter(must=must_conditions),
        limit=max(settings.RETRIEVAL_TOP_K, top_k * 2),
        with_payload=True,
    ).points

    semantic_scores: dict[str, float] = {}
    for hit in semantic_hits:
        cid = str(hit.id)
        semantic_scores[cid] = max(0.0, float(hit.score))

    # 2. BM25 lexical scoring over workspace chunks
    ordered_ids = list(chunk_map.keys())
    corpus_tokens = [
        _tokenize_bm25(f"{doc_title} {chunk.section_title} {chunk.content}")
        for chunk, doc_title in (chunk_map[cid] for cid in ordered_ids)
    ]
    query_tokens = _tokenize_bm25(query)
    bm25 = BM25Okapi(corpus_tokens)
    raw_bm25 = bm25.get_scores(query_tokens) if query_tokens else [0.0] * len(ordered_ids)
    max_bm25 = max(raw_bm25) if len(raw_bm25) > 0 and max(raw_bm25) > 0 else 1.0

    lexical_scores: dict[str, float] = {
        cid: float(raw_bm25[i]) / float(max_bm25)
        for i, cid in enumerate(ordered_ids)
    }

    # 3. Hybrid fusion + diversity deduplication
    alpha = settings.HYBRID_ALPHA
    scored: List[RetrievedPassage] = []
    for cid in ordered_ids:
        chunk, doc_title = chunk_map[cid]
        sem = semantic_scores.get(cid, 0.0)
        lex = lexical_scores.get(cid, 0.0)
        combined = alpha * sem + (1.0 - alpha) * lex
        scored.append(
            RetrievedPassage(
                chunk_id=cid,
                document_id=chunk.document_id,
                document_title=doc_title,
                section_title=chunk.section_title,
                content=chunk.content,
                semantic_score=round(sem, 4),
                lexical_score=round(lex, 4),
                combined_score=round(combined, 4),
                token_count=chunk.token_count,
            )
        )

    scored.sort(key=lambda p: p.combined_score, reverse=True)
    selected = scored[:top_k]
    latency_ms = round((time.perf_counter() - t0) * 1000, 2)

    trace = {
        "retrieval_latency_ms": latency_ms,
        "candidate_count": len(ordered_ids),
        "returned_count": len(selected),
        "hybrid_alpha": alpha,
        "embedding_provider": settings.EMBEDDING_PROVIDER,
        "passages": [
            {
                "citation": i + 1,
                "document_title": p.document_title,
                "section_title": p.section_title,
                "semantic_score": p.semantic_score,
                "lexical_score": p.lexical_score,
                "combined_score": p.combined_score,
                "token_count": p.token_count,
            }
            for i, p in enumerate(selected)
        ],
    }
    return selected, trace
