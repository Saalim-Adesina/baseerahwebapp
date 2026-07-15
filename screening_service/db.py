"""Supabase client + persistence helpers for the screening service.

The client is optional: if SUPABASE_URL / SUPABASE_SECRET_KEY are not set the
helpers no-op (returning None) so the service still runs for local testing
without a database. The legacy SUPABASE_SERVICE_ROLE_KEY is honored as a
fallback.
"""

import os
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv

load_dotenv()

_client = None
_checked = False


def get_client():
    """Return a cached Supabase client, or None if not configured."""
    global _client, _checked
    if _checked:
        return _client
    _checked = True

    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SECRET_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        _client = None
        return None

    try:
        from supabase import create_client

        _client = create_client(url, key)
    except Exception:  # noqa: BLE001 - never break the request path on config issues
        _client = None
    return _client


def is_configured() -> bool:
    return get_client() is not None


def upsert_deal(deal: Dict[str, Any]) -> Optional[str]:
    """Insert a deal (or return existing id if 'id' provided). Returns deal id."""
    client = get_client()
    if not client:
        return deal.get("id")
    if deal.get("id"):
        client.table("deals").update(
            {k: v for k, v in deal.items() if k != "id"}
        ).eq("id", deal["id"]).execute()
        return deal["id"]
    res = client.table("deals").insert(deal).execute()
    return res.data[0]["id"] if res.data else None


def update_deal(deal_id: str, patch: Dict[str, Any]) -> None:
    client = get_client()
    if client and deal_id:
        client.table("deals").update(patch).eq("id", deal_id).execute()


def insert_document(document: Dict[str, Any]) -> Optional[str]:
    client = get_client()
    if not client:
        return None
    res = client.table("deal_documents").insert(document).execute()
    return res.data[0]["id"] if res.data else None


def insert_screening(screening: Dict[str, Any]) -> Optional[str]:
    client = get_client()
    if not client:
        return None
    res = client.table("screenings").insert(screening).execute()
    return res.data[0]["id"] if res.data else None


def insert_chunks(chunks: List[Dict[str, Any]]) -> int:
    client = get_client()
    if not client or not chunks:
        return 0
    client.table("document_chunks").insert(chunks).execute()
    return len(chunks)


def match_chunks(
    query_embedding: List[float],
    match_count: int = 8,
    deal_filter: Optional[str] = None,
) -> List[Dict[str, Any]]:
    client = get_client()
    if not client:
        return []
    res = client.rpc(
        "match_document_chunks",
        {
            "query_embedding": query_embedding,
            "match_count": match_count,
            "deal_filter": deal_filter,
        },
    ).execute()
    return res.data or []


def keyword_chunks(query: str, match_count: int = 8, deal_filter: Optional[str] = None) -> List[Dict[str, Any]]:
    """Fallback retrieval when embeddings are unavailable: naive ILIKE search."""
    client = get_client()
    if not client:
        return []
    q = client.table("document_chunks").select("id,deal_id,document_id,content,metadata")
    if deal_filter:
        q = q.eq("deal_id", deal_filter)
    terms = [t for t in query.split() if len(t) > 3][:5]
    if terms:
        q = q.ilike("content", f"%{terms[0]}%")
    res = q.limit(match_count).execute()
    return res.data or []


def recent_chat(conversation: str = "default", limit: int = 10) -> List[Dict[str, Any]]:
    client = get_client()
    if not client:
        return []
    res = (
        client.table("chat_messages")
        .select("role,content,created_at")
        .eq("conversation", conversation)
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return list(reversed(res.data or []))


def insert_chat(conversation: str, role: str, content: str) -> None:
    client = get_client()
    if client:
        client.table("chat_messages").insert(
            {"conversation": conversation, "role": role, "content": content}
        ).execute()


def list_deals_with_screenings() -> List[Dict[str, Any]]:
    client = get_client()
    if not client:
        return []
    res = client.table("deals").select("*").order("created_at", desc=True).execute()
    return res.data or []


def portfolio_summary() -> List[Dict[str, Any]]:
    """Return a compact per-deal verdict summary for chatbot context.

    One row per deal with its latest first-pass decision and full-screening
    recommendation/score/reason, so the assistant has memory of every deal's
    verdict (not just the retrieved document chunks).
    """
    client = get_client()
    if not client:
        return []

    deals = (
        client.table("deals")
        .select("id,name,stage,status")
        .order("created_at", desc=True)
        .execute()
        .data
        or []
    )
    screenings = (
        client.table("screenings")
        .select("deal_id,kind,decision,recommendation,weighted_total_score,reason,created_at")
        .order("created_at", desc=True)
        .execute()
        .data
        or []
    )

    latest: Dict[str, Dict[str, Dict[str, Any]]] = {}
    for s in screenings:
        bucket = latest.setdefault(s["deal_id"], {})
        if s["kind"] not in bucket:  # first seen = newest (desc order)
            bucket[s["kind"]] = s

    summary: List[Dict[str, Any]] = []
    for d in deals:
        buckets = latest.get(d["id"], {})
        full = buckets.get("full") or {}
        first = buckets.get("first_pass") or {}
        summary.append(
            {
                "deal_id": d["id"],
                "name": d.get("name"),
                "stage": d.get("stage"),
                "status": d.get("status"),
                "first_pass_decision": first.get("decision"),
                "recommendation": full.get("recommendation"),
                "weighted_total_score": full.get("weighted_total_score"),
                "reason": full.get("reason") or first.get("reason"),
            }
        )
    return summary
