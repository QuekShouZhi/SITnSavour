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
  LogOut,
  UtensilsCrossed,
  ToggleLeft,
  ToggleRight,
  Pencil,
  Trash2,
  Save,
  X,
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

interface AdminMerchant {
  id: string;
  name: string;
  cuisine: string | null;
  description: string | null;
  imageUrl: string | null;
  opensAt: string;
  closesAt: string;
  takeawayFeeCents: number;
  isActive: boolean;
  outletId: string;
  _count: { menuItems: number; orders: number };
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

  const [tab, setTab] = useState<"catalogue" | "staff" | "orders" | "trends">("catalogue");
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

  // Edit Outlet state
  const [editingOutletId, setEditingOutletId] = useState<string | null>(null);
  const [editOutletName, setEditOutletName] = useState("");
  const [editOutletType, setEditOutletType] = useState<"FOOD_COURT" | "STANDALONE">("FOOD_COURT");
  const [editOutletAddress, setEditOutletAddress] = useState("");
  const [editOutletSort, setEditOutletSort] = useState("50");

  // Create Restaurant / Stall form
  const [stallOutletId, setStallOutletId] = useState("");
  const [stallName, setStallName] = useState("");
  const [stallCuisine, setStallCuisine] = useState("");
  const [stallDesc, setStallDesc] = useState("");
  const [stallImageUrl, setStallImageUrl] = useState("");
  const [stallOpens, setStallOpens] = useState("08:00");
  const [stallCloses, setStallCloses] = useState("20:00");
  const [stallTakeawayFee, setStallTakeawayFee] = useState("0.30");

  // Edit Restaurant / Stall modal state
  const [editingMerchant, setEditingMerchant] = useState<AdminMerchant | null>(null);
  const [emOutletId, setEmOutletId] = useState("");
  const [emName, setEmName] = useState("");
  const [emCuisine, setEmCuisine] = useState("");
  const [emDesc, setEmDesc] = useState("");
  const [emImageUrl, setEmImageUrl] = useState("");
  const [emOpens, setEmOpens] = useState("08:00");
  const [emCloses, setEmCloses] = useState("20:00");
  const [emTakeawayFee, setEmTakeawayFee] = useState("0.30");

  // Edit Merchant Staff stall assignments modal
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [editingStaffMerchants, setEditingStaffMerchants] = useState<string[]>([]);
  const [staffStallSearch, setStaffStallSearch] = useState("");

