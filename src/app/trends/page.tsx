"use client";

import { useEffect, useState, useCallback } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { Download, TrendingUp, ShoppingBag, DollarSign, Store } from "lucide-react";
import { formatCents } from "@/lib/format";

interface TrendsResponse {
  summary: {
    totalOrders: number;
    totalRevenueCents: number;
    averageOrderValueCents: number;
    activeMerchantsCount: number;
  };
  merchants: Array<{ id: string; name: string; outletName: string }>;
  orderTypeSplit: Array<{ name: string; value: number }>;
  paymentMethodSplit: Array<{ name: string; value: number }>;
  hourlyPopularTimes: Array<{ hour: string; orders: number }>;
  topSellingItems: Array<{ name: string; quantity: number; revenueCents: number }>;
}

const PIE_COLORS = ["#dc2626", "#0f172a", "#2563eb", "#10b981"];

export default function TrendsDashboardPage() {
  const [data, setData] = useState<TrendsResponse | null>(null);
  const [merchantId, setMerchantId] = useState("");
  const [loading, setLoading] = useState(true);

  const loadTrends = useCallback(async (selectedMerchant: string) => {
    setLoading(true);
    try {
      const qs = selectedMerchant ? `?merchantId=${selectedMerchant}` : "";
      const res = await fetch(`/api/trends${qs}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrends(merchantId);
  }, [merchantId, loadTrends]);

  function exportCsv() {
    if (!data) return;
    const rows = [
      ["Item", "Quantity Sold", "Revenue (SGD)"],
      ...data.topSellingItems.map((i) => [
        i.name,
        String(i.quantity),
        (i.revenueCents / 100).toFixed(2),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sitnsavour-trends.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">F&B Trends Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Live analytics aggregated directly from Prisma order & payment records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={merchantId}
            onChange={(e) => setMerchantId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 focus:border-red-500 focus:outline-none"
          >
            <option value="">All Merchants</option>
            {data?.merchants.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.outletName})
              </option>
            ))}
          </select>

          <button
            onClick={exportCsv}
            disabled={!data}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {loading || !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Total Paid Orders",
                value: String(data.summary.totalOrders),
                icon: ShoppingBag,
                accent: "bg-red-50 text-red-600",
              },
              {
                label: "Gross Sales (SGD)",
                value: formatCents(data.summary.totalRevenueCents),
                icon: DollarSign,
                accent: "bg-emerald-50 text-emerald-600",
              },
              {
                label: "Avg Order Value (AOV)",
                value: formatCents(data.summary.averageOrderValueCents),
                icon: TrendingUp,
                accent: "bg-blue-50 text-blue-600",
              },
              {
                label: "Active Merchants",
                value: String(data.summary.activeMerchantsCount),
                icon: Store,
                accent: "bg-amber-50 text-amber-600",
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">{kpi.label}</span>
                    <div className={`rounded-xl p-2 ${kpi.accent}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-extrabold text-slate-900">{kpi.value}</p>
                </div>
              );
            })}
          </div>

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
              <h2 className="text-base font-bold text-slate-900">Popular Ordering Hours (SGT)</h2>
              <p className="text-xs text-slate-500">Order volume across operating hours</p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.hourlyPopularTimes}>
                    <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="orders" fill="#dc2626" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <h2 className="text-base font-bold text-slate-900">Dine-In vs Takeaway</h2>
              <p className="text-xs text-slate-500">Fulfillment breakdown</p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.orderTypeSplit}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={78}
                      paddingAngle={4}
                    >
                      {data.orderTypeSplit.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Top Selling Items & Payment Methods */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
              <h2 className="text-base font-bold text-slate-900">Top Selling Menu Items</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs text-slate-500">
                      <th className="pb-2 font-semibold">Item</th>
                      <th className="pb-2 text-right font-semibold">Qty Sold</th>
                      <th className="pb-2 text-right font-semibold">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.topSellingItems.map((item) => (
                      <tr key={item.name}>
                        <td className="py-2.5 font-semibold text-slate-900">{item.name}</td>
                        <td className="py-2.5 text-right text-slate-600">{item.quantity}</td>
                        <td className="py-2.5 text-right font-bold text-slate-900">
                          {formatCents(item.revenueCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <h2 className="text-base font-bold text-slate-900">Payment Methods</h2>
              <p className="text-xs text-slate-500">Stripe vs NETS QR adoption</p>
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.paymentMethodSplit}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={70}
                      paddingAngle={4}
                    >
                      <Cell fill="#4f46e5" />
                      <Cell fill="#1e3a8a" />
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
