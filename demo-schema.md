# Baseerah Demo — System Schema

## 1. Enums / Type Aliases

| Type | Values |
|------|--------|
| `Confidence` | `High` \| `Medium` \| `Low` |
| `StartupStatus` | `New` \| `Screening` \| `In Diligence` \| `Rejected` |
| `DiligenceStatus` | `Provided` \| `Missing` \| `In review` \| `Needs clarification` |
| `SourceType` | `Directly extracted` \| `Inferred` \| `Manually entered` |
| `PortfolioHealth` | `Healthy` \| `Watchlist` \| `High risk` |

---

## 2. Shared Objects

### MetricSource
| Field | Type | Notes |
|---|---|---|
| `file` | string | Source filename |
| `location` | string | Tab/page/cell reference |
| `snippet` | string | Excerpt evidencing the value |
| `extractedOn` | string (date) | |
| `type` | `SourceType` | |

### Metric
| Field | Type | Notes |
|---|---|---|
| `key` | string | Stable identifier (`arr`, `mrr`, …) |
| `label` | string | Human label |
| `value` | string | Display value |
| `numeric?` | number | Raw numeric value |
| `confidence` | `Confidence` | |
| `reason` | string | Why this confidence |
| `source` | `MetricSource` | Provenance |

### DiligenceItem
| Field | Type |
|---|---|
| `item` | string |
| `status` | `DiligenceStatus` |
| `note?` | string |

### TimelineEvent
`date: string`, `title: string`, `desc?: string`

### Founder
| Field | Type |
|---|---|
| `name` | string |
| `role` | string |
| `background` | string |
| `linkedin` | string (URL) |
| `timeline?` | `TimelineEvent[]` |

### Document
`name`, `kind`, `size`, `uploaded` — all strings.

### Source (data room)
`label: string`, `type: string`, `state: "Connected" | "Manual" | "Linked"`

### TrendPoint (Startup)
`month: string`, `arr: number`, `burn: number`, `churn: number`, `margin: number`

### PortfolioTrendPoint
`month: string`, `arr: number`, `valuation: number`

---

## 3. Screening Domain — `Startup`

Used by the **Screening** flow (incoming deals, scoring, diligence).

| Field | Type | Notes |
|---|---|---|
| `id` | string | Slug |
| `name`, `sector`, `stage`, `geography` | string | |
| `arr`, `mrr` | number (USD) | |
| `growth` | number | % MoM |
| `runway` | number | months |
| `burn`, `cash` | number (USD) | |
| `margin` | number | % gross |
| `cac`, `ltv` | number (USD) | |
| `churn` | number | % |
| `headcount` | number | |
| `customerConcentration` | number | % from top customer |
| `screeningScore` | number | 0–100 |
| `confidence` | `Confidence` | |
| `diligenceCompleteness` | number | % |
| `status` | `StartupStatus` | |
| `receivedOn` | string (date) | |
| `description`, `businessModel` | string | |
| `team`, `strengths`, `risks` | string[] | |
| `recommendation` | string | |
| `documents` | `Document[]` | |
| `sources` | `Source[]` | |
| `metrics` | `Metric[]` | Extracted metrics with provenance |
| `diligence` | `DiligenceItem[]` | Diligence checklist |
| `founders` | `Founder[]` | Each with timeline |
| `founderTimeline` | `TimelineEvent[]` | Lead founder summary |
| `companyTimeline` | `TimelineEvent[]` | |
| `trend` | `TrendPoint[]` | 11 months |

**Collection:** `startups: Startup[]` (13 entries).

---

## 4. Portfolio Domain — `PortfolioCompany`

Separate from `Startup`. Focused on **investment performance, company health, and stage progression**. **No diligence checklist, no screening score.**

| Field | Type | Notes |
|---|---|---|
| `id`, `name`, `sector` | string | |
| **Investment** | | |
| `amountInvested` | number (USD) | Check size |
| `equityPct` | number | % equity owned |
| `initialValuation` | number (USD) | At entry |
| `currentValuation` | number (USD) | Current |
| `equityGrowth` | number | % change in stake value since check (can be negative) |
| `investedOn` | string (date) | |
| **Stage Progression** | | |
| `currentStage` | string | e.g. `Seed` |
| `nextStage` | string | e.g. `Series A` |
| `nextStageReadiness` | number | 0–100 |
| `monthsToNextStage` | number | Estimated |
| **Health** | | |
| `healthScore` | number | 0–100 (Company Health Score) |
| `health` | `PortfolioHealth` | Bucket |
| **Health Metrics** | | |
| `arr` | number (USD) | |
| `growth` | number | % MoM |
| `runway` | number | months |
| `churn` | number | % |
| `margin` | number | % gross |
| `netRetention` | number | NRR % |
| `ruleOf40` | number | growth + margin |
| `burnMultiple` | number | net new ARR efficiency |
| `ltvCac` | number | ratio |
| `customerConcentration` | number | % top customer |
| **Reporting** | | |
| `lastReport` | string (date) | |
| `overdue` | boolean | |
| **Trend** | | |
| `trend` | `PortfolioTrendPoint[]` | 6 months: ARR + valuation |

**Collection:** `portfolio: PortfolioCompany[]` (7 entries).

---

## 5. Supporting Collections

### `benchmarks`
Stage benchmarks (`seed`, `seriesA`) for: `growth`, `margin`, `churn`, `runway`, `cac`. Each has a `label`.

### `memos`
`{ id, startup, type, created, status: "Final" | "Draft" }`

### `integrations`
`{ name, desc, state: "Connected" | "Pending" | "Manual import only" }`

### `activity`
`{ time, text }` — recent platform activity feed.

### `dashboardSeries`
- `applications: { month, value }[]`
- `decisions: { month, advanced, rejected, hold }[]`
- `portfolioHealth: { month, healthy, watch, risk }[]`

### `portfolioAlerts`
`string[]` — alert messages.

### `memoBody`
Object with sections: `overview`, `market`, `product`, `traction`, `benchmarks`, `strengths`, `risks`, `missing`, `recommendation`.

---

## 6. Domain Separation Summary

| Concern | Screening (`Startup`) | Portfolio (`PortfolioCompany`) |
|---|---|---|
| Scoring | `screeningScore`, `confidence` | `healthScore`, `health` |
| Checklist | `diligence[]` | — (removed) |
| Investment data | — | `amountInvested`, `equityPct`, valuations, `equityGrowth` |
| Stage view | `stage` (static) | `currentStage` → `nextStage` with `readiness` + `monthsToNextStage` |
| Trend | ARR / burn / churn / margin | ARR / valuation |
| Provenance | `metrics[].source`, `documents[]`, `sources[]` | — |
