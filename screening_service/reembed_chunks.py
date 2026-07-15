"""One-off: backfill embeddings for existing document_chunks in Supabase.

Reads all chunks (optionally only those with NULL embedding), embeds their
content with the configured Azure embedding deployment, and updates each row.
Run: .venv\\Scripts\\python.exe reembed_chunks.py
"""

import sys

import db
import embeddings


BATCH = 64


def main(only_missing: bool = True) -> int:
    client = db.get_client()
    if not client:
        print("Supabase not configured; aborting.")
        return 1
    if not embeddings.is_configured():
        print("Embeddings not configured; aborting.")
        return 1

    q = client.table("document_chunks").select("id,content,embedding")
    if only_missing:
        q = q.is_("embedding", "null")
    rows = q.execute().data or []
    print(f"Found {len(rows)} chunk(s) to embed.")
    if not rows:
        return 0

    updated = 0
    for i in range(0, len(rows), BATCH):
        batch = rows[i : i + BATCH]
        vectors = embeddings.embed_texts([r["content"] for r in batch])
        if not vectors:
            print("Embedding call returned None; aborting.")
            return 1
        for row, vec in zip(batch, vectors):
            client.table("document_chunks").update({"embedding": vec}).eq(
                "id", row["id"]
            ).execute()
            updated += 1
        print(f"  embedded {updated}/{len(rows)}")

    print(f"Done. Updated {updated} chunk(s).")
    return 0


if __name__ == "__main__":
    only_missing = "--all" not in sys.argv
    raise SystemExit(main(only_missing=only_missing))
