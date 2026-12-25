"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  ChefHat,
  PackageCheck,
  Printer,
  ArrowLeft,
  MapPin,
  CreditCard,
  QrCode,
} from "lucide-react";
import { formatCents } from "@/lib/format";
import { useApp } from "@/components/providers/AppProviders";

interface OrderDetail {
  id: string;
  orderNumber: string;
  type: "DINE_IN" | "TAKEAWAY";
  status: string;
  pickupTime: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  subtotalCents: number;
  takeawayFeeCents: number;
  totalCents: number;
  createdAt: string;
  merchant: {
    id: string;
    name: string;
    outlet: { name: string; address: string | null };
  };
  items: Array<{
    id: string;
    name: string;
    unitPriceCents: number;
    quantity: number;
    lineTotalCents: number;
    remarks: string | null;
  }>;
  payments: Array<{
    id: string;
    method: "STRIPE" | "NETS_QR";
    status: string;
    cardBrand: string | null;
    cardLast4: string | null;
    netsRetrievalRef: string | null;
  }>;
}

const STEPS = [
  { key: "PAID", label: "Order Confirmed", icon: CheckCircle2 },
  { key: "PREPARING", label: "Preparing", icon: ChefHat },
  { key: "READY", label: "Ready for Pickup", icon: PackageCheck },
  { key: "COMPLETED", label: "Completed", icon: CheckCircle2 },
];

export default function OrderDetailPage() {
  const params = useParams<{ orderNumber: string }>();
  const { clearCart } = useApp();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [cartCleared, setCartCleared] = useState(false);

  const fetchOrder = useCallback(async () => {
    try {
      const token =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("token")
          : null;
      const qs = token ? `?token=${encodeURIComponent(token)}` : "";
      const res = await fetch(`/api/orders/${params.orderNumber}${qs}`);
      if (res.ok) {
        const data = await res.json();
        setOrder(data.order);
        setAccessError(null);
        // Clear cart ONLY once payment is confirmed on the server
        if (
          !cartCleared &&
          ["PAID", "PREPARING", "READY", "COMPLETED"].includes(data.order.status)
        ) {
          clearCart();
          setCartCleared(true);
        }
      } else if (res.status === 401 || res.status === 403) {
        setAccessError(
          "This order is private. Sign in with the account that placed it, or look it up on the My Orders page with your Order Number and matching contact."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [params.orderNumber, cartCleared, clearCart]);

  useEffect(() => {
    fetchOrder();
    const interval = setInterval(fetchOrder, 5000);
    return () => clearInterval(interval);
  }, [fetchOrder]);

  if (loading) {
    return <div className="mx-auto max-w-2xl h-96 animate-pulse rounded-3xl bg-white" />;
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-10 text-center">
        <h1 className="text-xl font-bold text-slate-900">
          {accessError ? "Order access restricted" : "Order not found"}
        </h1>
        {accessError && <p className="mt-2 text-sm text-slate-500">{accessError}</p>}
        <Link href="/orders" className="mt-4 inline-block text-sm font-semibold text-red-600 hover:underline">
          Go to Past Orders
        </Link>
      </div>
    );
  }

  const currentStepIdx = STEPS.findIndex((s) => s.key === order.status);
  const latestPayment = order.payments[0];

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-16">
      <div className="flex items-center justify-between print:hidden">
        <Link
          href="/orders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Past Orders
        </Link>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Printer className="h-3.5 w-3.5" />
          Print Receipt
        </button>
      </div>

      {/* Hero Order Number Card */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-xs sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Collection Number
        </p>
        <h1 className="mt-1 text-5xl font-black tracking-tight text-red-600 sm:text-6xl">
          #{order.orderNumber}
        </h1>
        <p className="mt-2 text-sm font-semibold text-slate-900">{order.merchant.name}</p>
        <p className="mt-0.5 flex items-center justify-center gap-1 text-xs text-slate-500">
          <MapPin className="h-3.5 w-3.5" />
          {order.merchant.outlet.name}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {order.type === "TAKEAWAY" ? "Takeaway" : "Dine-In"}
          </span>
          {order.pickupTime && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              <Clock className="h-3 w-3" />
              Pickup:{" "}
              {new Date(order.pickupTime).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
          {latestPayment && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                latestPayment.status === "SUCCEEDED"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              {latestPayment.method === "NETS_QR" ? (
                <>
                  <QrCode className="h-3 w-3" />
                  {latestPayment.status === "SUCCEEDED" ? "Paid via NETS QR" : "NETS QR Pending"}
                </>
              ) : (
                <>
                  <CreditCard className="h-3 w-3" />
                  {latestPayment.status === "SUCCEEDED"
                    ? `Paid via Stripe${latestPayment.cardLast4 ? ` •••• ${latestPayment.cardLast4}` : ""}`
                    : "Verifying Stripe Payment..."}
                </>
              )}
            </span>
          )}
        </div>

        {order.status === "PENDING_PAYMENT" && (
          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center">
            <p className="text-sm font-bold text-amber-900">Payment processing...</p>
            <p className="mt-1 text-xs text-amber-800">
              We are waiting for final payment confirmation from the payment provider. This page
              updates automatically every 5 seconds.
            </p>
          </div>
        )}

        {order.status === "PAYMENT_FAILED" && (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-center">
            <p className="text-sm font-bold text-red-900">Payment was not completed</p>
            <Link
              href={`/checkout?order=${encodeURIComponent(order.orderNumber)}&cancelled=1`}
              className="mt-2 inline-block rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
            >
              Try payment again
            </Link>
          </div>
        )}

        {/* Live Status Stepper */}
        <div className="mt-8 grid grid-cols-4 gap-2">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const active = currentStepIdx >= idx;
            return (
              <div key={step.key} className="flex flex-col items-center">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-400"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <span
                  className={`mt-2 text-[11px] font-semibold ${
                    active ? "text-slate-900" : "text-slate-400"
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>

        <p className="mt-5 text-[11px] text-slate-400 print:hidden">
          Status updates automatically every 5 seconds.
        </p>
      </div>

      {/* Itemized Receipt */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">Order Receipt</h2>
        <p className="text-xs text-slate-500">
          Placed on {new Date(order.createdAt).toLocaleString()}
        </p>

        <div className="mt-4 divide-y divide-slate-100">
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between py-3 text-sm">
              <div>
                <p className="font-semibold text-slate-900">
                  {item.quantity}x {item.name}
                </p>
                {item.remarks && (
                  <p className="text-xs italic text-slate-500">Note: {item.remarks}</p>
                )}
              </div>
              <span className="font-semibold text-slate-900">
                {formatCents(item.lineTotalCents)}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-1.5 border-t border-slate-200 pt-3 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{formatCents(order.subtotalCents)}</span>
          </div>
          {order.takeawayFeeCents > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Takeaway Fee</span>
              <span>{formatCents(order.takeawayFeeCents)}</span>
            </div>
          )}
          <div className="flex justify-between pt-2 text-base font-extrabold text-slate-900">
            <span>Total Paid</span>
            <span>{formatCents(order.totalCents)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
