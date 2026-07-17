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

type PolarProduct = {
  id: string;
  slug: string;
  title: string;
  segment: string;
  monthlyPrice: number;
  pilotFee: number;
  target: string;
  limits: string;
  features: string[];
};

type PolarProductsResponse = {
  server: "sandbox" | "production";
  sandboxMode: boolean;
  products: PolarProduct[];
};

export default function AccessGate({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [error, setError] = useState("");
  const [checkingOut, setCheckingOut] = useState(false);
  const [products, setProducts] = useState<PolarProduct[]>([]);
  const [selectedPlan, setSelectedPlan] = useState("");
  const [sandboxMode, setSandboxMode] = useState(false);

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

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      if (!me?.authenticated || me.paid) return;

      try {
        const response = await fetch("/api/polar/products", { cache: "no-store" });
        const body = (await response.json().catch(() => null)) as PolarProductsResponse | { error?: string } | null;
        if (!response.ok) {
          throw new Error(body && "error" in body ? body.error || "Unable to load plans." : "Unable to load plans.");
        }

        if (!cancelled) {
          setProducts(body?.products || []);
          setSelectedPlan((current) => current || body?.products?.[0]?.slug || "");
          setSandboxMode(Boolean(body?.sandboxMode));
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load plans.");
        }
      }
    }

    loadProducts();
    return () => {
      cancelled = true;
    };
  }, [me?.authenticated, me?.paid]);

  async function startCheckout(planSlug: string) {
    if (checkingOut) return;
    setCheckingOut(true);
    setError("");
    try {
      const response = await fetch("/api/polar/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ planSlug }),
      });
      const body = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!response.ok || !body?.url) {
        throw new Error(body?.error || "Unable to create checkout session.");
      }
      window.location.assign(body.url);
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
      <main className="mx-auto max-w-5xl p-6">
        <section className="border border-black bg-white p-6">
          <h1 className="text-xl font-semibold">Upgrade to unlock analyst features</h1>
          <p className="mt-2 text-sm text-black/70">
            Your current tier is <span className="font-semibold uppercase">{me.tier || "free"}</span>. Payment is required to screen and analyze deals.
          </p>
          {sandboxMode ? (
            <p className="mt-3 border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900">
              Polar sandbox is active. You can complete checkout with Polar test payment details and no real charge will be made.
            </p>
          ) : null}
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => {
              const selected = selectedPlan === product.slug;
              return (
                <article
                  key={product.id}
                  className={`border p-4 ${selected ? "border-black bg-black text-white" : "border-black bg-white text-black"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className={`text-xs uppercase tracking-[0.2em] ${selected ? "text-white/70" : "text-black/60"}`}>{product.segment}</p>
                      <h2 className="mt-2 text-lg font-semibold">{product.title}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPlan(product.slug)}
                      className={`border px-3 py-1 text-xs uppercase tracking-[0.15em] ${selected ? "border-white text-white" : "border-black text-black"}`}
                    >
                      {selected ? "Selected" : "Choose"}
                    </button>
                  </div>
                  <p className={`mt-4 text-3xl font-semibold ${selected ? "text-white" : "text-black"}`}>${product.monthlyPrice}<span className="text-sm font-normal">/mo</span></p>
                  <p className={`mt-1 text-sm ${selected ? "text-white/80" : "text-black/70"}`}>Pilot fee: ${product.pilotFee}</p>
                  <p className={`mt-4 text-sm ${selected ? "text-white/80" : "text-black/70"}`}>{product.target}</p>
                  <p className={`mt-2 text-sm ${selected ? "text-white/80" : "text-black/70"}`}>{product.limits}</p>
                  <ul className={`mt-4 space-y-2 text-sm ${selected ? "text-white/85" : "text-black/80"}`}>
                    {product.features.map((feature) => (
                      <li key={feature}>• {feature}</li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => startCheckout(product.slug)}
                    disabled={checkingOut}
                    className={`mt-6 w-full border px-4 py-2 text-sm disabled:opacity-50 ${selected ? "border-white bg-white text-black" : "border-black bg-black text-white"}`}
                  >
                    {checkingOut && selectedPlan === product.slug ? "Redirecting…" : "Test this plan in Polar"}
                  </button>
                </article>
              );
            })}
          </div>
          {!products.length && !error ? <p className="mt-4 text-sm text-black/70">No Polar sandbox products are available yet.</p> : null}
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
