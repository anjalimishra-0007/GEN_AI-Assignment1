import hashlib
import io
import json
import re
from pathlib import Path
from typing import Tuple

from docx import Document as DocxDocument
from pypdf import PdfReader


def clean_text(raw: str) -> str:
    text = raw.replace("\r\n", "\n").replace("\u00a0", " ")
    text = re.sub(r"([A-Za-z])-\n([a-z])", r"\1-\2", text)
    lines = []
    for line in text.split("\n"):
        stripped = line.strip()
        if re.match(r"^page\s+\d+(\s+of\s+\d+)?$", stripped, re.I):
            continue
        lines.append(re.sub(r"[ \t]+", " ", line).rstrip())
    text = "\n".join(lines)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    return text


def extract_text_from_bytes(filename: str, content: bytes) -> Tuple[str, str, str]:
    """Returns (cleaned_text, file_type, content_hash)."""
    ext = Path(filename).suffix.lower().lstrip(".") or "txt"
    content_hash = hashlib.sha256(content).hexdigest()

    if ext in ("md", "txt", "csv"):
        raw = content.decode("utf-8", errors="replace")
    elif ext == "json":
        data = json.loads(content.decode("utf-8", errors="replace"))
        raw = json.dumps(data, indent=2)
    elif ext == "pdf":
        reader = PdfReader(io.BytesIO(content))
        pages = [page.extract_text() or "" for page in reader.pages]
        raw = "\n\n".join(pages)
    elif ext == "docx":
        doc = DocxDocument(io.BytesIO(content))
        raw = "\n\n".join(p.text for p in doc.paragraphs if p.text.strip())
    else:
        raw = content.decode("utf-8", errors="replace")

    return clean_text(raw), ext, content_hash


def infer_title_and_topic(filename: str, cleaned_text: str) -> Tuple[str, str]:
    heading = re.search(r"^#\s+(.+)$", cleaned_text, re.MULTILINE)
    if heading:
        title = heading.group(1).strip()[:200]
    else:
        stem = Path(filename).stem.replace("-", " ").replace("_", " ").strip()
        title = stem.title() or "Untitled Document"

    lower = f"{title} {cleaned_text[:600]}".lower()
    if any(k in lower for k in ("transformer", "attention", "neural", "backprop", "gradient")):
        topic = "Machine Learning"
    elif any(k in lower for k in ("rag", "retrieval", "embedding", "vector", "bm25", "qdrant")):
        topic = "RAG & Information Retrieval"
    elif any(k in lower for k in ("entropy", "thermo", "carnot", "enthalpy", "boltzmann")):
        topic = "Thermodynamics"
    elif any(k in lower for k in ("algorithm", "dynamic programming", "graph", "complexity", "dp")):
        topic = "Algorithms"
    else:
        topic = "Study Notes"

    return title, topic
