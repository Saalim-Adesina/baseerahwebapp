"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Mic } from "lucide-react";
import VcNav from "@/app/components/vc-nav";
import AccessGate from "@/app/components/access-gate";
import { getCatalogPlanTitle } from "@/lib/polar/product-catalog.mjs";

type FormCard = {
  id: string;
  title: string;
  description: string;
  active: boolean;
  submission_count: number;
  analyzed_count: number;
};

type MeResponse = {
  authenticated: boolean;
  paid?: boolean;
  tier?: string;
};

function getSubscriptionTitle(tier: string) {
  if (!tier) return "";
  const catalogTitle = getCatalogPlanTitle(tier);
  if (catalogTitle) return catalogTitle;
  if (tier === "business_analyst_paid") return "Business Analyst Paid";
  if (tier === "test_paid") return "Test Paid";
  if (tier === "free") return "Free";
  return tier
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default function FormsHub() {
  const searchParams = useSearchParams();
  const [forms, setForms] = useState<FormCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [subscriptionTitle, setSubscriptionTitle] = useState("");

  async function loadForms() {
    try {
      const res = await fetch("/api/forms");
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error || "Failed to load forms.");
      setForms(body.forms || []);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load forms.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadForms();
    }, 0);

    return () => {
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadSubscription() {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        const body = (await response.json().catch(() => null)) as MeResponse | null;
        if (!response.ok || !body?.authenticated) return;
        if (cancelled) return;
        setSubscriptionTitle(getSubscriptionTitle(String(body.tier || "")));
      } catch {
        // Ignore subscription lookup errors; forms can still render.
      }
    }

    loadSubscription();
    return () => {
      cancelled = true;
    };
  }, []);

  const checkoutSuccess = searchParams.get("checkout") === "success";

  return (
    <AccessGate>
      <main className="min-h-screen bg-white text-black">
        <VcNav active="/" />
        <div className="mx-auto max-w-5xl px-6 py-8">
        {checkoutSuccess ? (
          <p className="mb-4 border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            Subscription payment completed. Your product dashboard is now unlocked.
          </p>
        ) : null}
        {subscriptionTitle ? (
          <p className="mb-4 inline-block border border-black bg-black px-3 py-1.5 text-xs uppercase tracking-[0.2em] text-white">
            Subscription: {subscriptionTitle}
          </p>
        ) : null}
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Forms</h1>
          <button
            onClick={() => {
              setLoading(true);
              void loadForms();
            }}
            className="border border-black px-3 py-1.5 text-xs uppercase tracking-[0.2em] hover:bg-black/5"
          >
            Refresh
          </button>
        </div>
        <p className="mb-6 text-sm text-black/70">
          Forms are the intake source of truth. Every submission is stored in the database with its form id, then auto-screened.
        </p>

        {error ? <p className="mb-6 border border-black p-4 text-sm">{error}</p> : null}
        {loading ? (
          <p className="text-sm">Loading…</p>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {forms.map((form) => (
                <article key={form.id} className="relative border border-black p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-base font-semibold">{form.title}</h2>
                  <span className="border border-black px-2 py-0.5 text-[10px] uppercase tracking-[0.2em]">
                    {form.active ? "active" : "draft"}
                  </span>
                </div>
                <p className="text-sm text-black/70">{form.description}</p>
                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="border border-black p-2">
                    <div className="uppercase tracking-[0.15em] text-black/60">Submissions</div>
                    <div className="mt-1 text-xl font-semibold">{form.submission_count}</div>
                  </div>
                  <div className="border border-black p-2">
                    <div className="uppercase tracking-[0.15em] text-black/60">Analyzed</div>
                    <div className="mt-1 text-xl font-semibold">{form.analyzed_count}</div>
                  </div>
                </div>
                  <div className="mt-4 flex gap-2">
                    <Link
                      href={`/forms/${form.id}/preview`}
                      className="border border-black bg-black px-3 py-1.5 text-xs uppercase tracking-[0.2em] text-white"
                    >
                      Add to Website
                    </Link>
                    <Link href={`/deals?source=${encodeURIComponent(`form:${form.id}`)}`} className="border border-black px-3 py-1.5 text-xs uppercase tracking-[0.2em]">
                      Expand responses
                    </Link>
                  </div>
                  <button
                    type="button"
                    title="Add AI interviewer"
                    aria-label="Add AI interviewer"
                    className="absolute bottom-3 right-3 inline-flex h-7 w-7 items-center justify-center rounded-full border border-black"
                  >
                    <Mic size={12} />
                  </button>
                </article>
              ))}
            </div>
            <article className="flex items-center justify-between rounded-xl bg-gradient-to-r from-emerald-500 to-blue-600 p-5 text-white">
              <div>
                <h2 className="text-lg font-semibold">AI Interviewer</h2>
                <p className="mt-2 text-base text-white">
                  Add an AI Agent to determine and question founder motives, detect team motivation, and founder-market fit by automatic asking the difficult questions.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-full border border-white bg-white/15 px-3 py-1.5 text-xs uppercase tracking-[0.2em]"
                >
                  
                  Coming Soon
                </button>
              </div>
            </article>
          </div>
        )}
        </div>
      </main>
    </AccessGate>
  );
}
