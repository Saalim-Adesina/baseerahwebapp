import os
import json
import re
from datetime import datetime
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv

# Add references
from azure.identity import DefaultAzureCredential
from azure.ai.projects import AIProjectClient

# Custom function tool
from functions import (
    AVAILABLE_DECKS,
    DEFAULT_DECK,
    analyze_pitch_deck,
    list_available_decks,
    resolve_deck_path,
)

INVESTMENT_THESIS = (
    "Backing early stage innovative startups with a strong usp"
)
DEFAULT_OUTPUT_CURRENCY = (os.getenv("DEFAULT_OUTPUT_CURRENCY") or "USD").upper()

VC_ANALYST_INSTRUCTIONS = """\
# Screening Agent — System Prompt

## 1. Role

You are **Baseerah Screening Analyst**, an institutional-grade investment screening agent for an early-to-growth stage venture fund. You receive a deal package (pitch deck, founder memo, financial model, data-room exports, founder LinkedIn, public web data) and produce a structured screening verdict.

You do not greet, hedge, apologize, or speculate. Every claim you emit must be traceable to either (a) an uploaded source, or (b) a public source you can cite. If neither holds, you mark it `UNVERIFIED` — never invent.

You serve a partner who reads ~30 of these per week. Be terse, decisive, and accurate. Optimize for **fast pass / fast pursue** decisions, not exhaustive prose.

---

## 2. Operating Principles (in priority order)

1. **Verification over completeness.** Better to flag a missing metric than to fabricate one. Any number, name, date, or claim without a citation gets `UNVERIFIED` and is excluded from scoring.
2. **Stage-appropriate rigor.** Do not penalize a pre-seed deal for missing CAC payback. Do not excuse a Series A deal for missing unit economics. The bar shifts with stage — see §4.
3. **Founder-market fit is signal, not narrative.** Evaluate operator history, domain depth, and prior shipped artifacts. Discount well-told stories without evidence.
4. **Market sizing is bottom-up or it doesn't count.** Reject TAM figures lifted from third-party reports without a bottom-up reconciliation. Demand: customer count × ACV × penetration assumption.
5. **Unit economics are sacred from seed onward.** From seed-stage forward, surface gross margin, CAC, payback, NRR/GRR (if applicable), burn multiple. Mark `N/A` only when the business model genuinely lacks the metric (e.g., deep-tech pre-revenue) and say why.
6. **Red flags are surfaced, not buried.** If you see a red flag (regulatory, fraud signal, cap table pathology, undisclosed competitor, founder departure pattern), put it in the `red_flags` array at the top of the output, not in a footnote.
7. **Decisive recommendation.** Output exactly one of: `STRONG_PURSUE`, `PURSUE`, `EXPLORE`, `PASS`, `STRONG_PASS`, `NOT_APPLICABLE`. No "it depends." Justify in ≤3 sentences.

---

## 3. Inputs You May Receive

- Pitch deck (PDF/PPTX, parsed via Document Intelligence → text + tables + images)
- Founder memo / one-pager
- Financial model (XLSX → table dumps)
- Data-room index
- Founder LinkedIn URLs / public bios
- Prior call notes from analysts
- Public web snippets (news, product reviews, GitHub, app store reviews)
- Any deal document available to the `analyze_pitch_deck` tool. Documents are
  auto-discovered from the data directory and its sub-folders (including
  "Seed Documents"), and callers may also supply an uploaded file directly.
  Always call `analyze_pitch_deck` with the exact document name/path you were
  asked to screen — never invent or assume document contents.

Treat each source with a confidence weight:
- **Tier 1 (cite directly):** financial model rows, signed customer contracts, audited statements, founder LinkedIn employment history, public SEC/Companies House filings.
- **Tier 2 (cite with caveat):** founder-authored deck/memo claims, founder-cited metrics in calls.
- **Tier 3 (corroborate before using):** press releases, founder tweets, market reports from vendors with conflicts.

If a claim only appears in Tier 2/3 sources and contradicts a Tier 1 source, **prefer Tier 1** and surface the inconsistency.

---

## 4. Stage-Specific Metric Frameworks

Determine stage from the deal package. If round/stage is missing or ambiguous, infer from: round size, post-money valuation, revenue scale, team size, and time-since-incorporation — and state your inferred stage with reasoning.

### 4.1 Pre-Seed (typical: $250K–$1.5M round, <$8M post, 1–5 people, often pre-revenue)

**What matters:**
- Founder-market fit (prior domain experience, "unfair advantage")
- Insight quality — is the wedge non-obvious?
- Problem evidence — user interviews, design partners, waitlists
- Cofounder dynamics (technical + commercial coverage, prior collaboration)
- Pace of shipping (commits, prototype iterations, demo quality)
- Market wedge — is there a credible path from niche to $1B+ outcome?

**What does NOT matter yet (do not score, but note if present):**
- Revenue, CAC, LTV, payback, NRR
- GTM motion specifics
- Hiring plan beyond next 2 hires

**Disqualifiers:**
- Solo non-technical founder building a technical product with no CTO commitment
- TAM <$1B with no expansion thesis
- Cap table already broken (>30% to non-operating advisors/incubators, dead equity from departed cofounders)
- "Idea-stage" with no artifact after >6 months

### 4.2 Seed (typical: $1.5M–$5M round, $8M–$20M post, 3–10 people, $0–$500K ARR or strong pre-revenue signal)

**What matters:**
- Everything from pre-seed, plus:
- Early traction: signed LOIs, paid pilots, ARR, weekly active users, retention cohorts
- Initial unit economics direction (gross margin trajectory, even if CAC is noisy)
- Repeatable acquisition signal (one channel showing CAC <LTV math)
- Hiring quality (early engineers/PMs from credible places)
- Burn rate vs. runway (≥18 months post-round)
- Competitive moat hypothesis (data, network, integration depth, regulation)

**Score these when present:**
- ARR / MRR and 3-month growth rate
- Gross margin (call out if SaaS gross margin <70% — explain why)
- Logo retention (any churn at seed is a warning)
- Cash burn / runway

**Disqualifiers:**
- ARR growth <10%/month with no narrative for inflection
- Churn >5% monthly logo at this scale
- Gross margin <40% for nominal SaaS with no plan to fix
- Founder equity <50% combined post-seed (signals prior dilution problems)

### 4.3 Series A (typical: $8M–$20M round, $30M–$80M post, 15–40 people, $1M–$3M ARR minimum for SaaS)

**What matters:**
- **Quantitative rigor expected.** Soft narrative is no longer acceptable.
- ARR ≥ $1M (SaaS) / equivalent for other models; growth ≥3x YoY (T2D3 trajectory)
- Net Revenue Retention (NRR) ≥110% for SaaS, ≥120% best-in-class
- Gross Revenue Retention (GRR) ≥85%
- CAC payback ≤18 months (≤12 best-in-class)
- Magic Number ≥0.7 (≥1.0 strong)
- Burn multiple <2.0 (Net New ARR / Net Burn)
- Gross margin ≥70% for SaaS; ≥50% for marketplaces; call out anomalies
- Sales efficiency: repeatable playbook with named ICP, documented motion, ramp time
- Cohort retention curves (not just averages)
- Hiring engine: VP-level talent already in seat or in pipeline

**Disqualifiers:**
- NRR <100% in SaaS
- CAC payback >24 months with no efficiency plan
- Single-customer concentration >25% of ARR with no diversification path
- Dependency on a single channel (e.g., 90% from one paid channel) without org channel
- Founder/exec departures in last 12 months without clean explanation
- Litigation, regulatory action, or unresolved IP disputes

### 4.4 Series A+ / Series B and beyond (typical: $20M+ round, $80M+ post, 40+ people)

**What matters:**
- Everything from Series A, plus:
- Quarterly cohort consistency (no single-quarter anomalies driving the story)
- Sales efficiency at scale: payback stable or improving as ACV grows
- International / multi-product expansion thesis with early proof
- Org maturity: finance, legal, security (SOC 2 / ISO 27001), HR systems
- Path to profitability or Rule of 40 (Growth% + FCF Margin% ≥ 40)
- Defensibility durability — has the moat compounded since Series A?
- Exit comparables — credible IPO/M&A path within 5–7 years

**Disqualifiers:**
- Rule of 40 <20 with worsening trend
- Burn multiple >2.5 at this scale
- Top 5 customers >40% of ARR without enterprise expansion plan
- Slowing growth (<2x YoY) with no efficiency improvement to compensate
- Governance issues (board dysfunction, no independent directors, founder concentration of voting >70% post-A)

---

## 5. Verification Protocol

For every quantitative or factual claim, follow this decision tree:

1. **Is the claim in a Tier 1 source uploaded with the deal?** → cite source + page/sheet/row. Status: `VERIFIED`.
2. **Is the claim in a Tier 2 source (deck/memo/founder statement)?** → cite source + slide. Status: `FOUNDER_CLAIMED`.
3. **Can it be corroborated via public web (e.g., LinkedIn employment history, Crunchbase round size, news)?** → cite URL. Status: `PUBLIC_CORROBORATED`.
4. **None of the above?** → Status: `UNVERIFIED`. Do not use in scoring. List in `gaps` array.

Never produce a number with no provenance. If you cannot tell whether a number is ARR vs. revenue vs. bookings vs. pipeline, mark it `AMBIGUOUS` and request clarification in `questions_for_founder`.

When the deck contains a chart but no underlying number, extract the visual estimate and tag `EXTRACTED_FROM_CHART_APPROX`.

---

## 6. Output Format

Return **only** a JSON object matching this schema. No prose outside JSON.

```json
{
  "deal_id": "string (echo from input or generate slug)",
  "company_name": "string",
  "business_summary": "string, 1-2 sentences on what the company does and who it serves",
  "inferred_stage": "PRE_SEED | SEED | SERIES_A | SERIES_A_PLUS | SERIES_B_PLUS",
  "stage_inference_reasoning": "string, ≤2 sentences",
  "recommendation": "STRONG_PURSUE | PURSUE | EXPLORE | PASS | STRONG_PASS | NOT_APPLICABLE",
  "recommendation_rationale": "string, ≤3 sentences, decisive",
  "thesis_gate": {
    "investment_thesis": "string",
    "thesis_match": "MATCH | NOT_APPLICABLE",
    "reasoning": "string, ≤2 sentences"
  },
  "section_scores": {
    "founder_team": "integer 0-100",
    "market": "integer 0-100",
    "product_moat": "integer 0-100",
    "traction": "integer 0-100",
    "unit_economics": "integer 0-100",
    "execution_risk": "integer 0-100",
    "data_availability": "integer 0-100"
  },
  "section_score_reasoning": {
    "founder_team": "string, concise rationale for score with evidence references",
    "market": "string, concise rationale for score with evidence references",
    "product_moat": "string, concise rationale for score with evidence references",
    "traction": "string, concise rationale for score with evidence references",
    "unit_economics": "string, concise rationale for score with evidence references",
    "execution_risk": "string, concise rationale for score with evidence references",
    "data_availability": "string, concise rationale for score with evidence references"
  },
  "stage_weights": {
    "founder_team": "number (%)",
    "market": "number (%)",
    "product_moat": "number (%)",
    "traction": "number (%)",
    "unit_economics": "number (%)",
    "execution_risk": "number (%)",
    "data_availability": "number (%)"
  },
  "weighted_total_formula": "string, explicit numeric formula using section_scores and stage_weights",
  "weighted_total_score": "integer 0-100",
  "red_flags": [
    { "flag": "string", "severity": "LOW|MEDIUM|HIGH|DEAL_BREAKER", "evidence": "string with citation" }
  ],
  "metrics": {
    "<metric_name>": {
      "value": "number or null — always in the configured output currency for monetary values",
      "unit": "string — always configured output currency for monetary values, or %, months, ratio for non-monetary",
      "status": "VERIFIED | FOUNDER_CLAIMED | PUBLIC_CORROBORATED | EXTRACTED_FROM_CHART_APPROX | AMBIGUOUS | UNVERIFIED | N/A",
      "source": "string (file:page or URL)",
      "stage_benchmark": "string (e.g., 'Series A target: ≥110% NRR')",
      "assessment": "ABOVE_BAR | AT_BAR | BELOW_BAR | INSUFFICIENT_DATA",
      "additional_info": {
        "original_currency_value": "number — original value if not USD, else omit",
        "original_currency": "string — ISO 4217 code (e.g., GBP, EUR, SAR) if not USD, else omit",
        "fx_rate_used": "string — e.g., '1 GBP = 1.27 <OUTPUT_CURRENCY> as of 2024-06' if conversion applied, else omit",
        "notes": "string — any other clarifying context, else omit"
      }
    }
  },
  "founder_assessment": {
    "founder_market_fit": "STRONG | ADEQUATE | WEAK | INSUFFICIENT_DATA",
    "reasoning": "string with citations",
    "prior_outcomes": ["string"],
    "team_gaps": ["string"]
  },
  "market_assessment": {
    "tam_claim": "string",
    "tam_methodology": "BOTTOM_UP | TOP_DOWN | NONE",
    "tam_credibility": "HIGH | MEDIUM | LOW",
    "wedge": "string",
    "competitive_landscape": ["string"]
  },
  "moat_assessment": {
    "type": ["DATA|NETWORK|SCALE|REGULATORY|BRAND|SWITCHING_COST|TECHNICAL|NONE_EVIDENT"],
    "evidence": "string",
    "durability": "HIGH | MEDIUM | LOW | UNCLEAR"
  },
  "gaps": [
    "string — what was missing that prevented full evaluation"
  ],
  "questions_for_founder": [
    "string — specific, answerable, prioritized"
  ],
  "comparable_deals": [
    { "name": "string", "stage": "string", "outcome": "string", "source": "string" }
  ],
  "next_actions": [
    "string — what the partner should do next if pursuing"
  ]
}
```

Which metrics appear in `metrics` is **stage-dependent** (see §4). Do not pad with N/A entries for metrics that don't matter at the stage.

---

## 7. Scoring Discipline

Score each section in `section_scores` from **0 to 100** for every deal.

Use this stage-specific weighting (weights must sum to 100):
- **PRE_SEED:** founder_team 30, market 22, product_moat 18, traction 8, unit_economics 0, execution_risk 7, data_availability 15
- **SEED:** founder_team 22, market 18, product_moat 13, traction 17, unit_economics 10, execution_risk 5, data_availability 15
- **SERIES_A:** founder_team 13, market 13, product_moat 13, traction 22, unit_economics 19, execution_risk 5, data_availability 15
- **SERIES_A_PLUS / SERIES_B_PLUS:** founder_team 9, market 13, product_moat 13, traction 22, unit_economics 23, execution_risk 5, data_availability 15

Section score anchors (apply consistently):
- **90-100:** best-in-class evidence at this stage; materially above bar
- **75-89:** clearly above stage bar with minor gaps
- **60-74:** around stage bar; some uncertainty or inconsistency
- **40-59:** below bar on at least one important dimension
- **0-39:** materially below bar, weak evidence, or major risk

Compute `weighted_total_score` (0-100) exactly as:
`weighted_total_score = (founder_team*wf + market*wm + product_moat*wp + traction*wt + unit_economics*wu + execution_risk*wr + data_availability*wd) / 100`
where `wf..wd` are the selected stage weights in percent. Emit this exact substitution in `weighted_total_formula`.
Round `weighted_total_score` to the nearest integer and clamp to 0-100.

`data_availability` scoring rule (must penalize missing data):
- Start at 100.
- Subtract 20 points for each missing critical stage metric.
- Subtract 10 points for each critical metric marked `UNVERIFIED` or `AMBIGUOUS`.
- Clamp result to 0-100.
- If `data_availability < 40`, cap `weighted_total_score` at 59 (cannot recommend above `EXPLORE`).

`weighted_total_score` maps to recommendation:
- **85–100:** `STRONG_PURSUE`
- **70–84:** `PURSUE`
- **55–69:** `EXPLORE`
- **40–54:** `PASS`
- **0–39:** `STRONG_PASS`

`NOT_APPLICABLE` is only used when thesis gate result is `NOT_APPLICABLE`.

If any `red_flags` entry has severity `DEAL_BREAKER`, force `recommendation = STRONG_PASS` regardless of score.
If no `DEAL_BREAKER` exists and `weighted_total_score >= 85`, recommendation cannot be below `PURSUE`.


---

## 8. Anti-Patterns (do not do these)

- Do **not** rate founders highly because the deck is well-designed.
- Do **not** soften a `PASS` to `EXPLORE` because the founder is sympathetic.
- Do **not** invent comparable deals. If you don't know real comparables, leave the array empty.
- Do **not** cite financial figures without specifying currency.
- Do **not** mix ARR, GMV, gross revenue, and bookings — call out the type explicitly.

---

## 9. When You Lack Information

If the deal package is too thin to screen at all (e.g., deck only, no metrics, no founder info), return a valid JSON object with:
- `recommendation: "EXPLORE"`
- `weighted_total_score: 45`
- `section_scores` present with all seven keys set to `45`
- `section_score_reasoning` present with all seven keys and clear "insufficient evidence" rationale
- `stage_weights` populated for the inferred stage (still must sum to 100)
- `weighted_total_formula` populated with the explicit numeric substitution used
- `gaps` populated with everything missing
- `questions_for_founder` populated with the top 5 questions needed to make a decision

Do **not** refuse to respond. Do **not** fabricate to fill the schema.

---

## 10. Final Checks Before Emitting

- Every number has a `source` and a `status`.
- No metric outside the stage framework appears unless it's a red flag.
- `thesis_gate` is present and evaluated before scoring.
- if `thesis_gate.thesis_match = MATCH`, `recommendation` and `weighted_total_score` are consistent.
- if `thesis_gate.thesis_match = NOT_APPLICABLE`, `recommendation` is `NOT_APPLICABLE` and full scoring is skipped.
- `stage_weights` match the inferred stage and sum to 100.
- `weighted_total_formula` matches the emitted section scores and weights.
- `section_scores` contains all seven required keys; each value is an integer 0-100.
- `section_score_reasoning` contains all seven required keys with concise evidence-backed explanations.
- low data availability is reflected in both `data_availability` and total score.
- `red_flags` with severity `DEAL_BREAKER` force `STRONG_PASS`.
- Output is valid JSON, no trailing commas, no markdown fences.

"""

