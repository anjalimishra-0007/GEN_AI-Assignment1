import hashlib
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.models import ConceptNode, Document, DocumentChunk, StudyNote, Workspace
from app.rag.chunking import chunk_document_text, extract_concepts_from_text
from app.rag.retrieval import index_chunks_to_qdrant

STARTER_DOCUMENTS = [
    {
        "title": "Transformers & Self-Attention Architecture",
        "filename": "transformers-self-attention.md",
        "topic": "Machine Learning",
        "content": """# Transformers & Self-Attention Architecture

## Scaled Dot-Product Attention

The Transformer replaces recurrent sequential hidden states with parallel **self-attention**, allowing every token in a sequence to attend directly to every other token regardless of distance. Each input embedding is linearly projected into three vectors: **Query ($Q$)**, **Key ($K$)**, and **Value ($V$)**.

$$\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{Q K^T}{\\sqrt{d_k}}\\right) V$$

Dividing by $\\sqrt{d_k}$ prevents dot products from growing too large in high dimensions, which would otherwise push the softmax function into regions with tiny gradients.

## Multi-Head Attention

Instead of computing a single attention map, **Multi-Head Attention** runs $h$ parallel attention heads on lower-dimensional projections ($d_k = d_{\\text{model}} / h$). One head can specialize in local syntactic dependencies while another tracks long-range coreference across paragraphs.

## Positional Encoding & Residual Connections

Because self-attention is permutation-equivariant, **positional encodings** (sinusoidal or RoPE rotary embeddings) inject token order information. Each sub-layer wraps a **residual skip connection** followed by **LayerNorm** (or RMSNorm in modern LLMs), stabilizing gradient flow during deep pretraining.
""",
    },
    {
        "title": "Hybrid RAG & Vector Retrieval Pipelines",
        "filename": "hybrid-rag-retrieval.md",
        "topic": "RAG & Information Retrieval",
        "content": """# Hybrid RAG & Vector Retrieval Pipelines

## Why Hybrid Retrieval Beats Pure Dense Search

Dense vector embeddings excel at capturing semantic paraphrases (e.g., matching "car" with "automobile"), whereas sparse lexical algorithms like **BM25** excel at exact identifiers, acronyms, equations, and rare technical terms.

Combining both signals via weighted score fusion or **Reciprocal Rank Fusion (RRF)**:

$$\\text{score}_{\\text{hybrid}} = \\alpha \\cdot \\text{sim}_{\\text{cosine}}(q, d) + (1 - \\alpha) \\cdot \\text{norm\\_BM25}(q, d)$$

consistently improves Recall@5 and prevents hallucinations caused by missing exact terminology.

## Heading-Aware Token Chunking

Naive fixed-character splitting often cuts definitions mid-sentence. **Heading-aware token chunking** respects Markdown/PDF section boundaries, targets 350–512 tokens per chunk, and preserves 10–15% token overlap so cross-boundary concepts remain intact.

## Grounded Generation & Citation Validation

Retrieved passages are wrapped in structured source tags and treated as untrusted reference data. After generation, a citation validator checks every `[N]` marker against the retrieved passage list, stripping fabricated citations before rendering to the learner.
""",
    },
    {
        "title": "Dynamic Programming & Optimal Substructure",
        "filename": "dynamic-programming-guide.md",
        "topic": "Algorithms",
        "content": """# Dynamic Programming & Optimal Substructure

## Two Pillars of Dynamic Programming

A problem yields to **Dynamic Programming (DP)** when it exhibits two structural properties:
1. **Optimal Substructure**: An optimal global solution can be built from optimal solutions to smaller subproblems.
2. **Overlapping Subproblems**: A naive recursive solver recomputes the exact same subproblem states exponentially many times.

## Top-Down Memoization vs Bottom-Up Tabulation

- **Memoization (Top-Down)**: Keeps natural recursive structure and caches results in a hash table or array on first evaluation. Useful when only a sparse subset of states is reachable.
- **Tabulation (Bottom-Up)**: Iterates in topological dependency order over a DP table, avoiding recursion stack overhead and enabling **space optimization** (e.g., compressing a 2D $O(nW)$ knapsack table down to $O(W)$).

## Classic State Transition Example: 0/1 Knapsack

Let $dp[i][w]$ be the maximum value using the first $i$ items within capacity $w$:

$$dp[i][w] = \\max\\big(dp[i-1][w],\\; v_i + dp[i-1][w - w_i]\\big)$$

Defining the state clearly, specifying base cases, and verifying the recurrence direction solves 90% of DP interview and exam problems.
""",
    },
    {
        "title": "Statistical Thermodynamics & Entropy",
        "filename": "thermodynamics-entropy.md",
        "topic": "Thermodynamics",
        "content": """# Statistical Thermodynamics & Entropy

## Boltzmann's Microscopic Definition of Entropy

In statistical mechanics, **entropy ($S$)** quantifies the number of distinct microstates $\\Omega$ compatible with a system's observed macrostate:

$$S = k_B \\ln \\Omega$$

where $k_B = 1.380649 \\times 10^{-23}\\text{ J/K}$ is the Boltzmann constant. An isolated system spontaneously evolves toward macrostates with exponentially more accessible microstates, giving rise to the **Second Law of Thermodynamics** ($\\Delta S_{\\text{universe}} \\ge 0$).

## Carnot Efficiency Limit

No heat engine operating between a hot reservoir $T_H$ and a cold reservoir $T_C$ (in Kelvin) can surpass the reversible **Carnot efficiency**:

$$\\eta_{\\text{max}} = 1 - \\frac{T_C}{T_H}$$

Because $T_C > 0\\text{ K}$ in all physical environments, 100% thermal-to-work conversion is physically impossible.
""",
    },
]


