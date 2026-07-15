"""HTTP API for the Baseerah screening service."""

import base64
import binascii
import json
import os
import tempfile
from typing import Any, Dict, List, Optional
from urllib.parse import unquote_to_bytes

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from pydantic import BaseModel

import db
import embeddings
from agent import (
    DEFAULT_OUTPUT_CURRENCY,
    DEFAULT_SCREENING_REQUEST,
    run_chat,
    run_first_pass,
    run_screening,
)
from functions import DEFAULT_DECK, analyze_pitch_deck, list_available_decks

app = FastAPI(title="Baseerah Screening Service", version="1.1.0")


class ScreenRequest(BaseModel):
    deck: Optional[str] = None
    message: Optional[str] = None
    thesis: Optional[str] = None
    startup: Optional[Dict[str, Any]] = None
    submission: Optional[Dict[str, Any]] = None
    form: Optional[Dict[str, Any]] = None
    file_name: Optional[str] = None
    file_data: Optional[str] = None
    output_currency: Optional[str] = None


class IngestRequest(BaseModel):
    deal_id: Optional[str] = None
    deck: Optional[str] = None
    file_name: Optional[str] = None
    file_data: Optional[str] = None
    blob_url: Optional[str] = None
    thesis: Optional[str] = None
    submission: Optional[Dict[str, Any]] = None
    output_currency: Optional[str] = None
    documents: Optional[List[Dict[str, Any]]] = None
    run_full_on_go: bool = True


class ChatRequest(BaseModel):
    question: str
    deal_id: Optional[str] = None
    conversation: Optional[str] = "default"
    history: Optional[List[Dict[str, str]]] = None
    persist: bool = False


@app.get("/healthz")
def healthz():
    return {
        "status": "ok",
        "supabase": db.is_configured(),
        "embeddings_configured": embeddings.is_configured(),
    }


@app.get("/decks")
def decks():
    return {"decks": list_available_decks(), "default": DEFAULT_DECK}


def _write_uploaded_file(file_name: Optional[str], file_data: Optional[str]) -> Optional[str]:
    if not file_name or not file_data:
        return None

    normalized = (file_data or "").strip()
    if not normalized:
        return None

    encoded = normalized
    if normalized.startswith("data:"):
        header, separator, payload = normalized.partition(",")
        if not separator:
            raise ValueError("Invalid data URL payload.")
        if ";base64" in header.lower():
            encoded = payload
        else:
            encoded = unquote_to_bytes(payload).decode("utf-8")

    try:
        raw_bytes = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError) as ex:
        raise ValueError("Unable to decode uploaded file data.") from ex

    suffix = os.path.splitext(file_name)[1] or ".pdf"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as handle:
        handle.write(raw_bytes)
        return handle.name


def _extract_markdown(deck: Optional[str], uploaded_file_path: Optional[str]) -> str:
    target = uploaded_file_path or deck or DEFAULT_DECK
    payload = analyze_pitch_deck(target)
    data = json.loads(payload) if isinstance(payload, str) else payload
    if isinstance(data, dict) and data.get("error"):
        raise ValueError(data["error"])
    markdown = (data or {}).get("markdown", "") if isinstance(data, dict) else ""
    if not markdown.strip():
        raise ValueError("Document analysis returned no readable content.")
    return markdown


def _safe_int(value: Any) -> Optional[int]:
    try:
        return int(round(float(value)))
    except (TypeError, ValueError):
        return None


def _store_embeddings(
    deal_id: Optional[str],
    document_id: Optional[str],
    text: str,
    deal_name: str,
    source_file: Optional[str] = None,
) -> int:
    if not db.is_configured() or not deal_id:
        return 0
    chunks = embeddings.chunk_text(text)
    if not chunks:
        return 0
    vectors = embeddings.embed_texts(chunks)
    rows: List[Dict[str, Any]] = []
    for i, chunk in enumerate(chunks):
        row: Dict[str, Any] = {
            "deal_id": deal_id,
            "document_id": document_id,
            "chunk_index": i,
            "content": chunk,
            "metadata": {"deal_name": deal_name, "source_file": source_file},
        }
        if vectors is not None:
            row["embedding"] = vectors[i]
        rows.append(row)
    return db.insert_chunks(rows)


def _fallback_business_summary(markdown: str, company_name: str) -> str:
    text = " ".join((markdown or "").split())
    if not text:
        return f"{company_name} is a startup under review."
    snippet = text[:260].strip()
    return snippet if snippet.endswith(".") else f"{snippet}."


