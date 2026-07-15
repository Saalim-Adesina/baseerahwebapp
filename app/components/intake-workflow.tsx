"use client";

import Link from "next/link";
import {
  ColumnDef,
  ExpandedState,
  flexRender,
  getCoreRowModel,
  getExpandedRowModel,
  Row,
  useReactTable,
} from "@tanstack/react-table";
import { Fragment, FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type FormFieldType = "text" | "email" | "number" | "textarea" | "select" | "checkbox" | "file";

type FormField = {
  id: string;
  label: string;
  placeholder: string;
  type: FormFieldType;
  required: boolean;
  options: string[];
};

type FormDefinition = {
  id: string;
  title: string;
  description: string;
  active: boolean;
  createdAt: string;
  fields: FormField[];
};

type FormSubmission = {
  id: string;
  formId: string;
  submittedAt: string;
  values: Record<string, string>;
};

type StoredWorkspace = {
  forms: FormDefinition[];
  submissions: FormSubmission[];
  verdicts?: Record<string, ScreeningVerdict>;
};

const SECTION_KEYS = [
  "founder_team",
  "market",
  "product_moat",
  "traction",
  "unit_economics",
  "execution_risk",
  "data_availability",
] as const;

type SectionKey = (typeof SECTION_KEYS)[number];

const SECTION_LABELS: Record<SectionKey, string> = {
  founder_team: "Founder / Team",
  market: "Market",
  product_moat: "Product / Moat",
  traction: "Traction",
  unit_economics: "Unit Economics",
  execution_risk: "Execution Risk",
  data_availability: "Data Availability",
};

type RedFlag = {
  flag: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "DEAL_BREAKER";
  evidence: string;
};

type ScreeningVerdict = {
  company_name: string;
  inferred_stage: string;
  recommendation: string;
  recommendation_rationale: string;
  section_scores: Record<SectionKey, number>;
  section_score_reasoning: Record<SectionKey, string>;
  weighted_total_score: number;
  red_flags: RedFlag[];
  moat_assessment: { type: string[]; evidence: string; durability: string };
  gaps: string[];
  questions_for_founder: string[];
  analyzedAt: string;
  source: "screening-service" | "demo";
};

type SubmissionRow = {
  id: string;
  formTitle: string;
  contact: string;
  summary: string;
  submittedAt: string;
  status: string;
  deckUrl: string;
  deckName: string;
  verdict: ScreeningVerdict | null;
  recommendation: string;
  flagCount: number;
  topSeverity: string;
  moat: string;
  totalScore: number | null;
};

type PageMode = "vc-dashboard" | "vc-forms" | "founder";

const STORAGE_KEY = "baseerah-form-workflow-v2";
const FIELD_TYPES: FormFieldType[] = ["text", "email", "number", "textarea", "select", "checkbox", "file"];
const DEFAULT_DECK_URL = "/demo/pitch_deck.pdf";
const DEFAULT_DECK_NAME = "pitch_deck.pdf";

function deckValues(fieldId: string) {
  return {
    [fieldId]: `${DEFAULT_DECK_NAME} (default demo deck)`,
    [`${fieldId}_name`]: DEFAULT_DECK_NAME,
    [`${fieldId}_url`]: DEFAULT_DECK_URL,
    [`${fieldId}_type`]: "application/pdf",
  };
}

const SAMPLE_FORMS: FormDefinition[] = [
  {
    id: "pre-seed",
    title: "Pre-seed",
    description: "Application for our pre-seed program. Tell us about your idea, the team, and the problem you are attacking. A pitch deck is required.",
    active: true,
    createdAt: "2026-07-01T10:00:00.000Z",
    fields: [
      { id: "name", label: "Founder name", placeholder: "Enter your full name", type: "text", required: true, options: [] },
      { id: "email", label: "Email address", placeholder: "founder@company.com", type: "email", required: true, options: [] },
      { id: "company", label: "Company name", placeholder: "Google.", type: "text", required: true, options: [] },
      { id: "summary", label: "What problem are you solving?", placeholder: "A short summary", type: "textarea", required: true, options: [] },
      { id: "raise", label: "How much are you raising (USD)?", placeholder: "250000", type: "number", required: false, options: [] },
      { id: "pitch_deck", label: "Upload your pitch deck", placeholder: "Pitch deck upload", type: "file", required: true, options: [] },
    ],
  },
  {
    id: "deeptech-fund",
    title: "DeepTech Fund",
    description: "Intake for the DeepTech Fund. We back founders building defensible technology: AI, robotics, energy, and advanced materials. A pitch deck is required.",
    active: true,
    createdAt: "2026-07-02T10:00:00.000Z",
    fields: [
      { id: "name", label: "Founder name", placeholder: "Enter your full name", type: "text", required: true, options: [] },
      { id: "email", label: "Email address", placeholder: "founder@company.com", type: "email", required: true, options: [] },
      { id: "company", label: "Company name", placeholder: "Google Robotics", type: "text", required: true, options: [] },
      { id: "technology", label: "Describe your core technology and IP", placeholder: "What makes your tech defensible?", type: "textarea", required: true, options: [] },
      { id: "trl", label: "Technology readiness level", placeholder: "TRL 4-6", type: "select", required: false, options: ["TRL 1-3 (research)", "TRL 4-6 (prototype)", "TRL 7-9 (deployed)"] },
      { id: "pitch_deck", label: "Upload your pitch deck", placeholder: "Pitch deck upload", type: "file", required: true, options: [] },
    ],
  },
  {
    id: "seed-fund",
    title: "Seed Fund",
    description: "Application for the Seed Fund. Best suited for teams with early traction and a clear go-to-market. A pitch deck is required.",
    active: true,
    createdAt: "2026-07-03T10:00:00.000Z",
    fields: [
      { id: "name", label: "Founder name", placeholder: "Enter your full name", type: "text", required: true, options: [] },
      { id: "email", label: "Email address", placeholder: "founder@company.com", type: "email", required: true, options: [] },
      { id: "company", label: "Company name", placeholder: "Google SaaS", type: "text", required: true, options: [] },
      { id: "traction", label: "Describe your traction so far", placeholder: "Customers, revenue, growth", type: "textarea", required: true, options: [] },
      { id: "mrr", label: "Current MRR (USD)", placeholder: "12000", type: "number", required: false, options: [] },
      { id: "pitch_deck", label: "Upload your pitch deck", placeholder: "Pitch deck upload", type: "file", required: true, options: [] },
    ],
  },
];

const SAMPLE_SUBMISSIONS: FormSubmission[] = [
  {
    id: "submission-preseed-1",
    formId: "pre-seed",
    submittedAt: "2026-07-05T09:15:00.000Z",
    values: {
      name: "Amina Al-Thani",
      email: "amina@nakhla.ai",
      company: "Nakhla AI",
      summary: "Arabic-first voice assistants for customer support teams in the GCC.",
      raise: "400000",
      ...deckValues("pitch_deck"),
    },
  },
  {
    id: "submission-preseed-2",
    formId: "pre-seed",
    submittedAt: "2026-07-06T14:40:00.000Z",
    values: {
      name: "Omar Farouk",
      email: "omar@duktilog.com",
      company: "Duktilog",
      summary: "Last-mile logistics orchestration for small e-commerce merchants.",
      raise: "250000",
      ...deckValues("pitch_deck"),
    },
  },
  {
    id: "submission-deeptech-1",
    formId: "deeptech-fund",
    submittedAt: "2026-07-06T11:05:00.000Z",
    values: {
      name: "Sara Haddad",
      email: "sara@qubitwater.io",
      company: "QubitWater",
      technology: "Graphene-oxide membrane desalination with 40% lower energy use. Two patents filed.",
      trl: "TRL 4-6 (prototype)",
      ...deckValues("pitch_deck"),
    },
  },
  {
    id: "submission-deeptech-2",
    formId: "deeptech-fund",
    submittedAt: "2026-07-07T16:22:00.000Z",
    values: {
      name: "Yusuf Rahman",
      email: "yusuf@falconrobotics.qa",
      company: "Falcon Robotics",
      technology: "Autonomous drone inspection for LNG facilities using thermal SLAM.",
      trl: "TRL 7-9 (deployed)",
      ...deckValues("pitch_deck"),
    },
  },
  {
    id: "submission-seed-1",
    formId: "seed-fund",
    submittedAt: "2026-07-07T08:50:00.000Z",
    values: {
      name: "Layla Mansour",
      email: "layla@tajirpay.com",
      company: "TajirPay",
      traction: "1,200 merchants onboarded, processing $180k/month, 22% MoM growth.",
      mrr: "15000",
      ...deckValues("pitch_deck"),
    },
  },
  {
    id: "submission-seed-2",
    formId: "seed-fund",
    submittedAt: "2026-07-08T13:10:00.000Z",
    values: {
      name: "Khalid Nasser",
      email: "khalid@sehaty.app",
      company: "Sehaty",
      traction: "Telehealth platform live in 3 clinics, 4,500 monthly consultations.",
      mrr: "9500",
      ...deckValues("pitch_deck"),
    },
  },
];

const EMPTY_MOAT: { type: string[]; evidence: string; durability: string } = { type: [], evidence: "", durability: "" };

function normalizeServiceVerdict(
  raw: unknown,
  submission: FormSubmission
): ScreeningVerdict {
  if (!raw || typeof raw !== "object") {
    throw new Error("Screening service returned an empty or invalid verdict.");
  }
  const verdict = raw as Record<string, unknown>;
  const rawSections = (verdict.section_scores as Record<string, unknown>) || {};
  const rawReasoning = (verdict.section_score_reasoning as Record<string, unknown>) || {};
  const fallbackCompany = submission.values.company || submission.values.name || "Unknown company";

  const section_scores = SECTION_KEYS.reduce((acc, key) => {
    const value = Number(rawSections[key]);
    acc[key] = Number.isFinite(value) ? value : 0;
    return acc;
  }, {} as Record<SectionKey, number>);

  const section_score_reasoning = SECTION_KEYS.reduce((acc, key) => {
    acc[key] = typeof rawReasoning[key] === "string" ? (rawReasoning[key] as string) : "Not provided by screening service.";
    return acc;
  }, {} as Record<SectionKey, string>);

  const totalScore = Number(verdict.weighted_total_score);
  const moat = (verdict.moat_assessment as Record<string, unknown>) || {};

  return {
    company_name: typeof verdict.company_name === "string" ? verdict.company_name : fallbackCompany,
    inferred_stage: typeof verdict.inferred_stage === "string" ? verdict.inferred_stage : "UNKNOWN",
    recommendation: typeof verdict.recommendation === "string" ? verdict.recommendation : "REVIEW",
    recommendation_rationale:
      typeof verdict.recommendation_rationale === "string" ? verdict.recommendation_rationale : "No rationale returned.",
    section_scores,
    section_score_reasoning,
    weighted_total_score: Number.isFinite(totalScore) ? totalScore : 0,
    red_flags: Array.isArray(verdict.red_flags) ? (verdict.red_flags as RedFlag[]) : [],
    moat_assessment: {
      type: Array.isArray(moat.type) ? (moat.type as string[]) : EMPTY_MOAT.type,
      evidence: typeof moat.evidence === "string" ? moat.evidence : EMPTY_MOAT.evidence,
      durability: typeof moat.durability === "string" ? moat.durability : EMPTY_MOAT.durability,
    },
    gaps: Array.isArray(verdict.gaps) ? (verdict.gaps as string[]) : [],
    questions_for_founder: Array.isArray(verdict.questions_for_founder)
      ? (verdict.questions_for_founder as string[])
      : [],
    analyzedAt: new Date().toISOString(),
    source: "screening-service",
  };
}

// No demo/sample verdicts: submissions start un-analyzed until the real
// screening service returns a verdict (avoids fabricated scores).
const SAMPLE_VERDICTS: Record<string, ScreeningVerdict> = {};

function makeId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error || new Error("Failed to read file."));
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      // Strip the "data:<mime>;base64," prefix; the service expects raw base64.
      resolve(result.includes(",") ? result.slice(result.indexOf(",") + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

function buildBlankField(): FormField {
  return {
    id: makeId("field"),
    label: "",
    placeholder: "",
    type: "text",
    required: false,
    options: [],
  };
}

function makeStarterFields(): FormField[] {
  return [
    { id: makeId("field"), label: "Founder name", placeholder: "Enter your full name", type: "text", required: true, options: [] },
    { id: makeId("field"), label: "Email address", placeholder: "founder@company.com", type: "email", required: true, options: [] },
    { id: makeId("field"), label: "Company name", placeholder: "Google Inc.", type: "text", required: true, options: [] },
    { id: makeId("field"), label: "Upload your pitch deck", placeholder: "Pitch deck upload", type: "file", required: true, options: [] },
  ];
}

function sanitizeStoredValues(values: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(values).filter(([key, value]) => {
      if (!value) {
        return false;
      }
      if (key.endsWith("_data_url") || value.startsWith("data:")) {
        return false;
      }
      return true;
    })
  );
}

function readStoredWorkspace() {
  if (typeof window === "undefined") {
    return { forms: SAMPLE_FORMS, submissions: SAMPLE_SUBMISSIONS, verdicts: SAMPLE_VERDICTS };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { forms: SAMPLE_FORMS, submissions: SAMPLE_SUBMISSIONS, verdicts: SAMPLE_VERDICTS };
    }
    const parsed = JSON.parse(raw) as StoredWorkspace;
    const hasSubmissions = Array.isArray(parsed.submissions) && parsed.submissions.length > 0;
    return {
      forms: Array.isArray(parsed.forms) && parsed.forms.length ? parsed.forms : SAMPLE_FORMS,
      submissions: hasSubmissions
        ? parsed.submissions.map((submission) => ({ ...submission, values: sanitizeStoredValues(submission.values) }))
        : SAMPLE_SUBMISSIONS,
      verdicts: parsed.verdicts && typeof parsed.verdicts === "object" ? parsed.verdicts : hasSubmissions ? {} : SAMPLE_VERDICTS,
    };
  } catch {
    return { forms: SAMPLE_FORMS, submissions: SAMPLE_SUBMISSIONS, verdicts: SAMPLE_VERDICTS };
  }
}