async def seed_workspace_curriculum(db: AsyncSession, workspace: Workspace) -> None:
    existing = (
        await db.execute(select(Document.id).where(Document.workspace_id == workspace.id))
    ).first()
    if existing:
        return

    for item in STARTER_DOCUMENTS:
        raw_bytes = item["content"].encode("utf-8")
        content_hash = hashlib.sha256(raw_bytes).hexdigest()
        pieces = chunk_document_text(
            item["content"],
            item["title"],
            chunk_size=settings.CHUNK_SIZE_TOKENS,
            overlap_tokens=settings.CHUNK_OVERLAP_TOKENS,
        )
        doc = Document(
            workspace_id=workspace.id,
            title=item["title"],
            filename=item["filename"],
            file_type="md",
            topic=item["topic"],
            status="indexed",
            word_count=len(item["content"].split()),
            chunk_count=len(pieces),
            content_hash=content_hash,
            summary=item["content"].split("\n\n")[1][:220] if "\n\n" in item["content"] else item["title"],
        )
        db.add(doc)
        await db.flush()

        db_chunks: list[DocumentChunk] = []
        for piece in pieces:
            ch = DocumentChunk(
                document_id=doc.id,
                workspace_id=workspace.id,
                chunk_index=piece.chunk_index,
                section_title=piece.section_title,
                token_count=piece.token_count,
                content=piece.content,
            )
            db.add(ch)
            db_chunks.append(ch)
        await db.flush()
        await index_chunks_to_qdrant(db_chunks, doc.title)

        for concept_data in extract_concepts_from_text(item["content"], item["topic"]):
            db.add(
                ConceptNode(
                    workspace_id=workspace.id,
                    document_id=doc.id,
                    name=concept_data["name"],
                    category=concept_data["category"],
                    summary=concept_data["summary"],
                    mastery=0.45,
                    related_names=concept_data["related_names"],
                )
            )

    db.add(
        StudyNote(
            workspace_id=workspace.id,
            title="Self-Attention Scaling Factor ($\\sqrt{d_k}$)",
            content=(
                "Dividing $QK^T$ by $\\sqrt{d_k}$ keeps dot-product variance near 1 so softmax "
                "does not saturate into vanishing-gradient regions during training."
            ),
            tags=["Machine Learning", "Transformers"],
            pinned=True,
        )
    )
    await db.commit()
