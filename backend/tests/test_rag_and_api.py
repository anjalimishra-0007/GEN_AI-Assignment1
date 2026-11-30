import json
import os
import tempfile
import pytest
from fastapi.testclient import TestClient

# Force isolated in-memory / temp storage before importing app
_tmp_dir = tempfile.mkdtemp(prefix="lumina-test-")
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_tmp_dir}/test.db"
os.environ["QDRANT_MODE"] = "memory"
os.environ["EMBEDDING_PROVIDER"] = "local"
os.environ["GEMINI_API_KEY"] = ""
os.environ["OPENAI_API_KEY"] = ""

from app.db.qdrant import reset_qdrant_client_for_tests  # noqa: E402
from app.main import app  # noqa: E402
from app.rag.chunking import chunk_document_text  # noqa: E402
from app.rag.generation import validate_citations  # noqa: E402


def test_chunking_respects_headings_and_token_limits():
    sample = "# Title\n\n## Alpha\n" + ("word " * 120) + "\n\n## Beta\nSecond section content."
    chunks = chunk_document_text(sample, "Sample", chunk_size=100, overlap_tokens=16)
    assert len(chunks) >= 2
    assert any(c.section_title == "Alpha" for c in chunks)
    assert any(c.section_title == "Beta" for c in chunks)


def test_citation_validator_strips_fabricated_markers():
    cleaned, removed = validate_citations("Fact [1] and fake [5] and ok [2].", 2)
    assert "[1]" in cleaned
    assert "[2]" in cleaned
    assert "[5]" not in cleaned
    assert removed == [5]


def test_end_to_end_api_flow():
    reset_qdrant_client_for_tests(None)
    with TestClient(app) as client:
        # 1. Health
        h = client.get("/api/v1/health")
        assert h.status_code == 200
        assert h.json()["status"] == "ok"

        # 2. Demo session auto-seeds curriculum
        demo = client.post("/api/v1/auth/demo")
        assert demo.status_code == 200
        token = demo.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 3. List workspaces
        ws_resp = client.get("/api/v1/workspaces", headers=headers)
        assert ws_resp.status_code == 200
        workspaces = ws_resp.json()
        assert len(workspaces) >= 1
        ws_id = workspaces[0]["id"]

        # 4. Seeded documents exist
        docs_resp = client.get(f"/api/v1/documents?workspace_id={ws_id}", headers=headers)
        assert docs_resp.status_code == 200
        assert len(docs_resp.json()) >= 4

        # 5. Upload a custom markdown document
        upload = client.post(
            "/api/v1/documents/upload",
            headers=headers,
            data={"workspace_id": ws_id, "topic": "Quantum Computing"},
            files={
                "file": (
                    "qubits.md",
                    b"# Qubits and Superposition\n\n## Bloch Sphere\nA qubit state is a unit vector on the Bloch sphere.",
                    "text/markdown",
                )
            },
        )
        assert upload.status_code == 200
        uploaded_doc = upload.json()
        assert uploaded_doc["chunk_count"] >= 1

        # 6. Stream RAG tutor chat
        with client.stream(
            "POST",
            "/api/v1/chat/stream",
            headers=headers,
            json={
                "workspace_id": ws_id,
                "message": "What is a qubit on the Bloch sphere?",
                "tutor_mode": "breakdown",
                "knowledge_scope": "grounded_only",
            },
        ) as resp:
            assert resp.status_code == 200
            events = []
            for line in resp.iter_lines():
                if line.startswith("data: "):
                    events.append(json.loads(line[6:]))

        types = [e["type"] for e in events]
        assert "meta" in types
        assert "token" in types
        assert "done" in types
        done_event = [e for e in events if e["type"] == "done"][0]
        assert len(done_event["citations"]) >= 1
        assert "Bloch" in done_event["content"] or "qubit" in done_event["content"].lower()

        # 7. Generate & submit quiz
        quiz_resp = client.post(
            "/api/v1/practice/generate",
            headers=headers,
            json={"workspace_id": ws_id, "num_questions": 2},
        )
        assert quiz_resp.status_code == 200
        questions = quiz_resp.json()
        assert len(questions) == 2

        submit = client.post(
            "/api/v1/practice/submit",
            headers=headers,
            json={
                "workspace_id": ws_id,
                "topic": "All Topics",
                "answers": [
                    {
                        "question_id": q["id"],
                        "concept_name": q["concept_name"],
                        "selected_index": q["correct_index"],
                        "correct_index": q["correct_index"],
                    }
                    for q in questions
                ],
            },
        )
        assert submit.status_code == 200
        assert submit.json()["score_pct"] == 100.0

        # 8. Notes & Analytics
        note = client.post(
            "/api/v1/notes",
            headers=headers,
            json={
                "workspace_id": ws_id,
                "title": "Bloch Sphere Recap",
                "content": "Pure states lie on the surface of the Bloch sphere.",
                "tags": ["Quantum"],
                "pinned": True,
            },
        )
        assert note.status_code == 200

        analytics = client.get(f"/api/v1/analytics?workspace_id={ws_id}", headers=headers)
        assert analytics.status_code == 200
        assert analytics.json()["overview"]["documents"] >= 5
