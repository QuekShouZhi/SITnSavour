"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  MapPin,
  Navigation,
  Clock,
  Search,
  Store,
  Utensils,
  ChevronRight,
  Sparkles,
} from "lucide-react";

interface MerchantSummary {
  id: string;
  name: string;
  description: string | null;
  cuisine: string | null;
  imageUrl: string | null;
  opensAt: string;
  closesAt: string;
  takeawayFeeCents: number;
  isOpen: boolean;
  availableItemCount: number;
  estimatedWaitMinutes: number;
}

interface OutletWithMerchants {
  id: string;
  name: string;
  type: "FOOD_COURT" | "STANDALONE";
  address: string | null;
  timezone: string;
  imageUrl: string | null;
  distanceKm: number | null;
  merchants: MerchantSummary[];
}

export default function HomePage() {
  const [outlets, setOutlets] = useState<OutletWithMerchants[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "FOOD_COURT" | "STANDALONE">("ALL");
  const [locating, setLocating] = useState(false);
  const [sortedByGps, setSortedByGps] = useState(false);

  const loadOutlets = useCallback(async (lat?: number, lng?: number) => {
    setLoading(true);
    try {
      const qs = lat !== undefined && lng !== undefined ? `?lat=${lat}&lng=${lng}` : "";
      const res = await fetch(`/api/outlets${qs}`);
      const data = await res.json();
      setOutlets(data.outlets || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOutlets();
  }, [loadOutlets]);

  function handleFindNearest() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSortedByGps(true);
        setLocating(false);
        loadOutlets(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        // Fallback to SIT Punggol coordinates if user denies GPS
        setSortedByGps(true);
        setLocating(false);
        loadOutlets(1.4126, 103.9095);
      },
      { timeout: 6000 }
    );
  }

  const filteredOutlets = outlets
    .filter((o) => typeFilter === "ALL" || o.type === typeFilter)
    .map((o) => {
      if (!search.trim()) return o;
      const q = search.toLowerCase();
      const outletMatches =
        o.name.toLowerCase().includes(q) || (o.address?.toLowerCase().includes(q) ?? false);
      const matchingMerchants = o.merchants.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (m.cuisine?.toLowerCase().includes(q) ?? false) ||
          (m.description?.toLowerCase().includes(q) ?? false)
      );
      if (outletMatches) return o;
      if (matchingMerchants.length > 0) return { ...o, merchants: matchingMerchants };
      return null;
    })
    .filter((x): x is OutletWithMerchants => x !== null);

  return (
    <div className="space-y-8 pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-red-950 p-6 text-white shadow-xl sm:p-10">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-amber-300 backdrop-blur-xs">
            <Sparkles className="h-3.5 w-3.5" />
            Next-Gen Campus & Food Court Ordering
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Skip the queue. Order across multiple locations in seconds.
          </h1>
          <p className="mt-3 text-sm text-slate-300 sm:text-base">
            Browse food court stalls and standalone outlets, customize dine-in or takeaway pickup
            times, pay seamlessly with Stripe or NETS QR, or let SavourBot order for you.
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search outlets, stalls, or cuisines (e.g. Koufu, Japanese, McDonald's)..."
                className="w-full rounded-xl bg-white py-3 pr-4 pl-10 text-sm text-slate-900 placeholder-slate-400 shadow-sm focus:ring-2 focus:ring-red-500 focus:outline-none"
              />
            </div>
            <button
              onClick={handleFindNearest}
              disabled={locating}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-500 disabled:opacity-60"
            >
              <Navigation className="h-4 w-4" />
              {locating ? "Locating..." : sortedByGps ? "Sorted by Nearest" : "Find Nearest"}
            </button>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(
            [
              { key: "ALL", label: "All Locations" },
              { key: "FOOD_COURT", label: "Food Courts" },
              { key: "STANDALONE", label: "Standalone Outlets" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setTypeFilter(tab.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                typeFilter === tab.key
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="text-xs font-medium text-slate-500">
          Showing {filteredOutlets.length} location{filteredOutlets.length === 1 ? "" : "s"}
        </p>
      </div>

      {/* Outlets & Merchants List */}
      {loading ? (
        <div className="grid gap-6 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : filteredOutlets.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <Store className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">No matching locations</h3>
          <p className="mt-1 text-sm text-slate-500">Try clearing your search or filter.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredOutlets.map((outlet) => (
            <section
              key={outlet.id}
              className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs"
            >
              <div className="flex flex-col justify-between gap-4 border-b border-slate-100 bg-slate-50/70 p-5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-600">
                    {outlet.type === "FOOD_COURT" ? (
                      <Utensils className="h-5 w-5" />
                    ) : (
                      <Store className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900">{outlet.name}</h2>
                      <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        {outlet.type === "FOOD_COURT"
                          ? `Food Court · ${outlet.merchants.length} Stalls`
                          : "Standalone"}
                      </span>
                      {outlet.distanceKm !== null && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          {outlet.distanceKm} km away
                        </span>
                      )}
                    </div>
                    {outlet.address && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        {outlet.address}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
                {outlet.merchants.map((merchant) => (
                  <Link
                    key={merchant.id}
                    href={`/merchants/${merchant.id}`}
                    className={`group flex flex-col overflow-hidden rounded-2xl border transition-all ${
                      merchant.isOpen
                        ? "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-red-300 hover:shadow-md"
                        : "border-slate-200/80 bg-slate-50 opacity-65 hover:opacity-85"
                    }`}
                  >
                    <div className="relative h-40 w-full overflow-hidden bg-slate-100">
                      {merchant.imageUrl ? (
                        <img
                          src={merchant.imageUrl}
                          alt={merchant.name}
                          className={`h-full w-full object-cover transition-transform duration-300 ${
                            merchant.isOpen
                              ? "group-hover:scale-105"
                              : "grayscale contrast-90"
                          }`}
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-slate-300">
                          <Utensils className="h-10 w-10" />
                        </div>
                      )}
                      {!merchant.isOpen && (
                        <div className="absolute inset-0 bg-slate-900/25" />
                      )}
                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-xs ${
                            merchant.isOpen
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-900/90 text-slate-100"
                          }`}
                        >
                          {merchant.isOpen ? "Open Now" : `Closed · Opens ${merchant.opensAt}`}
                        </span>
                      </div>
                      {merchant.isOpen && (
                        <div className="absolute right-3 bottom-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-800 shadow-xs">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3 text-red-600" />~{merchant.estimatedWaitMinutes} min
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3
                          className={`font-bold ${
                            merchant.isOpen
                              ? "text-slate-900 group-hover:text-red-600"
                              : "text-slate-600"
                          }`}
                        >
                          {merchant.name}
                        </h3>
                        <ChevronRight
                          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                            merchant.isOpen
                              ? "group-hover:translate-x-0.5 group-hover:text-red-600"
                              : ""
                          }`}
                        />
                      </div>
                      {merchant.cuisine && (
                        <p
                          className={`text-xs font-medium ${
                            merchant.isOpen ? "text-red-600" : "text-slate-500"
                          }`}
                        >
                          {merchant.cuisine}
                        </p>
                      )}
                      {merchant.description && (
                        <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">
                          {merchant.description}
                        </p>
                      )}
                      <div className="mt-auto flex items-center justify-between pt-3 text-[11px] text-slate-500">
                        <span>
                          {merchant.opensAt} – {merchant.closesAt}
                        </span>
                        <span className="font-medium text-slate-600">
                          {merchant.isOpen
                            ? `${merchant.availableItemCount} menu items`
                            : "Outside operating hours"}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
