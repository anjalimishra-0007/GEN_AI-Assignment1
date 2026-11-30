import json
import re
import uuid
from fastapi import APIRouter, Depends
from google import genai
from google.genai import types
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user, get_owned_workspace
from app.core.config import settings
from app.db.session import get_db
from app.models.models import ConceptNode, Document, DocumentChunk, QuizAttempt, User
from app.schemas.schemas import QuizGenerateRequest, QuizQuestion, QuizSubmitRequest

router = APIRouter(prefix="/practice", tags=["Practice & Quizzes"])


def _build_grounded_fallback_quiz(
    concepts: list[ConceptNode],
    docs_by_id: dict[str, Document],
    num_questions: int,
) -> list[QuizQuestion]:
    if not concepts:
        return []

    questions: list[QuizQuestion] = []
    pool = concepts[:num_questions]
    all_summaries = [c.summary for c in concepts if c.summary]

    for idx, concept in enumerate(pool):
        doc_title = docs_by_id.get(concept.document_id or "").title if concept.document_id in docs_by_id else concept.category
        distractors = [
            s for j, s in enumerate(all_summaries) if j != idx and s != concept.summary
        ]
        while len(distractors) < 3:
            distractors.append(
                f"An unrelated property outside the scope of {concept.category}."
            )
        options = [
            concept.summary[:160],
            distractors[0][:160],
            distractors[1][:160],
            distractors[2][:160],
        ]
        rotate = idx % 4
        rotated_options = options[rotate:] + options[:rotate]
        correct_idx = (4 - rotate) % 4

        questions.append(
            QuizQuestion(
                id=str(uuid.uuid4()),
                prompt=f"Which statement best describes **{concept.name}** in your study material?",
                options=rotated_options,
                correct_index=correct_idx,
                explanation=f"From *{doc_title}*: {concept.summary}",
                source_title=doc_title,
                concept_name=concept.name,
            )
        )
    return questions


@router.post("/generate", response_model=list[QuizQuestion])
async def generate_quiz(
    payload: QuizGenerateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_workspace(payload.workspace_id, user, db)

    docs = (
        await db.execute(select(Document).where(Document.workspace_id == payload.workspace_id))
    ).scalars().all()
    docs_by_id = {d.id: d for d in docs}

    concept_stmt = select(ConceptNode).where(ConceptNode.workspace_id == payload.workspace_id)
    if payload.topic and payload.topic != "All Topics":
        concept_stmt = concept_stmt.where(ConceptNode.category == payload.topic)
    concepts = (await db.execute(concept_stmt)).scalars().all()

    chunks_stmt = select(DocumentChunk).where(DocumentChunk.workspace_id == payload.workspace_id).limit(8)
    chunks = (await db.execute(chunks_stmt)).scalars().all()

    if settings.LLM_PROVIDER == "gemini" and settings.GEMINI_API_KEY and chunks:
        try:
            context = "\n\n".join(
                f"[{docs_by_id.get(c.document_id).title if c.document_id in docs_by_id else 'Notes'} - {c.section_title}]\n{c.content[:500]}"
                for c in chunks[:5]
            )
            prompt = (
                f"Create {payload.num_questions} conceptual multiple-choice questions strictly grounded in these study excerpts.\n"
                "Return ONLY valid JSON array of objects with keys: prompt, options (4 strings), correct_index (0-3), explanation, source_title, concept_name.\n\n"
                f"Topic focus: {payload.topic or 'All Topics'}\n\n{context}"
            )
            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            resp = client.models.generate_content(
                model=settings.LLM_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(temperature=0.3),
            )
            raw = resp.text or ""
            m = re.search(r"\[.*\]", raw, re.DOTALL)
            if m:
                arr = json.loads(m.group(0))
                return [
                    QuizQuestion(
                        id=str(uuid.uuid4()),
                        prompt=item["prompt"],
                        options=item["options"][:4],
                        correct_index=int(item["correct_index"]),
                        explanation=item["explanation"],
                        source_title=item.get("source_title", "Workspace Library"),
                        concept_name=item.get("concept_name", payload.topic or "Core Concept"),
                    )
                    for item in arr[: payload.num_questions]
                ]
        except Exception:
            pass

    return _build_grounded_fallback_quiz(concepts, docs_by_id, payload.num_questions)


@router.post("/submit")
async def submit_quiz(
    payload: QuizSubmitRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_workspace(payload.workspace_id, user, db)
    total = max(1, len(payload.answers))
    correct = sum(1 for a in payload.answers if a.get("selected_index") == a.get("correct_index"))
    score_pct = round((correct / total) * 100.0, 1)

    attempt = QuizAttempt(
        workspace_id=payload.workspace_id,
        topic=payload.topic or "All Topics",
        total_questions=total,
        correct_count=correct,
        score_pct=score_pct,
    )
    db.add(attempt)

    # Boost or adjust concept mastery based on answers
    for ans in payload.answers:
        cname = ans.get("concept_name")
        if not cname:
            continue
        node = (
            await db.execute(
                select(ConceptNode).where(
                    ConceptNode.workspace_id == payload.workspace_id,
                    ConceptNode.name == cname,
                )
            )
        ).scalars().first()
        if node:
            delta = 0.14 if ans.get("selected_index") == ans.get("correct_index") else -0.05
            node.mastery = round(max(0.1, min(1.0, node.mastery + delta)), 2)

    await db.commit()
    return {
        "attempt_id": attempt.id,
        "topic": attempt.topic,
        "total_questions": total,
        "correct_count": correct,
        "score_pct": score_pct,
    }


@router.get("/history")
async def get_quiz_history(
    workspace_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await get_owned_workspace(workspace_id, user, db)
    rows = (
        await db.execute(
            select(QuizAttempt)
            .where(QuizAttempt.workspace_id == workspace_id)
            .order_by(QuizAttempt.created_at.desc())
            .limit(20)
        )
    ).scalars().all()
    return [
        {
            "id": r.id,
            "topic": r.topic,
            "total_questions": r.total_questions,
            "correct_count": r.correct_count,
            "score_pct": r.score_pct,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]
