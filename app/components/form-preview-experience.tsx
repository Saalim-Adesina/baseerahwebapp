"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { FormDefinition } from "@/lib/forms-config";

const VC_SETTINGS_KEY = "vc_settings_v1";
const DEFAULT_THESIS = "Backing early stage innovative startups with a strong usp";

function readFounderThesis() {
  if (typeof window === "undefined") return DEFAULT_THESIS;
  try {
    const raw = window.localStorage.getItem(VC_SETTINGS_KEY);
    if (!raw) return DEFAULT_THESIS;
    const parsed = JSON.parse(raw) as { founderThesis?: string };
    return (parsed.founderThesis || DEFAULT_THESIS).trim() || DEFAULT_THESIS;
  } catch {
    return DEFAULT_THESIS;
  }
}

export default function FormPreviewExperience({
  form,
  initialSubmissions: _initialSubmissions,
  initialExpanded: _initialExpanded,
}: {
  form: FormDefinition;
  initialSubmissions: {
    deal_id: string;
  }[];
  initialExpanded: boolean;
}) {
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState("");
  const [responses, setResponses] = useState<Record<string, string>>(() => {
    const seed: Record<string, string> = {};
    for (const field of form.fields) {
      if (field.type === "file") continue;
      seed[field.id] = "";
    }
    return seed;
  });
  const [files, setFiles] = useState<File[]>([]);

  const steps = useMemo(() => {
    const nonFile = form.fields.filter((field) => field.type !== "file");
    const first = nonFile.slice(0, Math.ceil(nonFile.length / 2));
    const second = nonFile.slice(Math.ceil(nonFile.length / 2));
    return [first, second];
  }, [form.fields]);

  async function submitForm(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    const companyName = responses.company_name?.trim() || "";
    if (!companyName) {
      setStatus("Company name is required.");
      return;
    }
    if (!files.length) {
      setStatus("Pitch deck file is required.");
      return;
    }

    setSubmitting(true);
    setStatus("");
    try {
      const payload = new FormData();
      payload.append("formId", form.id);
      payload.append("companyName", companyName);
      payload.append("responses", JSON.stringify(responses));
      payload.append("founderThesis", readFounderThesis());
      for (const file of files) {
        payload.append("files", file, file.name);
      }
      const res = await fetch("/api/forms/submit", { method: "POST", body: payload });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || "Submission failed.");
      setStatus("Submitted. Auto-screening has started.");
      setStep(0);
      setResponses((prev) => Object.fromEntries(Object.keys(prev).map((key) => [key, ""])));
      setFiles([]);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-purple-300 to-blue-200  text-black">
      <div className="mx-auto max-w-5xl px-6 py-8">
        <div className="rounded-xl border border-black bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-black/60">Fund website preview</p>
              <h1 className="mt-2 text-3xl font-bold">Baseerah Capital</h1>
            </div>
            <Link href="/vc/deals" className="text-xs uppercase tracking-[0.15em] text-black/60 hover:text-black">
              Back to deals
            </Link>
          </div>
          <p className="mt-2 text-sm text-black/70">We back ambitious founders solving difficult problems at the earliest stages.</p>
        </div>

        <div className="mt-6 rounded-xl border border-black bg-white p-5">
          <h2 className="text-xl font-semibold">{form.title}</h2>
          <p className="mt-2 text-sm text-black/70">{form.description}</p>
          <p className="mt-3 text-xs uppercase tracking-[0.2em]">
            Step {step + 1} of {steps.length + 1}
          </p>

          <form className="mt-4 space-y-3" onSubmit={submitForm}>
            {step < steps.length ? (
              <>
                {steps[step].map((field) => (
                  <label key={field.id} className="block">
                    <span className="mb-1 block text-xs uppercase tracking-[0.15em]">{field.label}</span>
                    {field.type === "textarea" ? (
                      <textarea
                        value={responses[field.id] || ""}
                        required={field.required}
                        placeholder={field.placeholder}
                        onChange={(e) => setResponses((prev) => ({ ...prev, [field.id]: e.target.value }))}
                        className="min-h-[90px] w-full border border-black p-2 text-sm"
                      />
                    ) : field.type === "select" ? (
                      <select
                        value={responses[field.id] || ""}
                        required={field.required}
                        onChange={(e) => setResponses((prev) => ({ ...prev, [field.id]: e.target.value }))}
                        className="w-full border border-black p-2 text-sm"
                      >
                        <option value="">Select…</option>
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type}
                        value={responses[field.id] || ""}
                        required={field.required}
                        placeholder={field.placeholder}
                        onChange={(e) => setResponses((prev) => ({ ...prev, [field.id]: e.target.value }))}
                        className="w-full border border-black p-2 text-sm"
                      />
                    )}
                  </label>
                ))}
              </>
            ) : (
              <label className="block">
                <span className="mb-1 block text-xs uppercase tracking-[0.15em]">Pitch deck and metrics files</span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.bmp,.doc,.docx,.txt,.csv,.xlsx"
                  onChange={(e) => setFiles(Array.from(e.target.files || []))}
                  className="w-full border border-black p-2 text-sm"
                />
              </label>
            )}

            <div className="flex gap-2 pt-2">
              {step > 0 ? (
                <button type="button" onClick={() => setStep((current) => current - 1)} className="border border-black px-3 py-1.5 text-xs uppercase tracking-[0.2em]">
                  Back
                </button>
              ) : null}
              {step < steps.length ? (
                <button type="button" onClick={() => setStep((current) => current + 1)} className="border border-black bg-black px-3 py-1.5 text-xs uppercase tracking-[0.2em] text-white">
                  Next
                </button>
              ) : (
                <button type="submit" disabled={submitting} className="border border-black bg-black px-3 py-1.5 text-xs uppercase tracking-[0.2em] text-white disabled:opacity-40">
                  {submitting ? "Submitting…" : "Submit and analyze"}
                </button>
              )}
            </div>
          </form>
          {status ? <p className="mt-3 border border-black/30 p-2 text-sm">{status}</p> : null}
        </div>


      </div>
    </main>
  );
}
