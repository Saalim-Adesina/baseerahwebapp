# PRICING CONTEXT — Baseerah Web App

Purpose
-------
This document captures the commercial packaging, pricing promises, and enterprise IT/ops concepts used in Baseerah pricing and sales conversations. It complements `CONTEXT.md` by translating product capabilities into buyer-facing packages without changing the canonical domain glossary.

How this document relates to `CONTEXT.md`
----------------------------------------
- `CONTEXT.md` remains the source of truth for core product/domain terms.
- This file maps pricing promises to those domain terms so sales claims stay aligned with the implemented product language.
- If a pricing promise introduces a new enduring product concept, add the canonical concept to `CONTEXT.md` and keep the commercial packaging details here.

Customer segments
-----------------
- Angels: individual investors or very small teams reviewing startup opportunities with a lightweight workflow.
- Syndicates: coordinated groups of angels sharing review, diligence, and decision-making across deals.
- Accelerators: cohort-based programs reviewing startup applications in batches and routing them through reviewers.
- VCs/Firms: professional investment firms with structured intake, review, governance, and integration needs.

Pricing model
-------------
All plans use submission-driven automatic screening:
- Every submission is automatically fully screened.
- Plan limits are defined by submission volume only.
- AI screening algorithms determine whether additional specialist agents are invoked for deeper follow-on analysis.
- Annual billing: 15% discount

- Angels
  - Basic: $149/month
    - Target: solo angels
    - Pilot fee: $99 one-time (credited toward first paid invoice on conversion)
    - Includes: intake forms, startup profiles, screening score, screening evidence, timeline, notes
    - Limits: 1 seat, up to 150 submissions/month
  - Syndicates: $549/month
    - Target: angel groups and SPV leads
    - Pilot fee: $349 one-time (credited toward first paid invoice on conversion)
    - Includes: everything in Basic plus assignment workflow, analyst queues, decision-email workflow, Zoho sync, audit export
    - Limits: up to 6 seats, up to 1,000 submissions/month
  - Enterprise: $1,750/month
    - Target: angel networks and larger coordinated investor groups
    - Pilot fee: $1,200 one-time (credited toward first paid invoice on conversion)
    - Includes: everything in Syndicates plus SSO, custom retention settings, storage-region options, API access, priority support SLA, dedicated success support
    - Limits: up to 20 seats, up to 3,000 submissions/month
- Accelerators
  - Cohort Starter: $899/month
    - Target: single-program accelerators
    - Pilot fee: $600 one-time (credited toward first paid invoice on conversion)
    - Includes: cohort intake forms, screening triage, reviewer assignment, internal notes, activity timeline
    - Limits: up to 12 seats, up to 2 active cohorts, up to 1,000 submissions/month
  - Program Pro: $2,400/month
    - Target: multi-program accelerators
    - Pilot fee: $1,600 one-time (credited toward first paid invoice on conversion)
    - Includes: everything in Starter plus rubric/lens selection, bulk review workflows, integration error visibility, custom branded portals
    - Limits: up to 30 seats, up to 6 active cohorts, up to 2,000 submissions/month
  - Network Enterprise: $5,500/month
    - Target: accelerator networks and platform teams
    - Pilot fee: $3,900 one-time (credited toward first paid invoice on conversion)
    - Includes: everything in Pro plus multi-entity tenancy, advanced governance controls, custom exports, premium support
    - Limits: 50+ seats, unlimited active cohorts, up to 5,000 submissions/month
- VCs/Firms
  - Fund Starter: $1,250/month
    - Target: emerging managers
    - Pilot fee: $850 one-time (credited toward first paid invoice on conversion)
    - Includes: deal intake workspace, screening packet, screening evidence, assignment-delay tracking, analyst timeline, core integrations
    - Limits: up to 6 seats, up to 167 submissions/month
  - Growth Fund: $3,800/month
    - Target: established seed and Series A firms
    - Pilot fee: $2,600 one-time (credited toward first paid invoice on conversion)
    - Includes: everything in Starter plus custom scoring lenses, AI budget caps, budget override queue, audit redaction/export controls, API/webhooks
    - Limits: up to 20 seats, up to 834 submissions/month
  - Platform Enterprise: $9,500/month
    - Target: multi-fund and global firms
    - Pilot fee: $7,000 one-time (credited toward first paid invoice on conversion)
    - Includes: everything in Growth plus SSO/SCIM, compliance-oriented controls, private deployment options, dedicated TAM, enterprise SLA
    - Limits: 50+ seats, high-volume fair-use submissions, contract-defined submission capacity

