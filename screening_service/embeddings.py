"""Embedding + chunking helpers for RAG.

Uses a dedicated Azure OpenAI client pointed at the account-level endpoint
(``https://<account>.openai.azure.com/``) with the embedding deployment
(AZURE_EMBEDDING_DEPLOYMENT). The project-scoped ``/openai/v1/`` route used by
the chat agent does NOT serve embeddings, so we build a separate client here.

If no embedding deployment is configured (or the call fails), embed_texts
returns None so callers can degrade to keyword search.
"""

import os
import re
from typing import List, Optional
from urllib.parse import urlparse

from dotenv import load_dotenv

load_dotenv()

EMBEDDING_DIM = 1536  # must match document_chunks.embedding vector(N) in schema.sql
_client = None
_checked = False


def _embedding_endpoint() -> Optional[str]:
    """Resolve the account-level Azure OpenAI endpoint for embeddings.

    Prefers AZURE_EMBEDDING_ENDPOINT; otherwise derives the account host from
    PROJECT_ENDPOINT (``https://<account>.services.ai.azure.com/...``) and maps
    it to ``https://<account>.openai.azure.com/``.
    """
    explicit = os.getenv("AZURE_EMBEDDING_ENDPOINT")
    if explicit:
        return explicit.rstrip("/") + "/"

    project = os.getenv("PROJECT_ENDPOINT") or ""
    host = urlparse(project).hostname or ""
    # e.g. baseerah-demo-project-resource.services.ai.azure.com -> account name
    account = re.sub(r"\.services\.ai\.azure\.com$", "", host)
    account = re.sub(r"\.openai\.azure\.com$", "", account)
    account = re.sub(r"\.cognitiveservices\.azure\.com$", "", account)
    if not account or account == host:
        return None
    return f"https://{account}.openai.azure.com/"


def _get_client():
    global _client, _checked
    if _checked:
        return _client
    _checked = True
    try:
        from openai import AzureOpenAI

        endpoint = _embedding_endpoint()
        if not endpoint:
            _client = None
            return _client
        api_version = os.getenv("AZURE_EMBEDDING_API_VERSION", "2024-10-21")
        key = os.getenv("AZURE_AI_KEY")
        if key:
            _client = AzureOpenAI(
                azure_endpoint=endpoint,
                api_key=key,
                api_version=api_version,
            )
        else:
            from azure.identity import (
                DefaultAzureCredential,
                get_bearer_token_provider,
            )

            token_provider = get_bearer_token_provider(
                DefaultAzureCredential(),
                "https://cognitiveservices.azure.com/.default",
            )
            _client = AzureOpenAI(
                azure_endpoint=endpoint,
                azure_ad_token_provider=token_provider,
                api_version=api_version,
            )
    except Exception:  # noqa: BLE001
        _client = None
    return _client


def embedding_deployment() -> Optional[str]:
    return os.getenv("AZURE_EMBEDDING_DEPLOYMENT") or None


def is_configured() -> bool:
    return bool(embedding_deployment())


def chunk_text(text: str, chunk_size: int = 1200, overlap: int = 150) -> List[str]:
    """Split text into overlapping character windows on paragraph boundaries."""
    text = (text or "").strip()
    if not text:
        return []
    if len(text) <= chunk_size:
        return [text]

    chunks: List[str] = []
    start = 0
    length = len(text)
    while start < length:
        end = min(start + chunk_size, length)
        # Prefer to break on a paragraph/sentence boundary near the end.
        if end < length:
            window = text[start:end]
            for sep in ("\n\n", "\n", ". "):
                idx = window.rfind(sep)
                if idx > chunk_size * 0.5:
                    end = start + idx + len(sep)
                    break
        chunks.append(text[start:end].strip())
        if end >= length:
            break
        start = max(end - overlap, start + 1)
    return [c for c in chunks if c]


def embed_texts(texts: List[str]) -> Optional[List[List[float]]]:
    """Embed a list of texts. Returns None if embeddings are unavailable.

    Degrades gracefully (returns None) when the deployment is not configured or
    the embedding call fails (e.g. deployment not yet created), so callers fall
    back to keyword search and ingestion still stores text + verdicts.
    """
    deployment = embedding_deployment()
    if not deployment or not texts:
        return None
    client = _get_client()
    if client is None:
        return None
    try:
        response = client.embeddings.create(model=deployment, input=texts)
        return [item.embedding for item in response.data]
    except Exception as ex:  # noqa: BLE001
        print(f"[embeddings] embedding call failed, falling back: {ex}")
        return None


def embed_query(text: str) -> Optional[List[float]]:
    result = embed_texts([text])
    return result[0] if result else None