def _ensure_business_summary(verdict: Dict[str, Any], markdown: str, company_name: str) -> Dict[str, Any]:
    if isinstance(verdict.get("business_summary"), str) and verdict["business_summary"].strip():
        return verdict
    updated = dict(verdict)
    updated["business_summary"] = _fallback_business_summary(markdown, company_name)
    return updated


@app.post("/screen")
def screen(request: ScreenRequest):
    uploaded_file_path = None
    markdown = ""
    try:
        uploaded_file_path = _write_uploaded_file(request.file_name, request.file_data)
        markdown = _extract_markdown(request.deck, uploaded_file_path)
        result = run_screening(
            deck=request.deck or DEFAULT_DECK,
            message=request.message or DEFAULT_SCREENING_REQUEST,
            thesis=request.thesis,
            output_currency=request.output_currency or DEFAULT_OUTPUT_CURRENCY,
            submission_context={
                "startup": request.startup,
                "submission": request.submission,
                "form": request.form,
            },
            deck_text=markdown,
        )
        verdict = _ensure_business_summary(
            result["verdict"],
            markdown,
            ((result.get("verdict") or {}).get("company_name") or "This company"),
        )
    except Exception as ex:  # noqa: BLE001
        return JSONResponse(status_code=500, content={"error": str(ex)})
    finally:
        if uploaded_file_path and os.path.exists(uploaded_file_path):
            os.remove(uploaded_file_path)

    return {
        "verdict": verdict,
        "raw": result.get("raw"),
        "deck": result.get("deck"),
        "thesis": result.get("thesis"),
    }


@app.post("/first_pass")
def first_pass(request: IngestRequest):
    uploaded_file_path = None
    try:
        uploaded_file_path = _write_uploaded_file(request.file_name, request.file_data)
        markdown = _extract_markdown(request.deck, uploaded_file_path)
        gate = run_first_pass(
            deck_text=markdown,
            thesis=request.thesis,
            submission_context={"submission": request.submission},
        )
    except Exception as ex:  # noqa: BLE001
        return JSONResponse(status_code=500, content={"error": str(ex)})
    finally:
        if uploaded_file_path and os.path.exists(uploaded_file_path):
            os.remove(uploaded_file_path)
    return gate