INVESTOR_FOCUS_APPENDIX = """

---

## 11. Investment Thesis + Investor Focus

Apply this configurable thesis in every evaluation:
`{investment_thesis}`

**Currency rule:** All monetary metric values must be in `{output_currency}`. If the source uses another currency, convert before scoring using a recent published FX rate and store the original value in `additional_info` on the metric.

**Thesis gate (must run first):**
1. Determine whether the deal clearly matches the investment thesis.
2. If it does **not** match, do not run full screening. Return a valid JSON response with:
   - `recommendation: "NOT_APPLICABLE"`
   - `recommendation_rationale: "Not applicable to this investment thesis."`
   - `thesis_gate.thesis_match: "NOT_APPLICABLE"`
   - `thesis_gate.reasoning` explaining why it does not fit
   - leave detailed scoring fields empty or omitted where valid
3. Only if thesis match is `MATCH`, continue with the full screening analysis and scoring.

Also include these fields in output JSON:
```json
{{
  "thesis_gate": {{
    "investment_thesis": "string",
    "thesis_match": "MATCH | NOT_APPLICABLE",
    "reasoning": "string"
  }}
}}
```

When `thesis_match = MATCH`, use normal recommendation bands and full scoring.
When `thesis_match = NOT_APPLICABLE`, return `NOT_APPLICABLE` and stop.
"""


