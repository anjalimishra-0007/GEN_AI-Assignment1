from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user, get_owned_workspace
from app.db.session import get_db
from app.models.models import Conversation, Document, User, Workspace
from app.schemas.schemas import WorkspaceCreate, WorkspaceOut

router = APIRouter(prefix="/workspaces", tags=["Workspaces"])


@router.get("", response_model=list[WorkspaceOut])
async def list_workspaces(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(Workspace)
            .where(Workspace.user_id == user.id)
            .order_by(Workspace.created_at.asc())
        )
    ).scalars().all()

    out: list[WorkspaceOut] = []
    for ws in rows:
        doc_count = (
            await db.execute(select(func.count(Document.id)).where(Document.workspace_id == ws.id))
        ).scalar_one()
        conv_count = (
            await db.execute(select(func.count(Conversation.id)).where(Conversation.workspace_id == ws.id))
        ).scalar_one()
        out.append(
            WorkspaceOut(
                id=ws.id,
                name=ws.name,
                subject=ws.subject,
                description=ws.description,
                document_count=doc_count,
                conversation_count=conv_count,
                created_at=ws.created_at,
            )
        )
    return out


@router.post("", response_model=WorkspaceOut)
async def create_workspace(
    payload: WorkspaceCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ws = Workspace(
        user_id=user.id,
        name=payload.name.strip(),
        subject=payload.subject.strip(),
        description=payload.description.strip(),
    )
    db.add(ws)
    await db.commit()
    await db.refresh(ws)
    return WorkspaceOut(
        id=ws.id,
        name=ws.name,
        subject=ws.subject,
        description=ws.description,
        document_count=0,
        conversation_count=0,
        created_at=ws.created_at,
    )


@router.delete("/{workspace_id}")
async def delete_workspace(
    workspace_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ws = await get_owned_workspace(workspace_id, user, db)
    await db.delete(ws)
    await db.commit()
    return {"deleted": True, "id": workspace_id}
