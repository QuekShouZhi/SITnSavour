"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBag, UtensilsCrossed, Receipt, User, LogOut } from "lucide-react";
import { useApp } from "./providers/AppProviders";
import { formatCents } from "@/lib/format";

export function Navbar() {
  const pathname = usePathname();
  const { user, logout, setAuthModalOpen, setCartDrawerOpen, totalItems, totalCents } = useApp();

  const navLinks = [
    { href: "/", label: "Locations", icon: UtensilsCrossed },
    { href: "/orders", label: "My Orders", icon: Receipt },
    ...(user ? [{ href: "/account", label: "Account", icon: User }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="text-lg font-bold tracking-tight text-slate-900">
                SIT<span className="text-red-600">n</span>Savour
              </span>
              <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
                Multi-Location Ordering
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navLinks.map(({ href, label, icon: Icon }) => {
              const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-red-50 text-red-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/account"
                className="hidden items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-200 sm:inline-flex"
              >
                <User className="h-3.5 w-3.5 text-slate-500" />
                {user.firstName}
              </Link>
              <button
                onClick={logout}
                title="Sign out"
                className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setAuthModalOpen(true)}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Sign In
            </button>
          )}

          <button
            onClick={() => setCartDrawerOpen(true)}
            className="relative flex items-center gap-2 rounded-xl bg-red-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">
              {totalItems > 0 ? formatCents(totalCents) : "Cart"}
            </span>
            {totalItems > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-xs font-bold text-red-600">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="flex items-center justify-around border-t border-slate-100 px-2 py-1.5 md:hidden">
        {navLinks.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-medium ${
                active ? "text-red-600" : "text-slate-500"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
