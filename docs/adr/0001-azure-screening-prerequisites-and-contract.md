# Azure screening prerequisites and Series A v1 contract

Status: accepted.

For the first screening slice, we standardize on Azure Document Intelligence (`prebuilt-layout`, with `prebuilt-read` fallback) for extraction provenance and Claude Opus 4.8 served via Azure AI model inference for scoring, orchestrated with `langchain-azure-ai`. Because `langchain-azure-ai` is Python-only, screening runs in a small Python sidecar that the Next.js app calls over HTTP through `SCREENING_SERVICE_URL`, preserving a clear runtime boundary and keeping transport concerns out of screening domain logic.

The screening environment contract is fixed to `AZURE_INFERENCE_ENDPOINT`, `AZURE_INFERENCE_CREDENTIAL`, `AZURE_AI_MODEL_NAME`, `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT`, `AZURE_DOCUMENT_INTELLIGENCE_KEY`, and `SCREENING_SERVICE_URL`, as documented in `.env.example`. Local development uses real Azure credentials in `.env.local` (not mocked model services) so integration behavior matches production APIs early.

Canonical Series A response contract (v1):

```json
{
  "screeningScore": 78,
  "recommendation": "review",
  "subscores": {
    "arr": {
      "score": 82,
      "value": 2400000,
      "confidence": "High",
      "provenance": {
        "sourceType": "document",
        "sourceName": "deck-q1.pdf",
        "location": "Page 12, line 4"
      }
    },
    "growthRate": {
      "score": 74,
      "value": 0.11,
      "confidence": "Medium",
      "provenance": {
        "sourceType": "document",
        "sourceName": "financial-model.xlsx",
        "location": "Sheet Metrics, row 18"
      }
    },
    "churnRate": {
      "score": 69,
      "value": 0.032,
      "confidence": "Medium",
      "provenance": {
        "sourceType": "document",
        "sourceName": "kpi-report.docx",
        "location": "Paragraph 9"
      }
    }
  },
  "summary": "Solid ARR and growth with manageable churn for Series A range.",
  "risks": [
    "Customer concentration appears elevated in latest quarter."
  ],
  "missingData": [
    "No independently audited retention cohort table attached."
  ],
  "evidence": [
    {
      "sourceName": "deck-q1.pdf",
      "snippet": "ARR reached $2.4M annualized as of Q1."
    }
  ]
}
```

In v1, `subscores` include only ARR, month-over-month growth rate, and churn rate; Founder Ownership is explicitly excluded. `provenance.sourceType` reserves `online` for future grounding, but v1 only emits `document`.
