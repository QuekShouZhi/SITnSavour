"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  CreditCard,
  QrCode,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Loader2,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { formatCents } from "@/lib/format";

interface NetsSession {
  mode: "live" | "mock";
  retrievalRef: string;
  qrCodeDataUrl: string;
  expiresInSeconds: number;
  orderNumber: string;
  guestAccessToken?: string | null;
}

export default function CheckoutPage() {
  const router = useRouter();
  const {
    user,
    cart,
    subtotalCents,
    totalCents,
    setDiningOption,
    setPickupTime,
    clearCart,
    showToast,
  } = useApp();

  const [paymentMethod, setPaymentMethod] = useState<"STRIPE" | "NETS_QR">("NETS_QR");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Payment modals state
  const [netsSession, setNetsSession] = useState<NetsSession | null>(null);
  const [netsCountdown, setNetsCountdown] = useState(300);
  const [netsProcessing, setNetsProcessing] = useState(false);
  const [stripeDemoOrderNumber, setStripeDemoOrderNumber] = useState<string | null>(null);
  const [guestAccessToken, setGuestAccessToken] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      if (user.phone && !contactPhone) setContactPhone(user.phone);
      if (user.email && !contactEmail) setContactEmail(user.email);
    }
  }, [user, contactPhone, contactEmail]);

  // Default pickup slot when takeaway is chosen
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

  useEffect(() => {
    if (cart.diningOption === "TAKEAWAY" && !cart.pickupTime && pickupSlots[0]) {
      setPickupTime(pickupSlots[0].iso);
    }
  }, [cart.diningOption, cart.pickupTime, pickupSlots, setPickupTime]);

  // NETS QR countdown timer + auto-query on 5-minute timeout (per NETS Release 4.1 UAT)
  useEffect(() => {
    if (!netsSession) return;
    if (netsCountdown <= 0) {
      if (netsSession.mode === "live" && !netsProcessing) {
        handleConfirmNets("confirm", 1);
      }
      return;
    }
    const timer = setInterval(() => {
      setNetsCountdown((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [netsSession, netsCountdown]);

  // Listen to server-proxied NETS S2S Webhook SSE stream in live/sandbox mode
  useEffect(() => {
    if (!netsSession || netsSession.mode !== "live") return;
    const es = new EventSource(
      `/api/payments/nets/stream?retrievalRef=${encodeURIComponent(netsSession.retrievalRef)}`
    );

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.status === "PAID") {
          es.close();
          clearCart();
          showToast("NETS QR payment confirmed!");
          const tokenQs = netsSession.guestAccessToken
            ? `&token=${encodeURIComponent(netsSession.guestAccessToken)}`
            : "";
          router.push(`/orders/${data.orderNumber}?paid=1${tokenQs}`);
        } else if (data.status === "TIMEOUT") {
          es.close();
          handleConfirmNets("confirm", 1);
        }
      } catch {
        // Ignore malformed messages
      }
    };

    return () => {
      es.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [netsSession]);

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!cart.merchantId || cart.items.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    if (contactPhone && !/^[89]\d{7}$/.test(contactPhone)) {
      setError("Please enter a valid 8-digit SG mobile number starting with 8 or 9.");
      return;
    }

    if (!contactPhone && !contactEmail) {
      setError("Please enter either a mobile number or an email for order notifications.");
      return;
    }

    const effectivePickup =
      cart.diningOption === "TAKEAWAY" ? cart.pickupTime || pickupSlots[0]?.iso || null : null;

    setSubmitting(true);
    try {
      // 1. Create server-validated PENDING_PAYMENT order
      const orderRes = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchantId: cart.merchantId,
          type: cart.diningOption,
          pickupTime: effectivePickup,
          contactPhone: contactPhone || "",
          contactEmail: contactEmail || "",
          items: cart.items.map((i) => ({
            menuItemId: i.menuItemId,
            quantity: i.quantity,
            remarks: i.remarks,
          })),
        }),
      });
      const orderJson = await orderRes.json();
      if (!orderRes.ok) {
        setError(orderJson.error || "Unable to create order");
        return;
      }

      const orderNumber: string = orderJson.order.orderNumber;
      const orderGuestToken: string | null = orderJson.order.guestAccessToken ?? null;
      setGuestAccessToken(orderGuestToken);

      // 2. Initiate chosen payment provider
      if (paymentMethod === "STRIPE") {
        const stripeRes = await fetch("/api/checkout/stripe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderNumber }),
        });
        const stripeJson = await stripeRes.json();
        if (!stripeRes.ok) {
          setError(stripeJson.error || "Unable to start Stripe checkout");
          return;
        }

        if (stripeJson.checkoutUrl) {
          clearCart();
          window.location.href = stripeJson.checkoutUrl;
          return;
        }

        if (stripeJson.requiresDemoConfirm) {
          setStripeDemoOrderNumber(orderNumber);
          return;
        }
      } else {
        const netsRes = await fetch("/api/payments/nets/request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderNumber }),
        });
        const netsJson = await netsRes.json();
        if (!netsRes.ok) {
          setError(netsJson.error || "Unable to generate NETS QR code");
          return;
        }
        setNetsCountdown(netsJson.expiresInSeconds || 300);
        setNetsSession({
          mode: netsJson.mode,
          retrievalRef: netsJson.retrievalRef,
          qrCodeDataUrl: netsJson.qrCodeDataUrl,
          expiresInSeconds: netsJson.expiresInSeconds,
          orderNumber,
          guestAccessToken: orderGuestToken,
        });
      }
    } catch {
      setError("Network error while creating checkout.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmNets(
    action: "confirm" | "fail",
    frontendTimeoutStatus: 0 | 1 = 0
  ) {
    if (!netsSession) return;
    setNetsProcessing(true);
    try {
      const res = await fetch("/api/payments/nets/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          retrievalRef: netsSession.retrievalRef,
          action,
          frontendTimeoutStatus,
        }),
      });
      const data = await res.json();
      if (data.paid) {
        clearCart();
        showToast("NETS QR payment confirmed!");
        const tokenQs = netsSession.guestAccessToken
          ? `&token=${encodeURIComponent(netsSession.guestAccessToken)}`
          : "";
        router.push(`/orders/${data.orderNumber}?paid=1${tokenQs}`);
      } else {
        setNetsSession(null);
        setError("NETS QR payment failed or was cancelled. You can try again.");
      }
    } catch {
      setError("Could not verify NETS payment.");
    } finally {
      setNetsProcessing(false);
    }
  }

  async function handleSimulateStripeSuccess() {
    if (!stripeDemoOrderNumber) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout/stripe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: stripeDemoOrderNumber,
          simulateSuccess: true,
        }),
      });
      const data = await res.json();
      if (data.paid) {
        clearCart();
        showToast("Stripe test payment succeeded!");
        const tokenQs = guestAccessToken
          ? `&token=${encodeURIComponent(guestAccessToken)}`
          : "";
        router.push(`/orders/${stripeDemoOrderNumber}?paid=1${tokenQs}`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (cart.items.length === 0 && !netsSession && !stripeDemoOrderNumber) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-10 text-center">
        <h1 className="text-xl font-bold text-slate-900">Your cart is empty</h1>
        <p className="mt-2 text-sm text-slate-500">
          Add some dishes from any outlet before checking out.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
        >
          Browse Locations
        </Link>
      </div>
    );
  }

  const mins = Math.floor(netsCountdown / 60);
  const secs = String(netsCountdown % 60).padStart(2, "0");

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <Link
        href={cart.merchantId ? `/merchants/${cart.merchantId}` : "/"}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Menu
      </Link>

      <h1 className="text-2xl font-extrabold text-slate-900">Checkout</h1>

      <form onSubmit={handlePlaceOrder} className="grid gap-6 lg:grid-cols-5">
        {/* Left: Details & Payment Method */}
        <div className="space-y-6 lg:col-span-3">
          {/* Dining Option */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-bold text-slate-900">1. Dining Option</h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {(["DINE_IN", "TAKEAWAY"] as const).map((opt) => (
                <button
                  type="button"
                  key={opt}
                  onClick={() => setDiningOption(opt)}
                  className={`rounded-xl border p-3.5 text-left transition-all ${
                    cart.diningOption === opt
                      ? "border-red-600 bg-red-50/70 ring-1 ring-red-600"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <p className="text-sm font-bold text-slate-900">
                    {opt === "DINE_IN" ? "Dine-In" : "Takeaway"}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {opt === "DINE_IN"
                      ? "Collect at counter when ready"
                      : cart.takeawayFeeCents > 0
                      ? `Packaging +${formatCents(cart.takeawayFeeCents)}`
                      : "No extra packaging fee"}
                  </p>
                </button>
              ))}
            </div>

            {cart.diningOption === "TAKEAWAY" && (
              <div className="mt-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Preferred Pickup Time
                </label>
                <select
                  value={cart.pickupTime || pickupSlots[0]?.iso || ""}
                  onChange={(e) => setPickupTime(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium focus:border-red-500 focus:outline-none"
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

          {/* Contact Details */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-bold text-slate-900">2. Contact Details</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Used for collection updates and guest order history lookup.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  SG Mobile Number
                </label>
                <input
                  type="tel"
                  maxLength={8}
                  placeholder="91234567"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, ""))}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Email Address</label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-red-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-bold text-slate-900">3. Payment Method</h2>
            <div className="mt-3 space-y-3">
              <button
                type="button"
                onClick={() => setPaymentMethod("NETS_QR")}
                className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition-all ${
                  paymentMethod === "NETS_QR"
                    ? "border-red-600 bg-red-50/70 ring-1 ring-red-600"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-900 text-white">
                    <QrCode className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">NETS QR</p>
                    <p className="text-xs text-slate-500">
                      Scan with NetsPay, DBS PayLah!, OCBC or UOB TMRW
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-800">
                  Instant QR
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("STRIPE")}
                className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition-all ${
                  paymentMethod === "STRIPE"
                    ? "border-red-600 bg-red-50/70 ring-1 ring-red-600"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Stripe Checkout</p>
                    <p className="text-xs text-slate-500">
                      Credit / Debit Card (Visa, Mastercard) & PayNow
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                  Card / PayNow
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-2">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Order Summary</h2>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              {cart.merchantName} · {cart.outletName}
            </p>

            <div className="mt-4 divide-y divide-slate-100">
              {cart.items.map((item) => (
                <div
                  key={`${item.menuItemId}-${item.remarks || ""}`}
                  className="flex justify-between py-2.5 text-sm"
                >
                  <div className="pr-3">
                    <p className="font-medium text-slate-900">
                      {item.quantity}x {item.name}
                    </p>
                    {item.remarks && (
                      <p className="text-xs italic text-slate-500">{item.remarks}</p>
                    )}
                  </div>
                  <span className="font-semibold text-slate-900">
                    {formatCents(item.priceCents * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-slate-200 pt-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCents(subtotalCents)}</span>
              </div>
              {cart.diningOption === "TAKEAWAY" && cart.takeawayFeeCents > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Takeaway Fee</span>
                  <span>{formatCents(cart.takeawayFeeCents)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 text-base font-extrabold text-slate-900">
                <span>Total (SGD)</span>
                <span>{formatCents(totalCents)}</span>
              </div>
            </div>

            {error && (
              <div className="mt-4 rounded-xl bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  Pay {formatCents(totalCents)} via{" "}
                  {paymentMethod === "NETS_QR" ? "NETS QR" : "Stripe"}
                </>
              )}
            </button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Totals verified server-side in SGD
            </p>
          </div>
        </div>
      </form>

      {/* NETS QR Payment Modal */}
      {netsSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
              <QrCode className="h-3.5 w-3.5" />
              NETS QR Payment · #{netsSession.orderNumber}
            </div>

            <h2 className="mt-3 text-xl font-extrabold text-slate-900">Scan to Pay</h2>
            <p className="mt-1 text-xs text-slate-500">
              Scan with your NetsPay or banking app to pay{" "}
              <strong className="text-slate-900">{formatCents(totalCents)}</strong>.
            </p>

            <div className="mx-auto mt-5 flex h-60 w-60 items-center justify-center rounded-2xl border-2 border-slate-200 bg-white p-3 shadow-inner">
              <img
                src={netsSession.qrCodeDataUrl}
                alt="NETS QR Code"
                className="h-full w-full object-contain"
              />
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1.5 text-sm font-bold text-slate-800">
              <Clock className="h-4 w-4 text-red-600" />
              Expires in {mins}:{secs}
            </div>

            <p className="mt-2 font-mono text-[11px] text-slate-400">
              Ref: {netsSession.retrievalRef}
            </p>

            {netsSession.mode === "mock" && (
              <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-left">
                <p className="text-xs font-bold text-amber-900">Sandbox Simulator Mode</p>
                <p className="mt-0.5 text-[11px] text-amber-800">
                  Use the buttons below to simulate a NetsPay scan callback end-to-end.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    disabled={netsProcessing}
                    onClick={() => handleConfirmNets("confirm")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Simulate Paid
                  </button>
                  <button
                    disabled={netsProcessing}
                    onClick={() => handleConfirmNets("fail")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-300 disabled:opacity-60"
                  >
                    <XCircle className="h-4 w-4" />
                    Simulate Fail
                  </button>
                </div>
              </div>
            )}

            {netsSession.mode === "live" && (
              <button
                disabled={netsProcessing}
                onClick={() => handleConfirmNets("confirm")}
                className="mt-5 w-full rounded-xl bg-blue-700 py-3 text-sm font-bold text-white hover:bg-blue-800"
              >
                I Have Completed Payment
              </button>
            )}

            <button
              onClick={() => setNetsSession(null)}
              className="mt-3 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel & choose another payment method
            </button>
          </div>
        </div>
      )}

      {/* Stripe Local Demo Modal (when STRIPE_SECRET_KEY is not set) */}
      {stripeDemoOrderNumber && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
              <CreditCard className="h-6 w-6" />
            </div>
            <h2 className="mt-3 text-xl font-extrabold text-slate-900">Stripe Test Mode</h2>
            <p className="mt-1 text-xs text-slate-500">
              Add your <code className="rounded bg-slate-100 px-1">STRIPE_SECRET_KEY</code> to{" "}
              <code className="rounded bg-slate-100 px-1">.env.local</code> for hosted Stripe
              Checkout, or simulate a successful Visa •••• 4242 webhook below.
            </p>
            <button
              disabled={submitting}
              onClick={handleSimulateStripeSuccess}
              className="mt-5 w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? "Completing..." : `Simulate Stripe Payment (${formatCents(totalCents)})`}
            </button>
            <button
              onClick={() => setStripeDemoOrderNumber(null)}
              className="mt-3 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
