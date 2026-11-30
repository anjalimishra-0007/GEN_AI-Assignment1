from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user, get_owned_workspace
from app.db.session import get_db
from app.models.models import StudyNote, User
from app.schemas.schemas import NoteCreate, NoteOut, NoteUpdate

router = APIRouter(prefix="/notes", tags=["Study Notes"])


def _note_out(n: StudyNote) -> NoteOut:
    return NoteOut(
        id=n.id,
        workspace_id=n.workspace_id,
        title=n.title,
        content=n.content,
        tags=n.tags or [],
        pinned=n.pinned,
        created_at=n.created_at,
        updated_at=n.updated_at,
    )


@router.get("", response_model=list[NoteOut])
async def list_notes(
    workspace_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_workspace(workspace_id, user, db)
    rows = (
        await db.execute(
            select(StudyNote)
            .where(StudyNote.workspace_id == workspace_id)
            .order_by(StudyNote.pinned.desc(), StudyNote.updated_at.desc())
        )
    ).scalars().all()
    return [_note_out(n) for n in rows]


@router.post("", response_model=NoteOut)
async def create_note(
    payload: NoteCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_workspace(payload.workspace_id, user, db)
    note = StudyNote(
        workspace_id=payload.workspace_id,
        title=payload.title.strip(),
        content=payload.content.strip(),
        tags=payload.tags,
        pinned=payload.pinned,
    )
    db.add(note)
    await db.commit()
    await db.refresh(note)
    return _note_out(note)


@router.patch("/{note_id}", response_model=NoteOut)
async def update_note(
    note_id: str,
    payload: NoteUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    note = (await db.execute(select(StudyNote).where(StudyNote.id == note_id))).scalar_one_or_none()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    await get_owned_workspace(note.workspace_id, user, db)
    if payload.title is not None:
        note.title = payload.title.strip()
    if payload.content is not None:
        note.content = payload.content.strip()
    if payload.tags is not None:
        note.tags = payload.tags
    if payload.pinned is not None:
        note.pinned = payload.pinned
    await db.commit()
    await db.refresh(note)
    return _note_out(note)


@router.delete("/{note_id}")
async def delete_note(
    note_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    note = (await db.execute(select(StudyNote).where(StudyNote.id == note_id))).scalar_one_or_none()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    await get_owned_workspace(note.workspace_id, user, db)
    await db.delete(note)
    await db.commit()
    return {"deleted": True, "id": note_id}
