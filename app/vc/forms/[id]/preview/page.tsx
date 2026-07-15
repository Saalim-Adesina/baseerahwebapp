import { notFound } from "next/navigation";
import FormPreviewExperience from "@/app/components/form-preview-experience";
import { getFormById } from "@/lib/forms-config";

type Submission = {
  deal_id: string;
  company_name: string;
  submitted_at?: string;
  status: string;
  first_pass_decision?: string | null;
  recommendation?: string | null;
  weighted_total_score?: number | null;
  reason?: string | null;
  responses?: Record<string, unknown>;
};

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:3000";

async function loadSubmissions(formId: string): Promise<Submission[]> {
  try {
    const res = await fetch(`${BASE_URL}/api/forms/${formId}/submissions`, { cache: "no-store" });
    const body = await res.json().catch(() => ({ submissions: [] }));
    if (!res.ok) return [];
    return body.submissions || [];
  } catch {
    return [];
  }
}

export default async function FormPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ responses?: string }>;
}) {
  const { id } = await params;
  const form = getFormById(id);
  if (!form) notFound();
  const query = await searchParams;
  const submissions = await loadSubmissions(id);
  return (
    <FormPreviewExperience
      form={form}
      initialSubmissions={submissions}
      initialExpanded={query.responses === "1"}
    />
  );
}

