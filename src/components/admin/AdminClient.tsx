"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Shield,
  Store,
  Users,
  Receipt,
  BarChart3,
  Plus,
  Copy,
  Check,
  ChefHat,
  LogOut,
  UtensilsCrossed,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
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
import { formatCents } from "@/lib/format";
import { useApp } from "@/components/providers/AppProviders";

interface AdminMenuItem {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  category: string;
  dietaryTags: string[];
  isAvailable: boolean;
}

interface AdminMerchant {
  id: string;
  name: string;
  cuisine: string | null;
  opensAt: string;
  closesAt: string;
  takeawayFeeCents: number;
  isActive: boolean;
  outletId: string;
  menuItems: AdminMenuItem[];
}

interface AdminOutlet {
  id: string;
  name: string;
  type: "FOOD_COURT" | "STANDALONE";
  address: string | null;
  sortOrder: number;
  merchants: AdminMerchant[];
}

interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: "KITCHEN" | "ADMIN";
  isActive: boolean;
  mustChangePassword: boolean;
  merchantStaff: Array<{
    merchantId: string;
    merchant: { id: string; name: string; outlet: { name: string } };
  }>;
}

interface AdminOrder {
  id: string;
  orderNumber: string;
  type: "DINE_IN" | "TAKEAWAY";
  status: string;
  totalCents: number;
  createdAt: string;
  merchant: { name: string; outlet: { name: string } };
  items: Array<{ id: string; name: string; quantity: number }>;
  payments: Array<{ method: "STRIPE" | "NETS_QR"; status: string }>;
}

interface TrendsResponse {
  summary: {
    totalOrders: number;
    totalRevenueCents: number;
    averageOrderValueCents: number;
    activeMerchantsCount: number;
  };
  orderTypeSplit: Array<{ name: string; value: number }>;
  paymentMethodSplit: Array<{ name: string; value: number }>;
  hourlyPopularTimes: Array<{ hour: string; orders: number }>;
  topSellingItems: Array<{ name: string; quantity: number; revenueCents: number }>;
}

