from dataclasses import dataclass
import re
from typing import List
import tiktoken

_ENCODING = tiktoken.get_encoding("cl100k_base")


def count_tokens(text: str) -> int:
    if not text:
        return 0
    return len(_ENCODING.encode(text))


@dataclass
class ChunkPiece:
    chunk_index: int
    section_title: str
    token_count: int
    content: str


def _split_sections(text: str, default_heading: str) -> List[tuple[str, str]]:
    sections: List[tuple[str, str]] = []
    heading = default_heading
    buf: List[str] = []

    for line in text.split("\n"):
        m = re.match(r"^(#{1,3})\s+(.+)$", line)
        if m:
            body = "\n".join(buf).strip()
            if body:
                sections.append((heading, body))
            heading = m.group(2).strip()[:200]
            buf = [line]
        else:
            buf.append(line)

    trailing = "\n".join(buf).strip()
    if trailing:
        sections.append((heading, trailing))
    return sections


def chunk_document_text(
    text: str,
    default_title: str,
    chunk_size: int = 420,
    overlap_tokens: int = 64,
) -> List[ChunkPiece]:
    sections = _split_sections(text, default_title)
    pieces: List[ChunkPiece] = []
    idx = 0

    for sec_title, body in sections:
        paragraphs = [p.strip() for p in re.split(r"\n\n+", body) if p.strip()]
        current = ""
        for para in paragraphs:
            candidate = f"{current}\n\n{para}" if current else para
            if count_tokens(candidate) <= chunk_size:
                current = candidate
                continue

            if current:
                pieces.append(
                    ChunkPiece(
                        chunk_index=idx,
                        section_title=sec_title,
                        token_count=count_tokens(current),
                        content=current,
                    )
                )
                idx += 1
                words = current.split()
                keep_words = max(8, int(overlap_tokens * 0.7))
                tail = " ".join(words[-keep_words:])
                current = f"{tail}\n\n{para}" if count_tokens(f"{tail}\n\n{para}") <= chunk_size + 120 else para
            else:
                # Split oversized single paragraph by sentences
                sentences = re.split(r"(?<=[.!?])\s+", para)
                sent_buf = ""
                for sent in sentences:
                    nxt = f"{sent_buf} {sent}".strip() if sent_buf else sent
                    if count_tokens(nxt) <= chunk_size:
                        sent_buf = nxt
                    else:
                        if sent_buf:
                            pieces.append(
                                ChunkPiece(
                                    chunk_index=idx,
                                    section_title=sec_title,
                                    token_count=count_tokens(sent_buf),
                                    content=sent_buf,
                                )
                            )
                            idx += 1
                        sent_buf = sent
                current = sent_buf

        if current.strip():
            pieces.append(
                ChunkPiece(
                    chunk_index=idx,
                    section_title=sec_title,
                    token_count=count_tokens(current),
                    content=current.strip(),
                )
            )
            idx += 1

    return pieces


def extract_concepts_from_text(text: str, category: str) -> List[dict]:
    """Extracts structured concept nodes from markdown headings and key bold terms."""
    concepts: List[dict] = []
    seen = set()
    sections = _split_sections(text, category)
    for sec_title, body in sections:
        clean_name = re.sub(r"[`*_#]", "", sec_title).strip()
        if len(clean_name) < 3 or clean_name.lower() in seen:
            continue
        seen.add(clean_name.lower())
        plain_body = re.sub(r"^#{1,3}\s+.+\n?", "", body).strip()
        first_para = plain_body.split("\n\n")[0] if plain_body else clean_name
        summary = re.sub(r"\s+", " ", first_para)[:240]
        concepts.append(
            {
                "name": clean_name[:140],
                "category": category,
                "summary": summary,
            }
        )
        if len(concepts) >= 6:
            break

    # Link adjacent concepts
    names = [c["name"] for c in concepts]
    for i, c in enumerate(concepts):
        related = [n for j, n in enumerate(names) if j != i][:3]
        c["related_names"] = related
    return concepts
