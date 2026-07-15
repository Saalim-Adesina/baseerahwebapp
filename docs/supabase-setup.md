# Supabase setup (prototype)

Supabase is the source of truth for deals, screening verdicts, and the RAG
embeddings used by the deals chatbot. This walks you through a free project.

## 1. Create the project
1. Go to https://supabase.com and sign in (GitHub login is fine).
2. Click **New project**.
   - Name: `baseerah-screening` (anything).
   - Database password: generate one and save it.
   - Region: pick the one closest to you.
3. Wait ~2 minutes for it to provision.

## 2. Create the schema
1. In the project, open **SQL Editor** (left sidebar) → **New query**.
2. Paste the entire contents of [`supabase/schema.sql`](../supabase/schema.sql).
3. Click **Run**. You should see "Success. No rows returned".
   - This enables `pgvector`, creates the `deals`, `deal_documents`,
     `screenings`, `document_chunks`, `chat_messages` tables and the
     `match_document_chunks` vector-search function.

> Note: the `document_chunks.embedding` column is `vector(1536)` to match
> `text-embedding-3-small` / `text-embedding-3-large` (1536-dim) output. If you
> deploy a model with different dimensions, change the `1536` in `schema.sql`
> (the column **and** the RPC signature) before running it.

## 3. Grab the keys
Open **Project Settings → API Keys** and copy:
- **Project URL** (from Settings → API / Data API) → `SUPABASE_URL`
- **Publishable key** (`sb_publishable_...`) → `SUPABASE_PUBLISHABLE_KEY`
- **Secret key** (`sb_secret_...`) → `SUPABASE_SECRET_KEY` (keep secret; server-only)

> These are Supabase's newer API keys. If your project still shows legacy
> `anon` / `service_role` JWT keys, click **Create new API keys** (or use the
> API Keys tab) to generate publishable/secret keys. The code still accepts the
> legacy `service_role` key as a fallback, but the new secret key is preferred.

## 4. Put them in your env files
Add to the repo root `.env` (used by Next.js) — see `.env.example`:

```
SUPABASE_URL="https://<your-project-ref>.supabase.co"
SUPABASE_PUBLISHABLE_KEY="sb_publishable_..."
SUPABASE_SECRET_KEY="sb_secret_..."
```

Add these two to `screening_service/.env` (the Python service also writes
to Supabase):

```
SUPABASE_URL="https://<your-project-ref>.supabase.co"
SUPABASE_SECRET_KEY="sb_secret_..."
```

## 5. Embeddings deployment
The chatbot needs an embedding model. In Azure AI Foundry, deploy an embeddings
model (e.g. `text-embedding-3-small`) and set in `screening_service/.env`:

```
AZURE_EMBEDDING_DEPLOYMENT="text-embedding-3-small"
```

If this is not set, ingestion still stores deal text and screening verdicts —
it just skips vectorization, and the chatbot falls back to keyword matching over
stored chunks.

## 6. Verify
From the repo root, with the Python service running:

```
npm run seed        # uploads the dummy Deals folder + ingests them
```

Then open the app at `/vc/deals` — you should see the seeded deals with
screening verdicts, and `/vc/chat` should answer questions about them.
