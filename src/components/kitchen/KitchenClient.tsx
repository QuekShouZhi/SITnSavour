"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  ChefHat,
  Volume2,
  VolumeX,
  RefreshCw,
  LogOut,
  Clock,
  CheckCircle2,
  ToggleLeft,
  ToggleRight,
  Save,
  Lock,
  Plus,
  Trash2,
  Pencil,
  X,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatCents } from "@/lib/format";
import { useApp } from "@/components/providers/AppProviders";

interface StaffUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: "KITCHEN";
  mustChangePassword: boolean;
  merchantIds: string[];
}

interface KdsMerchant {
  id: string;
  name: string;
  outlet: { name: string };
}

interface KdsOrder {
  id: string;
  orderNumber: string;
  type: "DINE_IN" | "TAKEAWAY";
  status: "PAID" | "PREPARING" | "READY" | "COMPLETED";
  pickupTime: string | null;
  totalCents: number;
  createdAt: string;
  merchant: { id: string; name: string; outlet: { name: string } };
  items: Array<{ id: string; name: string; quantity: number; remarks: string | null }>;
}

interface KdsMenuItem {
  id: string;
  name: string;
  description: string | null;
  category: string;
  priceCents: number;
  dietaryTags: string[];
  imageUrl: string | null;
  isAvailable: boolean;
  merchantId: string;
  merchant: { name: string };
}

interface TrendsData {
  summary: {
    totalOrders: number;
    totalRevenueCents: number;
    averageOrderValueCents: number;
  };
  hourlyPopularTimes: Array<{ hour: string; orders: number }>;
  topSellingItems: Array<{ name: string; quantity: number; revenueCents: number }>;
}

function playNewOrderChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ignore autoplay restriction before user interaction
  }
}

function formatAge(createdAt: string): { text: string; urgent: boolean } {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000));
  if (mins < 1) return { text: "Just now", urgent: false };
  if (mins < 60) return { text: `${mins}m ago`, urgent: mins >= 12 };
  const hrs = Math.floor(mins / 60);
  return { text: `${hrs}h ${mins % 60}m`, urgent: true };
}

