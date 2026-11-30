from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user, get_owned_workspace
from app.core.config import settings
from app.db.session import get_db
from app.models.models import ConceptNode, Document, DocumentChunk, User
from app.rag.chunking import chunk_document_text, extract_concepts_from_text
from app.rag.parser import extract_text_from_bytes, infer_title_and_topic
from app.rag.retrieval import delete_document_from_qdrant, index_chunks_to_qdrant
from app.schemas.schemas import DocumentChunkOut, DocumentOut

router = APIRouter(prefix="/documents", tags=["Documents"])

ALLOWED_EXTS = {"md", "txt", "json", "pdf", "docx", "csv"}


def _doc_out(d: Document) -> DocumentOut:
    return DocumentOut(
        id=d.id,
        workspace_id=d.workspace_id,
        title=d.title,
        filename=d.filename,
        file_type=d.file_type,
        topic=d.topic,
        status=d.status,
        word_count=d.word_count,
        chunk_count=d.chunk_count,
        summary=d.summary,
        created_at=d.created_at,
    )


@router.get("", response_model=list[DocumentOut])
async def list_documents(
    workspace_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_workspace(workspace_id, user, db)
    docs = (
        await db.execute(
            select(Document)
            .where(Document.workspace_id == workspace_id)
            .order_by(Document.created_at.desc())
        )
    ).scalars().all()
    return [_doc_out(d) for d in docs]


@router.post("/upload", response_model=DocumentOut)
async def upload_document(
    workspace_id: str = Form(...),
    topic: str = Form(default=""),
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_workspace(workspace_id, user, db)
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File exceeds 10 MB upload limit.")

    filename = file.filename or "study-notes.txt"
    cleaned_text, file_type, content_hash = extract_text_from_bytes(filename, raw_bytes)
    if file_type not in ALLOWED_EXTS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: .{file_type}")
    if not cleaned_text.strip():
        raise HTTPException(status_code=400, detail="No extractable text found in document.")

    title, inferred_topic = infer_title_and_topic(filename, cleaned_text)
    final_topic = topic.strip() or inferred_topic
    pieces = chunk_document_text(
        cleaned_text,
        title,
        chunk_size=settings.CHUNK_SIZE_TOKENS,
        overlap_tokens=settings.CHUNK_OVERLAP_TOKENS,
    )

    summary_preview = cleaned_text.replace("\n", " ")[:220].strip()
    doc = Document(
        workspace_id=workspace_id,
        title=title,
        filename=filename,
        file_type=file_type,
        topic=final_topic,
        status="indexed",
        word_count=len(cleaned_text.split()),
        chunk_count=len(pieces),
        content_hash=content_hash,
        summary=summary_preview,
    )
    db.add(doc)
    await db.flush()

    db_chunks: list[DocumentChunk] = []
    for piece in pieces:
        ch = DocumentChunk(
            document_id=doc.id,
            workspace_id=workspace_id,
            chunk_index=piece.chunk_index,
            section_title=piece.section_title,
            token_count=piece.token_count,
            content=piece.content,
        )
        db.add(ch)
        db_chunks.append(ch)
    await db.flush()

    await index_chunks_to_qdrant(db_chunks, doc.title)

    for c in extract_concepts_from_text(cleaned_text, final_topic):
        db.add(
            ConceptNode(
                workspace_id=workspace_id,
                document_id=doc.id,
                name=c["name"],
                category=c["category"],
                summary=c["summary"],
                mastery=0.35,
                related_names=c["related_names"],
            )
        )

    await db.commit()
    await db.refresh(doc)
    return _doc_out(doc)


@router.get("/{document_id}/chunks", response_model=list[DocumentChunkOut])
async def get_document_chunks(
    document_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    doc = (await db.execute(select(Document).where(Document.id == document_id))).scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    await get_owned_workspace(doc.workspace_id, user, db)

    chunks = (
        await db.execute(
            select(DocumentChunk)
            .where(DocumentChunk.document_id == document_id)
            .order_by(DocumentChunk.chunk_index.asc())
        )
    ).scalars().all()
    return [
        DocumentChunkOut(
            id=c.id,
            chunk_index=c.chunk_index,
            section_title=c.section_title,
            token_count=c.token_count,
            content=c.content,
        )
        for c in chunks
    ]


@router.delete("/{document_id}")
async def delete_document(
    document_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    doc = (await db.execute(select(Document).where(Document.id == document_id))).scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    await get_owned_workspace(doc.workspace_id, user, db)

    delete_document_from_qdrant(doc.id)
    concepts = (
        await db.execute(select(ConceptNode).where(ConceptNode.document_id == doc.id))
    ).scalars().all()
    for c in concepts:
        await db.delete(c)
    await db.delete(doc)
    await db.commit()
    return {"deleted": True, "id": document_id}
