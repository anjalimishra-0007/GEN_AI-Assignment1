# LUMINA — Adaptive AI Study & Tutor Studio

LUMINA is a full-stack Retrieval-Augmented Generation (RAG) study workspace and AI tutor built with **FastAPI**, **Qdrant**, **SQLAlchemy**, **React**, **TypeScript**, and **Three.js**.

---

## Key Capabilities

- **Multi-Format Knowledge Library (`/workspace/library`)**: Upload `.pdf`, `.docx`, `.md`, `.txt`, and `.json` files. Documents are cleaned, split into heading-aware `cl100k_base` token chunks, indexed in Qdrant + BM25, and inspectable chunk-by-chunk.
- **Hybrid RAG Retrieval & Live Inspector (`/workspace/tutor`)**: Combines cosine vector similarity (Qdrant) with sparse BM25 lexical scoring (`HYBRID_ALPHA=0.65`) and streams responses via SSE with inline `[1]`/`[2]` citations and a live **RAG Trace Inspector** (latency, vector/BM25 scores, candidate counts).
- **Five Pedagogical Tutor Modes**:
  1. **Socratic Guide** — step-by-step discovery with probing follow-up questions
  2. **Concept Breakdown** — structured derivations, LaTeX math, and examples
  3. **Feynman (ELI5)** — intuitive analogies before formal terminology
  4. **Exam Drills** — high-yield takeaways and common pitfalls
  5. **Code & Lab Mentor** — runnable patterns and complexity notes
- **Adaptive Practice Lab (`/workspace/practice`)**: Generates grounded multiple-choice drills from your indexed concepts and updates topic mastery scores on submission.
- **Concept Atlas, Study Notes & Analytics**: Auto-extracted concept graph (`/workspace/concepts`), Markdown/KaTeX study notes (`/workspace/notes`), and Recharts mastery/quiz telemetry (`/workspace/analytics`).
- **3D Interactive Knowledge Constellation**: Interactive Three.js constellation orb on the landing page.

---

## Quick Start (Local Development)

Run both the FastAPI backend (`8010`) and Vite frontend (`5178`) from the project root:

```bash
npm run dev
```

Or run them separately:

### 1. Start the Backend (FastAPI + Local Qdrant + SQLite)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env   # Optional: add GEMINI_API_KEY or OPENAI_API_KEY
uvicorn app.main:app --reload --port 8010
```

> **Zero-dependency out of the box:** By default (`QDRANT_MODE=local`, `EMBEDDING_PROVIDER=local`, `DATABASE_URL=sqlite+aiosqlite:///./data/lumina.db`), LUMINA runs without Docker or external services. If no `GEMINI_API_KEY` / `OPENAI_API_KEY` is set, the tutor uses a deterministic grounded-synthesis preview mode; add your key in `backend/.env` for full generative tutoring.
> To use a Qdrant Docker container instead, run `docker compose up -d` and set `QDRANT_MODE=remote` in `backend/.env`.

### 2. Start the Frontend (Vite + React + TypeScript)

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5178**, click **Try Demo Studio** (which automatically signs in as Demo Scholar and seeds four starter STEM study modules), or register a new account.

---

## Verification & Tests

```bash
# Backend unit & end-to-end API tests
cd backend && .venv/bin/pytest -v

# Frontend TypeScript check, ESLint, and production build
cd frontend && npm run typecheck && npm run lint && npm run build
```

---

**Off Campus Code:** `7D69UE`