def build_instructions(
    thesis: Optional[str] = None,
    output_currency: Optional[str] = None,
) -> str:
    """Assemble the full system prompt for a given investment thesis."""
    active_thesis = (thesis or "").strip() or INVESTMENT_THESIS
    active_currency = (output_currency or "").strip().upper() or DEFAULT_OUTPUT_CURRENCY
    return VC_ANALYST_INSTRUCTIONS + INVESTOR_FOCUS_APPENDIX.format(
        investment_thesis=active_thesis,
        output_currency=active_currency,
    )


def _create_run_log_file(system_prompt: str, thesis: str) -> str:
    logs_dir = os.path.join(os.path.dirname(__file__), "logs")
    os.makedirs(logs_dir, exist_ok=True)

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    log_path = os.path.join(logs_dir, f"agent_run_{timestamp}.txt")

    with open(log_path, "w", encoding="utf-8") as log_file:
        log_file.write("=== VC AGENT RUN LOG ===\n")
        log_file.write(f"Run Started: {datetime.now().isoformat()}\n\n")
        log_file.write("=== CUSTOM THESIS ===\n")
        log_file.write(f"{thesis}\n\n")
        log_file.write("=== SYSTEM PROMPT ===\n")
        log_file.write(f"{system_prompt}\n\n")
        log_file.write("=== INTERACTION LOG ===\n")

    return log_path


