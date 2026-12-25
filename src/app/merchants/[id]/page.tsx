"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  MapPin,
  Plus,
  Search,
  ShoppingBag,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { formatCents } from "@/lib/format";

interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  imageUrl: string | null;
  category: string;
  dietaryTags: string[];
  isAvailable: boolean;
}

interface MerchantDetail {
  id: string;
  name: string;
  description: string | null;
  cuisine: string | null;
  imageUrl: string | null;
  opensAt: string;
  closesAt: string;
  takeawayFeeCents: number;
  isOpen: boolean;
  estimatedWaitMinutes: number;
  outlet: {
    id: string;
    name: string;
    address: string | null;
    timezone: string;
  };
  menuItems: MenuItem[];
}

export default function MerchantMenuPage() {
  const params = useParams<{ id: string }>();
  const { cart, addToCart, setDiningOption, setPickupTime, setCartDrawerOpen, totalItems, totalCents } =
    useApp();

  const [merchant, setMerchant] = useState<MerchantDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedDietary, setSelectedDietary] = useState<string | null>(null);

  // Add-to-cart customization modal
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [qty, setQty] = useState(1);
  const [remarks, setRemarks] = useState("");
  const [switchConflict, setSwitchConflict] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/merchants/${params.id}`);
        if (res.ok) {
          const data = await res.json();
          setMerchant(data.merchant);
        }
      } finally {
        setLoading(false);
      }
    }
    if (params.id) load();
  }, [params.id]);

  const categories = useMemo(() => {
    if (!merchant) return ["All"];
    const unique = Array.from(new Set(merchant.menuItems.map((i) => i.category)));
    return ["All", ...unique];
  }, [merchant]);

  const dietaryOptions = useMemo(() => {
    if (!merchant) return [];
    const set = new Set<string>();
    merchant.menuItems.forEach((i) => i.dietaryTags.forEach((t) => set.add(t)));
    return Array.from(set);
  }, [merchant]);

  const filteredItems = useMemo(() => {
    if (!merchant) return [];
    return merchant.menuItems.filter((item) => {
      if (selectedCategory !== "All" && item.category !== selectedCategory) return false;
      if (selectedDietary && !item.dietaryTags.includes(selectedDietary)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !item.name.toLowerCase().includes(q) &&
          !(item.description?.toLowerCase().includes(q) ?? false)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [merchant, selectedCategory, selectedDietary, search]);

  function openItemModal(item: MenuItem) {
    if (!merchant?.isOpen) return;
    setActiveItem(item);
    setQty(1);
    setRemarks("");
    setSwitchConflict(false);
  }

  function handleConfirmAdd(forceReplace = false) {
    if (!merchant || !activeItem) return;
    const added = addToCart(
      {
        merchantId: merchant.id,
        merchantName: merchant.name,
        outletName: merchant.outlet.name,
        takeawayFeeCents: merchant.takeawayFeeCents,
      },
      {
        menuItemId: activeItem.id,
        name: activeItem.name,
        priceCents: activeItem.priceCents,
        imageUrl: activeItem.imageUrl,
        quantity: qty,
        remarks: remarks.trim() || undefined,
      },
      forceReplace
    );

    if (!added) {
      setSwitchConflict(true);
      return;
    }

    setActiveItem(null);
    setSwitchConflict(false);
  }

  // Generate 15-min pickup slots for today
  const pickupSlots = useMemo(() => {
    const slots: { label: string; iso: string }[] = [];
    const now = new Date();
    const start = new Date(now.getTime() + 15 * 60 * 1000);
    start.setMinutes(Math.ceil(start.getMinutes() / 15) * 15, 0, 0);
    for (let i = 0; i < 12; i++) {
      const slotDate = new Date(start.getTime() + i * 15 * 60 * 1000);
      slots.push({
        label: slotDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        iso: slotDate.toISOString(),
      });
    }
    return slots;
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-48 animate-pulse rounded-3xl bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      </div>
    );
  }

  if (!merchant) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
        <h2 className="text-lg font-bold text-slate-900">Merchant not found</h2>
        <Link href="/" className="mt-4 inline-block text-sm font-semibold text-red-600 hover:underline">
          Back to all locations
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-24">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        All Locations
      </Link>

      {/* Merchant Banner */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        <div className="relative h-44 w-full bg-slate-900 sm:h-52">
          {merchant.imageUrl && (
            <img
              src={merchant.imageUrl}
              alt={merchant.name}
              className={`h-full w-full object-cover ${
                merchant.isOpen ? "opacity-75" : "opacity-45 grayscale"
              }`}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/30 to-transparent" />
          <div className="absolute right-6 bottom-5 left-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div className="text-white">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    merchant.isOpen ? "bg-emerald-500 text-white" : "bg-slate-700 text-slate-100"
                  }`}
                >
                  {merchant.isOpen ? "Open Now" : `Closed · Opens ${merchant.opensAt}`}
                </span>
                {merchant.cuisine && (
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium backdrop-blur-xs">
                    {merchant.cuisine}
                  </span>
                )}
              </div>
              <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">{merchant.name}</h1>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-200 sm:text-sm">
                <MapPin className="h-3.5 w-3.5" />
                {merchant.outlet.name} · {merchant.opensAt} – {merchant.closesAt}
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 self-start rounded-xl bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-900 sm:self-auto">
              <Clock className={`h-3.5 w-3.5 ${merchant.isOpen ? "text-red-600" : "text-slate-500"}`} />
              {merchant.isOpen
                ? `Est. wait: ~${merchant.estimatedWaitMinutes} mins`
                : `Closed (${merchant.opensAt} – ${merchant.closesAt})`}
            </div>
          </div>
        </div>

        {!merchant.isOpen && (
          <div className="flex items-center gap-2.5 border-t border-slate-200 bg-slate-100 px-5 py-3 text-xs font-medium text-slate-700">
            <Clock className="h-4 w-4 shrink-0 text-slate-500" />
            <span>
              <strong>This store is currently outside operating hours</strong> ({merchant.opensAt} –{" "}
              {merchant.closesAt}). You can browse the menu, but ordering is disabled until it opens.
            </span>
          </div>
        )}

        {/* Dining Option & Pickup Time Bar */}
        <div className="flex flex-col justify-between gap-4 border-t border-slate-100 bg-slate-50/80 p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Dining Option:
            </span>
            <div className="inline-flex rounded-xl bg-white p-1 ring-1 ring-slate-200">
              {(["DINE_IN", "TAKEAWAY"] as const).map((opt) => (
                <button
                  key={opt}
                  onClick={() => {
                    setDiningOption(opt);
                    if (opt === "TAKEAWAY" && !cart.pickupTime && pickupSlots[0]) {
                      setPickupTime(pickupSlots[0].iso);
                    }
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    cart.diningOption === opt
                      ? "bg-red-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt === "DINE_IN"
                    ? "Dine-In"
                    : `Takeaway${merchant.takeawayFeeCents > 0 ? ` (+${formatCents(merchant.takeawayFeeCents)})` : ""}`}
                </button>
              ))}
            </div>
          </div>

          {cart.diningOption === "TAKEAWAY" && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-600">Pickup Time:</label>
              <select
                value={cart.pickupTime || pickupSlots[0]?.iso || ""}
                onChange={(e) => setPickupTime(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-red-500 focus:outline-none"
              >
                {pickupSlots.map((s) => (
                  <option key={s.iso} value={s.iso}>
                    Today, {s.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Menu Search, Category Tabs & Dietary Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategory === cat
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dietaryOptions.map((tag) => (
            <button
              key={tag}
              onClick={() => setSelectedDietary(selectedDietary === tag ? null : tag)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                selectedDietary === tag
                  ? "bg-emerald-600 text-white"
                  : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              }`}
            >
              {tag}
            </button>
          ))}

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search menu..."
              className="rounded-xl border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs focus:border-red-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Menu Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            className={`flex gap-3.5 rounded-2xl border border-slate-200 bg-white p-3.5 transition-shadow ${
              !merchant.isOpen || !item.isAvailable
                ? "opacity-60 grayscale-[40%]"
                : "hover:shadow-md"
            }`}
          >
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100">
              {item.imageUrl ? (
                <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-slate-300">
                  <UtensilsCrossed className="h-6 w-6" />
                </div>
              )}
            </div>

            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-start justify-between gap-1">
                <h3 className="text-sm font-bold text-slate-900">{item.name}</h3>
              </div>
              {item.description && (
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{item.description}</p>
              )}

              {item.dietaryTags.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {item.dietaryTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-auto flex items-center justify-between pt-2">
                <span className="text-sm font-extrabold text-slate-900">
                  {formatCents(item.priceCents)}
                </span>
                {!merchant.isOpen ? (
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                    Closed
                  </span>
                ) : item.isAvailable ? (
                  <button
                    onClick={() => openItemModal(item)}
                    className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                ) : (
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                    Sold Out
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Floating Bottom Cart Bar */}
      {totalItems > 0 && (
        <div className="fixed right-4 bottom-5 left-4 z-30 mx-auto max-w-md sm:left-auto sm:right-24">
          <button
            onClick={() => setCartDrawerOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-red-600 px-5 py-3.5 text-sm font-bold text-white shadow-xl transition-transform hover:scale-[1.01] hover:bg-red-700"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" />
              {totalItems} item{totalItems === 1 ? "" : "s"} in cart
            </span>
            <span>View Cart · {formatCents(totalCents)}</span>
          </button>
        </div>
      )}

      {/* Customize & Add Modal */}
      {activeItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">{activeItem.name}</h3>
              <button
                onClick={() => setActiveItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {activeItem.description && (
                <p className="text-sm text-slate-600">{activeItem.description}</p>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Special Remarks (optional)
                </label>
                <input
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. less ice, less sweet, no chili..."
                  maxLength={150}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-700">Quantity</span>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setQty(Math.max(1, qty - 1))}
                    className="h-8 w-8 rounded-lg border border-slate-200 font-bold text-slate-700 hover:bg-slate-100"
                  >
                    -
                  </button>
                  <span className="w-6 text-center font-bold text-slate-900">{qty}</span>
                  <button
                    onClick={() => setQty(Math.min(20, qty + 1))}
                    className="h-8 w-8 rounded-lg border border-slate-200 font-bold text-slate-700 hover:bg-slate-100"
                  >
                    +
                  </button>
                </div>
              </div>

              {switchConflict && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <p className="font-bold">Start a new cart?</p>
                  <p className="mt-0.5">
                    Your cart currently has items from <strong>{cart.merchantName}</strong>. Orders
                    are placed one merchant at a time.
                  </p>
                  <button
                    onClick={() => handleConfirmAdd(true)}
                    className="mt-2.5 w-full rounded-lg bg-amber-600 py-2 font-semibold text-white hover:bg-amber-700"
                  >
                    Replace cart with {merchant.name}
                  </button>
                </div>
              )}

              {!switchConflict && (
                <button
                  onClick={() => handleConfirmAdd(false)}
                  className="w-full rounded-xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-700"
                >
                  Add to Cart · {formatCents(activeItem.priceCents * qty)}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
