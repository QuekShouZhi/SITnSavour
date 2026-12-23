import type { Metadata } from "next";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";
import { Navbar } from "@/components/Navbar";
import { CartDrawer } from "@/components/CartDrawer";
import { AuthModal } from "@/components/AuthModal";
import { ChatbotWidget } from "@/components/ChatbotWidget";

export const metadata: Metadata = {
  title: "SITnSavour — Multi-Location Food Ordering",
  description:
    "Order ahead across campus food courts and standalone outlets with Stripe, NETS QR, and SavourBot AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
        <AppProviders>
          <Navbar />
          <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
          <CartDrawer />
          <AuthModal />
          <ChatbotWidget />
        </AppProviders>
      </body>
    </html>
  );
}
