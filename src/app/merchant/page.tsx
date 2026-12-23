"use client";

import { useEffect, useState, useCallback } from "react";
import { ChefHat, CheckCircle2, RefreshCw, ToggleLeft, ToggleRight } from "lucide-react";
import { formatCents } from "@/lib/format";
import { useApp } from "@/components/providers/AppProviders";

interface KdsOrder {
  id: string;
  orderNumber: string;
  type: "DINE_IN" | "TAKEAWAY";
  status: "PAID" | "PREPARING" | "READY" | "COMPLETED";
  totalCents: number;
  createdAt: string;
  merchant: { id: string; name: string; outlet: { name: string } };
  items: Array<{ id: string; name: string; quantity: number; remarks: string | null }>;
}

interface KdsMenuItem {
  id: string;
  name: string;
  category: string;
  priceCents: number;
  isAvailable: boolean;
  merchant: { name: string };
}

const NEXT_STATUS: Record<string, { next: "PREPARING" | "READY" | "COMPLETED"; label: string }> = {
  PAID: { next: "PREPARING", label: "Start Preparing" },
  PREPARING: { next: "READY", label: "Mark Ready for Pickup" },
  READY: { next: "COMPLETED", label: "Complete Collection" },
};

export default function MerchantKdsPage() {
  const { showToast } = useApp();
  const [tab, setTab] = useState<"orders" | "menu">("orders");
  const [merchantId, setMerchantId] = useState("");
  const [merchants, setMerchants] = useState<Array<{ id: string; name: string }>>([]);
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [menuItems, setMenuItems] = useState<KdsMenuItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = merchantId ? `?merchantId=${merchantId}` : "";
      const res = await fetch(`/api/merchant/kds${qs}`);
      if (res.ok) {
        const data = await res.json();
        setMerchants(data.merchants || []);
        setOrders(data.orders || []);
        setMenuItems(data.menuItems || []);
      }
    } finally {
      setLoading(false);
    }
  }, [merchantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function advanceOrder(orderNumber: string, status: "PREPARING" | "READY" | "COMPLETED") {
    const res = await fetch(`/api/orders/${orderNumber}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Order #${orderNumber} → ${status}`);
      loadData();
    }
  }

  async function toggleItemAvailability(item: KdsMenuItem) {
    const res = await fetch("/api/merchant/kds", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        menuItemId: item.id,
        isAvailable: !item.isAvailable,
      }),
    });
    if (res.ok) {
      showToast(`${item.name} marked ${!item.isAvailable ? "Available" : "Sold Out"}`);
      loadData();
    }
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <ChefHat className="h-6 w-6 text-red-600" />
            <h1 className="text-2xl font-extrabold text-slate-900">Merchant Kitchen Display</h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Advance live order tickets and toggle menu item availability in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={merchantId}
            onChange={(e) => setMerchantId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium focus:border-red-500 focus:outline-none"
          >
            <option value="">All Merchants</option>
            {merchants.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <button
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setTab("orders")}
          className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
            tab === "orders"
              ? "bg-slate-900 text-white"
              : "bg-white text-slate-600 ring-1 ring-slate-200"
          }`}
        >
          Order Tickets ({orders.length})
        </button>
        <button
          onClick={() => setTab("menu")}
          className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
            tab === "menu"
              ? "bg-slate-900 text-white"
              : "bg-white text-slate-600 ring-1 ring-slate-200"
          }`}
        >
          Menu Availability ({menuItems.length})
        </button>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-48 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : tab === "orders" ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {orders.map((order) => {
            const action = NEXT_STATUS[order.status];
            return (
              <div
                key={order.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-mono text-base font-black text-slate-900">
                      #{order.orderNumber}
                    </span>
                    <p className="text-xs font-semibold text-slate-600">{order.merchant.name}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      order.status === "PAID"
                        ? "bg-blue-100 text-blue-800"
                        : order.status === "PREPARING"
                        ? "bg-amber-100 text-amber-800"
                        : order.status === "READY"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {order.status}
                  </span>
                </div>

                <div className="mt-3 flex-1 space-y-1.5 border-y border-slate-100 py-3 text-sm">
                  {order.items.map((item) => (
                    <div key={item.id}>
                      <span className="font-bold text-slate-900">{item.quantity}x</span>{" "}
                      <span className="text-slate-800">{item.name}</span>
                      {item.remarks && (
                        <p className="ml-5 text-xs italic text-red-600">Note: {item.remarks}</p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>{order.type === "TAKEAWAY" ? "Takeaway" : "Dine-In"}</span>
                  <span className="font-bold text-slate-900">{formatCents(order.totalCents)}</span>
                </div>

                {action ? (
                  <button
                    onClick={() => advanceOrder(order.orderNumber, action.next)}
                    className="mt-4 w-full rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-700"
                  >
                    {action.label}
                  </button>
                ) : (
                  <div className="mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-slate-50 py-2 text-xs font-semibold text-slate-500">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Completed
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Item</th>
                <th className="px-4 py-3 font-semibold">Merchant</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 text-right font-semibold">Availability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {menuItems.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{item.name}</td>
                  <td className="px-4 py-3 text-slate-600">{item.merchant.name}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {formatCents(item.priceCents)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => toggleItemAvailability(item)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                        item.isAvailable
                          ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                      }`}
                    >
                      {item.isAvailable ? (
                        <>
                          <ToggleRight className="h-4 w-4" /> Available
                        </>
                      ) : (
                        <>
                          <ToggleLeft className="h-4 w-4" /> Sold Out
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
