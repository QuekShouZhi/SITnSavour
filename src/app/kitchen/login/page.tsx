"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChefHat, Lock } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { STRICT_EMAIL_REGEX } from "@/lib/validation";

export default function KitchenLoginPage() {
  const router = useRouter();
  const { refreshUser } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!STRICT_EMAIL_REGEX.test(email.trim()) || email.includes("..")) {
      setError("Please enter a valid staff email address.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid email or password");
        return;
      }

      await refreshUser();
      const role = data.user?.role;
      if (role === "ADMIN") {
        router.push("/admin");
      } else if (role === "KITCHEN") {
        router.push("/kitchen");
      } else {
        setError("This portal is for Kitchen and Admin staff only.");
        await fetch("/api/auth/logout", { method: "POST" });
        await refreshUser();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 text-white shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-600 text-white">
            <ChefHat className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold">SITnSavour Staff Portal</h1>
            <p className="text-xs text-slate-400">Kitchen Display & Admin Sign In</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300">Staff Email</label>
            <input
              type="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="kitchen@sitnsavour.sg"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-red-950/80 px-3 py-2 text-xs font-medium text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            {submitting ? "Signing in..." : "Sign In to Staff Portal"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link href="/" className="text-xs font-medium text-slate-400 hover:text-white">
            ← Return to Customer Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
