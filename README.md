# Baseerah Web App

Next.js application for intake, startup screening, and analyst workflow, with an
automated pitch-deck ingestion pipeline and a RAG chatbot over screened deals.

## Features

- **Email ingestion** — founders email a deck to `deals@baseerah.dev`; it is
  uploaded to blob, a deal is created in Supabase, and screening runs
  automatically. See [`docs/email-ingestion.md`](docs/email-ingestion.md).
- **Auto first-pass screen** — a cheap LLM gate returns GO/NO-GO with reasoning
  against the fund thesis. GO auto-triggers the full screening report.
- **Deals chatbot** — RAG (pgvector) with memory over the actual deal documents.
- **Supabase source of truth** — deals, screening verdicts, document chunks, and
  chat history all live in Supabase; the VC UI reads from it.

## Quick run (short version)

1. Install Node dependencies:
   ```bash
   npm install
   ```
2. Create env file and fill required values:
   ```bash
   copy .env.example .env
   ```
3. Start blob emulator (Terminal 1):
   ```bash
   npm run dev:azure
   ```
4. Start screening service (Terminal 2):
   ```bash
   cd screening_service
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   uvicorn app:app --host 127.0.0.1 --port 8000 --reload
   ```
5. Start web app (Terminal 3):
   ```bash
   npm run dev
   ```

Open `http://localhost:3000`.

## Local setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in values.
3. Set up Supabase (creates the schema): follow
   [`docs/supabase-setup.md`](docs/supabase-setup.md).
4. Start local blob emulation (Azurite):
   ```bash
   npm run dev:azure
   ```
5. Run the screening sidecar (required for ingestion/screening/chat):
   ```bash
   cd screening_service
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   uvicorn app:app --host 127.0.0.1 --port 8000 --reload
   ```
6. Run the app:
   ```bash
   npm run dev
   ```

## Seeding dummy deals

With the app, Azurite, and the screening service running:

```bash
npm run seed
```

This uploads every deck in `screening_service/data/Deals/` through the inbound
webhook, screens each one, and stores the results. Then open `/vc/deals` to see
the verdicts and `/vc/chat` to ask questions about the portfolio.

To send a single mock email instead:

```bash
npm run send-mock-email -- --file "screening_service/data/Deals/TopDownQuickBite/pitch_deck.pdf"
```

## VC UI routes

- `/vc/deals` — list of ingested deals + latest verdict.
- `/vc/deals/[id]` — deal detail, documents, and full screening verdict.
- `/vc/chat` — chatbot with RAG memory over the deals.
- `/vc/settings` — founder thesis + uploadable due-diligence template settings.

## Screening service endpoints (Python sidecar)

- `GET /healthz` — status (Supabase + embeddings configured).
- `POST /first_pass` — cheap GO/NO-GO gate.
- `POST /ingest` — extract → first-pass → (GO) full screen → embed + store.
- `POST /chat` — RAG answer over stored chunks + chat memory.
- `POST /screen`, `GET /decks` — full screening / deck listing.
- `POST /api/deals/[id]/due-diligence` — generate markdown due-diligence report from default/custom template.

## Azure screening prerequisites (v1)

Issue #1 decisions are recorded in `docs/adr/0001-azure-screening-prerequisites-and-contract.md`.

Highlights:
- Azure Document Intelligence uses `prebuilt-layout` (fallback `prebuilt-read`) to keep line/bounding-region provenance.
- The screening model is served through Azure AI model inference.
- Screening runtime boundary is a Python sidecar service called by Next.js over HTTP via `SCREENING_SERVICE_URL`.
- Local development uses real Azure credentials from `.env` for inference and Document Intelligence.

## Environment variables

Documented in `.env.example`. Key groups:

- **Screening (Azure):** `PROJECT_ENDPOINT`, `MODEL_DEPLOYMENT_NAME`,
  `AZURE_AI_KEY`, `DOC_INTELLIGENCE_ENDPOINT`, `DOC_INTELLIGENCE_KEY`,
  `AZURE_EMBEDDING_DEPLOYMENT` (for RAG; degrades to keyword search if unset),
  `DEFAULT_OUTPUT_CURRENCY` (optional, defaults to `USD` for screening metrics).
- **Supabase:** `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`.
- **Ingestion:** `INBOUND_EMAIL_SECRET`, `SCREENING_SERVICE_URL`, blob connection.
