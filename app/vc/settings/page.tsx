"use client";

import { useEffect, useMemo, useState } from "react";
import VcNav from "@/app/components/vc-nav";
import AccessGate from "@/app/components/access-gate";

const SETTINGS_KEY = "vc_settings_v1";
const DEFAULT_THESIS = "Backing early stage innovative startups with a strong usp";

type StoredSettings = {
  founderThesis: string;
  dueDiligenceTemplate: string;
};


function readSettings(): StoredSettings {
  if (typeof window === "undefined") {
    return { founderThesis: DEFAULT_THESIS, dueDiligenceTemplate: "" };
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { founderThesis: DEFAULT_THESIS, dueDiligenceTemplate: "" };
    const parsed = JSON.parse(raw) as Partial<StoredSettings>;
    return {
      founderThesis: parsed.founderThesis || DEFAULT_THESIS,
      dueDiligenceTemplate: parsed.dueDiligenceTemplate || "",
    };
  } catch {
    return { founderThesis: DEFAULT_THESIS, dueDiligenceTemplate: "" };
  }
}

export default function VcSettingsPage() {
  const [founderThesis, setFounderThesis] = useState(DEFAULT_THESIS);
  const [dueDiligenceTemplate, setDueDiligenceTemplate] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const settings = readSettings();
    setFounderThesis(settings.founderThesis);
    setDueDiligenceTemplate(settings.dueDiligenceTemplate);
  }, []);

  const templateSizeLabel = useMemo(() => {
    if (!dueDiligenceTemplate) return "No custom template uploaded (default template will be used).";
    return `Custom template loaded (${dueDiligenceTemplate.length} chars).`;
  }, [dueDiligenceTemplate]);

  function persist(next: StoredSettings) {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    setStatus("Settings saved.");
  }

  function save() {
    persist({ founderThesis, dueDiligenceTemplate });
  }

  async function resetDefaults() {
    try {
      const res = await fetch("/api/due-diligence/default-template");
      const body = (await res.json().catch(() => null)) as { default_template?: string; error?: string } | null;
      if (!res.ok) throw new Error(body?.error || "Failed to load default template.");
      const next = {
        founderThesis: DEFAULT_THESIS,
        dueDiligenceTemplate: body?.default_template || "",
      };
      setFounderThesis(next.founderThesis);
      setDueDiligenceTemplate(next.dueDiligenceTemplate);
      persist(next);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to reset defaults.");
    }
  }

  async function onTemplateUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setDueDiligenceTemplate(text);
      setStatus(`Loaded template file: ${file.name}`);
    } catch {
      setStatus("Failed to read template file.");
    }
  }

  return (
    <AccessGate>
      <main className="min-h-screen bg-white text-black">
        <VcNav active="/settings" />
        <div className="mx-auto max-w-5xl px-6 py-8">
        <h1 className="text-2xl font-bold">VC settings</h1>
        <p className="mt-2 text-sm text-black/70">
          Configure founder thesis and due diligence template. Reports use your custom template when provided.
        </p>

        <section className="mt-6 border border-black p-4">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em]">Founder thesis</h2>
          <textarea
            value={founderThesis}
            onChange={(event) => setFounderThesis(event.target.value)}
            className="mt-3 h-32 w-full border border-black p-3 text-sm outline-none"
          />
        </section>

        <section className="mt-6 border border-black p-4">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em]">Due diligence template</h2>
          <p className="mt-2 text-sm text-black/70">
            Upload a .md/.txt/.html template. Use {"{{placeholder_name}}"} for fields and [instruction text] lines
            for guidance (instruction lines are removed from the final report). Output is rendered as HTML.
          </p>
          <input type="file" accept=".md,.txt" onChange={onTemplateUpload} className="mt-3 block text-sm" />
          <p className="mt-3 text-sm">{templateSizeLabel}</p>
          {dueDiligenceTemplate ? (
            <textarea
              value={dueDiligenceTemplate}
              onChange={(event) => setDueDiligenceTemplate(event.target.value)}
              className="mt-3 h-56 w-full border border-black p-3 font-mono text-xs outline-none"
            />
          ) : null}
        </section>

        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={save}
            className="border border-black bg-black px-4 py-2 text-xs uppercase tracking-[0.2em] text-white"
          >
            Save settings
          </button>
          <button
            type="button"
            onClick={() => {
              void resetDefaults();
            }}
            className="border border-black px-4 py-2 text-xs uppercase tracking-[0.2em]"
          >
            Reset defaults
          </button>
        </div>

        {status ? <p className="mt-3 text-sm">{status}</p> : null}
        </div>
      </main>
    </AccessGate>
  );
}
