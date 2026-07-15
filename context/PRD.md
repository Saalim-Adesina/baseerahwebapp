## Problem Statement

The product can collect intake submissions and uploaded diligence files, but it cannot yet turn those inputs into a fast, analyst-usable screening result. Screening a Series A startup still requires manual review of decks and supporting documents, which keeps deal triage slow and inconsistent. The immediate need is a minimum working screening product that creates a startup record at intake, lets an analyst trigger screening on demand, extracts uploaded PDF, DOCX, and XLSX files, scores the startup with Claude Opus 4.8 served via the firm's Azure resource, and shows the latest result on the startup detail page without blocking intake when AI processing fails.

## Solution

Build a Series A-first screening workflow around the existing intake flow and deep-module pattern. Intake creates an Intake Startup immediately from the submission and stores its files. An analyst can then use a Manual Screening Trigger to run synchronous document extraction with Azure Document Intelligence and scoring with Claude Opus 4.8, served via the firm's Azure resource and orchestrated through the langchain-azure-ai framework. The screening run produces a Screening Score, Screening Recommendation, Screening Evidence, and Series A subscores for ARR, month-over-month growth rate, and churn rate. Every subscore carries its own confidence rating (Low, Medium, or High) and provenance that names the source document (and the line or location within it) the value was extracted from. The startup detail page becomes the first Screening Review Surface, showing the latest result while preserving Screening History behind the scenes. If extraction or scoring fails, the submission and startup still succeed and the failed run is recorded for later review.

## User Stories

1. As an analyst, I want an intake submission to create an Intake Startup immediately, so that every incoming deal has a durable startup record from the start.
2. As an analyst, I want the Claimed Stage captured in the submission, so that the screening workflow knows which rubric to use.
3. As an operator, I want uploaded PDF, DOCX, and XLSX files to remain part of the intake flow, so that the screening workflow can use the same diligence materials applicants already provide.
4. As an analyst, I want Series A to be the first supported rubric, so that the product ships quickly against the deal stage best supported by the current data model.
5. As an analyst, I want a Manual Screening Trigger, so that I can control when AI cost is incurred and rerun analysis when needed.
6. As an analyst, I want screening to run against startup metadata plus uploaded documents, so that the score reflects both explicit form inputs and diligence files.
7. As an analyst, I want Hybrid Metric Intake, so that ARR, month-over-month growth rate, and churn rate can be supplied explicitly when known or recovered from documents when missing.
8. As an analyst, I want a Screening Score returned as a composite score, so that I can rank incoming Series A startups quickly.
9. As an analyst, I want criterion-level Screening Subscores for ARR, month-over-month growth rate, and churn rate, so that I can understand why the composite score landed where it did.
10. As an analyst, I want a Screening Recommendation label such as strong-fit, review, or weak-fit, so that I can triage the queue quickly without turning the score into an automatic decision.
11. As an analyst, I want each subscore to carry its own confidence rating of Low, Medium, or High, so that I can tell which metrics the model was sure about and which need verification.
12. As an analyst, I want each extracted metric to carry provenance naming the source document and the specific line or location it came from, so that I can trace every number back to its origin.
13. As an analyst, I want Screening Evidence returned with summary, risks, missing-data signals, and cited snippets, so that I can trust and verify the model output.
14. As an analyst, I want the screening result to appear on the startup detail page, so that the first review surface is attached to the real deal record rather than a temporary console.
15. As an analyst, I want to see screening status such as not-run, running, succeeded, or failed, so that I know whether the current startup has a usable result.
16. As an analyst, I want Non-Blocking Screening, so that intake never fails just because extraction or scoring fails.
17. As an operator, I want a failed screening run recorded, so that AI failures can be reviewed and debugged without losing the deal.
18. As an analyst, I want Screening History preserved across reruns, so that prompt or extraction changes do not destroy previous results.
19. As an analyst, I want the first UI to show only the latest run, so that the initial review surface stays small and shippable.
20. As an analyst, I want Stale Screening when startup fields or uploaded files change, so that I know the current score is out of date and needs a rerun.
21. As an analyst, I want stale results to require a manual rerun, so that the first version does not hide cost or trigger surprise automation.
22. As a product owner, I want the first version to avoid configurable lens management, so that implementation focuses on a working screening product rather than settings and abstractions.
23. As a developer, I want document extraction encapsulated behind a narrow module, so that Azure Document Intelligence integration is isolated and testable.
24. As a developer, I want scoring encapsulated behind a narrow module, so that prompts, response parsing, and model calls can evolve without leaking into routes or UI.
25. As a developer, I want a screening orchestration module that assembles the Screening Packet and persists results, so that the end-to-end behavior is owned in one deep module.
26. As a developer, I want the manual trigger route to remain a thin transport adapter, so that HTTP concerns do not absorb business logic.
27. As a developer, I want intake-to-startup creation extracted into a stable module boundary, so that startup creation rules can be tested independently of the route.
28. As an engineer, I want the startup detail page to stay minimal in v1, so that the first UI focuses on the information analysts actually need to act.
29. As an analyst, I want missing quantitative metrics to be called out explicitly, so that I know whether a weak score came from poor startup quality or incomplete evidence.
30. As an engineer, I want scoring output to use strict machine-shaped JSON, so that parsing, persistence, and UI rendering remain predictable.
31. As a product owner, I want the first screening slice to use only Azure Document Intelligence and Claude Opus 4.8 via the firm's Azure resource, so that the product ships before retrieval, web grounding, and broader agent orchestration are introduced.
32. As an analyst, I want intake, startup creation, and manual screening to work with the current file constraints and local development setup, so that the feature can be validated before broader production hardening.

