"use client";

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
    <>
      <Navbar />
      <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>
      <CartDrawer />
      <AuthModal />
      <ChatbotWidget />
    </>
  );
}
