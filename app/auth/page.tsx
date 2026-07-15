"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, mode }),
      });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        throw new Error(body?.error || "Authentication failed.");
      }

      setMessage("Signed in successfully.");
      router.push("/");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function signOut() {
    setLoading(true);
    setError("");
    setMessage("");
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
      setMessage("Signed out.");
    } catch {
      setError("Failed to sign out.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-md p-6">
      <section className="border border-black bg-white p-6">
        <h1 className="text-2xl font-semibold">Analyst authentication</h1>
        <p className="mt-2 text-sm text-black/70">Sign in or create an account. Free analysts will be shown the payment screen until upgraded.</p>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setMode("signin")}
            className={`border border-black px-3 py-1 text-xs uppercase tracking-[0.15em] ${mode === "signin" ? "bg-black text-white" : "bg-white text-black"}`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`border border-black px-3 py-1 text-xs uppercase tracking-[0.15em] ${mode === "signup" ? "bg-black text-white" : "bg-white text-black"}`}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={submit} className="mt-4 space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full border border-black px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block">Password</span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full border border-black px-3 py-2"
            />
          </label>
          <button type="submit" disabled={loading} className="border border-black bg-black px-4 py-2 text-sm text-white disabled:opacity-50">
            {loading ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
          <button type="button" onClick={signOut} disabled={loading} className="ml-2 border border-black px-4 py-2 text-sm disabled:opacity-50">
            Sign out
          </button>
        </form>

        {message ? <p className="mt-3 text-sm text-green-700">{message}</p> : null}
        {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}

        <p className="mt-4 text-xs text-black/60">
          After successful payment, Polar webhook updates your access tier. Then return to <Link href="/" className="underline">dashboard</Link>.
        </p>
      </section>
    </main>
  );
}
