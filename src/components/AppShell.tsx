"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Navbar } from "./Navbar";
import { CartDrawer } from "./CartDrawer";
import { AuthModal } from "./AuthModal";
import { ChatbotWidget } from "./ChatbotWidget";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isStaffPortal = pathname.startsWith("/kitchen") || pathname.startsWith("/admin");

  if (isStaffPortal) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>
      <footer className="border-t border-slate-200 bg-white py-6 text-xs text-slate-500 print:hidden">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <p>
            Stall names, menus, and prices are for demonstration purposes and are not affiliated
            with the listed businesses.
          </p>
          <div className="flex shrink-0 items-center gap-4 font-medium">
            <Link href="/privacy" className="hover:text-slate-900">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-slate-900">
              Terms
            </Link>
            <Link href="/kitchen/login" className="hover:text-slate-900">
              Staff Portal
            </Link>
          </div>
        </div>
      </footer>
      <CartDrawer />
      <AuthModal />
      <ChatbotWidget />
    </div>
  );
}