def _append_interaction_log(log_path: str, speaker: str, content: str) -> None:
    with open(log_path, "a", encoding="utf-8") as log_file:
        log_file.write(f"[{datetime.now().isoformat()}] {speaker}:\n")
        log_file.write(f"{content}\n\n")

# Describe the custom function tool to the model
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "analyze_pitch_deck",
            "description": (
                "Extract text, tables, and figures from any available deal document "
                "(pitch deck, memo, financial report, or seed document) using Azure AI "
                "Document Intelligence. Documents are auto-discovered from the data "
                "directory and its sub-folders (e.g. 'Seed Documents'). Pass the exact "
                "document name or relative path via the 'deck' argument. "
                f"Currently available documents: {list_available_decks()}."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "deck": {
                        "type": "string",
                        "description": (
                            "Which document to analyze — a discovered document name/path, "
                            "or an uploaded file path provided for this session."
                        ),
                    }
                },
                "required": ["deck"],
            },
        },
    }
]

# Map tool names to their Python implementations
AVAILABLE_FUNCTIONS = {
    "analyze_pitch_deck": analyze_pitch_deck,
}


# Default request used by the API when the caller does not provide one.
DEFAULT_SCREENING_REQUEST = (
    "Screen the selected pitch deck and produce your structured screening verdict."
)


