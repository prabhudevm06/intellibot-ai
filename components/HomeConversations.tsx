"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { MessageSquare, MessageSquarePlus, Search, Trash2 } from "lucide-react";

interface ConvoItem {
  id: string;
  title: string;
  updatedAt: string;
}

export function HomeConversations({ initialConversations }: { initialConversations: ConvoItem[] }) {
  const [convos, setConvos] = useState<ConvoItem[]>(initialConversations);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const trimmed = q.trim();
      const res = await fetch(`/api/conversations${trimmed ? `?q=${encodeURIComponent(trimmed)}` : ""}`);
      if (!res.ok) return;
      const data = (await res.json()) as { conversations: ConvoItem[] };
      setConvos(data.conversations);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void load(search);
    }, 200);
    return () => clearTimeout(t);
  }, [search, load]);

  async function remove(id: string) {
    if (!confirm("Delete this conversation permanently?")) return;
    const res = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
    if (res.ok) setConvos((prev) => prev.filter((c) => c.id !== id));
  }

  return (
    <section className="mx-auto max-w-6xl px-5 pb-16" aria-label="Saved conversations">
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5 shadow-lg shadow-indigo-500/5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Saved conversations</h2>
            <p className="mt-0.5 text-sm text-[var(--muted)]">Search your past chats or continue where you left off.</p>
          </div>
          <Link href="/chat" className="btn-primary">
            <MessageSquarePlus size={17} /> New chat
          </Link>
        </div>

        <div className="relative mt-4">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input
            className="input pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved conversations or messages…"
            aria-label="Search saved conversations"
          />
        </div>

        <div className="mt-4">
          {loading && convos.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--muted)]">Searching…</p>
          ) : convos.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--line)] py-8 text-center text-sm text-[var(--muted)]">
              {search.trim()
                ? "No saved conversations match your search."
                : "No saved conversations yet. Start a new chat to save your history."}
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {convos.map((c) => (
                <div
                  key={c.id}
                  className="group flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)]/60 p-3 transition hover:border-brand-500/60"
                >
                  <MessageSquare size={16} className="shrink-0 text-brand-500" />
                  <Link href={`/chat?c=${encodeURIComponent(c.id)}`} className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{c.title}</span>
                    <span className="block text-xs text-[var(--muted)]">
                      {new Date(c.updatedAt).toLocaleDateString()}
                    </span>
                  </Link>
                  <button
                    className="icon-btn opacity-70 hover:text-red-500 hover:opacity-100"
                    onClick={() => remove(c.id)}
                    aria-label={`Delete ${c.title}`}
                    title="Delete conversation"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