function writeStoredWorkspace(
  forms: FormDefinition[],
  submissions: FormSubmission[],
  verdicts: Record<string, ScreeningVerdict>
) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const payload = {
      forms,
      submissions: submissions.map((submission) => ({ ...submission, values: sanitizeStoredValues(submission.values) })),
      verdicts,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (error) {
    console.warn("Unable to persist intake workspace to localStorage:", error);
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

export default function IntakeWorkflow({ mode }: { mode: PageMode }) {
  const [forms, setForms] = useState<FormDefinition[]>([]);
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [selectedFormId, setSelectedFormId] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const [builderTitle, setBuilderTitle] = useState("New VC intake form");
  const [builderDescription, setBuilderDescription] = useState("Capture early traction and founder background.");
  const [builderFields, setBuilderFields] = useState<FormField[]>(() => makeStarterFields());
  const [builderError, setBuilderError] = useState("");
  const [founderValues, setFounderValues] = useState<Record<string, Record<string, string>>>({});
  const [founderFiles, setFounderFiles] = useState<Record<string, Record<string, File | null>>>({});
  const [submissionFileData, setSubmissionFileData] = useState<Record<string, string>>({});
  const [verdicts, setVerdicts] = useState<Record<string, ScreeningVerdict>>({});
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<ExpandedState>({});
  const [openSubmissionId, setOpenSubmissionId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    const stored = readStoredWorkspace();
    setForms(stored.forms);
    setSubmissions(stored.submissions);
    setVerdicts(stored.verdicts || {});
    setSelectedFormId(stored.forms[0]?.id || "");
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    writeStoredWorkspace(forms, submissions, verdicts);
  }, [forms, hydrated, submissions, verdicts]);

  const activeForms = useMemo(() => forms.filter((form) => form.active), [forms]);
  const selectedForm = useMemo(() => forms.find((form) => form.id === selectedFormId) || null, [forms, selectedFormId]);
  const selectedFormSubmissions = useMemo(() => submissions.filter((entry) => entry.formId === selectedForm?.id), [selectedForm?.id, submissions]);

  const submissionRows = useMemo<SubmissionRow[]>(() => {
    return submissions.map((submission) => {
      const form = forms.find((entry) => entry.id === submission.formId);
      const values = Object.entries(submission.values);
      const summaryValue = values.find(([, value]) => value.trim())?.[1] || "No summary provided";
      const contact = submission.values.email || submission.values.name || submission.values.company || "—";
      const deckFieldId = form?.fields.find((field) => field.type === "file")?.id;
      const deckUrl = (deckFieldId && submission.values[`${deckFieldId}_url`]) || DEFAULT_DECK_URL;
      const deckName = (deckFieldId && submission.values[`${deckFieldId}_name`]) || DEFAULT_DECK_NAME;
      const verdict = verdicts[submission.id] || null;
      const severityRank: Record<string, number> = { LOW: 1, MEDIUM: 2, HIGH: 3, DEAL_BREAKER: 4 };
      const topSeverity = verdict?.red_flags?.length
        ? [...verdict.red_flags].sort((a, b) => (severityRank[b.severity] || 0) - (severityRank[a.severity] || 0))[0].severity
        : "";

      return {
        id: submission.id,
        formTitle: form?.title || "Unknown form",
        contact,
        summary: verdict?.recommendation_rationale || summaryValue,
        submittedAt: new Date(submission.submittedAt).toLocaleString(),
        status: verdict ? "Analyzed" : "Received",
        deckUrl,
        deckName,
        verdict,
        recommendation: verdict?.recommendation || "",
        flagCount: verdict?.red_flags?.length || 0,
        topSeverity,
        moat: verdict?.moat_assessment?.durability || "",
        totalScore: verdict ? verdict.weighted_total_score : null,
      };
    });
  }, [forms, submissions, verdicts]);

  const analyzeSubmission = useCallback(
    async (submissionId: string, override?: { fileData: string; fileName: string }) => {
      const submission = submissions.find((entry) => entry.id === submissionId);
      if (!submission) {
        return;
      }
      const form = forms.find((entry) => entry.id === submission.formId);
      const label = submission.values.company || submission.values.name || "submission";
      const deckFieldId = form?.fields.find((field) => field.type === "file")?.id;
      const deckUrl = (deckFieldId && submission.values[`${deckFieldId}_url`]) || DEFAULT_DECK_URL;
      const deckName = (deckFieldId && submission.values[`${deckFieldId}_name`]) || DEFAULT_DECK_NAME;

      setAnalyzingId(submissionId);
      setStatusMessage(`Analyzing ${label}…`);

      try {
        // Resolve the document bytes to screen, in priority order:
        //   1. A file the user just picked from any local directory (override).
        //   2. A document the founder uploaded with this submission.
        //   3. The bundled default demo deck.
        let fileData: string;
        let fileName: string;
        if (override) {
          fileData = override.fileData;
          fileName = override.fileName;
        } else if (submissionFileData[submissionId]) {
          fileData = submissionFileData[submissionId];
          fileName = deckName;
        } else {
          const fileResponse = await fetch(deckUrl);
          if (!fileResponse.ok) {
            throw new Error(`Could not load deck file "${deckName}" (${fileResponse.status}).`);
          }
          fileData = await blobToBase64(await fileResponse.blob());
          fileName = deckName;
        }

        const response = await fetch("/api/screen", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            fileName,
            fileData,
            submission: submission.values,
            form: form ? { title: form.title, description: form.description } : undefined,
            startup: { name: submission.values.company || submission.values.name },
          }),
        });

        const body = (await response.json().catch(() => null)) as { verdict?: unknown; error?: string } | null;
        if (!response.ok) {
          throw new Error(body?.error || `Screening request failed (${response.status}).`);
        }

        const verdict = normalizeServiceVerdict(body?.verdict, submission);
        setVerdicts((current) => ({ ...current, [submissionId]: verdict }));
        setStatusMessage(
          `Analysis ready for ${verdict.company_name} — ${verdict.recommendation.replace(/_/g, " ")} (${verdict.weighted_total_score}/100).`
        );
      } catch (error) {
        // No demo fallback: surface the error instead of fabricating a verdict.
        const detail = error instanceof Error ? error.message : "Unknown error.";
        console.error("Screening failed:", error);
        setStatusMessage(`Screening failed for ${label}: ${detail}`);
      } finally {
        setAnalyzingId(null);
      }
    },
    [forms, submissions, submissionFileData]
  );

  function openSubmission(submissionId: string) {
    const submission = submissions.find((entry) => entry.id === submissionId);
    if (!submission) {
      return;
    }
    setEditDraft({ ...submission.values });
    setOpenSubmissionId(submissionId);
  }

  // Analyze an arbitrary document the user picks from any local directory.
  async function analyzeWithPickedFile(submissionId: string, file: File | null) {
    if (!file) {
      return;
    }
    try {
      const fileData = await blobToBase64(file);
      await analyzeSubmission(submissionId, { fileData, fileName: file.name });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unknown error.";
      setStatusMessage(`Could not read the selected file: ${detail}`);
    }
  }

  const submissionColumns = useMemo<ColumnDef<SubmissionRow, unknown>[]>(() => [
    {
      id: "expander",
      header: () => <span className="sr-only">Expand</span>,
      cell: ({ row }) =>
        row.getCanExpand() ? (
          <button
            type="button"
            onClick={row.getToggleExpandedHandler()}
            aria-label={row.getIsExpanded() ? "Collapse analysis" : "Expand analysis"}
            className="flex h-6 w-6 items-center justify-center border border-black text-xs font-bold hover:bg-black/5"
          >
            {row.getIsExpanded() ? "−" : "+"}
          </button>
        ) : (
          <span className="text-black/30">·</span>
        ),
    },
    {
      accessorKey: "formTitle",
      header: "Form",
      cell: ({ getValue }) => <span className="whitespace-nowrap font-medium">{String(getValue())}</span>,
    },
    {
      accessorKey: "contact",
      header: "Contact",
      cell: ({ getValue }) => <span className="whitespace-nowrap">{String(getValue())}</span>,
    },
    {
      accessorKey: "recommendation",
      header: "Recommendation",
      cell: ({ row }) =>
        row.original.recommendation ? (
          <span className="inline-flex whitespace-nowrap border border-black px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.15em]">
            {row.original.recommendation.replace(/_/g, " ")}
          </span>
        ) : (
          <span className="text-black/40">—</span>
        ),
    },
    {
      accessorKey: "summary",
      header: "Summary",
      cell: ({ getValue }) => <span className="line-clamp-2 min-w-[220px]">{String(getValue())}</span>,
    },
    {
      accessorKey: "flagCount",
      header: "Flags",
      cell: ({ row }) =>
        row.original.verdict ? (
          <span
            className={`inline-flex whitespace-nowrap border px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.15em] ${row.original.flagCount > 0 ? "border-black bg-black text-white" : "border-black bg-white"}`}
          >
            {row.original.flagCount}
            {row.original.topSeverity ? ` · ${row.original.topSeverity}` : ""}
          </span>
        ) : (
          <span className="text-black/40">—</span>
        ),
    },
    {
      accessorKey: "moat",
      header: "Moat",
      cell: ({ getValue }) => {
        const value = String(getValue() || "");
        return value ? <span className="whitespace-nowrap text-xs uppercase tracking-[0.15em]">{value}</span> : <span className="text-black/40">—</span>;
      },
    },
    ...SECTION_KEYS.map((key) => ({
      id: `score_${key}`,
      header: () => <span className="whitespace-nowrap">{SECTION_LABELS[key]}</span>,
      cell: ({ row }: { row: Row<SubmissionRow> }) => {
        const verdict = row.original.verdict;
        if (!verdict) {
          return <span className="text-black/40">—</span>;
        }
        return <span className="tabular-nums">{verdict.section_scores[key]}</span>;
      },
    })),
    {
      accessorKey: "totalScore",
      header: "Total",
      cell: ({ row }) =>
        row.original.totalScore === null ? (
          <span className="text-black/40">—</span>
        ) : (
          <span className="inline-flex whitespace-nowrap border border-black bg-black px-2 py-1 text-[11px] font-bold tabular-nums text-white">
            {row.original.totalScore}/100
          </span>
        ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex flex-nowrap gap-1">
          <button
            type="button"
            onClick={() => analyzeSubmission(row.original.id)}
            disabled={analyzingId === row.original.id}
            className="whitespace-nowrap border border-black px-2 py-1 text-[11px] uppercase tracking-[0.15em] hover:bg-black/5 disabled:opacity-50"
          >
            {analyzingId === row.original.id ? "Analyzing…" : row.original.verdict ? "Re-analyze" : "Analyze"}
          </button>
          <button
            type="button"
            onClick={() => openSubmission(row.original.id)}
            className="whitespace-nowrap border border-black px-2 py-1 text-[11px] uppercase tracking-[0.15em] hover:bg-black/5"
          >
            Open
          </button>
        </div>
      ),
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [analyzingId, analyzeSubmission]);

  const submissionTable = useReactTable({
    data: submissionRows,
    columns: submissionColumns,
    state: { expanded },
    onExpandedChange: setExpanded,
    getRowCanExpand: (row) => Boolean(row.original.verdict),
    getCoreRowModel: getCoreRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
  });

  function updateBuilderField(index: number, patch: Partial<FormField>) {
    setBuilderFields((current) => current.map((field, fieldIndex) => (fieldIndex === index ? { ...field, ...patch } : field)));
  }

  function addBuilderField() {
    setBuilderFields((current) => [...current, buildBlankField()]);
  }

  function removeBuilderField(index: number) {
    setBuilderFields((current) => current.filter((_, fieldIndex) => fieldIndex !== index));
  }

  function handleCreateForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedTitle = builderTitle.trim();
    if (!trimmedTitle) {
      setBuilderError("Please add a form title before saving.");
      setStatusMessage("Please add a form title before saving.");
      return;
    }

    // Auto-label any blank fields instead of silently dropping them so a form
    // is always created from whatever the builder currently shows.
    const cleanedFields = builderFields.map((field, index) => ({
      ...field,
      label: field.label.trim() || `Field ${index + 1}`,
      placeholder: field.placeholder.trim(),
      options: field.options.filter(Boolean),
    }));

    if (cleanedFields.length === 0) {
      setBuilderError("Add at least one field before saving.");
      setStatusMessage("Add at least one field before saving.");
      return;
    }

    setBuilderError("");

    const form: FormDefinition = {
      id: makeId("form"),
      title: trimmedTitle,
      description: builderDescription.trim(),
      active: true,
      createdAt: new Date().toISOString(),
      fields: cleanedFields,
    };

    setForms((current) => [form, ...current]);
    setSelectedFormId(form.id);
    setBuilderTitle("New VC intake form");
    setBuilderDescription("Capture early traction and founder background.");
    setBuilderFields(makeStarterFields());
    setStatusMessage(`Drafted ${form.title}. It is now live for founders to complete.`);
  }

  function toggleFormActive(formId: string) {
    setForms((current) => current.map((form) => (form.id === formId ? { ...form, active: !form.active } : form)));
    setStatusMessage("Form visibility updated.");
  }

  function deleteForm(formId: string) {
    setForms((current) => current.filter((form) => form.id !== formId));
    setSubmissions((current) => current.filter((submission) => submission.formId !== formId));
    setSelectedFormId((current) => (current === formId ? "" : current));
    setStatusMessage("Form removed from the workspace.");
  }

  function resetDemoData() {
    setForms(SAMPLE_FORMS);
    setSubmissions(SAMPLE_SUBMISSIONS);
    setVerdicts({});
    setSelectedFormId(SAMPLE_FORMS[0]?.id || "");
    setOpenSubmissionId(null);
    setStatusMessage("Demo forms and submissions restored.");
  }

  function cancelEditingSubmission() {
    setOpenSubmissionId(null);
    setEditDraft({});
  }

  function saveOpenSubmission() {
    if (!openSubmissionId) {
      return;
    }
    setSubmissions((current) =>
      current.map((entry) => (entry.id === openSubmissionId ? { ...entry, values: { ...editDraft } } : entry))
    );
    setStatusMessage("Submission updated.");
  }

  function updateFounderValue(formId: string, fieldId: string, value: string) {
    setFounderValues((current) => ({
      ...current,
      [formId]: {
        ...(current[formId] || {}),
        [fieldId]: value,
      },
    }));
  }

  function readFileAsDataUrl(file: File) {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => reject(new Error("Unable to read the selected file."));
      reader.readAsDataURL(file);
    });
  }

  function handleFounderFileChange(formId: string, fieldId: string, files: FileList | null) {
    const selectedFile = files?.[0] ?? null;
    setFounderFiles((current) => ({
      ...current,
      [formId]: {
        ...(current[formId] || {}),
        [fieldId]: selectedFile,
      },
    }));

    if (!selectedFile) {
      updateFounderValue(formId, fieldId, "");
      return;
    }

    const sizeInKb = Math.max(1, Math.round(selectedFile.size / 1024));
    updateFounderValue(formId, fieldId, `${selectedFile.name} (${sizeInKb} KB)`);
  }

  async function handleFounderSubmit(event: FormEvent<HTMLFormElement>, form: FormDefinition) {
    event.preventDefault();

    const values = founderValues[form.id] || {};
    const missingRequired = form.fields.filter((field) => field.required && !String(values[field.id] || "").trim());
    if (missingRequired.length > 0) {
      setStatusMessage("Please complete the required fields before submitting.");
      return;
    }

    const fileField = form.fields.find((field) => field.type === "file");
    const selectedFile = fileField ? founderFiles[form.id]?.[fileField.id] ?? null : null;

    let fileData: string | null = null;
    if (selectedFile) {
      fileData = await readFileAsDataUrl(selectedFile);
    }

    const submissionValues = {
      ...values,
      ...(fileField
        ? selectedFile
          ? {
              [`${fileField.id}_name`]: selectedFile.name,
              [`${fileField.id}_size`]: String(selectedFile.size),
              [`${fileField.id}_type`]: selectedFile.type || "application/octet-stream",
              [`${fileField.id}_url`]: DEFAULT_DECK_URL,
            }
          : deckValues(fileField.id)
        : {}),
    };

    const submission: FormSubmission = {
      id: makeId("submission"),
      formId: form.id,
      submittedAt: new Date().toISOString(),
      values: submissionValues,
    };

    setSubmissions((current) => [submission, ...current]);
    if (fileData) {
      setSubmissionFileData((current) => ({ ...current, [submission.id]: fileData as string }));
    }
    setFounderValues((current) => ({ ...current, [form.id]: {} }));
    setFounderFiles((current) => ({ ...current, [form.id]: {} }));
    setStatusMessage(`Submission captured for ${form.title}.`);
  }

  const embedUrl = selectedForm ? `${typeof window !== "undefined" ? window.location.origin : ""}/embed/forms/${selectedForm.id}` : "";
  const embedSnippet = selectedForm ? `<iframe src="${embedUrl}" title="${selectedForm.title}" width="100%" height="640" style="border:0;"></iframe>` : "";

  const openSubmission_ = submissions.find((entry) => entry.id === openSubmissionId) || null;
  const openForm = openSubmission_ ? forms.find((entry) => entry.id === openSubmission_.formId) || null : null;
  const openVerdict = openSubmissionId ? verdicts[openSubmissionId] || null : null;

  function renderVerdictAnalysis(verdict: ScreeningVerdict) {
    const severityStyles: Record<string, string> = {
      LOW: "border-black bg-white",
      MEDIUM: "border-black bg-black/10",
      HIGH: "border-black bg-black text-white",
      DEAL_BREAKER: "border-black bg-black text-white",
    };
    return (
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex border border-black bg-black px-3 py-1 text-xs font-bold uppercase tracking-[0.15em] text-white">
            {verdict.recommendation.replace(/_/g, " ")}
          </span>
          <span className="inline-flex border border-black px-3 py-1 text-xs font-semibold uppercase tracking-[0.15em]">
            {verdict.weighted_total_score}/100 weighted
          </span>
          <span className="inline-flex border border-black px-3 py-1 text-xs uppercase tracking-[0.15em]">
            Stage: {verdict.inferred_stage.replace(/_/g, " ")}
          </span>
          <span className="text-xs uppercase tracking-[0.15em] text-black/50">
            {verdict.source === "demo" ? "Demo analysis" : "Screening service"}
          </span>
        </div>

        <p className="text-sm text-black/80">{verdict.recommendation_rationale}</p>

        <div>
          <h4 className="mb-2 text-sm font-semibold uppercase tracking-[0.15em]">Score breakdown</h4>
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-left text-sm">
              <thead className="bg-black/5">
                <tr>
                  <th className="border border-black px-3 py-2 text-xs uppercase tracking-[0.15em]">Criterion</th>
                  <th className="border border-black px-3 py-2 text-xs uppercase tracking-[0.15em]">Score</th>
                  <th className="border border-black px-3 py-2 text-xs uppercase tracking-[0.15em]">Reasoning</th>
                </tr>
              </thead>
              <tbody>
                {SECTION_KEYS.map((key) => (
                  <tr key={key} className="border-t border-black align-top">
                    <td className="border border-black px-3 py-2 font-medium">{SECTION_LABELS[key]}</td>
                    <td className="border border-black px-3 py-2 tabular-nums">{verdict.section_scores[key]}</td>
                    <td className="border border-black px-3 py-2 text-black/70">{verdict.section_score_reasoning[key]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="border border-black p-3">
            <h4 className="mb-2 text-sm font-semibold uppercase tracking-[0.15em]">Red flags</h4>
            {verdict.red_flags.length === 0 ? (
              <p className="text-sm text-black/60">No red flags surfaced.</p>
            ) : (
              <ul className="space-y-2">
                {verdict.red_flags.map((flag, index) => (
                  <li key={index} className="text-sm">
                    <span className={`mr-2 inline-flex border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.15em] ${severityStyles[flag.severity] || "border-black"}`}>
                      {flag.severity}
                    </span>
                    <span className="font-medium">{flag.flag}</span>
                    <p className="mt-0.5 text-black/60">{flag.evidence}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-black p-3">
            <h4 className="mb-2 text-sm font-semibold uppercase tracking-[0.15em]">Moat assessment</h4>
            <p className="text-sm">
              <span className="font-medium">Durability:</span> {verdict.moat_assessment.durability}
            </p>
            <p className="mt-1 text-sm">
              <span className="font-medium">Type:</span> {verdict.moat_assessment.type.join(", ") || "None evident"}
            </p>
            <p className="mt-1 text-sm text-black/70">{verdict.moat_assessment.evidence}</p>
          </div>

          <div className="border border-black p-3">
            <h4 className="mb-2 text-sm font-semibold uppercase tracking-[0.15em]">Gaps</h4>
            {verdict.gaps.length === 0 ? (
              <p className="text-sm text-black/60">No material gaps noted.</p>
            ) : (
              <ul className="list-disc space-y-1 pl-5 text-sm text-black/70">
                {verdict.gaps.map((gap, index) => (
                  <li key={index}>{gap}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-black p-3">
            <h4 className="mb-2 text-sm font-semibold uppercase tracking-[0.15em]">Questions for founder</h4>
            <ul className="list-disc space-y-1 pl-5 text-sm text-black/70">
              {verdict.questions_for_founder.map((question, index) => (
                <li key={index}>{question}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  const navItems = [
    { href: "/vc", label: "VC Dashboard", active: mode === "vc-dashboard" },
    { href: "/vc/forms", label: "Form Builder", active: mode === "vc-forms" },
    { href: "/founder", label: "Founder", active: mode === "founder" },
  ];

  return (
    <main className="min-h-screen bg-white px-4 py-8 text-black sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-8">
        <header className="rounded-none border border-black bg-white p-6 shadow-[4px_4px_0_0_rgba(0,0,0,0.12)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-sm uppercase tracking-[0.24em] text-black/60">Baseerah intake flow</p>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Founder and VC views for deal intake</h1>
              <p className="max-w-2xl text-sm text-black/70">
                Create lightweight forms, let founders submit them, and review intake from a clean VC workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`border px-4 py-2 text-sm font-medium transition ${item.active ? "border-black bg-black text-white" : "border-black bg-white text-black hover:bg-black/5"}`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </header>

        {statusMessage ? (
          <div className="border border-black bg-black px-4 py-3 text-sm text-white">{statusMessage}</div>
        ) : null}

        {mode === "vc-dashboard" && openSubmissionId && openSubmission_ && openForm ? (
          <section className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-black/50">Submission detail</p>
                <h2 className="text-2xl font-semibold">{openSubmission_.values.company || openSubmission_.values.name || "Submission"}</h2>
                <p className="text-sm text-black/70">
                  {openForm.title} • submitted {new Date(openSubmission_.submittedAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={cancelEditingSubmission}
                className="border border-black px-4 py-2 text-xs uppercase tracking-[0.2em] hover:bg-black/5"
              >
                ← Back to overview
              </button>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="border border-black bg-white p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Edit response</h3>
                </div>
                <div className="grid gap-4">
                  {openForm.fields.map((field) => (
                    <div key={field.id} className="grid gap-2">
                      <label className="text-sm font-medium" htmlFor={`open-${field.id}`}>
                        {field.label}
                        {field.required ? " *" : ""}
                      </label>
                      {field.type === "file" ? (
                        <div className="space-y-1 border border-black bg-black/5 p-3 text-sm">
                          <a
                            href={editDraft[`${field.id}_url`] || DEFAULT_DECK_URL}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium underline underline-offset-2"
                          >
                            {editDraft[`${field.id}_name`] || DEFAULT_DECK_NAME}
                          </a>
                          <p className="text-xs uppercase tracking-[0.2em] text-black/60">Default demo pitch deck attached</p>
                        </div>
                      ) : field.type === "textarea" ? (
                        <textarea
                          id={`open-${field.id}`}
                          value={editDraft[field.id] || ""}
                          onChange={(event) => setEditDraft((current) => ({ ...current, [field.id]: event.target.value }))}
                          className="min-h-24 border border-black bg-white px-3 py-2 text-sm"
                        />
                      ) : field.type === "select" ? (
                        <select
                          id={`open-${field.id}`}
                          value={editDraft[field.id] || ""}
                          onChange={(event) => setEditDraft((current) => ({ ...current, [field.id]: event.target.value }))}
                          className="border border-black bg-white px-3 py-2 text-sm"
                        >
                          <option value="">Select one</option>
                          {field.options.map((option) => (
                            <option key={option} value={option}>{option}</option>
                          ))}
                        </select>
                      ) : field.type === "checkbox" ? (
                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={Boolean(editDraft[field.id])}
                            onChange={(event) => setEditDraft((current) => ({ ...current, [field.id]: event.target.checked ? "yes" : "" }))}
                            className="h-4 w-4 border-black"
                          />
                          {field.placeholder || field.label}
                        </label>
                      ) : (
                        <input
                          id={`open-${field.id}`}
                          type={field.type === "number" ? "number" : field.type === "email" ? "email" : "text"}
                          value={editDraft[field.id] || ""}
                          onChange={(event) => setEditDraft((current) => ({ ...current, [field.id]: event.target.value }))}
                          className="border border-black bg-white px-3 py-2 text-sm"
                        />
                      )}
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={saveOpenSubmission}
                      className="border border-black bg-black px-4 py-2 text-sm font-medium text-white hover:bg-white hover:text-black"
                    >
                      Save changes
                    </button>
                    <button
                      type="button"
                      onClick={() => analyzeSubmission(openSubmissionId)}
                      disabled={analyzingId === openSubmissionId}
                      className="border border-black px-4 py-2 text-sm font-medium hover:bg-black/5 disabled:opacity-50"
                    >
                      {analyzingId === openSubmissionId ? "Analyzing…" : openVerdict ? "Re-analyze" : "Analyze"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="border border-black bg-white p-5">
                <h3 className="mb-4 text-lg font-semibold">Screening analysis</h3>
                {openVerdict ? (
                  renderVerdictAnalysis(openVerdict)
                ) : (
                  <p className="text-sm text-black/70">
                    No analysis yet. Click <span className="font-semibold">Analyze</span> to run the screening service on this submission.
                  </p>
                )}
              </div>
            </div>
          </section>
        ) : mode === "vc-dashboard" ? (
          <section className="flex flex-col gap-8">
            <div className="w-full space-y-6">
              <div className="border border-black bg-white p-5">
                <div className="mb-4 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-semibold">VC dashboard</h2>
                    <p className="text-sm text-black/70">Track live forms, review submissions, and share embeds with your website team.</p>
                  </div>
                  <Link href="/vc/forms" className="border border-black px-3 py-2 text-xs uppercase tracking-[0.2em] hover:bg-black/5">
                    Build forms
                  </Link>
                </div>
                <div className="flex flex-col gap-3 md:flex-row">
                  <div className="flex-1 border border-black p-3">
                    <p className="text-xs uppercase tracking-[0.2em] text-black/60">Live forms</p>
                    <p className="mt-2 text-2xl font-semibold">{activeForms.length}</p>
                  </div>
                  <div className="border border-black p-3">
                    <p className="text-xs uppercase tracking-[0.2em] text-black/60">Total submissions</p>
                    <p className="mt-2 text-2xl font-semibold">{submissions.length}</p>
                  </div>
                  <div className="border border-black p-3">
                    <p className="text-xs uppercase tracking-[0.2em] text-black/60">Analyzed</p>
                    <p className="mt-2 text-2xl font-semibold">{Object.keys(verdicts).length}</p>
                  </div>
                </div>
              </div>

              <div className="border border-black bg-white p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">Form overview</h2>
                    <p className="text-sm text-black/70">Analyze each submission, review scores, and expand a row for the full breakdown.</p>
                  </div>
                </div>
                {submissionRows.length === 0 ? (
                  <p className="text-sm text-black/70">No submissions yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full border-collapse text-left text-sm">
                      <thead className="bg-black text-white">
                        {submissionTable.getHeaderGroups().map((headerGroup) => (
                          <tr key={headerGroup.id}>
                            {headerGroup.headers.map((header) => (
                              <th key={header.id} className="border border-black px-3 py-2 text-xs uppercase tracking-[0.15em]">
                                {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                              </th>
                            ))}
                          </tr>
                        ))}
                      </thead>
                      <tbody>
                        {submissionTable.getRowModel().rows.map((row) => (
                          <Fragment key={row.id}>
                            <tr className="border-t border-black">
                              {row.getVisibleCells().map((cell) => (
                                <td key={cell.id} className="border-t border-black px-3 py-3 align-top">
                                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </td>
                              ))}
                            </tr>
                            {row.getIsExpanded() && row.original.verdict ? (
                              <tr className="border-t border-black bg-black/5">
                                <td colSpan={row.getVisibleCells().length} className="border-t border-black px-4 py-4">
                                  {renderVerdictAnalysis(row.original.verdict)}
                                </td>
                              </tr>
                            ) : null}
                          </Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <aside className="space-y-6">
              <div className="border border-black bg-white p-5">
                <h2 className="text-xl font-semibold">Website embed</h2>
                <p className="mt-2 text-sm text-black/70">Use the selected form inside your site via an iframe.</p>
                {selectedForm ? (
                  <div className="mt-4 space-y-3">
                    <div className="border border-black bg-black/5 p-3">
                      <p className="text-xs uppercase tracking-[0.2em] text-black/60">Embed URL</p>
                      <p className="mt-1 break-all text-sm">{embedUrl}</p>
                    </div>
                    <pre className="overflow-x-auto border border-black bg-black p-3 text-xs text-white">{embedSnippet}</pre>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-black/70">Select a form to generate an embed snippet.</p>
                )}
              </div>

              <div className="border border-black bg-white p-5">
                <h2 className="text-xl font-semibold">Selected form briefing</h2>
                {selectedForm ? (
                  <div className="mt-4 space-y-2 text-sm text-black/70">
                    <p><span className="font-semibold text-black">Title:</span> {selectedForm.title}</p>
                    <p><span className="font-semibold text-black">Description:</span> {selectedForm.description}</p>
                    <p><span className="font-semibold text-black">Status:</span> {selectedForm.active ? "Active" : "Draft"}</p>
                    <p><span className="font-semibold text-black">Recent submissions:</span> {selectedFormSubmissions.length}</p>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-black/70">No form selected yet.</p>
                )}
              </div>
            </aside>
          </section>
        ) : null}

        {mode === "vc-forms" ? (
          <section className="flex flex-col gap-8">
            <div className="w-full space-y-6">
              <div className="border border-black bg-white p-5">
                <div className="mb-4 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-semibold">Create or manage forms</h2>
                    <p className="text-sm text-black/70">Launch new intake paths and keep your pipeline organized.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="border border-black px-3 py-1 text-xs uppercase tracking-[0.2em]">{forms.length} forms</span>
                    <button type="button" onClick={resetDemoData} className="border border-black px-3 py-1 text-xs uppercase tracking-[0.2em] hover:bg-black/5">
                      Reset demo data
                    </button>
                  </div>
                </div>

                <form onSubmit={handleCreateForm} className="grid gap-4">
                  <div className="grid gap-2">
                    <label className="text-sm font-medium" htmlFor="builder-title">Form title</label>
                    <input id="builder-title" value={builderTitle} onChange={(event) => setBuilderTitle(event.target.value)} className="border border-black bg-white px-3 py-2 text-sm" placeholder="Founder intake" />
                  </div>

                  <div className="grid gap-2">
                    <label className="text-sm font-medium" htmlFor="builder-description">Description</label>
                    <textarea id="builder-description" value={builderDescription} onChange={(event) => setBuilderDescription(event.target.value)} className="min-h-24 border border-black bg-white px-3 py-2 text-sm" placeholder="Why is this form being used?" />
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold">Fields</h3>
                      <button type="button" onClick={addBuilderField} className="border border-black px-3 py-1 text-xs uppercase tracking-[0.2em] hover:bg-black/5">
                        Add field
                      </button>
                    </div>

                    {builderFields.map((field, index) => (
                      <div key={field.id} className="grid gap-3 border border-black p-3">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium">Field {index + 1}</p>
                          {builderFields.length > 1 ? (
                            <button type="button" onClick={() => removeBuilderField(index)} className="text-xs uppercase tracking-[0.2em] text-black/70 hover:text-black">
                              Remove
                            </button>
                          ) : null}
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <input value={field.label} onChange={(event) => updateBuilderField(index, { label: event.target.value })} className="border border-black bg-white px-3 py-2 text-sm" placeholder="Question label" />
                          <select value={field.type} onChange={(event) => updateBuilderField(index, { type: event.target.value as FormFieldType })} className="border border-black bg-white px-3 py-2 text-sm">
                            {FIELD_TYPES.map((type) => (
                              <option key={type} value={type}>{type}</option>
                            ))}
                          </select>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <input value={field.placeholder} onChange={(event) => updateBuilderField(index, { placeholder: event.target.value })} className="border border-black bg-white px-3 py-2 text-sm" placeholder="Placeholder" />
                          <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" checked={field.required} onChange={(event) => updateBuilderField(index, { required: event.target.checked })} className="h-4 w-4 border-black" />
                            Required
                          </label>
                        </div>
                        {field.type === "select" ? (
                          <textarea value={field.options.join(",")} onChange={(event) => updateBuilderField(index, { options: event.target.value.split(",").map((option) => option.trim()).filter(Boolean) })} className="min-h-20 border border-black bg-white px-3 py-2 text-sm" placeholder="Comma separated options" />
                        ) : null}
                      </div>
                    ))}
                  </div>

                  {builderError ? (
                    <p className="border border-black bg-black/5 px-3 py-2 text-sm text-black">{builderError}</p>
                  ) : null}

                  <button type="submit" className="w-fit border border-black bg-black px-4 py-2 text-sm font-medium text-white hover:bg-white hover:text-black">
                    Save form
                  </button>
                </form>
              </div>

              <div className="border border-black bg-white p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">Forms overview</h2>
                    <p className="text-sm text-black/70">Turn forms on or off and review submissions.</p>
                  </div>
                </div>
                <div className="space-y-3">
                  {forms.map((form) => {
                    const count = submissions.filter((entry) => entry.formId === form.id).length;
                    return (
                      <div key={form.id} className="border border-black p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold">{form.title}</h3>
                              <span className={`rounded-none border px-2 py-0.5 text-[11px] uppercase tracking-[0.2em] ${form.active ? "border-black bg-black text-white" : "border-black bg-white text-black"}`}>
                                {form.active ? "Live" : "Draft"}
                              </span>
                            </div>
                            <p className="mt-1 text-sm text-black/70">{form.description}</p>
                            <p className="mt-2 text-xs uppercase tracking-[0.2em] text-black/60">{count} submissions • {form.fields.length} fields</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => { setSelectedFormId(form.id); setStatusMessage(`Selected ${form.title} for embedding.`); }} className="border border-black px-3 py-1 text-xs uppercase tracking-[0.2em] hover:bg-black/5">
                              Select
                            </button>
                            <button type="button" onClick={() => toggleFormActive(form.id)} className="border border-black px-3 py-1 text-xs uppercase tracking-[0.2em] hover:bg-black/5">
                              {form.active ? "Pause" : "Activate"}
                            </button>
                            <button type="button" onClick={() => deleteForm(form.id)} className="border border-black px-3 py-1 text-xs uppercase tracking-[0.2em] hover:bg-black/5">
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <aside className="space-y-6">
              <div className="border border-black bg-white p-5">
                <h2 className="text-xl font-semibold">Website embed</h2>
                <p className="mt-2 text-sm text-black/70">Use the selected form inside your site via an iframe.</p>
                {selectedForm ? (
                  <div className="mt-4 space-y-3">
                    <div className="border border-black bg-black/5 p-3">
                      <p className="text-xs uppercase tracking-[0.2em] text-black/60">Embed URL</p>
                      <p className="mt-1 break-all text-sm">{embedUrl}</p>
                    </div>
                    <pre className="overflow-x-auto border border-black bg-black p-3 text-xs text-white">{embedSnippet}</pre>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-black/70">Select a form to generate an embed snippet.</p>
                )}
              </div>

              <div className="border border-black bg-white p-5">
                <h2 className="text-xl font-semibold">Selected form briefing</h2>
                {selectedForm ? (
                  <div className="mt-4 space-y-2 text-sm text-black/70">
                    <p><span className="font-semibold text-black">Title:</span> {selectedForm.title}</p>
                    <p><span className="font-semibold text-black">Description:</span> {selectedForm.description}</p>
                    <p><span className="font-semibold text-black">Status:</span> {selectedForm.active ? "Active" : "Draft"}</p>
                    <p><span className="font-semibold text-black">Recent submissions:</span> {selectedFormSubmissions.length}</p>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-black/70">No form selected yet.</p>
                )}
              </div>
            </aside>
          </section>
        ) : null}

        {mode === "founder" ? (
          <section className="flex flex-col gap-8">
            <div className="w-full space-y-4">
              <div className="border border-black bg-white p-5">
                <h2 className="text-xl font-semibold">Active founder forms</h2>
                <p className="mt-2 text-sm text-black/70">Founders can open each live form and submit answers directly.</p>
              </div>

              {activeForms.length === 0 ? (
                <div className="border border-black bg-white p-5 text-sm text-black/70">No live forms are available yet. Ask the VC team to activate one.</div>
              ) : (
                activeForms.map((form) => (
                  <div key={form.id} className="border border-black bg-white p-5">
                    <div className="mb-4">
                      <h3 className="text-lg font-semibold">{form.title}</h3>
                      <p className="mt-1 text-sm text-black/70">{form.description}</p>
                    </div>
                    <form className="space-y-4" onSubmit={(event) => handleFounderSubmit(event, form)}>
                      {form.fields.map((field) => (
                        <div key={field.id} className="grid gap-2">
                          <label className="text-sm font-medium" htmlFor={`${form.id}-${field.id}`}>
                            {field.label}
                            {field.required ? " *" : ""}
                          </label>
                          {field.type === "textarea" ? (
                            <textarea id={`${form.id}-${field.id}`} value={founderValues[form.id]?.[field.id] || ""} onChange={(event) => updateFounderValue(form.id, field.id, event.target.value)} className="min-h-24 border border-black bg-white px-3 py-2 text-sm" placeholder={field.placeholder} />
                          ) : field.type === "select" ? (
                            <select id={`${form.id}-${field.id}`} value={founderValues[form.id]?.[field.id] || ""} onChange={(event) => updateFounderValue(form.id, field.id, event.target.value)} className="border border-black bg-white px-3 py-2 text-sm">
                              <option value="">Select one</option>
                              {field.options.map((option) => (
                                <option key={option} value={option}>{option}</option>
                              ))}
                            </select>
                          ) : field.type === "checkbox" ? (
                            <label className="flex items-center gap-2 text-sm">
                              <input type="checkbox" checked={Boolean(founderValues[form.id]?.[field.id])} onChange={(event) => updateFounderValue(form.id, field.id, event.target.checked ? "yes" : "")} className="h-4 w-4 border-black" />
                              {field.placeholder || field.label}
                            </label>
                          ) : field.type === "number" ? (
                            <input id={`${form.id}-${field.id}`} type="number" value={founderValues[form.id]?.[field.id] || ""} onChange={(event) => updateFounderValue(form.id, field.id, event.target.value)} className="border border-black bg-white px-3 py-2 text-sm" placeholder={field.placeholder} />
                          ) : field.type === "file" ? (
                            <div className="space-y-2">
                              <input id={`${form.id}-${field.id}`} type="file" onChange={(event) => handleFounderFileChange(form.id, field.id, event.target.files)} className="block w-full border border-black bg-white px-3 py-2 text-sm file:mr-3 file:border-0 file:bg-black file:px-3 file:py-2 file:text-sm file:font-medium file:text-white" accept=".pdf,.ppt,.pptx,.doc,.docx" />
                              <p className="text-xs uppercase tracking-[0.2em] text-black/60">
                                {founderValues[form.id]?.[field.id] ? `Attached: ${founderValues[form.id]?.[field.id]}` : "PDF, PPT, PPTX, DOC, or DOCX"}
                              </p>
                            </div>
                          ) : field.type === "email" ? (
                            <input id={`${form.id}-${field.id}`} type="email" value={founderValues[form.id]?.[field.id] || ""} onChange={(event) => updateFounderValue(form.id, field.id, event.target.value)} className="border border-black bg-white px-3 py-2 text-sm" placeholder={field.placeholder} />
                          ) : (
                            <input id={`${form.id}-${field.id}`} type="text" value={founderValues[form.id]?.[field.id] || ""} onChange={(event) => updateFounderValue(form.id, field.id, event.target.value)} className="border border-black bg-white px-3 py-2 text-sm" placeholder={field.placeholder} />
                          )}
                        </div>
                      ))}
                      <button type="submit" className="border border-black bg-black px-4 py-2 text-sm font-medium text-white hover:bg-white hover:text-black">
                        Submit response
                      </button>
                    </form>
                  </div>
                ))
              )}
            </div>

            <aside className="w-full space-y-4">
              <div className="border border-black bg-white p-5">
                <h2 className="text-xl font-semibold">Recent submissions</h2>
                <p className="mt-2 text-sm text-black/70">VCs can review incoming founder responses instantly.</p>
                <div className="mt-4 space-y-3">
                  {submissions.length === 0 ? (
                    <p className="text-sm text-black/70">No submissions yet.</p>
                  ) : (
                    submissions.slice(0, 6).map((submission) => {
                      const form = forms.find((entry) => entry.id === submission.formId);
                      return (
                        <div key={submission.id} className="border border-black p-3 text-sm">
                          <p className="font-medium">{form?.title || "Unknown form"}</p>
                          <p className="mt-1 text-black/70">{Object.values(submission.values).slice(0, 2).join(" • ") || "No summary available"}</p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </aside>
          </section>
        ) : null}
      </div>
    </main>
  );
}