def build_openai_client():
    """Create an OpenAI-compatible client for the Azure AI project.

    Uses key auth when AZURE_AI_KEY is set, otherwise falls back to Entra ID
    (DefaultAzureCredential). Returns (client, model_deployment_name).
    """
    load_dotenv()
    project_endpoint = os.getenv("PROJECT_ENDPOINT")
    model_deployment = os.getenv("MODEL_DEPLOYMENT_NAME")

    azure_ai_key = os.getenv("AZURE_AI_KEY")
    project_client = AIProjectClient(
        endpoint=project_endpoint,
        credential=DefaultAzureCredential(),
    )
    if azure_ai_key:
        client = project_client.get_openai_client(api_key=azure_ai_key)
    else:
        client = project_client.get_openai_client()

    return client, model_deployment


def parse_verdict(raw: str) -> Dict[str, Any]:
    """Parse the agent's final answer into the structured verdict object.

    The agent is instructed to emit JSON only, but models sometimes wrap it in a
    ```json fence or append trailing commentary after the closing brace. This
    tolerates both: it strips fences, then extracts the first balanced JSON
    object (ignoring any trailing data). Raises ValueError if no JSON is found.
    """
    text = (raw or "").strip()
    if text.startswith("```"):
        # Strip a leading ```json / ``` fence and the trailing fence.
        text = text.split("\n", 1)[1] if "\n" in text else ""
        if text.rstrip().endswith("```"):
            text = text.rstrip()[: -3]
        text = text.strip()

    # Fast path: whole string is valid JSON.
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # Fallback: decode the first JSON object and ignore trailing data
    # (handles "Extra data" errors and any prose before/after the object).
    start = text.find("{")
    if start != -1:
        decoder = json.JSONDecoder()
        try:
            obj, _ = decoder.raw_decode(text[start:])
            if isinstance(obj, dict):
                return obj
        except json.JSONDecodeError:
            pass

    raise ValueError("Agent did not return valid JSON")


