from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user, get_owned_workspace
from app.db.session import get_db
from app.models.models import ConceptNode, User
from app.schemas.schemas import ConceptOut

router = APIRouter(prefix="/concepts", tags=["Concepts"])


class MasteryUpdate(BaseModel):
    mastery: float


@router.get("", response_model=list[ConceptOut])
async def list_concepts(
    workspace_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_workspace(workspace_id, user, db)
    nodes = (
        await db.execute(
            select(ConceptNode)
            .where(ConceptNode.workspace_id == workspace_id)
            .order_by(ConceptNode.category.asc(), ConceptNode.name.asc())
        )
    ).scalars().all()
    return [
        ConceptOut(
            id=n.id,
            workspace_id=n.workspace_id,
            document_id=n.document_id,
            name=n.name,
            category=n.category,
            summary=n.summary,
            mastery=n.mastery,
            related_names=n.related_names or [],
        )
        for n in nodes
    ]


@router.patch("/{concept_id}/mastery", response_model=ConceptOut)
async def update_concept_mastery(
    concept_id: str,
    payload: MasteryUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    node = (await db.execute(select(ConceptNode).where(ConceptNode.id == concept_id))).scalar_one_or_none()
    if not node:
        raise HTTPException(status_code=404, detail="Concept not found")
    await get_owned_workspace(node.workspace_id, user, db)
    node.mastery = round(max(0.0, min(1.0, payload.mastery)), 2)
    await db.commit()
    await db.refresh(node)
    return ConceptOut(
        id=node.id,
        workspace_id=node.workspace_id,
        document_id=node.document_id,
        name=node.name,
        category=node.category,
        summary=node.summary,
        mastery=node.mastery,
        related_names=node.related_names or [],
    )