export function AdminClient({
  adminName,
  adminEmail,
}: {
  adminName: string;
  adminEmail: string;
}) {
  const router = useRouter();
  const { logout, showToast } = useApp();

  const [tab, setTab] = useState<"catalogue" | "menu" | "staff" | "orders" | "trends">("catalogue");
  const [outlets, setOutlets] = useState<AdminOutlet[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [trends, setTrends] = useState<TrendsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Create Outlet form
  const [outletName, setOutletName] = useState("");
  const [outletType, setOutletType] = useState<"FOOD_COURT" | "STANDALONE">("FOOD_COURT");
  const [outletAddress, setOutletAddress] = useState("");
  const [outletSort, setOutletSort] = useState("20");

  // Create Stall form
  const [stallOutletId, setStallOutletId] = useState("");
  const [stallName, setStallName] = useState("");
  const [stallCuisine, setStallCuisine] = useState("");
  const [stallOpens, setStallOpens] = useState("08:00");
  const [stallCloses, setStallCloses] = useState("20:00");

  // Menu tab
  const [menuMerchantId, setMenuMerchantId] = useState("");
  const [newItemName, setNewItemName] = useState("");
  const [newItemCategory, setNewItemCategory] = useState("Popular");
  const [newItemPrice, setNewItemPrice] = useState("5.50");
  const [newItemDesc, setNewItemDesc] = useState("");
  const [newItemTags, setNewItemTags] = useState("");

  // Create Kitchen Staff form
  const [staffFirst, setStaffFirst] = useState("");
  const [staffLast, setStaffLast] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffMerchants, setStaffMerchants] = useState<string[]>([]);
  const [createdTempPwd, setCreatedTempPwd] = useState<{ email: string; password: string } | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const qsTab = new URLSearchParams(window.location.search).get("tab");
      if (qsTab === "trends" || qsTab === "orders" || qsTab === "staff" || qsTab === "menu") {
        setTab(qsTab);
      }
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, staffRes, ordRes, trRes] = await Promise.all([
        fetch("/api/admin/catalogue"),
        fetch("/api/admin/staff"),
        fetch("/api/admin/orders"),
        fetch("/api/trends"),
      ]);
      if (catRes.ok) {
        const d = await catRes.json();
        setOutlets(d.outlets || []);
        if (!stallOutletId && d.outlets?.[0]) setStallOutletId(d.outlets[0].id);
        if (!menuMerchantId && d.outlets?.[0]?.merchants?.[0]) {
          setMenuMerchantId(d.outlets[0].merchants[0].id);
        }
      }
      if (staffRes.ok) setStaff((await staffRes.json()).staff || []);
      if (ordRes.ok) setOrders((await ordRes.json()).orders || []);
      if (trRes.ok) setTrends(await trRes.json());
    } finally {
      setLoading(false);
    }
  }, [stallOutletId, menuMerchantId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const allMerchants = outlets.flatMap((o) =>
    o.merchants.map((m) => ({ ...m, outletName: o.name }))
  );

  async function handleCreateOutlet(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/catalogue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "outlet",
        name: outletName,
        type: outletType,
        address: outletAddress || null,
        sortOrder: Number(outletSort) || 50,
      }),
    });
    if (res.ok) {
      setOutletName("");
      setOutletAddress("");
      showToast("Outlet created");
      loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Failed to create outlet");
    }
  }

  async function handleCreateStall(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/catalogue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "merchant",
        outletId: stallOutletId,
        name: stallName,
        cuisine: stallCuisine || null,
        opensAt: stallOpens,
        closesAt: stallCloses,
      }),
    });
    if (res.ok) {
      setStallName("");
      setStallCuisine("");
      showToast("Stall created");
      loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Failed to create stall");
    }
  }

  async function toggleMerchantActive(merchant: AdminMerchant) {
    const res = await fetch("/api/admin/catalogue", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "merchant",
        id: merchant.id,
        isActive: !merchant.isActive,
      }),
    });
    if (res.ok) {
      showToast(`${merchant.name} ${!merchant.isActive ? "activated" : "deactivated"}`);
      loadAll();
    }
  }

  async function handleCreateMenuItem(e: React.FormEvent) {
    e.preventDefault();
    const priceCents = Math.round(parseFloat(newItemPrice) * 100);
    const res = await fetch("/api/admin/catalogue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "menuItem",
        merchantId: menuMerchantId,
        name: newItemName,
        category: newItemCategory,
        priceCents,
        description: newItemDesc || null,
        dietaryTags: newItemTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      }),
    });
    if (res.ok) {
      setNewItemName("");
      setNewItemDesc("");
      setNewItemTags("");
      showToast("Menu item added");
      loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Failed to add item");
    }
  }

  async function handleCreateKitchenStaff(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: staffFirst,
        lastName: staffLast,
        email: staffEmail,
        merchantIds: staffMerchants,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setCreatedTempPwd({ email: data.user.email, password: data.temporaryPassword });
      setStaffFirst("");
      setStaffLast("");
      setStaffEmail("");
      setStaffMerchants([]);
      showToast("Kitchen account created");
      loadAll();
    } else {
      showToast(data.error || "Failed to create kitchen account");
    }
  }

  async function toggleStaffActive(member: StaffMember) {
    const res = await fetch("/api/admin/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: member.id, isActive: !member.isActive }),
    });
    if (res.ok) {
      showToast(
        `${member.email} ${!member.isActive ? "reactivated" : "deactivated & sessions revoked"}`
      );
      loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Failed to update account");
    }
  }

  async function handleSignOut() {
    await logout();
    router.push("/kitchen/login");
  }

  const selectedMerchant = allMerchants.find((m) => m.id === menuMerchantId);

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold">SITnSavour Admin</h1>
              <p className="text-[11px] text-slate-400">
                {adminName} ({adminEmail})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/chat"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              Chat & FAQs
            </Link>
            <Link
              href="/kitchen"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <ChefHat className="h-3.5 w-3.5" /> Kitchen
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <UtensilsCrossed className="h-3.5 w-3.5" /> Storefront
            </Link>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-red-600 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto border-t border-slate-800 px-4 py-2 sm:px-6">
          {(
            [
              { key: "catalogue", label: "Outlets & Stalls", icon: Store },
              { key: "menu", label: "Menu Items", icon: UtensilsCrossed },
              { key: "staff", label: "Kitchen Staff", icon: Users },
              { key: "orders", label: "All Orders", icon: Receipt },
              { key: "trends", label: "Trends", icon: BarChart3 },
            ] as const
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                tab === key ? "bg-red-600 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        {loading ? (
          <div className="h-64 animate-pulse rounded-2xl bg-white" />
        ) : tab === "catalogue" ? (
          <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <form
                onSubmit={handleCreateOutlet}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
              >
                <h2 className="flex items-center gap-1.5 text-base font-bold text-slate-900">
                  <Plus className="h-4 w-4 text-red-600" /> Add Outlet
                </h2>
                <input
                  required
                  placeholder="Outlet Name"
                  value={outletName}
                  onChange={(e) => setOutletName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={outletType}
                    onChange={(e) => setOutletType(e.target.value as "FOOD_COURT" | "STANDALONE")}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="FOOD_COURT">Food Court</option>
                    <option value="STANDALONE">Standalone</option>
                  </select>
                  <input
                    type="number"
                    placeholder="Sort Order"
                    value={outletSort}
                    onChange={(e) => setOutletSort(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <input
                  placeholder="Address (optional)"
                  value={outletAddress}
                  onChange={(e) => setOutletAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <button className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700">
                  Create Outlet
                </button>
              </form>

              <form
                onSubmit={handleCreateStall}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
              >
                <h2 className="flex items-center gap-1.5 text-base font-bold text-slate-900">
                  <Plus className="h-4 w-4 text-red-600" /> Add Stall / Merchant
                </h2>
                <select
                  required
                  value={stallOutletId}
                  onChange={(e) => setStallOutletId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {outlets.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Stall Name"
                    value={stallName}
                    onChange={(e) => setStallName(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Cuisine"
                    value={stallCuisine}
                    onChange={(e) => setStallCuisine(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    value={stallOpens}
                    onChange={(e) => setStallOpens(e.target.value)}
                    placeholder="08:00"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    value={stallCloses}
                    onChange={(e) => setStallCloses(e.target.value)}
                    placeholder="20:00"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <button className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800">
                  Create Stall
                </button>
              </form>
            </div>

            <div className="space-y-4">
              {outlets.map((o) => (
                <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-slate-900">
                        #{o.sortOrder} · {o.name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {o.type} · {o.merchants.length} stall(s)
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {o.merchants.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="truncate font-bold text-slate-900">{m.name}</p>
                          <p className="text-slate-500">
                            {m.opensAt}–{m.closesAt} · {m.menuItems.length} items
                          </p>
                        </div>
                        <button
                          onClick={() => toggleMerchantActive(m)}
                          className={`shrink-0 rounded-full px-2.5 py-1 font-bold ${
                            m.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {m.isActive ? "Active" : "Hidden"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : tab === "menu" ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-sm font-bold text-slate-700">Select Stall:</label>
              <select
                value={menuMerchantId}
                onChange={(e) => setMenuMerchantId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium"
              >
                {allMerchants.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.outletName})
                  </option>
                ))}
              </select>
            </div>

            <form
              onSubmit={handleCreateMenuItem}
              className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-5"
            >
              <input
                required
                placeholder="Item Name"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Category (e.g. Popular)"
                value={newItemCategory}
                onChange={(e) => setNewItemCategory(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                required
                type="number"
                step="0.10"
                min="0.10"
                placeholder="Price (SGD)"
                value={newItemPrice}
                onChange={(e) => setNewItemPrice(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                placeholder="Tags (Halal, Spicy)"
                value={newItemTags}
                onChange={(e) => setNewItemTags(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700">
                + Add Item
              </button>
              <input
                placeholder="Description (optional)"
                value={newItemDesc}
                onChange={(e) => setNewItemDesc(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm sm:col-span-2 lg:col-span-5"
              />
            </form>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(selectedMerchant?.menuItems || []).map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{item.name}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{item.category}</td>
                      <td className="px-4 py-3 font-bold">{formatCents(item.priceCents)}</td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            item.isAvailable
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {item.isAvailable ? "Available" : "Sold Out"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === "staff" ? (
          <div className="space-y-6">
            {createdTempPwd && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5">
                <p className="text-sm font-extrabold text-amber-950">
                  Temporary Password Created (Shown Once Only!)
                </p>
                <p className="mt-1 text-xs text-amber-900">
                  Share this securely with <strong>{createdTempPwd.email}</strong>. They will be
                  forced to change it on first login.
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <code className="rounded-lg bg-white px-3 py-1.5 font-mono text-sm font-bold text-slate-900 ring-1 ring-amber-300">
                    {createdTempPwd.password}
                  </code>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(createdTempPwd.password);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
            )}

            <form
              onSubmit={handleCreateKitchenStaff}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <h2 className="text-base font-bold text-slate-900">Create Kitchen Account</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  required
                  placeholder="First Name"
                  value={staffFirst}
                  onChange={(e) => setStaffFirst(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Last Name"
                  value={staffLast}
                  onChange={(e) => setStaffLast(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  required
                  type="email"
                  placeholder="kitchen@sitnsavour.sg"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <p className="text-xs font-bold text-slate-700">Assign Stalls:</p>
                <div className="mt-2 grid max-h-48 gap-2 overflow-y-auto rounded-xl border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-3">
                  {allMerchants.map((m) => {
                    const checked = staffMerchants.includes(m.id);
                    return (
                      <label key={m.id} className="flex items-center gap-2 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setStaffMerchants((prev) =>
                              checked ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                            )
                          }
                        />
                        <span className="truncate">
                          {m.name} <span className="text-slate-400">({m.outletName})</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <button className="rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-red-700">
                Create Kitchen Account & Generate Temp Password
              </button>
            </form>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Staff</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Assigned Stalls</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staff.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">
                          {s.firstName} {s.lastName}
                        </p>
                        <p className="text-xs text-slate-500">{s.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                          {s.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {s.role === "ADMIN"
                          ? "All Stalls"
                          : s.merchantStaff.map((ms) => ms.merchant.name).join(", ") || "None"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => toggleStaffActive(s)}
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                            s.isActive
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-red-50 text-red-700 hover:bg-red-100"
                          }`}
                        >
                          {s.isActive ? (
                            <>
                              <ToggleRight className="h-4 w-4" /> Active
                            </>
                          ) : (
                            <>
                              <ToggleLeft className="h-4 w-4" /> Deactivated
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === "orders" ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Order #</th>
                    <th className="px-4 py-3">Merchant</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        <Link href={`/orders/${o.orderNumber}`} className="hover:text-red-600 hover:underline">
                          #{o.orderNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{o.merchant.name}</p>
                        <p className="text-xs text-slate-500">{o.merchant.outlet.name}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">{o.type}</td>
                      <td className="px-4 py-3 text-xs font-bold">{o.status}</td>
                      <td className="px-4 py-3 text-right font-bold">{formatCents(o.totalCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {trends && (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-xs text-slate-500">Total Paid Orders</p>
                    <p className="mt-2 text-2xl font-extrabold">{trends.summary.totalOrders}</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-xs text-slate-500">Gross Sales</p>
                    <p className="mt-2 text-2xl font-extrabold">
                      {formatCents(trends.summary.totalRevenueCents)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-xs text-slate-500">Avg Order Value</p>
                    <p className="mt-2 text-2xl font-extrabold">
                      {formatCents(trends.summary.averageOrderValueCents)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-xs text-slate-500">Active Merchants</p>
                    <p className="mt-2 text-2xl font-extrabold">
                      {trends.summary.activeMerchantsCount}
                    </p>
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
                    <h3 className="text-base font-bold">Popular Ordering Hours (SGT)</h3>
                    <div className="mt-4 h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={trends.hourlyPopularTimes}>
                          <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="orders" fill="#dc2626" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <h3 className="text-base font-bold">Dine-In vs Takeaway</h3>
                    <div className="mt-4 h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={trends.orderTypeSplit}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={45}
                            outerRadius={75}
                          >
                            <Cell fill="#dc2626" />
                            <Cell fill="#0f172a" />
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
        )}
      </main>
    </div>
  );
}