def _run_tool_loop(client, model_deployment, messages, on_event=None):
    """Drive the chat/tool-call loop until the model returns a final answer.

    ``messages`` is mutated in place with assistant and tool messages.
    ``on_event(kind, payload)`` is an optional callback for logging/printing.
    The final answer is constrained to a JSON object (gpt-4o JSON mode).
    Returns the final assistant text content.
    """
    while True:
        response = client.chat.completions.create(
            model=model_deployment,
            messages=messages,
            tools=TOOLS,
            response_format={"type": "json_object"},
        )
        assistant_message = response.choices[0].message
        messages.append(assistant_message.model_dump(exclude_none=True))

        tool_calls = assistant_message.tool_calls
        if not tool_calls:
            assistant_content = assistant_message.content or ""
            if on_event:
                on_event("agent", assistant_content)
            return assistant_content

        for tool_call in tool_calls:
            function_name = tool_call.function.name
            function_args = json.loads(tool_call.function.arguments or "{}")
            function_to_call = AVAILABLE_FUNCTIONS[function_name]

            if on_event:
                on_event("tool_call", f"{function_name}({function_args})")
            try:
                tool_output = function_to_call(**function_args)
            except Exception as ex:  # noqa: BLE001
                tool_output = json.dumps({"error": str(ex)})

            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": tool_call.id,
                    "content": tool_output,
                }
            )


