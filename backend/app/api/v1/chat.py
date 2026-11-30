import json
import time
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user, get_owned_workspace
from app.db.session import AsyncSessionLocal, get_db
from app.models.models import Conversation, Message, User
from app.rag.generation import (
    generate_follow_up_questions,
    stream_tutor_answer,
    validate_citations,
)
from app.rag.retrieval import hybrid_retrieve
from app.schemas.schemas import ChatStreamRequest

router = APIRouter(prefix="/chat", tags=["Tutor Chat"])


class FeedbackPayload(BaseModel):
    feedback: str


@router.post("/stream")
async def stream_chat(
    payload: ChatStreamRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_workspace(payload.workspace_id, user, db)

    if payload.conversation_id:
        conv = (
            await db.execute(
                select(Conversation).where(
                    Conversation.id == payload.conversation_id,
                    Conversation.workspace_id == payload.workspace_id,
                )
            )
        ).scalar_one_or_none()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found")
        conv.tutor_mode = payload.tutor_mode
        conv.knowledge_scope = payload.knowledge_scope
    else:
        title = payload.message.strip().split("\n")[0][:56]
        conv = Conversation(
            workspace_id=payload.workspace_id,
            title=title or "Study Session",
            tutor_mode=payload.tutor_mode,
            knowledge_scope=payload.knowledge_scope,
        )
        db.add(conv)
        await db.flush()

    history_rows = (
        await db.execute(
            select(Message)
            .where(Message.conversation_id == conv.id)
            .order_by(Message.created_at.asc())
        )
    ).scalars().all()
    history = [{"role": m.role, "content": m.content} for m in history_rows[-10:]]

    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        content=payload.message.strip(),
        tutor_mode=payload.tutor_mode,
    )
    db.add(user_msg)
    await db.commit()
    await db.refresh(conv)

    passages, trace = await hybrid_retrieve(
        db=db,
        workspace_id=payload.workspace_id,
        query=payload.message,
        top_k=payload.top_k,
        document_ids=payload.document_ids,
    )

    citations = [
        {
            "index": idx + 1,
            "chunk_id": p.chunk_id,
            "document_id": p.document_id,
            "document_title": p.document_title,
            "section_title": p.section_title,
            "excerpt": p.content[:240],
            "semantic_score": p.semantic_score,
            "lexical_score": p.lexical_score,
            "score": p.combined_score,
        }
        for idx, p in enumerate(passages)
    ]

    conv_id = conv.id
    tutor_mode = payload.tutor_mode
    knowledge_scope = payload.knowledge_scope
    user_query = payload.message.strip()

    async def event_generator():
        t_gen_start = time.perf_counter()
        yield (
            "data: "
            + json.dumps(
                {
                    "type": "meta",
                    "conversation_id": conv_id,
                    "citations": citations,
                    "rag_trace": trace,
                }
            )
            + "\n\n"
        )

        chunks_text: list[str] = []
        try:
            async for delta in stream_tutor_answer(
                query=user_query,
                history=history,
                passages=passages,
                tutor_mode=tutor_mode,
                knowledge_scope=knowledge_scope,
            ):
                chunks_text.append(delta)
                yield f"data: {json.dumps({'type': 'token', 'delta': delta})}\n\n"

            raw_answer = "".join(chunks_text)
            cleaned_answer, removed_cites = validate_citations(raw_answer, len(citations))
            follow_ups = generate_follow_up_questions(user_query, passages, tutor_mode)
            gen_ms = round((time.perf_counter() - t_gen_start) * 1000, 2)
            full_trace = {
                **trace,
                "generation_latency_ms": gen_ms,
                "invalid_citations_removed": removed_cites,
            }

            async with AsyncSessionLocal() as save_db:
                assistant_msg = Message(
                    conversation_id=conv_id,
                    role="assistant",
                    content=cleaned_answer,
                    tutor_mode=tutor_mode,
                    citations=citations,
                    follow_ups=follow_ups,
                    rag_trace=full_trace,
                )
                save_db.add(assistant_msg)
                await save_db.commit()
                await save_db.refresh(assistant_msg)
                msg_id = assistant_msg.id

            yield (
                "data: "
                + json.dumps(
                    {
                        "type": "done",
                        "message_id": msg_id,
                        "conversation_id": conv_id,
                        "content": cleaned_answer,
                        "citations": citations,
                        "follow_ups": follow_ups,
                        "rag_trace": full_trace,
                    }
                )
                + "\n\n"
            )
        except Exception as exc:
            yield f"data: {json.dumps({'type': 'error', 'error': str(exc)})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/messages/{message_id}/feedback")
async def submit_feedback(
    message_id: str,
    payload: FeedbackPayload,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    msg = (await db.execute(select(Message).where(Message.id == message_id))).scalar_one_or_none()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")
    conv = (await db.execute(select(Conversation).where(Conversation.id == msg.conversation_id))).scalar_one()
    await get_owned_workspace(conv.workspace_id, user, db)
    msg.feedback = payload.feedback
    await db.commit()
    return {"id": msg.id, "feedback": msg.feedback}
