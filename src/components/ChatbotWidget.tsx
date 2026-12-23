"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  MessageCircle,
  X,
  Send,
  Sparkles,
  ShoppingBag,
  ArrowRight,
  RotateCcw,
  HelpCircle,
} from "lucide-react";
import { useApp } from "./providers/AppProviders";
import { formatCents } from "@/lib/format";
import { FALLBACK_FAQS, type FaqItem } from "@/lib/chat-utils";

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

const WELCOME_MARKDOWN = `Hi! I'm **SavourBot** 👋

I can help you:
- **Find food** by cuisine, price, *Halal* or *Vegetarian*
- **Build your order** and add it to your cart
- **Check an order** using your order number`;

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
        <code
          key={idx}
          className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs text-slate-800"
        >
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

export function ChatbotWidget() {
  const { addItemsBatch, addToCart } = useApp();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>(FALLBACK_FAQS);
  const [showFaqPicker, setShowFaqPicker] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load FAQs from DB once widget opens
  useEffect(() => {
    if (!open) return;
    fetch("/api/chat/faqs")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.faqs?.length) setFaqs(d.faqs);
      })
      .catch(() => {});
    inputRef.current?.focus();
  }, [open]);

  // Escape key closes dialog
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading, showFaqPicker]);

  function startNewChat() {
    setMessages([]);
    setSessionId(undefined);
    setShowFaqPicker(false);
    setInput("");
  }

  async function sendMessage(text: string, faqId?: string) {
    const trimmed = text.trim().slice(0, 500);
    if (!trimmed || loading) return;

    const userMsg: ChatMsg = { id: `${Date.now()}-u`, role: "user", content: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setShowFaqPicker(false);
    setInput("");
    setLoading(true);

    try {
      // Only send real conversation turns (never welcome or FAQ bubbles)
      const payloadMessages = nextHistory.slice(-12).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          faqId,
          messages: payloadMessages,
        }),
      });
      const data = await res.json();

      if (data.sessionId) setSessionId(data.sessionId);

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
          content: data.reply || data.error || "Sorry, I couldn't process that right now.",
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

  const chatStarted = messages.length > 0;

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
        <div
          role="dialog"
          aria-label="SavourBot AI Assistant"
          className="fixed inset-3 z-50 flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:inset-auto sm:right-4 sm:bottom-4 sm:h-[580px] sm:w-[400px]"
        >
          {/* Header */}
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
            <div className="flex items-center gap-1">
              {chatStarted && (
                <button
                  onClick={startNewChat}
                  title="New chat"
                  aria-label="Start new chat"
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  New chat
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                aria-label="Close SavourBot"
                className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4"
          >
            {/* 1. Welcome Bubble (never sent to model) */}
            <div className="flex flex-col items-start">
              <div className="max-w-[90%] rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-2xs">
                <ChatMarkdown content={WELCOME_MARKDOWN} />
              </div>
            </div>

            {/* 2. Second Assistant Bubble: Popular Questions (shown initially, or on toggle) */}
            {(!chatStarted || showFaqPicker) && (
              <div className="flex flex-col items-start">
                <div className="w-[90%] rounded-2xl border border-slate-200 bg-white p-3.5 text-sm text-slate-800 shadow-2xs">
                  <p className="font-bold text-slate-950">Popular questions</p>
                  <div className="mt-2 flex flex-col gap-1.5">
                    {faqs.slice(0, 6).map((faq) => (
                      <button
                        key={faq.id}
                        type="button"
                        onClick={() => sendMessage(faq.question, faq.id)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-800 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                      >
                        {faq.question}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Conversation History */}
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
              <div className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-500">
                <span className="h-2 w-2 animate-bounce rounded-full bg-red-500 [animation-delay:-0.2s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-red-500 [animation-delay:-0.1s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-red-500" />
                <span className="ml-1">SavourBot is typing...</span>
              </div>
            )}
          </div>

          {/* Input Footer */}
          <div className="border-t border-slate-200 bg-white px-3 py-2.5">
            {chatStarted && (
              <div className="mb-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowFaqPicker((s) => !s)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                >
                  <HelpCircle className="h-3 w-3" />
                  {showFaqPicker ? "Hide popular questions" : "Popular questions"}
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                ref={inputRef}
                value={input}
                maxLength={500}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about menus or order food..."
                aria-label="Message SavourBot"
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>

            <p className="mt-1.5 text-center text-[10px] text-slate-400">
              Chats are saved with personal details masked to improve the service.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