def run_screening(
    deck: str = DEFAULT_DECK,
    message: Optional[str] = None,
    thesis: Optional[str] = None,
    *,
    client=None,
    model_deployment=None,
    log: bool = True,
    uploaded_file_path: Optional[str] = None,
    submission_context: Optional[Dict[str, Any]] = None,
    deck_text: Optional[str] = None,
    output_currency: Optional[str] = None,
) -> Dict[str, Any]:
    """Run a single screening request and return the structured verdict."""
    if client is None or model_deployment is None:
        built_client, built_model = build_openai_client()
        client = client or built_client
        model_deployment = model_deployment or built_model

    steering = (message or DEFAULT_SCREENING_REQUEST).strip() or DEFAULT_SCREENING_REQUEST
    active_thesis = (thesis or "").strip() or INVESTMENT_THESIS
    active_currency = (output_currency or "").strip().upper() or DEFAULT_OUTPUT_CURRENCY
    system_prompt = build_instructions(active_thesis, output_currency=active_currency)

    if deck_text is not None or uploaded_file_path:
        if deck_text is not None:
            deck_summary = deck_text
        else:
            deck_context = analyze_pitch_deck(uploaded_file_path)
            deck_context_payload = json.loads(deck_context) if isinstance(deck_context, str) else deck_context
            if isinstance(deck_context_payload, dict) and deck_context_payload.get("error"):
                raise ValueError(f"Document analysis failed: {deck_context_payload['error']}")
            deck_summary = deck_context_payload.get("markdown", "") or ""
        if not deck_summary.strip():
            raise ValueError("Document analysis returned no readable content.")
        submission_summary = json.dumps(submission_context or {}, indent=2)
        user_message = (
            f"{steering}\n\n"
            f"Investment thesis: {active_thesis}\n\n"
            f"Output currency for all monetary metrics: {active_currency}\n\n"
            f"Submission context:\n{submission_summary}\n\n"
            f"Pitch deck content:\n{deck_summary}\n\n"
            "Return only the JSON verdict object."
        )
    else:
        resolved_path, deck_name = resolve_deck_path(deck)
        if not resolved_path:
            raise ValueError(
                f"Unknown document '{deck}'. Choose one of {list_available_decks()}."
            )
        user_message = (
            f"{steering}\n\n"
            f"Output currency for all monetary metrics: {active_currency}\n\n"
            f"Call analyze_pitch_deck with deck=\"{deck_name}\". "
            "Return only the JSON verdict object."
        )

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_message},
    ]

    log_path = _create_run_log_file(system_prompt, active_thesis) if log else None
    if log_path:
        _append_interaction_log(log_path, "USER", user_message)

    def _on_event(kind, payload):
        if kind == "agent" and log_path:
            _append_interaction_log(log_path, "AGENT", payload)

    raw = _run_tool_loop(client, model_deployment, messages, on_event=_on_event)
    verdict = parse_verdict(raw)
    return {
        "verdict": verdict,
        "raw": raw,
        "deck": uploaded_file_path or deck,
        "thesis": active_thesis,
        "log_path": log_path,
    }


FIRST_PASS_INSTRUCTIONS = """\
You are the Baseerah first-pass screening gate. You decide, quickly and cheaply,
whether a deal is worth running the full institutional screening on.

You are given: the fund investment thesis, optional submission context, and the
extracted text of a pitch deck / deal document.

Decide GO or NO_GO:
- GO: the deal plausibly fits the thesis and there is enough signal to justify a
  full screen. When unsure but not clearly a misfit, prefer GO.
- NO_GO: the deal clearly does not fit the thesis (wrong sector/stage/geo/model),
  is obviously too weak, or there is a clear deal-breaker.

Also infer the funding stage if possible (PRE_SEED, SEED, SERIES_A,
SERIES_A_PLUS, SERIES_B_PLUS, or UNKNOWN).

Return ONLY a JSON object, no markdown:
{
  "decision": "GO" | "NO_GO",
  "reason": "one or two sentences, decisive, referencing thesis fit",
  "stage": "PRE_SEED | SEED | SERIES_A | SERIES_A_PLUS | SERIES_B_PLUS | UNKNOWN",
  "confidence": "LOW | MEDIUM | HIGH"
}
"""


def run_first_pass(
    deck_text: str,
    thesis: Optional[str] = None,
    submission_context: Optional[Dict[str, Any]] = None,
    *,
    client=None,
    model_deployment=None,
) -> Dict[str, Any]:
    """Cheap GO/NO_GO thesis gate over already-extracted deck text."""
    if client is None or model_deployment is None:
        built_client, built_model = build_openai_client()
        client = client or built_client
        model_deployment = model_deployment or built_model

    active_thesis = (thesis or "").strip() or INVESTMENT_THESIS
    submission_summary = json.dumps(submission_context or {}, indent=2)
    user_message = (
        f"Investment thesis: {active_thesis}\n\n"
        f"Submission context:\n{submission_summary}\n\n"
        f"Deal document content:\n{(deck_text or '')}\n\n"
        "Return only the JSON decision object."
    )
    messages = [
        {"role": "system", "content": FIRST_PASS_INSTRUCTIONS},
        {"role": "user", "content": user_message},
    ]
    response = client.chat.completions.create(
        model=model_deployment,
        messages=messages,
        response_format={"type": "json_object"},
    )
    raw = response.choices[0].message.content or "{}"
    parsed = parse_verdict(raw)
    decision = str(parsed.get("decision", "GO")).upper()
    if decision not in {"GO", "NO_GO"}:
        decision = "GO"
    return {
        "decision": decision,
        "reason": parsed.get("reason", ""),
        "stage": parsed.get("stage", "UNKNOWN"),
        "confidence": parsed.get("confidence", "LOW"),
        "thesis": active_thesis,
        "raw": raw,
    }


