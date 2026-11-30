import hashlib
import math
import re
from typing import List
from google import genai
from google.genai import types
import httpx

from app.core.config import settings


def _embed_local(texts: List[str], dim: int) -> List[List[float]]:
    vectors: List[List[float]] = []
    for text in texts:
        vec = [0.0] * dim
        tokens = [t for t in re.findall(r"[a-z0-9]{2,}", text.lower())]
        features = list(tokens)
        for i in range(len(tokens) - 1):
            features.append(f"{tokens[i]}_{tokens[i + 1]}")
        # Also add character 4-grams for morphological resilience
        for tok in tokens:
            if len(tok) >= 4:
                for j in range(len(tok) - 3):
                    features.append(f"cg:{tok[j:j+4]}")

        for feat in features:
            digest = hashlib.sha256(feat.encode("utf-8")).digest()
            idx = int.from_bytes(digest[:4], "big") % dim
            sign = 1.0 if (digest[4] & 1) == 0 else -1.0
            vec[idx] += sign

        norm = math.sqrt(sum(v * v for v in vec)) or 1.0
        vectors.append([v / norm for v in vec])
    return vectors


async def embed_texts(texts: List[str]) -> List[List[float]]:
    if not texts:
        return []

    provider = settings.EMBEDDING_PROVIDER.lower()
    dim = settings.EMBEDDING_DIMENSION

    if provider == "gemini" and settings.GEMINI_API_KEY:
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        vectors: List[List[float]] = []
        for text in texts:
            res = client.models.embed_content(
                model=settings.EMBEDDING_MODEL,
                contents=text,
                config=types.EmbedContentConfig(output_dimensionality=dim),
            )
            vectors.append(list(res.embeddings[0].values))
        return vectors

    if provider == "openai" and settings.OPENAI_API_KEY:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                "https://api.openai.com/v1/embeddings",
                headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                json={
                    "model": settings.EMBEDDING_MODEL,
                    "input": texts,
                    "dimensions": dim,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return [item["embedding"] for item in data["data"]]

    return _embed_local(texts, dim)
