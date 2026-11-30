from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user, get_owned_workspace
from app.db.session import get_db
from app.models.models import Conversation, Message, User
from app.schemas.schemas import ConversationCreate, ConversationOut, MessageOut

router = APIRouter(prefix="/conversations", tags=["Conversations"])


@router.get("", response_model=list[ConversationOut])
async def list_conversations(
    workspace_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_workspace(workspace_id, user, db)
    rows = (
        await db.execute(
            select(Conversation)
            .where(Conversation.workspace_id == workspace_id)
            .order_by(Conversation.updated_at.desc())
        )
    ).scalars().all()
    return [
        ConversationOut(
            id=c.id,
            workspace_id=c.workspace_id,
            title=c.title,
            tutor_mode=c.tutor_mode,
            knowledge_scope=c.knowledge_scope,
            created_at=c.created_at,
            updated_at=c.updated_at,
        )
        for c in rows
    ]


@router.post("", response_model=ConversationOut)
async def create_conversation(
    payload: ConversationCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_workspace(payload.workspace_id, user, db)
    conv = Conversation(
        workspace_id=payload.workspace_id,
        title=payload.title.strip() or "New Study Session",
        tutor_mode=payload.tutor_mode,
        knowledge_scope=payload.knowledge_scope,
    )
    db.add(conv)
    await db.commit()
    await db.refresh(conv)
    return ConversationOut(
        id=conv.id,
        workspace_id=conv.workspace_id,
        title=conv.title,
        tutor_mode=conv.tutor_mode,
        knowledge_scope=conv.knowledge_scope,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
    )


@router.get("/{conversation_id}/messages", response_model=list[MessageOut])
async def get_messages(
    conversation_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv = (
        await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    ).scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    await get_owned_workspace(conv.workspace_id, user, db)

    msgs = (
        await db.execute(
            select(Message)
            .where(Message.conversation_id == conversation_id)
            .order_by(Message.created_at.asc())
        )
    ).scalars().all()
    return [
        MessageOut(
            id=m.id,
            conversation_id=m.conversation_id,
            role=m.role,
            content=m.content,
            tutor_mode=m.tutor_mode,
            citations=m.citations or [],
            follow_ups=m.follow_ups or [],
            rag_trace=m.rag_trace or {},
            feedback=m.feedback,
            created_at=m.created_at,
        )
        for m in msgs
    ]


@router.delete("/{conversation_id}")
async def delete_conversation(
    conversation_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv = (
        await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    ).scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    await get_owned_workspace(conv.workspace_id, user, db)
    await db.delete(conv)
    await db.commit()
    return {"deleted": True, "id": conversation_id}