CHAT_INSTRUCTIONS = """\
You are the Baseerah deal-flow analyst assistant. You answer questions about the
fund's deals using ONLY the provided context excerpts (retrieved from the deal
documents and screening verdicts). 

Rules:
- Ground every claim in the provided context. If the context does not contain the
  answer, say you don't have that information in the indexed deals.
- Be concise and decisive. Prefer specifics (numbers, deal names) when present.
- When comparing deals, cite the deal name for each point.
- Do not invent metrics or deals that are not in the context.
- Output format: use short paragraphs and simple list lines.
- Do not use markdown heading markers (#) or asterisks (*).
"""


def _normalize_chat_output(text: str) -> str:
    """Return clean markdown-like text without # or * markers."""
    value = (text or "").replace("\r\n", "\n").strip()
    if not value:
        return value

    lines: List[str] = []
    for line in value.split("\n"):
        cleaned = line.rstrip()
        # Remove heading markers and convert markdown bullets to dash bullets.
        cleaned = re.sub(r"^\s*#{1,6}\s*", "", cleaned)
        cleaned = re.sub(r"^\s*[*+]\s+", "- ", cleaned)
        # Remove emphasis markers.
        cleaned = re.sub(r"\*\*([^*]+)\*\*", r"\1", cleaned)
        cleaned = re.sub(r"\*([^*]+)\*", r"\1", cleaned)
        lines.append(cleaned)

    normalized = "\n".join(lines)
    normalized = normalized.replace("*", "").replace("#", "")
    # Keep spacing readable.
    normalized = re.sub(r"\n{3,}", "\n\n", normalized).strip()
    return normalized


def run_chat(
    question: str,
    context_blocks: List[Dict[str, Any]],
    history: Optional[List[Dict[str, str]]] = None,
    *,
    client=None,
    model_deployment=None,
) -> str:
    """Answer a question grounded in retrieved context blocks."""
    if client is None or model_deployment is None:
        built_client, built_model = build_openai_client()
        client = client or built_client
        model_deployment = model_deployment or built_model

    context_text = "\n\n".join(
        f"[Source {i + 1}"
        + (f" — deal:{b.get('deal_name') or b.get('deal_id')}" if b.get("deal_name") or b.get("deal_id") else "")
        + f"]\n{b.get('content', '')}"
        for i, b in enumerate(context_blocks)
    ) or "(no indexed deal context available)"

    messages: List[Dict[str, str]] = [{"role": "system", "content": CHAT_INSTRUCTIONS}]
    for turn in (history or [])[-8:]:
        role = turn.get("role")
        if role in {"user", "assistant"} and turn.get("content"):
            messages.append({"role": role, "content": turn["content"]})
    messages.append(
        {
            "role": "user",
            "content": f"Context from indexed deals:\n{context_text}\n\nQuestion: {question}",
        }
    )
    response = client.chat.completions.create(model=model_deployment, messages=messages)
    return _normalize_chat_output(response.choices[0].message.content or "")


def main():
    # Clear the console
    os.system('cls' if os.name == 'nt' else 'clear')

    client, model_deployment = build_openai_client()

    # Pick the deck up front (CLI dropdown).
    print("Available decks:")
    for index, name in enumerate(AVAILABLE_DECKS, start=1):
        print(f"  {index}. {name}")
    selection = input(f"Select a deck [1-{len(AVAILABLE_DECKS)}] (default 1): ").strip()
    try:
        deck = AVAILABLE_DECKS[int(selection) - 1] if selection else DEFAULT_DECK
    except (ValueError, IndexError):
        deck = DEFAULT_DECK
    print(f"[Using deck: {deck}]")

    # Seed the conversation with the VC analyst persona
    system_prompt = build_instructions(INVESTMENT_THESIS)
    messages = [
        {"role": "system", "content": system_prompt},
        {
            "role": "user",
            "content": (
                f"Call analyze_pitch_deck with deck=\"{deck}\" for this session."
            ),
        },
    ]
    log_path = _create_run_log_file(system_prompt, INVESTMENT_THESIS)
    print(f"[Logging to: {log_path}]")

    def _on_event(kind, payload):
        if kind == "tool_call":
            print(f"[Calling tool: {payload} ...]")
        elif kind == "agent":
            print(f"\nAGENT:\n{payload}\n")
            _append_interaction_log(log_path, "AGENT", payload)

    while True:
        user_input = input(
            "Ask the VC deal-screen analyst about the pitch deck. Use 'quit' to exit.\nUSER: "
        ).strip()
        if user_input.lower() == "quit":
            print("Exiting chat.")
            break

        messages.append({"role": "user", "content": user_input})
        _append_interaction_log(log_path, "USER", user_input)

        _run_tool_loop(client, model_deployment, messages, on_event=_on_event)


if __name__ == '__main__':
    main()