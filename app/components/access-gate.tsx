"use client";

import Link from "next/link";
import { ReactNode, useEffect, useState } from "react";

type MeResponse = {
  authenticated: boolean;
  paid?: boolean;
  tier?: string;
  testModeBypass?: boolean;
  user?: { id: string; email: string };
};

export default function AccessGate({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [error, setError] = useState("");
  const [checkingOut, setCheckingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadMe() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        const body = (await response.json().catch(() => null)) as MeResponse | { error?: string } | null;
        if (!cancelled) {
          if (!response.ok) {
            setMe({ authenticated: false });
          } else {
            setMe((body as MeResponse) || { authenticated: false });
          }
        }
      } catch {
        if (!cancelled) {
          setError("Unable to verify your account right now.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadMe();
    return () => {
      cancelled = true;
    };
  }, []);

  async function startCheckout() {
    if (checkingOut) return;
    setCheckingOut(true);
    setError("");
    try {
      const response = await fetch("/api/polar/checkout", { method: "POST" });
      const body = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!response.ok || !body?.url) {
        throw new Error(body?.error || "Unable to create checkout session.");
      }
      window.location.href = body.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to start checkout.");
    } finally {
      setCheckingOut(false);
    }
  }

  if (loading) {
    return <div className="p-6 text-sm text-black/70">Checking access…</div>;
  }

  if (!me?.authenticated) {
    return (
      <main className="mx-auto max-w-md p-6">
        <section className="border border-black bg-white p-6">
          <h1 className="text-xl font-semibold">Sign in required</h1>
          <p className="mt-2 text-sm text-black/70">Please sign in with your analyst account to continue.</p>
          <Link href="/auth" className="mt-4 inline-block border border-black bg-black px-4 py-2 text-sm text-white">
            Go to sign in
          </Link>
        </section>
      </main>
    );
  }

  if (!me.paid) {
    return (
      <main className="mx-auto max-w-md p-6">
        <section className="border border-black bg-white p-6">
          <h1 className="text-xl font-semibold">Upgrade to unlock analyst features</h1>
          <p className="mt-2 text-sm text-black/70">
            Your current tier is <span className="font-semibold uppercase">{me.tier || "free"}</span>. Payment is required to screen and analyze deals.
          </p>
          <button
            type="button"
            onClick={startCheckout}
            disabled={checkingOut}
            className="mt-4 border border-black bg-black px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            {checkingOut ? "Redirecting…" : "Pay with Polar"}
          </button>
          {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
        </section>
      </main>
    );
  }

  return (
    <>
      {me.testModeBypass ? (
        <div className="border-b border-black bg-yellow-100 px-4 py-2 text-xs uppercase tracking-[0.15em] text-black">
          Test mode: paid features are enabled via PAID_FEATURES_TEST_BYPASS.
        </div>
      ) : null}
      {children}
    </>
  );
}