  // Create Merchant / Kitchen Staff form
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
      if (qsTab === "trends" || qsTab === "orders" || qsTab === "staff") {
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
      }
      if (staffRes.ok) setStaff((await staffRes.json()).staff || []);
      if (ordRes.ok) setOrders((await ordRes.json()).orders || []);
      if (trRes.ok) setTrends(await trRes.json());
    } finally {
      setLoading(false);
    }
  }, [stallOutletId]);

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

  function startEditOutlet(o: AdminOutlet) {
    setEditingOutletId(o.id);
    setEditOutletName(o.name);
    setEditOutletType(o.type);
    setEditOutletAddress(o.address || "");
    setEditOutletSort(String(o.sortOrder));
  }

  async function saveEditOutlet(id: string) {
    const res = await fetch("/api/admin/catalogue", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "outlet",
        id,
        name: editOutletName.trim(),
        type: editOutletType,
        address: editOutletAddress.trim() || null,
        sortOrder: Number(editOutletSort) || 0,
      }),
    });
    if (res.ok) {
      setEditingOutletId(null);
      showToast("Outlet updated");
      loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Failed to update outlet");
    }
  }

  async function deleteOutlet(o: AdminOutlet) {
    if (!confirm(`Delete outlet "${o.name}" and its stalls?`)) return;
    const res = await fetch("/api/admin/catalogue", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "outlet", id: o.id }),
    });
    if (res.ok) {
      showToast(`Deleted ${o.name}`);
      loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Cannot delete outlet");
    }
  }

  async function handleCreateStall(e: React.FormEvent) {
    e.preventDefault();
    const takeawayFeeCents = Math.max(0, Math.round((parseFloat(stallTakeawayFee) || 0) * 100));
    const res = await fetch("/api/admin/catalogue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "merchant",
        outletId: stallOutletId,
        name: stallName,
        cuisine: stallCuisine || null,
        description: stallDesc || null,
        imageUrl: stallImageUrl.trim() || null,
        opensAt: stallOpens,
        closesAt: stallCloses,
        takeawayFeeCents,
      }),
    });
    if (res.ok) {
      setStallName("");
      setStallCuisine("");
      setStallDesc("");
      setStallImageUrl("");
      showToast("Restaurant created");
      loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Failed to create restaurant");
    }
  }

  function startEditMerchant(m: AdminMerchant) {
    setEditingMerchant(m);
    setEmOutletId(m.outletId);
    setEmName(m.name);
    setEmCuisine(m.cuisine || "");
    setEmDesc(m.description || "");
    setEmImageUrl(m.imageUrl || "");
    setEmOpens(m.opensAt);
    setEmCloses(m.closesAt);
    setEmTakeawayFee((m.takeawayFeeCents / 100).toFixed(2));
  }

  async function saveEditMerchant(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMerchant) return;
    const takeawayFeeCents = Math.max(0, Math.round((parseFloat(emTakeawayFee) || 0) * 100));
    const res = await fetch("/api/admin/catalogue", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "merchant",
        id: editingMerchant.id,
        outletId: emOutletId,
        name: emName.trim(),
        cuisine: emCuisine.trim() || null,
        description: emDesc.trim() || null,
        imageUrl: emImageUrl.trim() || null,
        opensAt: emOpens,
        closesAt: emCloses,
        takeawayFeeCents,
      }),
    });
    if (res.ok) {
      setEditingMerchant(null);
      showToast("Restaurant updated");
      loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Failed to update restaurant");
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
      showToast(`${merchant.name} ${!merchant.isActive ? "activated" : "hidden"}`);
      loadAll();
    }
  }

  async function deleteMerchant(merchant: AdminMerchant) {
    if (!confirm(`Delete restaurant "${merchant.name}"?`)) return;
    const res = await fetch("/api/admin/catalogue", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "merchant", id: merchant.id }),
    });
    if (res.ok) {
      showToast(`Deleted ${merchant.name}`);
      loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Cannot delete restaurant");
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
      showToast("Merchant account created");
      loadAll();
    } else {
      showToast(data.error || "Failed to create merchant account");
    }
  }

  function startEditStaffStalls(member: StaffMember) {
    setEditingStaff(member);
    setEditingStaffMerchants(member.merchantStaff.map((ms) => ms.merchantId));
    setStaffStallSearch("");
  }

  async function saveEditStaffStalls(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStaff) return;
    const res = await fetch("/api/admin/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: editingStaff.id,
        merchantIds: editingStaffMerchants,
      }),
    });
    if (res.ok) {
      setEditingStaff(null);
      showToast(`Updated stalls for ${editingStaff.email}`);
      loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Failed to update stall assignments");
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
              { key: "catalogue", label: "Outlets & Restaurants", icon: Store },
              { key: "staff", label: "Merchant Accounts", icon: Users },
              { key: "orders", label: "All Orders", icon: Receipt },
              { key: "trends", label: "Trends", icon: BarChart3 },
            ] as const
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                tab === key
                  ? "bg-red-600 text-white"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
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
                  <Plus className="h-4 w-4 text-red-600" /> Add Outlet / Location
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
                  <Plus className="h-4 w-4 text-red-600" /> Add Restaurant / Stall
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
                    placeholder="Restaurant / Stall Name"
                    value={stallName}
                    onChange={(e) => setStallName(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Cuisine (e.g. Japanese)"
                    value={stallCuisine}
                    onChange={(e) => setStallCuisine(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <input
                    value={stallOpens}
                    onChange={(e) => setStallOpens(e.target.value)}
                    placeholder="Opens 08:00"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    value={stallCloses}
                    onChange={(e) => setStallCloses(e.target.value)}
                    placeholder="Closes 20:00"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    step="0.10"
                    min="0"
                    value={stallTakeawayFee}
                    onChange={(e) => setStallTakeawayFee(e.target.value)}
                    placeholder="Takeaway SGD"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <input
                  placeholder="Description (optional)"
                  value={stallDesc}
                  onChange={(e) => setStallDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Banner Image URL (optional, https://...)"
                  value={stallImageUrl}
                  onChange={(e) => setStallImageUrl(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <button className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800">
                  Create Restaurant
                </button>
              </form>
            </div>

            <div className="space-y-4">
              {outlets.map((o) => {
                const isEditingOutlet = editingOutletId === o.id;
                return (
                  <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      {isEditingOutlet ? (
                        <div className="flex flex-1 flex-wrap items-center gap-2">
                          <input
                            value={editOutletName}
                            onChange={(e) => setEditOutletName(e.target.value)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm font-bold"
                          />
                          <select
                            value={editOutletType}
                            onChange={(e) =>
                              setEditOutletType(e.target.value as "FOOD_COURT" | "STANDALONE")
                            }
                            className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                          >
                            <option value="FOOD_COURT">Food Court</option>
                            <option value="STANDALONE">Standalone</option>
                          </select>
                          <input
                            type="number"
                            value={editOutletSort}
                            onChange={(e) => setEditOutletSort(e.target.value)}
                            className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                            placeholder="Sort"
                          />
                          <input
                            value={editOutletAddress}
                            onChange={(e) => setEditOutletAddress(e.target.value)}
                            placeholder="Address"
                            className="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                          />
                          <button
                            onClick={() => saveEditOutlet(o.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white"
                          >
                            <Save className="h-3.5 w-3.5" /> Save
                          </button>
                          <button
                            onClick={() => setEditingOutletId(null)}
                            className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <div>
                            <h3 className="font-bold text-slate-900">
                              #{o.sortOrder} · {o.name}
                            </h3>
                            <p className="text-xs text-slate-500">
                              {o.type} · {o.merchants.length} restaurant(s)
                              {o.address ? ` · ${o.address}` : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => startEditOutlet(o)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil className="h-3 w-3" /> Edit Outlet
                            </button>
                            <button
                              onClick={() => deleteOutlet(o)}
                              title="Delete outlet"
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {o.merchants.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0 pr-1">
                            <p className="truncate font-bold text-slate-900">{m.name}</p>
                            <p className="text-slate-500">
                              {m.opensAt}–{m.closesAt} · {m._count.menuItems} items ·{" "}
                              {m._count.orders} orders
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              onClick={() => startEditMerchant(m)}
                              title="Edit restaurant"
                              className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              onClick={() => toggleMerchantActive(m)}
                              className={`rounded-full px-2 py-0.5 font-bold ${
                                m.isActive
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-slate-200 text-slate-600"
                              }`}
                            >
                              {m.isActive ? "Active" : "Hidden"}
                            </button>
                            <button
                              onClick={() => deleteMerchant(m)}
                              title="Delete restaurant"
                              className="rounded-lg border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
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
              <h2 className="text-base font-bold text-slate-900">Create Merchant Account</h2>
              <p className="text-xs text-slate-500">
                Merchant accounts sign in at <code>/kitchen/login</code> to manage their own menu
                items and update live order statuses.
              </p>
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
                  placeholder="merchant@sitnsavour.sg"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <p className="text-xs font-bold text-slate-700">Assign Restaurants / Stalls:</p>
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
                Create Merchant Account & Generate Temp Password
              </button>
            </form>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Account</th>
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
                          ? "Platform Admin"
                          : s.merchantStaff.map((ms) => ms.merchant.name).join(", ") || "None"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {s.role === "KITCHEN" && (
                            <button
                              onClick={() => startEditStaffStalls(s)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil className="h-3 w-3" /> Assign Stalls
                            </button>
                          )}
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
                        </div>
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
                        <Link
                          href={`/orders/${o.orderNumber}`}
                          className="hover:text-red-600 hover:underline"
                        >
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

      {/* Edit Restaurant Modal */}
      {editingMerchant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={saveEditMerchant}
            className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Edit Restaurant</h3>
              <button
                type="button"
                onClick={() => setEditingMerchant(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Outlet</label>
              <select
                value={emOutletId}
                onChange={(e) => setEmOutletId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600">Name</label>
                <input
                  required
                  value={emName}
                  onChange={(e) => setEmName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">Cuisine</label>
                <input
                  value={emCuisine}
                  onChange={(e) => setEmCuisine(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600">Opens (HH:mm)</label>
                <input
                  required
                  value={emOpens}
                  onChange={(e) => setEmOpens(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">Closes (HH:mm)</label>
                <input
                  required
                  value={emCloses}
                  onChange={(e) => setEmCloses(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">Takeaway (SGD)</label>
                <input
                  type="number"
                  step="0.10"
                  min="0"
                  value={emTakeawayFee}
                  onChange={(e) => setEmTakeawayFee(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Description</label>
              <input
                value={emDesc}
                onChange={(e) => setEmDesc(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Banner Image URL</label>
              <input
                value={emImageUrl}
                onChange={(e) => setEmImageUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMerchant(null)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
              >
                <Save className="h-3.5 w-3.5" /> Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Stalls to Merchant Modal */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={saveEditStaffStalls}
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Assign Restaurants / Stalls</h3>
                <p className="text-xs text-slate-500">
                  {editingStaff.firstName} {editingStaff.lastName} ({editingStaff.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <input
              value={staffStallSearch}
              onChange={(e) => setStaffStallSearch(e.target.value)}
              placeholder="Search stall or outlet..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />

            <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-3">
              {allMerchants
                .filter((m) => {
                  if (!staffStallSearch.trim()) return true;
                  const q = staffStallSearch.toLowerCase();
                  return (
                    m.name.toLowerCase().includes(q) || m.outletName.toLowerCase().includes(q)
                  );
                })
                .map((m) => {
                  const checked = editingStaffMerchants.includes(m.id);
                  return (
                    <label
                      key={m.id}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setEditingStaffMerchants((prev) =>
                            checked ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                          )
                        }
                      />
                      <span className="truncate font-medium text-slate-900">{m.name}</span>
                      <span className="truncate text-slate-400">({m.outletName})</span>
                    </label>
                  );
                })}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-medium text-slate-500">
                {editingStaffMerchants.length} stall(s) selected
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  <Save className="h-3.5 w-3.5" /> Save Assignments
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