Commercial terms
----------------
- Seat: one named internal user account with authenticated access to the platform.
- Submission: one inbound application or form response created through a public or managed intake flow; each submission is automatically fully screened.
- Screening: synonymous with submission in this pricing model because each submission receives automatic full screening.
- AI screening routing: internal algorithmic routing that determines whether additional specialist agents are called for deeper analysis after the automatic full screening.
- Overage: usage above the included plan limit, billed separately if commercial policy enables it.
- Annual billing: prepaid yearly contract, typically discounted relative to month-to-month pricing.
- Onboarding fee: one-time implementation or enablement fee for higher-touch customer tiers.
- Pilot fee: one-time paid pilot charge set per package and credited toward the first paid invoice when the customer converts.

Enterprise IT/ops concepts
--------------------------
- Multi-tenancy: the platform serves multiple customers in one product environment while keeping each customer's users, data, files, settings, and workflows logically isolated.
- Multi-entity tenancy: one customer can operate multiple internal entities, programs, funds, or business units with separate data boundaries and administration inside the same commercial account.
- SSO: single sign-on through a customer identity provider so users authenticate with existing corporate credentials.
- SCIM: automated user and group provisioning/de-provisioning between the customer's identity system and the platform.
- SLA: service-level agreement defining support-response or uptime commitments for contracted customers.
- Dedicated TAM: a named technical account manager coordinating onboarding, operational guidance, and escalations.
- Private deployment: a customer-specific deployment model with stronger infrastructure or network isolation than the shared SaaS environment.
- API access: programmatic access to product capabilities or data for customer-managed workflows and integrations.
- Webhook: outbound event delivery from the platform to customer systems when selected workflow events occur.
- Custom branded portal: a customer-facing intake or review surface carrying customer-specific branding.
- Governance controls: administrative controls that support security, auditability, access management, and operational policy enforcement.

Pricing promises mapped to `CONTEXT.md`
---------------------------------------
- Intake forms
  - Backed by: Public Forms, Deal Flow, High-level goal
- Startup profiles
  - Backed by: Deal Flow, Intake Startup
- Screening score and evidence
  - Backed by: Screening Score, Screening Subscore, Metric Confidence, Metric Provenance, Screening Packet, Screening Evidence, Screening Recommendation, Screening History
- Automatic AI routing for deeper analysis
  - Backed by: Hybrid Metric Intake, Screening Recommendation, Non-Blocking Screening
- Assignment workflow and queues
  - Backed by: Assignment, Primary Assignee, Unassigned Queue, Assignment Notification, Manual Assignment, Assignment Delay
- Notes and timeline
  - Backed by: Internal Notes, Note Audit, Activity Timeline, Timeline Events
- Decision-email workflow
  - Backed by: Decision Email
- AI budget controls
  - Backed by: AI Budget Cap, Budget Override Queue, Human Confirmation
- Custom scoring lenses
  - Backed by: Lens Score, Active Lens, Lens Selection, Inactive Lens Result
- Integration and sync promises
  - Backed by: Integrations, Integration Priority, Read-Only Integration, Ingestion Polling, Integration Retry Policy, Credential Rotation
- Governance and compliance promises
  - Backed by: Audit Log, Audit Export, Audit Redaction, Retention Policy, Storage Region, Security, Observability

Known gaps relative to `CONTEXT.md`
----------------------------------
- Accelerator-specific concepts such as cohort and program are commercial/product-shaping terms not yet defined in `CONTEXT.md`.
- Seat, overage, annual billing, onboarding fee, SSO, SCIM, dedicated TAM, private deployment, and multi-entity tenancy are not currently defined in `CONTEXT.md`.
- If any of those become stable cross-functional product concepts rather than sales packaging language, add them to `CONTEXT.md`.

Positioning guidance
--------------------
- Pricing should remain above lightweight scoring-only tools when Baseerah is sold as workflow infrastructure rather than a point-analysis utility.
- Premium pricing is justified by multi-tenant administration, review workflow, evidence-backed screening, integration reliability, and governance controls.