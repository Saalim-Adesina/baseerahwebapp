"use client";

import { useState } from "react";
import VcNav from "@/app/components/vc-nav";
import AccessGate from "@/app/components/access-gate";

type Message = { role: "user" | "assistant"; content: string; sources?: { deal_name?: string }[] };

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function send() {
    const question = input.trim();
    if (!question || loading) return;
    setInput("");
    setError("");
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, history }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error || "Failed to answer.");
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: body.answer || "(no answer)", sources: body.sources || [] },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to answer.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AccessGate>
      <main className="flex min-h-screen flex-col bg-white text-black">
        <VcNav active="/chat" />
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 py-8">
        <h1 className="mb-2 text-2xl font-bold">Deals chatbot</h1>
        <p className="mb-6 text-sm text-black/60">
          Ask about any indexed deal — e.g. &quot;Which deals have the strongest unit economics?&quot; or
          &quot;Compare Moadna and TrafficAI on traction.&quot;
        </p>

        <div className="flex-1 space-y-4 overflow-auto border border-black p-4">
          {messages.length === 0 && <p className="text-sm text-black/40">No messages yet.</p>}
          {messages.map((m, i) => (
            <div key={i} className={m.role === "user" ? "text-right" : "text-left"}>
              <div
                className={`inline-block max-w-[85%] whitespace-pre-wrap border border-black px-3 py-2 text-sm ${
                  m.role === "user" ? "bg-black text-white" : "bg-white"
                }`}
              >
                {m.content}
                {m.sources && m.sources.length > 0 && (
                  <div className="mt-2 border-t border-current/20 pt-1 text-xs opacity-70">
                    Sources: {Array.from(new Set(m.sources.map((s) => s.deal_name).filter(Boolean))).join(", ")}
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && <p className="text-sm text-black/40">Thinking…</p>}
        </div>

        {error && <p className="mt-3 border border-black p-2 text-sm">{error}</p>}

        <div className="mt-4 flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") send();
            }}
            placeholder="Ask about the deals…"
            className="flex-1 border border-black px-3 py-2 text-sm outline-none"
          />
          <button
            onClick={send}
            disabled={loading}
            className="border border-black bg-black px-4 py-2 text-xs uppercase tracking-[0.2em] text-white disabled:opacity-40"
          >
            Send
          </button>
        </div>
        </div>
      </main>
    </AccessGate>
  );
}
