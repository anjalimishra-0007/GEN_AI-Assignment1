from collections import defaultdict
from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user, get_owned_workspace
from app.db.session import get_db
from app.models.models import (
    ConceptNode,
    Conversation,
    Document,
    DocumentChunk,
    Message,
    QuizAttempt,
    StudyNote,
    User,
)

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("")
async def get_workspace_analytics(
    workspace_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_workspace(workspace_id, user, db)

    doc_count = (
        await db.execute(select(func.count(Document.id)).where(Document.workspace_id == workspace_id))
    ).scalar_one()
    chunk_count = (
        await db.execute(select(func.count(DocumentChunk.id)).where(DocumentChunk.workspace_id == workspace_id))
    ).scalar_one()
    conv_count = (
        await db.execute(select(func.count(Conversation.id)).where(Conversation.workspace_id == workspace_id))
    ).scalar_one()
    note_count = (
        await db.execute(select(func.count(StudyNote.id)).where(StudyNote.workspace_id == workspace_id))
    ).scalar_one()

    concepts = (
        await db.execute(select(ConceptNode).where(ConceptNode.workspace_id == workspace_id))
    ).scalars().all()
    attempts = (
        await db.execute(
            select(QuizAttempt)
            .where(QuizAttempt.workspace_id == workspace_id)
            .order_by(QuizAttempt.created_at.asc())
        )
    ).scalars().all()

    assistant_msgs = (
        await db.execute(
            select(Message)
            .join(Conversation, Conversation.id == Message.conversation_id)
            .where(Conversation.workspace_id == workspace_id, Message.role == "assistant")
        )
    ).scalars().all()

    by_topic: dict[str, list[float]] = defaultdict(list)
    for c in concepts:
        by_topic[c.category].append(c.mastery)

    topic_mastery = [
        {
            "topic": topic,
            "mastery_pct": round((sum(vals) / len(vals)) * 100, 1),
            "concept_count": len(vals),
        }
        for topic, vals in by_topic.items()
    ]

    overall_mastery = (
        round((sum(c.mastery for c in concepts) / len(concepts)) * 100, 1)
        if concepts
        else 0.0
    )

    latencies = [
        float(m.rag_trace.get("retrieval_latency_ms", 0))
        for m in assistant_msgs
        if isinstance(m.rag_trace, dict) and m.rag_trace.get("retrieval_latency_ms")
    ]
    avg_retrieval_ms = round(sum(latencies) / len(latencies), 2) if latencies else 0.0

    return {
        "overview": {
            "documents": doc_count,
            "chunks": chunk_count,
            "conversations": conv_count,
            "notes": note_count,
            "concepts": len(concepts),
            "overall_mastery_pct": overall_mastery,
            "quiz_attempts": len(attempts),
            "avg_retrieval_ms": avg_retrieval_ms,
        },
        "topic_mastery": topic_mastery,
        "quiz_trend": [
            {
                "label": f"Quiz #{i + 1}",
                "topic": a.topic,
                "score_pct": a.score_pct,
            }
            for i, a in enumerate(attempts[-12:])
        ],
    }
