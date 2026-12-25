"use client";

import Link from "next/link";
import { X, Trash2, Plus, Minus, ShoppingBag, ArrowRight } from "lucide-react";
import { useApp } from "./providers/AppProviders";
import { formatCents } from "@/lib/format";

export function CartDrawer() {
  const {
    cart,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateQuantity,
    removeItem,
    setDiningOption,
    subtotalCents,
    totalCents,
    clearCart,
  } = useApp();

  if (!cartDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-red-600" />
            <h2 className="text-lg font-bold text-slate-900">Your Cart</h2>
          </div>
          <button
            onClick={() => setCartDrawerOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {cart.items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <ShoppingBag className="h-8 w-8" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">Your cart is empty</h3>
            <p className="mt-1 text-sm text-slate-500">
              Browse outlets or ask SavourBot to build your meal!
            </p>
            <button
              onClick={() => setCartDrawerOpen(false)}
              className="mt-5 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
            >
              Browse Locations
            </button>
          </div>
        ) : (
          <>
            <div className="border-b border-slate-100 bg-slate-50 px-5 py-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{cart.merchantName}</p>
                  <p className="text-xs text-slate-500">{cart.outletName}</p>
                </div>
                <button
                  onClick={clearCart}
                  className="text-xs font-medium text-slate-500 hover:text-red-600"
                >
                  Clear
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {(["DINE_IN", "TAKEAWAY"] as const).map((opt) => (
                  <button
                    key={opt}
                    onClick={() => setDiningOption(opt)}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                      cart.diningOption === opt
                        ? "bg-red-600 text-white shadow-xs"
                        : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {opt === "DINE_IN" ? "Dine-In" : `Takeaway${cart.takeawayFeeCents > 0 ? ` (+${formatCents(cart.takeawayFeeCents)})` : ""}`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {cart.items.map((item) => (
                <div
                  key={`${item.menuItemId}-${item.remarks || ""}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900">{item.name}</p>
                    {item.remarks && (
                      <p className="mt-0.5 text-xs italic text-slate-500">Note: {item.remarks}</p>
                    )}
                    <p className="mt-1 text-sm font-semibold text-red-600">
                      {formatCents(item.priceCents * item.quantity)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => updateQuantity(item.menuItemId, item.remarks, item.quantity - 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold text-slate-900">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateQuantity(item.menuItemId, item.remarks, item.quantity + 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => removeItem(item.menuItemId, item.remarks)}
                      className="ml-1 rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 bg-white p-5">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatCents(subtotalCents)}</span>
                </div>
                {cart.diningOption === "TAKEAWAY" && cart.takeawayFeeCents > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Takeaway Fee</span>
                    <span>{formatCents(cart.takeawayFeeCents)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-bold text-slate-900">
                  <span>Total</span>
                  <span>{formatCents(totalCents)}</span>
                </div>
              </div>

              <Link
                href="/checkout"
                onClick={() => setCartDrawerOpen(false)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700"
              >
                Proceed to Checkout
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
