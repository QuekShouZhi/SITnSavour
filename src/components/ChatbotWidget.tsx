"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { MessageCircle, X, Send, Sparkles, ShoppingBag, ArrowRight } from "lucide-react";
import { useApp } from "./providers/AppProviders";
import { formatCents } from "@/lib/format";

interface SuggestedItem {
  menuItemId: string;
  name: string;
  priceCents: number;
  imageUrl?: string | null;
  merchantId: string;
  merchantName: string;
  outletName: string;
  takeawayFeeCents: number;
}

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  suggestedItems?: SuggestedItem[];
  orderLink?: string;
  hasCartUpdate?: boolean;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_|`[^`]+`)/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-bold text-slate-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (
      (part.startsWith("*") && part.endsWith("*")) ||
      (part.startsWith("_") && part.endsWith("_"))
    ) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={idx} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs text-slate-800">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function ChatMarkdown({ content }: { content: string }) {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${keyPrefix}`} className="my-1.5 list-disc space-y-1 pl-4">
        {listItems.map((item, i) => (
          <li key={i}>{renderInlineMarkdown(item)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    const bulletMatch = line.match(/^(?:\*|-|•)\s+(.*)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
    } else {
      flushList(idx);
      if (line === "") {
        if (blocks.length > 0) {
          blocks.push(<div key={`sp-${idx}`} className="h-2" />);
        }
      } else {
        blocks.push(
          <p key={`p-${idx}`} className="leading-relaxed">
            {renderInlineMarkdown(line)}
          </p>
        );
      }
    }
  });
  flushList(lines.length);

  return <div className="space-y-0.5">{blocks}</div>;
}

const QUICK_PROMPTS = [
  "What locations are open?",
  "Halal food under $7",
  "Order 2 Iced Milo less ice for takeaway",
  "Check status of SIT-1004",
];

export function ChatbotWidget() {
  const { addItemsBatch, addToCart } = useApp();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi! I'm SavourBot. Ask me about menus, prices, Halal/Vegetarian options, order status, or tell me what to add to your cart!",
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMsg = { id: `${Date.now()}-u`, role: "user", content: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();

      if (data.cartAction?.type === "ADD_ITEMS") {
        addItemsBatch(
          {
            merchantId: data.cartAction.merchantId,
            merchantName: data.cartAction.merchantName,
            outletName: data.cartAction.outletName,
            takeawayFeeCents: data.cartAction.takeawayFeeCents,
          },
          data.cartAction.items,
          data.cartAction.diningOption
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-a`,
          role: "assistant",
          content: data.reply || "Sorry, I couldn't process that right now.",
          suggestedItems: data.suggestedItems,
          orderLink: data.orderLink,
          hasCartUpdate: Boolean(data.cartAction),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-err`,
          role: "assistant",
          content: "Oops! I had trouble connecting. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open SavourBot AI Assistant"
          className="fixed right-5 bottom-5 z-40 flex items-center gap-2 rounded-full bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-xl transition-transform hover:scale-105 hover:bg-slate-800"
        >
          <Sparkles className="h-4 w-4 text-amber-400" />
          <span>SavourBot</span>
          <MessageCircle className="h-4 w-4" />
        </button>
      )}

      {open && (
        <div className="fixed right-4 bottom-4 z-50 flex h-[540px] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-600">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <div>
                <p className="text-sm font-bold">SavourBot AI</p>
                <p className="text-[11px] text-slate-300">Order food or query menus</p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-red-600 text-white"
                      : "border border-slate-200 bg-white text-slate-800 shadow-2xs"
                  }`}
                >
                  {m.role === "assistant" ? <ChatMarkdown content={m.content} /> : m.content}
                </div>

                {m.hasCartUpdate && (
                  <Link
                    href="/checkout"
                    onClick={() => setOpen(false)}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-red-700"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Review & Checkout
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}

                {m.orderLink && (
                  <Link
                    href={m.orderLink}
                    onClick={() => setOpen(false)}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                  >
                    View Order Details
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                )}

                {m.suggestedItems && m.suggestedItems.length > 0 && (
                  <div className="mt-2 flex w-full flex-col gap-1.5">
                    {m.suggestedItems.map((item) => (
                      <div
                        key={item.menuItemId}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-2xs"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="truncate font-semibold text-slate-900">{item.name}</p>
                          <p className="truncate text-[11px] text-slate-500">
                            {item.merchantName} · {formatCents(item.priceCents)}
                          </p>
                        </div>
                        <button
                          onClick={() =>
                            addToCart(
                              {
                                merchantId: item.merchantId,
                                merchantName: item.merchantName,
                                outletName: item.outletName,
                                takeawayFeeCents: item.takeawayFeeCents,
                              },
                              {
                                menuItemId: item.menuItemId,
                                name: item.name,
                                priceCents: item.priceCents,
                                imageUrl: item.imageUrl,
                                quantity: 1,
                              },
                              true
                            )
                          }
                          className="shrink-0 rounded-lg bg-red-50 px-2.5 py-1 font-semibold text-red-700 hover:bg-red-100"
                        >
                          + Add
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-500">
                <span className="h-2 w-2 animate-bounce rounded-full bg-red-500" />
                SavourBot is thinking...
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 bg-white px-3 py-2">
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => sendMessage(q)}
                  className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                >
                  {q}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask or order (e.g. Order 2 Kopi C)..."
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
