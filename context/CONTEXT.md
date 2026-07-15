# CONTEXT — Baseerah Web App

Purpose
-------
This document captures the application context: goals, high-level scopes (bounded contexts), core domain terms, and non-functional priorities. It is a glossary and orientation aid for engineers and reviewers — not a specification or implementation guide.

High-level goal
---------------
Provide a secure, multi-tenant web platform for investment firms to build, manage, and create custom forms endpoints, integrate with third-party services for application deal flow, and surface results in a dashboard.

Bounded contexts
----------------
- Auth: user sign-up, login, sessions, roles and developer/admin scopes.
- Admin: management UI for organizations, industries, roles, integrations, and forms.
- Public Forms: hosted, shareable forms with public keys and submission handling.
- Integrations: adapters and connectors (Zoho, file storage, webhooks) for syncing data.
- Deal Flow: intake, list, and profile data for applications.
- Data/Storage: persistent models and backups (Prisma-managed schema, external database).

Core domain terms (glossary)
- Audit Log: an immutable record of user actions, including who performed the action, what entity was affected, and when it occurred.
- Document Lifecycle Policy: rules that move files between storage tiers over time to control cost.
- Retention Policy: default time windows for storing documents and audit logs, configurable per firm.
- Assignment: an explicit admin action that limits analyst access to specific applications.
- Primary Assignee: the main analyst accountable for an application when multiple analysts are assigned.
- Unassigned Queue: an admin-only list of applications not yet assigned to analysts.
- Assignment Notification: an in-app alert when an analyst is assigned to an application.
- Manual Assignment: an admin-only process for assigning applications without automated suggestions.
- Assignment Delay: the elapsed time between submission and first assignment.
- Manual Sorting: analyst-controlled ordering and filtering without automated priority rules.
- Decision Email: an analyst-triggered email to applicants; sent as a draft or auto-send depending on integration settings.
- Withdrawal: a request by an applicant to remove an application; not supported in MVP.
- Duplicate Flag: a system indicator that two applications may refer to the same company, resolved by admin review.
- Stale Analysis: a marker indicating analysis results are out of date due to new inputs.
- Analysis Expiration: analyses become stale after 30 days without new inputs.
- Internal Notes: analyst-authored notes shared with other assigned analysts and admins.
- Note Audit: audit log entries capturing note creation and edits.
- Activity Timeline: chronological list of application events visible to assigned analysts and admins.
- Timeline Events: submission, assignment, status change, analysis run, memo generated, decision email.
- AI Budget Cap: a firm-defined monthly limit for AI analysis spending with warning thresholds.
- Budget Override Queue: admin-approved analysis runs deferred until the next billing period.
- Prompt Visibility: model and prompt version are visible to analysts; full prompt text is admin-only.
- Human Confirmation: a required analyst action to apply status changes, even when AI recommends a decision.
- Screening Score: an AI-generated composite assessment of a startup at intake time, supported by criterion-level sub-scores, that informs analyst review but does not change startup status by itself.
- Screening Subscore: a criterion-level component of the Screening Score (ARR, month-over-month growth rate, or churn rate in v1) that explains how the startup performed on a specific screening dimension. Each subscore carries its own confidence rating.
- Metric Confidence: a per-metric rating of Low, Medium, or High indicating how sure the model is about an individual screening subscore.
- Metric Provenance: the source of an extracted metric, recording a source type (document or online), the source name, and the line or location it was extracted from. In v1 only document provenance is populated.
- Screening Packet: the startup metadata and extracted contents of uploaded diligence documents used as the input for a screening analysis run.
- Non-Blocking Screening: an intake flow where submission succeeds even if synchronous document extraction or screening analysis fails, with the failure recorded for later review.
- Screening Evidence: the explanation, risks, missing-data signals, and cited source snippets returned alongside a Screening Score. Per-metric confidence is carried on each subscore rather than as a single overall figure.
- Intake Startup: a startup record created immediately from an incoming submission so screening, diligence, and later workflow attach to the same deal record from the start.
- Claimed Stage: the funding stage provided explicitly in the intake submission and used to select the screening rubric in v1.
- Hybrid Metric Intake: a submission pattern where key screening metrics can be provided explicitly when known, while missing values are recovered from uploaded documents when possible.
- Screening Recommendation: a non-binding triage label returned with the Screening Score to help analysts sort incoming startups for review.
- Manual Screening Trigger: an analyst-initiated action that starts document extraction and screening after intake has already created the startup and stored its files.
- Screening Review Surface: the startup detail page where analysts inspect screening results and supporting evidence in the first product version.
- Screening History: the preserved record of all screening runs for a startup, even when the first product version only displays the latest result.
- Stale Screening: a screening result marked out of date after startup fields or uploaded files change, requiring an analyst to rerun screening manually.
- Correction Log: stored analyst feedback used for offline evaluation and prompt tuning.
- Integration Priority: the ordered list of first-class providers supported in v1 (Zoho, then Google Drive).
- Read-Only Integration: an integration that only ingests data and does not send outbound webhooks.
- Allowed File Types: supported upload and ingestion formats (PDF, DOCX, XLSX).
- Max File Size: the maximum upload size per document (50 MB).
- Unsupported File Rejection: immediate rejection of disallowed files with a logged error.
- File Deduplication: checksum-based prevention of duplicate file storage per firm.
- Ingestion Polling: scheduled integration sync (every 15 minutes) with manual sync on demand.
- Integration Retry Policy: exponential backoff for sync failures with admin-visible errors.
- Credential Rotation: ability to rotate OAuth tokens and API keys without downtime.
- Audit Export: admin-only ability to export audit logs to CSV.
- Audit Redaction: removal of sensitive fields from non-admin audit views and exports.
- Storage Region: firm-selected location where documents and data are stored.
- Soft Delete: a reversible removal that hides data without permanent deletion.
- Keyword Search: basic text search across application summaries and metadata.
- Lens Score: computed score output by a Scoring Lens, displayed alongside raw metrics.
- Active Lens: the single Scoring Lens applied to an application in MVP.
- Lens Selection: analyst choice of the active Scoring Lens for an application.
- Inactive Lens Result: a previous lens output retained for audit but not used as primary.

Non-functional priorities
------------------------
- Data safety: idempotency for external sync, clear ownership per-Org.
- Observability: logs and errors surfaced for integrations and background jobs.
- Security: least-privilege roles, secure auth flows, and careful handling of public endpoints.
- Simplicity for operators: local dev experience using Azurite emulation; clear migration path for production databases.

Where decisions live
--------------------
- Short domain term resolutions belong here in `CONTEXT.md`.
- Pricing, packaging, and enterprise sales terminology live in `context/PRICING-CONTEXT.md` and should map back to the canonical product/domain terms defined here.
- Architectural trade-offs that are hard to reverse or surprising should be recorded as ADRs under `docs/adr/` (create when needed).

How to use this file
--------------------
When you introduce or change a domain term or a significant trade-off, update `CONTEXT.md` immediately with the canonical term and short definition. If the change meets the ADR criteria (hard to reverse, surprising, and a trade-off), create an ADR in `docs/adr/` explaining alternatives and rationale.

Related documents
-----------------
- `context/PRICING-CONTEXT.md`: commercial packaging, pricing promises, and enterprise IT/ops terminology mapped to this glossary.
