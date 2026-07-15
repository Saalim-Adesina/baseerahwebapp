<h1>Due Diligence Report — {{company_name}}</h1>
[Use this template for investor-facing diligence summaries.]

<h2>Overview</h2>
<ul>
  <li><strong>Company:</strong> {{company_name}}</li>
  <li><strong>Deal ID:</strong> {{deal_id}}</li>
  <li><strong>Report Date:</strong> {{generated_at}}</li>
</ul>

<h2>Executive summary</h2>
[Write a tight 1-2 paragraph summary of what the business does and why now.]
<p>{{business_summary}}</p>

<h2>Investment thesis</h2>
[State the investment logic and expected return path.]
<p>{{founder_thesis}}</p>

<h2>Screening outcome</h2>
<ul>
  <li><strong>First-pass decision:</strong> {{first_pass_decision}}</li>
  <li><strong>First-pass rationale:</strong> {{first_pass_reason}}</li>
  <li><strong>Recommendation:</strong> {{recommendation}}</li>
  <li><strong>Weighted score:</strong> {{weighted_total_score}}</li>
  <li><strong>Inferred stage:</strong> {{inferred_stage}}</li>
</ul>
<p>{{recommendation_rationale}}</p>

<h2>Section justifications</h2>
[Keep this as the core table for concise diligence reasoning.]
{{section_justifications_table_html}}

<h2>Unit economics</h2>
{{unit_economics_html}}

<h2>What needs to be believed</h2>
{{gaps_html}}

<h2>Failure risk</h2>
{{red_flags_html}}

<h2>Customer need and go-to-market</h2>
<p>{{thesis_reasoning}}</p>

<h2>Uniqueness and competition</h2>
<p>{{thesis_match}}</p>

<h2>Questions for founders</h2>
{{questions_html}}

<h2>Documents reviewed</h2>
{{documents_html}}
