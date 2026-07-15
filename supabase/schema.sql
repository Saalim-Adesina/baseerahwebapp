-- Baseerah screening prototype schema for Supabase (Postgres + pgvector)
-- Run this in the Supabase SQL editor (see docs/supabase-setup.md).

-- 1. Extensions -------------------------------------------------------------
create extension if not exists "pgcrypto";   -- gen_random_uuid()
create extension if not exists "vector";      -- pgvector embeddings

-- 2. Deals ------------------------------------------------------------------
create table if not exists public.deals (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  source        text not null default 'manual',   -- email | manual | seed
  sender_email  text,
  subject       text,
  stage         text,                              -- claimed / inferred funding stage
  status        text not null default 'new',       -- new | first_pass | screened | passed
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  raw_meta      jsonb not null default '{}'::jsonb
);

-- 3. Documents attached to a deal ------------------------------------------
create table if not exists public.deal_documents (
  id             uuid primary key default gen_random_uuid(),
  deal_id        uuid not null references public.deals(id) on delete cascade,
  file_name      text not null,
  blob_url       text,
  content_type   text,
  extracted_text text,
  created_at     timestamptz not null default now()
);

-- 4. Screening runs (first_pass + full) ------------------------------------
create table if not exists public.screenings (
  id                  uuid primary key default gen_random_uuid(),
  deal_id             uuid not null references public.deals(id) on delete cascade,
  kind                text not null,               -- first_pass | full
  decision            text,                        -- GO | NO_GO (first_pass) or recommendation (full)
  recommendation      text,                        -- STRONG_PURSUE | PURSUE | EXPLORE | PASS | STRONG_PASS | NOT_APPLICABLE
  weighted_total_score int,
  thesis              text,
  reason              text,
  verdict             jsonb,                       -- full structured verdict (full runs)
  raw                 text,
  created_at          timestamptz not null default now()
);

-- 5. Document chunks + embeddings for RAG ----------------------------------
create table if not exists public.document_chunks (
  id           uuid primary key default gen_random_uuid(),
  deal_id      uuid not null references public.deals(id) on delete cascade,
  document_id  uuid references public.deal_documents(id) on delete cascade,
  chunk_index  int not null default 0,
  content      text not null,
  embedding    vector(1536),
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

create index if not exists document_chunks_embedding_idx
  on public.document_chunks
  using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

create index if not exists document_chunks_deal_idx
  on public.document_chunks (deal_id);

-- 6. Chat history (chatbot memory) -----------------------------------------
create table if not exists public.chat_messages (
  id            uuid primary key default gen_random_uuid(),
  conversation  text not null default 'default',
  role          text not null,                     -- user | assistant
  content       text not null,
  created_at    timestamptz not null default now()
);

create index if not exists chat_messages_conversation_idx
  on public.chat_messages (conversation, created_at);

-- 6b. Billing profile (free vs paid analyst tier) --------------------------
create table if not exists public.billing_profiles (
  user_id           uuid primary key,
  email             text,
  polar_customer_id text,
  paid              boolean not null default false,
  tier              text not null default 'free',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- 7. Vector similarity search RPC ------------------------------------------
-- Returns the most similar chunks. Pass deal_filter = null to search all deals.
create or replace function public.match_document_chunks (
  query_embedding vector(1536),
  match_count int default 8,
  deal_filter uuid default null
)
returns table (
  id uuid,
  deal_id uuid,
  document_id uuid,
  content text,
  metadata jsonb,
  similarity float
)
language sql stable
as $$
  select
    dc.id,
    dc.deal_id,
    dc.document_id,
    dc.content,
    dc.metadata,
    1 - (dc.embedding <=> query_embedding) as similarity
  from public.document_chunks dc
  where dc.embedding is not null
    and (deal_filter is null or dc.deal_id = deal_filter)
  order by dc.embedding <=> query_embedding
  limit match_count;
$$;

-- 8. updated_at trigger for deals ------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists deals_set_updated_at on public.deals;
create trigger deals_set_updated_at
  before update on public.deals
  for each row execute function public.set_updated_at();

drop trigger if exists billing_profiles_set_updated_at on public.billing_profiles;
create trigger billing_profiles_set_updated_at
  before update on public.billing_profiles
  for each row execute function public.set_updated_at();

-- 9. (Prototype) Row Level Security -----------------------------------------
-- For the prototype we access Supabase from trusted server code using the
-- service role key, which bypasses RLS. Leave RLS disabled for simplicity.
-- If you later expose these tables to the browser anon key, enable RLS and add
-- policies. Example (kept commented out):
--
-- alter table public.deals enable row level security;
-- create policy "read deals" on public.deals for select using (true);
