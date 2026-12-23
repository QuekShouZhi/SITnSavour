import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-slate-900">Terms of Use (Draft)</h1>
        <Link href="/" className="text-xs font-semibold text-red-600 hover:underline">
          Back to Locations
        </Link>
      </div>
      <p className="text-xs text-slate-500">
        Draft terms prepared for UAT review. Please review and customise before public launch.
      </p>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">1. Ordering & Pricing</h2>
        <p>
          All prices are listed in Singapore Dollars (SGD). Order totals are calculated and verified
          on our server at checkout. Orders are placed one stall/merchant at a time and are only
          confirmed once payment is verified by Stripe or NETS.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">2. Takeaway & Collection</h2>
        <p>
          Takeaway orders must select a pickup time within the stall&apos;s operating hours. Please
          present your order collection number at the counter when your status shows Ready.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">3. Non-Affiliation Notice</h2>
        <p>
          Stall names, menus, and prices displayed on SITnSavour are for demonstration purposes and
          are not affiliated with, endorsed by, or sponsored by the listed businesses.
        </p>
      </section>
    </div>
  );
}
