"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Receipt,
  RotateCcw,
  CreditCard,
  QrCode,
  ArrowRight,
  Phone,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { formatCents } from "@/lib/format";

interface PastOrder {
  id: string;
  orderNumber: string;
  guestAccessToken?: string | null;
  type: "DINE_IN" | "TAKEAWAY";
  status: string;
  totalCents: number;
  createdAt: string;
  merchantId: string;
  merchant: {
    id: string;
    name: string;
    takeawayFeeCents: number;
    imageUrl: string | null;
    outlet: { name: string };
  };
  items: Array<{
    id: string;
    menuItemId: string | null;
    name: string;
    unitPriceCents: number;
    quantity: number;
    remarks: string | null;
  }>;
  payments: Array<{
    method: "STRIPE" | "NETS_QR";
    cardLast4: string | null;
  }>;
}

const STATUS_BADGE: Record<string, string> = {
  PENDING_PAYMENT: "bg-slate-100 text-slate-700",
  PAID: "bg-blue-100 text-blue-800",
  PREPARING: "bg-amber-100 text-amber-800",
  READY: "bg-emerald-100 text-emerald-800",
  COMPLETED: "bg-slate-100 text-slate-600",
  CANCELLED: "bg-red-100 text-red-700",
  PAYMENT_FAILED: "bg-red-100 text-red-700",
};

export default function PastOrdersPage() {
  const router = useRouter();
  const { user, addItemsBatch, setCartDrawerOpen, setAuthModalOpen } = useApp();
  const [orders, setOrders] = useState<PastOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [guestContact, setGuestContact] = useState("");
  const [guestOrderNo, setGuestOrderNo] = useState("");
  const [lookupError, setLookupError] = useState<string | null>(null);

  const loadOrders = useCallback(async (contact?: string, orderNumber?: string) => {
    setLoading(true);
    setLookupError(null);
    try {
      const params = new URLSearchParams();
      if (contact) params.set("contact", contact);
      if (orderNumber) params.set("orderNumber", orderNumber);
      const qs = params.toString() ? `?${params.toString()}` : "";
      const res = await fetch(`/api/orders${qs}`);
      const data = await res.json();
      setOrders(data.orders || []);
      if (contact && (data.orders || []).length === 0) {
        setLookupError("No past orders matched those details.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [user, loadOrders]);

  function handleGuestLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!guestContact.trim() || !guestOrderNo.trim()) {
      setLookupError("Please enter both your Order Number and matching mobile number or email.");
      return;
    }
    loadOrders(guestContact.trim(), guestOrderNo.trim());
  }

  function handleReorder(order: PastOrder) {
    const validItems = order.items
      .filter((i) => i.menuItemId)
      .map((i) => ({
        menuItemId: i.menuItemId!,
        name: i.name,
        priceCents: i.unitPriceCents,
        quantity: i.quantity,
        remarks: i.remarks || undefined,
      }));

    if (validItems.length === 0) {
      router.push(`/merchants/${order.merchantId}`);
      return;
    }

    addItemsBatch(
      {
        merchantId: order.merchant.id,
        merchantName: order.merchant.name,
        outletName: order.merchant.outlet.name,
        takeawayFeeCents: order.merchant.takeawayFeeCents,
      },
      validItems,
      order.type
    );
    setCartDrawerOpen(true);
  }

  const filtered = orders.filter((o) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.merchant.name.toLowerCase().includes(q) ||
      o.items.some((i) => i.name.toLowerCase().includes(q))
    );
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Past Transactions & Orders</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track live orders, view receipts, or reorder in a single click.
          </p>
        </div>

        {!user && (
          <button
            onClick={() => setAuthModalOpen(true)}
            className="self-start rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 sm:self-auto"
          >
            Sign in for auto-sync
          </button>
        )}
      </div>

      {/* Guest Lookup Box (always available for phone/email lookup) */}
      <form
        onSubmit={handleGuestLookup}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
      >
        <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
          <Phone className="h-3.5 w-3.5 text-red-600" />
          Lookup Orders by Mobile Number or Email
        </p>
        <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row">
          <input
            value={guestContact}
            onChange={(e) => setGuestContact(e.target.value)}
            placeholder="e.g. 91234567 or alex@sitnsavour.sg"
            className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
          />
          <input
            value={guestOrderNo}
            onChange={(e) => setGuestOrderNo(e.target.value)}
            placeholder="Order # (required, e.g. SIT-1234A)"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm sm:w-64 focus:border-red-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            Find Orders
          </button>
        </div>
        {lookupError && <p className="mt-2 text-xs font-medium text-red-600">{lookupError}</p>}
      </form>

      {/* Filter existing list */}
      {orders.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by order number, merchant, or dish..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm focus:border-red-500 focus:outline-none"
          />
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center">
          <Receipt className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-bold text-slate-900">No orders displayed yet</h3>
          <p className="mt-1 text-sm text-slate-500">
            Try looking up demo phone <code className="rounded bg-slate-100 px-1.5 py-0.5">91234567</code> or sign in with the demo account.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const payment = order.payments[0];
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-shadow hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-slate-900">
                        #{order.orderNumber}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          STATUS_BADGE[order.status] || "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {order.status.replace("_", " ")}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                        {order.type === "TAKEAWAY" ? "Takeaway" : "Dine-In"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900">{order.merchant.name}</p>
                    <p className="text-xs text-slate-500">
                      {order.merchant.outlet.name} · {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-lg font-extrabold text-slate-900">
                      {formatCents(order.totalCents)}
                    </p>
                    {payment && (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        {payment.method === "NETS_QR" ? (
                          <>
                            <QrCode className="h-3 w-3" /> NETS QR
                          </>
                        ) : (
                          <>
                            <CreditCard className="h-3 w-3" /> Stripe
                            {payment.cardLast4 ? ` •••• ${payment.cardLast4}` : ""}
                          </>
                        )}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-3 space-y-1 text-sm text-slate-700">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between text-xs sm:text-sm">
                      <span>
                        {item.quantity}x {item.name}
                        {item.remarks ? (
                          <span className="ml-1 italic text-slate-400">({item.remarks})</span>
                        ) : null}
                      </span>
                      <span className="font-medium text-slate-600">
                        {formatCents(item.unitPriceCents * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 pt-2">
                  <Link
                    href={
                      order.guestAccessToken
                        ? `/orders/${order.orderNumber}?token=${encodeURIComponent(order.guestAccessToken)}`
                        : `/orders/${order.orderNumber}`
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Track / Receipt
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    onClick={() => handleReorder(order)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reorder
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