export function KitchenClient({ initialUser }: { initialUser: StaffUser }) {
  const router = useRouter();
  const { showToast, logout } = useApp();

  const [mustChangePwd, setMustChangePwd] = useState(initialUser.mustChangePassword);
  const [curPwd, setCurPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  const [tab, setTab] = useState<"board" | "menu" | "completed" | "trends">("board");
  const [merchants, setMerchants] = useState<KdsMerchant[]>([]);
  const [selectedMerchantId, setSelectedMerchantId] = useState<string>("");
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [menuItems, setMenuItems] = useState<KdsMenuItem[]>([]);
  const [trends, setTrends] = useState<TrendsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  // Menu Create form
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Popular");
  const [newPrice, setNewPrice] = useState("5.50");
  const [newTags, setNewTags] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [creatingItem, setCreatingItem] = useState(false);

  // Menu Edit state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editTags, setEditTags] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");

  const knownPaidIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const qsTab = new URLSearchParams(window.location.search).get("tab");
      if (qsTab === "trends" || qsTab === "menu" || qsTab === "completed") {
        setTab(qsTab);
      }
    }
  }, []);

  const loadKds = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const qs = selectedMerchantId ? `?merchantId=${encodeURIComponent(selectedMerchantId)}` : "";
        const res = await fetch(`/api/merchant/kds${qs}`);
        if (res.status === 401 || res.status === 403) {
          router.push("/kitchen/login");
          return;
        }
        if (!res.ok) {
          setError("Unable to load merchant portal data.");
          return;
        }
        const data = await res.json();
        const loadedMerchants: KdsMerchant[] = data.merchants || [];
        const loadedOrders: KdsOrder[] = data.orders || [];

        setMerchants(loadedMerchants);
        if (!selectedMerchantId && loadedMerchants.length > 0) {
          setSelectedMerchantId(loadedMerchants[0].id);
        }

        const currentPaidIds = new Set(
          loadedOrders.filter((o) => o.status === "PAID").map((o) => o.id)
        );
        if (knownPaidIdsRef.current !== null) {
          const hasNewPaid = [...currentPaidIds].some((id) => !knownPaidIdsRef.current!.has(id));
          if (hasNewPaid && !muted) {
            playNewOrderChime();
          }
        }
        knownPaidIdsRef.current = currentPaidIds;

        setOrders(loadedOrders);
        setMenuItems(data.menuItems || []);
      } catch {
        setError("Network error while refreshing merchant display.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [selectedMerchantId, muted, router]
  );

  const loadTrends = useCallback(async () => {
    if (!selectedMerchantId) return;
    try {
      const res = await fetch(`/api/trends?merchantId=${encodeURIComponent(selectedMerchantId)}`);
      if (res.ok) setTrends(await res.json());
    } catch {
      // Ignore
    }
  }, [selectedMerchantId]);

  useEffect(() => {
    if (mustChangePwd) return;
    loadKds(false);
    const interval = setInterval(() => loadKds(true), 6000);
    return () => clearInterval(interval);
  }, [mustChangePwd, loadKds]);

  useEffect(() => {
    if (tab === "trends" && !mustChangePwd) {
      loadTrends();
    }
  }, [tab, mustChangePwd, loadTrends]);

  async function handleFirstLoginPasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwdErr(null);
    if (newPwd.length < 8) {
      setPwdErr("New password must be at least 8 characters.");
      return;
    }
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: curPwd, newPassword: newPwd }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPwdErr(data.error || "Unable to update password");
      return;
    }
    setMustChangePwd(false);
    showToast("Password updated!");
  }

  async function advanceOrder(orderNumber: string, status: "PREPARING" | "READY" | "COMPLETED") {
    // Optimistically move the ticket immediately for snappy tablet UX
    const previousOrders = orders;
    setOrders((prev) =>
      prev.map((o) => (o.orderNumber === orderNumber ? { ...o, status } : o))
    );

    const res = await fetch(`/api/orders/${orderNumber}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Order #${orderNumber} → ${status}`);
      loadKds(true);
    } else {
      // Revert if server rejected (e.g. 409 conflict or network error)
      setOrders(previousOrders);
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Failed to update order");
    }
  }

  async function handleCreateMenuItem(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMerchantId) return;
    const priceCents = Math.round(parseFloat(newPrice) * 100);
    if (!Number.isFinite(priceCents) || priceCents < 10) {
      showToast("Enter a valid price in SGD (at least $0.10)");
      return;
    }
    setCreatingItem(true);
    try {
      const res = await fetch("/api/kitchen/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchantId: selectedMerchantId,
          name: newName.trim(),
          category: newCategory.trim() || "Popular",
          priceCents,
          description: newDesc.trim() || null,
          dietaryTags: newTags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          imageUrl: newImageUrl.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setNewName("");
        setNewDesc("");
        setNewTags("");
        setNewImageUrl("");
        showToast("Menu item created");
        loadKds(true);
      } else {
        showToast(data.error || "Failed to create item");
      }
    } finally {
      setCreatingItem(false);
    }
  }

  async function toggleSoldOut(item: KdsMenuItem) {
    const res = await fetch("/api/kitchen/menu", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ menuItemId: item.id, isAvailable: !item.isAvailable }),
    });
    if (res.ok) {
      showToast(`${item.name} marked ${!item.isAvailable ? "Available" : "Sold Out"}`);
      loadKds(true);
    }
  }

  function startEditItem(item: KdsMenuItem) {
    setEditingItemId(item.id);
    setEditName(item.name);
    setEditCategory(item.category);
    setEditPrice((item.priceCents / 100).toFixed(2));
    setEditDesc(item.description || "");
    setEditTags((item.dietaryTags || []).join(", "));
    setEditImageUrl(item.imageUrl || "");
  }

  async function saveMenuEdit(item: KdsMenuItem) {
    const priceCents = Math.round(parseFloat(editPrice) * 100);
    if (!Number.isFinite(priceCents) || priceCents < 10) {
      showToast("Enter a valid price in SGD");
      return;
    }
    if (!editName.trim()) {
      showToast("Item name is required");
      return;
    }
    const res = await fetch("/api/kitchen/menu", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        menuItemId: item.id,
        name: editName.trim(),
        category: editCategory.trim() || "Popular",
        priceCents,
        description: editDesc.trim() || null,
        dietaryTags: editTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        imageUrl: editImageUrl.trim() || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setEditingItemId(null);
      showToast(`Updated ${editName.trim()}`);
      loadKds(true);
    } else {
      showToast(data.error || "Failed to update menu item");
    }
  }

  async function handleDeleteMenuItem(item: KdsMenuItem) {
    if (!confirm(`Delete "${item.name}" from your menu? Past orders will remain intact.`)) {
      return;
    }
    const res = await fetch("/api/kitchen/menu", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ menuItemId: item.id }),
    });
    if (res.ok) {
      showToast(`Deleted ${item.name}`);
      loadKds(true);
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Failed to delete item");
    }
  }

  async function handleSignOut() {
    await logout();
    router.push("/kitchen/login");
  }

  if (mustChangePwd) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
        <form
          onSubmit={handleFirstLoginPasswordChange}
          className="w-full max-w-md space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-8 text-white shadow-2xl"
        >
          <div className="flex items-center gap-2.5">
            <Lock className="h-6 w-6 text-amber-400" />
            <h1 className="text-lg font-extrabold">Change Temporary Password</h1>
          </div>
          <p className="text-xs text-slate-400">
            For security, you must set a personal password (min 8 characters) before accessing the
            Merchant Portal.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-300">Temporary Password</label>
            <input
              type="password"
              required
              value={curPwd}
              onChange={(e) => setCurPwd(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300">New Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white"
            />
          </div>
          {pwdErr && <p className="text-xs font-medium text-red-400">{pwdErr}</p>}
          <button
            type="submit"
            className="w-full rounded-xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-500"
          >
            Set Password & Continue
          </button>
        </form>
      </div>
    );
  }

  const newOrders = orders.filter((o) => o.status === "PAID");
  const preparingOrders = orders.filter((o) => o.status === "PREPARING");
  const readyOrders = orders.filter((o) => o.status === "READY");
  const completedOrders = orders.filter((o) => o.status === "COMPLETED");

  const activeStall = merchants.find((m) => m.id === selectedMerchantId);

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Dedicated Merchant / Kitchen Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900 text-white">
        <div className="mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600">
              <ChefHat className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold leading-tight">
                {activeStall ? activeStall.name : "Merchant Portal"}
              </h1>
              <p className="text-[11px] text-slate-400">
                {activeStall
                  ? `${activeStall.outlet.name} · ${initialUser.firstName}`
                  : `Signed in as ${initialUser.firstName}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Stall switcher ONLY if account has more than one stall */}
            {merchants.length > 1 && (
              <select
                value={selectedMerchantId}
                onChange={(e) => setSelectedMerchantId(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-white focus:border-red-500 focus:outline-none"
              >
                {merchants.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.outlet.name})
                  </option>
                ))}
              </select>
            )}

            <button
              onClick={() => setMuted((m) => !m)}
              title={muted ? "Unmute new order sound" : "Mute new order sound"}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-slate-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              )}
              <span className="hidden sm:inline">{muted ? "Muted" : "Sound On"}</span>
            </button>

            <button
              onClick={() => loadKds(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-red-600 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Merchant Tabs */}
        <div className="flex gap-1 overflow-x-auto border-t border-slate-800 px-4 py-2 sm:px-6">
          {(
            [
              {
                key: "board",
                label: `Live Orders (${newOrders.length + preparingOrders.length + readyOrders.length})`,
              },
              { key: "menu", label: `Menu Items (${menuItems.length})` },
              { key: "completed", label: `Completed (${completedOrders.length})` },
              { key: "trends", label: "Stall Trends" },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`shrink-0 rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
                tab === t.key
                  ? "bg-red-600 text-white"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] p-4 sm:p-6">
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        {merchants.length === 0 && !loading ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center">
            <ChefHat className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">No stalls assigned</h2>
            <p className="mt-1 text-sm text-slate-500">
              Ask an administrator to assign your merchant account to one or more stalls.
            </p>
          </div>
        ) : loading ? (
          <div className="grid gap-4 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-96 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        ) : tab === "board" ? (
          <div className="grid gap-5 lg:grid-cols-3">
            {[
              {
                title: "New Orders",
                badge: "bg-blue-600",
                items: newOrders,
                nextStatus: "PREPARING" as const,
                actionLabel: "Start Preparing",
                actionColor: "bg-blue-600 hover:bg-blue-700",
              },
              {
                title: "Preparing",
                badge: "bg-amber-600",
                items: preparingOrders,
                nextStatus: "READY" as const,
                actionLabel: "Mark Ready",
                actionColor: "bg-amber-600 hover:bg-amber-700",
              },
              {
                title: "Ready for Pickup",
                badge: "bg-emerald-600",
                items: readyOrders,
                nextStatus: "COMPLETED" as const,
                actionLabel: "Complete Collection",
                actionColor: "bg-emerald-600 hover:bg-emerald-700",
              },
            ].map((col) => (
              <section
                key={col.title}
                className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-slate-900">{col.title}</h2>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-bold text-white ${col.badge}`}
                  >
                    {col.items.length}
                  </span>
                </div>

                {col.items.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white/60 p-8 text-xs font-medium text-slate-400">
                    No tickets in {col.title}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {col.items.map((order) => {
                      const age = formatAge(order.createdAt);
                      return (
                        <div
                          key={order.id}
                          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-xl font-black text-slate-900">
                                #{order.orderNumber}
                              </span>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                                    order.type === "TAKEAWAY"
                                      ? "bg-purple-100 text-purple-800"
                                      : "bg-slate-100 text-slate-700"
                                  }`}
                                >
                                  {order.type === "TAKEAWAY" ? "TAKEAWAY" : "DINE-IN"}
                                </span>
                                {order.pickupTime && (
                                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                                    Pickup{" "}
                                    {new Date(order.pickupTime).toLocaleTimeString([], {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </span>
                                )}
                              </div>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                                age.urgent
                                  ? "bg-red-100 text-red-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              <Clock className="h-3.5 w-3.5" />
                              {age.text}
                            </span>
                          </div>

                          <div className="mt-3 space-y-2 border-y border-slate-100 py-3">
                            {order.items.map((item) => (
                              <div key={item.id}>
                                <p className="text-base font-bold text-slate-900">
                                  <span className="text-red-600">{item.quantity}×</span> {item.name}
                                </p>
                                {item.remarks && (
                                  <p className="mt-0.5 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">
                                    REMARK: {item.remarks}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>

                          <button
                            onClick={() => advanceOrder(order.orderNumber, col.nextStatus)}
                            className={`mt-3 w-full rounded-xl py-3.5 text-sm font-extrabold text-white shadow-xs transition-colors ${col.actionColor}`}
                          >
                            {col.actionLabel}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ))}
          </div>
        ) : tab === "menu" ? (
          <div className="space-y-6">
            {/* Add Menu Item Form */}
            <form
              onSubmit={handleCreateMenuItem}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="flex items-center gap-1.5 text-base font-bold text-slate-900">
                <Plus className="h-4 w-4 text-red-600" /> Add Menu Item
                {activeStall && (
                  <span className="text-xs font-medium text-slate-500">for {activeStall.name}</span>
                )}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  required
                  placeholder="Item Name (e.g. Chicken Rice)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Category (e.g. Popular, Mains)"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  required
                  type="number"
                  step="0.10"
                  min="0.10"
                  placeholder="Price (SGD)"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Dietary Tags (Halal, Spicy)"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  placeholder="Description (optional)"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Image URL (optional, https://...)"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <button
                disabled={creatingItem}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                {creatingItem ? "Adding..." : "Add Menu Item"}
              </button>
            </form>

            {/* Menu Items Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Item & Description</th>
                      <th className="px-4 py-3 font-semibold">Category & Tags</th>
                      <th className="px-4 py-3 font-semibold">Price (SGD)</th>
                      <th className="px-4 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {menuItems.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-500">
                          No menu items yet. Add your first dish above.
                        </td>
                      </tr>
                    ) : (
                      menuItems.map((item) => {
                        const isEditing = editingItemId === item.id;
                        return (
                          <tr key={item.id}>
                            <td className="px-4 py-3 align-top">
                              {isEditing ? (
                                <div className="space-y-1.5">
                                  <input
                                    value={editName}
                                    onChange={(e) => setEditName(e.target.value)}
                                    placeholder="Item name"
                                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-sm font-bold"
                                  />
                                  <input
                                    value={editDesc}
                                    onChange={(e) => setEditDesc(e.target.value)}
                                    placeholder="Description..."
                                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                                  />
                                  <input
                                    value={editImageUrl}
                                    onChange={(e) => setEditImageUrl(e.target.value)}
                                    placeholder="Image URL (optional)"
                                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                                  />
                                </div>
                              ) : (
                                <>
                                  <p className="font-bold text-slate-900">{item.name}</p>
                                  <p className="text-xs text-slate-500">
                                    {item.description || "—"}
                                  </p>
                                </>
                              )}
                            </td>
                            <td className="px-4 py-3 align-top text-xs text-slate-600">
                              {isEditing ? (
                                <div className="space-y-1.5">
                                  <input
                                    value={editCategory}
                                    onChange={(e) => setEditCategory(e.target.value)}
                                    placeholder="Category"
                                    className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs"
                                  />
                                  <input
                                    value={editTags}
                                    onChange={(e) => setEditTags(e.target.value)}
                                    placeholder="Tags (comma-separated)"
                                    className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs"
                                  />
                                </div>
                              ) : (
                                <>
                                  <p className="font-medium text-slate-700">{item.category}</p>
                                  {item.dietaryTags?.length > 0 && (
                                    <div className="mt-1 flex flex-wrap gap-1">
                                      {item.dietaryTags.map((tag) => (
                                        <span
                                          key={tag}
                                          className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600"
                                        >
                                          {tag}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </>
                              )}
                            </td>
                            <td className="px-4 py-3 align-top font-bold text-slate-900">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step="0.10"
                                  min="0.10"
                                  value={editPrice}
                                  onChange={(e) => setEditPrice(e.target.value)}
                                  className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-sm"
                                />
                              ) : (
                                formatCents(item.priceCents)
                              )}
                            </td>
                            <td className="px-4 py-3 align-top text-right">
                              <div className="inline-flex flex-wrap items-center justify-end gap-2">
                                {isEditing ? (
                                  <>
                                    <button
                                      onClick={() => saveMenuEdit(item)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                                    >
                                      <Save className="h-3.5 w-3.5" /> Save
                                    </button>
                                    <button
                                      onClick={() => setEditingItemId(null)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-600"
                                    >
                                      <X className="h-3.5 w-3.5" /> Cancel
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      onClick={() => startEditItem(item)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                    >
                                      <Pencil className="h-3 w-3" /> Edit
                                    </button>
                                    <button
                                      onClick={() => toggleSoldOut(item)}
                                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                                        item.isAvailable
                                          ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                          : "bg-red-50 text-red-700 hover:bg-red-100"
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
                                    <button
                                      onClick={() => handleDeleteMenuItem(item)}
                                      title="Delete item"
                                      className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : tab === "completed" ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {completedOrders.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                No completed orders yet.
              </div>
            ) : (
              completedOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-900">#{order.orderNumber}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {new Date(order.createdAt).toLocaleString()} · {formatCents(order.totalCents)}
                  </p>
                  <ul className="mt-2 space-y-0.5 text-xs text-slate-700">
                    {order.items.map((i) => (
                      <li key={i.id}>
                        {i.quantity}× {i.name}
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {!trends ? (
              <div className="h-64 animate-pulse rounded-2xl bg-white" />
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-semibold text-slate-500">Paid Orders</p>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {trends.summary.totalOrders}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-semibold text-slate-500">Gross Sales</p>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {formatCents(trends.summary.totalRevenueCents)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-semibold text-slate-500">Avg Order Value</p>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {formatCents(trends.summary.averageOrderValueCents)}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="text-base font-bold text-slate-900">Popular Hours (SGT)</h3>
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
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