## Implementation Decisions

- Public intake will continue to accept PDF, DOCX, and XLSX uploads and will now create an Intake Startup immediately after submission succeeds.
- The Claimed Stage provided in the intake submission will select the screening rubric in v1. The first supported rubric is Series A only.
- The first version will not introduce configurable lens management. The Series A rubric is hardcoded in application code so the product can ship quickly.
- Hybrid Metric Intake will allow ARR, month-over-month growth rate, and churn rate to be supplied explicitly when known, while the screening flow attempts to recover missing values from uploaded documents. The Founder Ownership subscore is not applicable at this stage and is excluded from v1.
- Growth rate is interpreted as a month-over-month figure throughout intake, scoring, and display.
- Screening will be started through a Manual Screening Trigger rather than automatically during submission. This keeps intake and analysis failures decoupled and avoids long-running submission requests.
- Screening will be Non-Blocking. Submission and startup creation succeed even if extraction or scoring fails. Failures are recorded as screening runs rather than returned as fatal intake errors.
- A startup creation module should map intake payloads into the startup record and connect uploaded files to that deal record.
- A document extraction module should encapsulate Azure Document Intelligence calls and return extracted text in a simple interface suitable for screening orchestration. The recommended best practice is the prebuilt-layout (or prebuilt-read) model, which returns text plus the line and bounding-region locations needed to populate metric provenance.
- A screening analysis module should encapsulate Claude Opus 4.8 inference served via the firm's Azure resource through the langchain-azure-ai framework, including prompt construction, strict JSON response validation, and normalization into domain outputs.
- The screening agent runs as a small Python service (langchain-azure-ai is Python-only) that the Next.js app calls over HTTP. The runtime boundary and contract for this service are settled in the Azure prerequisites issue.
- A screening orchestration module should own the end-to-end flow of loading the startup and files, assembling the Screening Packet, calling extraction and scoring, and persisting Screening History.
- The Screening Packet for v1 consists of startup metadata, Claimed Stage, any explicitly supplied Series A metrics, and extracted contents of uploaded documents.
- The first scoring response shape should include a composite Screening Score, Series A Screening Subscores for ARR, month-over-month growth rate, and churn rate, a Screening Recommendation label, summary text, risks, missing-data signals, and evidence snippets tied to source files. Each subscore carries its own confidence rating (Low, Medium, or High) and provenance for every extracted metric. Provenance records a `sourceType` field (`document` or `online`), the source name, and the line or location the value came from. In v1 only `document` provenance is produced; the `online` value is reserved for future web grounding and is never populated.
- The startup detail page becomes the first Screening Review Surface and should show only the latest screening run in v1.
- The minimal startup detail view should include startup name, Claimed Stage, manual trigger control, screening status, composite score, recommendation label, the three Series A subscores with their per-metric confidence ratings and provenance, summary, risks, missing data, and evidence snippets.
- Screening History should preserve every screening run, including failures, even though the first UI only displays the latest run.
- Changes to startup fields or uploaded files should mark the latest screening result as Stale Screening without automatically starting a rerun.
- The first version should not persist extracted document text after screening completes. Extraction output is treated as transient input to the scoring run in favor of speed, with the explicit tradeoff that later NL document query work will need additional architecture.
- The product should keep the current deep-module style: route handlers remain thin adapters and business rules live in constructor-friendly modules with replaceable dependencies.
- Schema changes are expected to support startup creation from intake, associating uploaded submission files with startups, tracking latest screening freshness, and persisting normalized screening outputs through existing run/result concepts.
- Azure integration for v1 is intentionally narrow: Azure Document Intelligence for extraction and Claude Opus 4.8 (via the firm's Azure resource, through langchain-azure-ai) for scoring. Retrieval, embeddings, knowledge stores, web grounding, and broader agent orchestration remain deferred.

## Testing Decisions

- A good test verifies external behavior at the module boundary and avoids asserting internal implementation details, prompt-string trivia, or call-order noise.
- The intake-to-startup creation module should be tested for correct startup creation, field mapping, file association, Claimed Stage handling, and non-blocking behavior when analysis is not part of the submission step.
- The document extraction module should be tested with injected doubles for successful extraction, unsupported extraction failure mapping, and normalized text output behavior.
- The screening analysis module should be tested for strict JSON normalization, Series A subscore mapping, missing-data handling, recommendation label parsing, and failure behavior when the model output is malformed.
- The screening orchestration module should be tested for Screening Packet assembly, successful screening persistence, failed screening persistence, and stale-result handling after data changes.
- The manual trigger route should be tested narrowly for authorization, transport-level response behavior, and delegation into the screening orchestration module.
- The startup detail page should be validated for rendering latest screening status and result data, but behavior-heavy logic should stay in deep modules rather than page tests.
- Prior art should follow the existing lightweight node:test module pattern already used for extracted library seams in the codebase.
- Manual checks should cover the end-to-end workflow: submit intake, create startup, trigger screening, inspect latest result, and verify non-blocking failure behavior.

## Out of Scope

- Pre-seed, Seed, Series B, IPO, or multi-stage scoring support in the first implementation.
- Automatic screening on submission.
- Natural-language querying across diligence documents.
- Web grounding or any online-source enrichment. The evidence schema reserves an `online` source type, but v1 never populates it.
- Persisted extracted-text storage for later reuse.
- Meeting-minute analysis, meeting-plan drafting, or broader diligence copilots.
- Configurable lens settings, lens management UI, or generalized scoring-framework administration.
- Retrieval, embeddings, vector search, or knowledge-grounding architecture.
- Multi-agent orchestration beyond the single screening flow.
- Screening history UI beyond showing the latest run.
- Automatic reruns when fields or files change.
- Broader deal-flow workflow features such as assignment, notes, memo generation, audit export, or budget override management.

## Further Notes

This PRD intentionally optimizes for shipping a minimum working screening product quickly rather than for building the final analysis platform. Several tradeoffs are deliberate: Series A only, manual trigger, transient extraction output, and a minimal review surface. Those choices should be revisited only after the first end-to-end screening loop is working reliably on real submissions. Publishing to the issue tracker remains desirable, but if local tooling cannot access the tracker, this PRD should still serve as the canonical implementation reference until issue creation is unblocked.
