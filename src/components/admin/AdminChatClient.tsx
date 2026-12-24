"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  MessageSquare,
  Plus,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  AlertCircle,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

interface QuestionGroup {
  normalized: string;
  sampleQuestion: string;
  count: number;
  unansweredCount: number;
}

interface ChatFaqRow {
  id: string;
  question: string;
  category: string;
  sortOrder: number;
  isActive: boolean;
  clickCount: number;
}

interface ChatAnalyticsResponse {
  days: number;
  totalUserMessages: number;
  topQuestions: QuestionGroup[];
  unansweredQuestions: QuestionGroup[];
  faqs: ChatFaqRow[];
}

export function AdminChatClient() {
  const { showToast } = useApp();
  const [days, setDays] = useState<7 | 30>(7);
  const [data, setData] = useState<ChatAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [newQuestion, setNewQuestion] = useState("");
  const [newCategory, setNewCategory] = useState("General");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/chat?days=${days}`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function promoteOrCreateFaq(question: string, category = "General") {
    const res = await fetch("/api/admin/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, category, isActive: true }),
    });
    if (res.ok) {
      setNewQuestion("");
      showToast("Added to FAQs");
      loadData();
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Could not add FAQ");
    }
  }

  async function updateFaq(id: string, patch: Partial<ChatFaqRow>) {
    const res = await fetch("/api/admin/chat", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    if (res.ok) {
      loadData();
    }
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-800 bg-slate-950 px-4 py-4 text-white sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="rounded-xl bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-lg font-extrabold">
                <MessageSquare className="h-5 w-5 text-red-500" />
                SavourBot Analytics & FAQ Manager
              </h1>
              <p className="text-xs text-slate-400">
                Review anonymised customer questions and curate Popular Questions (never auto-published).
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-slate-900 p-1 ring-1 ring-slate-700">
            {([7, 30] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                  days === d ? "bg-red-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                Last {d} days
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        {loading || !data ? (
          <div className="h-64 animate-pulse rounded-2xl bg-white" />
        ) : (
          <>
            {/* Top & Unanswered Questions */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-base font-bold text-slate-900">
                  Most Common Questions ({data.totalUserMessages} messages)
                </h2>
                {data.topQuestions.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500">No chat messages in this period.</p>
                ) : (
                  <div className="mt-3 divide-y divide-slate-100">
                    {data.topQuestions.map((q) => (
                      <div key={q.normalized} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {q.sampleQuestion}
                          </p>
                          <p className="text-[11px] text-slate-500">Asked {q.count}× </p>
                        </div>
                        <button
                          onClick={() => promoteOrCreateFaq(q.sampleQuestion)}
                          className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700"
                        >
                          + Promote to FAQ
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="flex items-center gap-1.5 text-base font-bold text-slate-900">
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                  Unanswered Questions
                </h2>
                {data.unansweredQuestions.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500">
                    No unanswered questions in the last {days} days.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-slate-100">
                    {data.unansweredQuestions.map((q) => (
                      <div key={q.normalized} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {q.sampleQuestion}
                          </p>
                          <p className="text-[11px] text-amber-700">
                            Unanswered {q.unansweredCount}×
                          </p>
                        </div>
                        <button
                          onClick={() => promoteOrCreateFaq(q.sampleQuestion)}
                          className="shrink-0 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          + Add FAQ
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* FAQ Manager */}
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900">Popular Questions (FAQ Manager)</h2>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newQuestion.trim()) promoteOrCreateFaq(newQuestion.trim(), newCategory);
                }}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <input
                  required
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                  placeholder="Add a new FAQ question..."
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="Category"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm sm:w-40"
                />
                <button className="inline-flex items-center justify-center gap-1 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700">
                  <Plus className="h-3.5 w-3.5" /> Add FAQ
                </button>
              </form>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 text-xs text-slate-500">
                    <tr>
                      <th className="py-2">Order</th>
                      <th className="py-2">Question</th>
                      <th className="py-2">Category</th>
                      <th className="py-2 text-right">Clicks</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.faqs.map((faq) => (
                      <tr key={faq.id} className={!faq.isActive ? "opacity-50" : ""}>
                        <td className="py-2.5 font-mono text-xs text-slate-500">#{faq.sortOrder}</td>
                        <td className="py-2.5 font-semibold text-slate-900">{faq.question}</td>
                        <td className="py-2.5 text-xs text-slate-600">{faq.category}</td>
                        <td className="py-2.5 text-right font-bold text-slate-800">
                          {faq.clickCount}
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() =>
                                updateFaq(faq.id, { sortOrder: Math.max(1, faq.sortOrder - 1) })
                              }
                              title="Move up"
                              className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-50"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => updateFaq(faq.id, { sortOrder: faq.sortOrder + 1 })}
                              title="Move down"
                              className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-50"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => updateFaq(faq.id, { isActive: !faq.isActive })}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                                faq.isActive
                                  ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                              }`}
                            >
                              {faq.isActive ? (
                                <>
                                  <Eye className="h-3.5 w-3.5" /> Visible
                                </>
                              ) : (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" /> Hidden
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
