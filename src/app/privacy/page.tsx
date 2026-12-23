import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-slate-900">Privacy Policy (Draft)</h1>
        <Link href="/" className="text-xs font-semibold text-red-600 hover:underline">
          Back to Locations
        </Link>
      </div>
      <p className="text-xs text-slate-500">
        Draft policy prepared for UAT review. Please review and customise before public launch.
      </p>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">1. Information We Collect</h2>
        <p>
          When you place an order or create an account on SITnSavour, we collect your name, email
          address, and/or Singapore mobile number solely to process orders, provide collection
          status updates, and let you look up past receipts.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">2. Payments</h2>
        <p>
          Card and PayNow payments are processed by Stripe, and QR payments are processed by NETS.
          SITnSavour never stores full card numbers or banking credentials — only transaction
          references, payment status, and (for cards) card brand and last 4 digits.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">3. SavourBot Assistant</h2>
        <p>
          Messages sent to SavourBot may be stored in anonymised form (with emails, phone numbers,
          and order numbers masked) to improve menu search and customer support, and are
          automatically purged after 90 days.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">4. Data Access & Deletion</h2>
        <p>
          You can update your profile details on the Account page or contact the site administrator
          to request deletion of your account data.
        </p>
      </section>
    </div>
  );
}