@app.post("/ingest")
def ingest(request: IngestRequest):
    """Full pipeline: extract -> first_pass -> (GO) full screen -> embed + persist."""
    uploaded_file_paths: List[str] = []
    deal_id = request.deal_id
    deal_name = "Untitled deal"
    if request.submission and request.submission.get("name"):
        deal_name = str(request.submission["name"])
    elif request.deck:
        deal_name = os.path.splitext(os.path.basename(request.deck))[0]
    elif request.file_name:
        deal_name = os.path.splitext(request.file_name)[0]

    try:
        document_inputs = request.documents or []
        if not document_inputs:
            document_inputs = [
                {
                    "file_name": request.file_name,
                    "file_data": request.file_data,
                    "deck": request.deck,
                    "blob_url": request.blob_url,
                }
            ]

        extracted_docs: List[Dict[str, Any]] = []
        for idx, item in enumerate(document_inputs):
            source_name = (
                (item or {}).get("file_name")
                or (item or {}).get("deck")
                or f"document_{idx + 1}"
            )
            uploaded = _write_uploaded_file(
                (item or {}).get("file_name"),
                (item or {}).get("file_data"),
            )
            if uploaded:
                uploaded_file_paths.append(uploaded)
            markdown = _extract_markdown((item or {}).get("deck"), uploaded)
            extracted_docs.append(
                {
                    "source_name": source_name,
                    "blob_url": (item or {}).get("blob_url"),
                    "markdown": markdown,
                    "document_id": None,
                }
            )

        if not extracted_docs:
            raise ValueError("No screenable documents were provided for ingestion.")

        combined_markdown = "\n\n".join(
            f"## SOURCE DOCUMENT: {doc['source_name']}\n\n{doc['markdown']}"
            for doc in extracted_docs
        )

        if db.is_configured() and deal_id:
            for doc in extracted_docs:
                doc["document_id"] = db.insert_document(
                    {
                        "deal_id": deal_id,
                        "file_name": doc["source_name"],
                        "blob_url": doc.get("blob_url"),
                        "content_type": "text/markdown",
                        "extracted_text": doc["markdown"][:100000],
                    }
                )

        # 1. First-pass gate.
        gate = run_first_pass(
            deck_text=combined_markdown,
            thesis=request.thesis,
            submission_context={"submission": request.submission},
        )
        if db.is_configured() and deal_id:
            db.insert_screening(
                {
                    "deal_id": deal_id,
                    "kind": "first_pass",
                    "decision": gate["decision"],
                    "reason": gate.get("reason"),
                    "thesis": gate.get("thesis"),
                    "raw": gate.get("raw"),
                }
            )
            db.update_deal(deal_id, {"status": "first_pass", "stage": gate.get("stage")})

        full_result = None
        if gate["decision"] == "GO" and request.run_full_on_go:
            result = run_screening(
                thesis=request.thesis,
                submission_context={"submission": request.submission},
                deck_text=combined_markdown,
                output_currency=request.output_currency or DEFAULT_OUTPUT_CURRENCY,
            )
            verdict = _ensure_business_summary(
                result["verdict"],
                combined_markdown,
                (result["verdict"] or {}).get("company_name") or deal_name,
            )
            full_result = verdict
            if db.is_configured() and deal_id:
                db.insert_screening(
                    {
                        "deal_id": deal_id,
                        "kind": "full",
                        "decision": verdict.get("recommendation"),
                        "recommendation": verdict.get("recommendation"),
                        "weighted_total_score": _safe_int(verdict.get("weighted_total_score")),
                        "thesis": result.get("thesis"),
                        "reason": verdict.get("recommendation_rationale"),
                        "verdict": verdict,
                        "raw": result.get("raw"),
                    }
                )
                db.update_deal(deal_id, {"status": "screened"})
        elif db.is_configured() and deal_id:
            db.update_deal(deal_id, {"status": "passed"})

        # 2. Embed for RAG.
        chunk_count = 0
        for doc in extracted_docs:
            chunk_count += _store_embeddings(
                deal_id,
                doc.get("document_id"),
                doc["markdown"],
                deal_name,
                source_file=doc["source_name"],
            )

    except Exception as ex:  # noqa: BLE001
        return JSONResponse(status_code=500, content={"error": str(ex)})
    finally:
        for uploaded_file_path in uploaded_file_paths:
            if uploaded_file_path and os.path.exists(uploaded_file_path):
                os.remove(uploaded_file_path)

    return {
        "deal_id": deal_id,
        "first_pass": gate,
        "full_verdict": full_result,
        "business_summary": (full_result or {}).get("business_summary"),
        "chunks_indexed": chunk_count,
        "documents_processed": len(extracted_docs),
        "embeddings_enabled": embeddings.is_configured(),
        "persisted": db.is_configured(),
    }


@app.post("/chat")
def chat(request: ChatRequest):
    try:
        query_vec = embeddings.embed_query(request.question)
        if query_vec is not None:
            blocks = db.match_chunks(query_vec, match_count=8, deal_filter=request.deal_id)
        else:
            blocks = db.keyword_chunks(request.question, match_count=8, deal_filter=request.deal_id)

        context_blocks = [
            {
                "content": b.get("content", ""),
                "deal_id": b.get("deal_id"),
                "deal_name": (b.get("metadata") or {}).get("deal_name"),
            }
            for b in blocks
        ]

        # Prepend a portfolio overview so the assistant has memory of every
        # deal's verdict (recommendations/scores), not just retrieved chunks.
        summary = db.portfolio_summary()
        if summary:
            lines = ["Portfolio overview (all screened deals and their verdicts):"]
            for s in summary:
                lines.append(
                    f"- {s.get('name')}: first_pass={s.get('first_pass_decision') or 'n/a'}, "
                    f"recommendation={s.get('recommendation') or 'pending'}, "
                    f"score={s.get('weighted_total_score') if s.get('weighted_total_score') is not None else 'n/a'}, "
                    f"stage={s.get('stage') or 'n/a'}"
                    + (f". Reason: {s.get('reason')}" if s.get("reason") else "")
                )
            context_blocks.insert(
                0,
                {
                    "content": "\n".join(lines),
                    "deal_id": None,
                    "deal_name": "PORTFOLIO OVERVIEW",
                },
            )

        history = request.history or db.recent_chat(request.conversation or "default")
        answer = run_chat(request.question, context_blocks, history=history)

        if request.persist:
            db.insert_chat(request.conversation or "default", "user", request.question)
            db.insert_chat(request.conversation or "default", "assistant", answer)
    except Exception as ex:  # noqa: BLE001
        return JSONResponse(status_code=500, content={"error": str(ex)})

    return {
        "answer": answer,
        "sources": [
            {"deal_id": b["deal_id"], "deal_name": b["deal_name"]}
            for b in context_blocks
            if b.get("deal_id")
        ],
        "retrieval": "vector" if query_vec is not None else "keyword",
    }
