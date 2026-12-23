# SITnSavour

Global food-ordering web app (may later become a food directory).

## Stack
Next.js 15 (App Router, src/) · TypeScript strict · Tailwind v4 · Prisma 6 + Neon Postgres · Upstash Redis (cart, rate limiting) · Stripe Checkout + webhooks · Vercel

## Commands
Package manager is **pnpm** (not npm).
- `pnpm dev` / `pnpm build` / `pnpm start` / `pnpm lint`
- `pnpm db:migrate` (prisma migrate dev) · `pnpm db:studio` · `pnpm db:seed` (runs `tsx prisma/seed.ts`)
- `postinstall` runs `prisma generate`. No test runner is configured yet.

## Layout
- `src/app/`: App Router (only the create-next-app starter `layout.tsx`, `page.tsx`, `globals.css` so far).
- `src/lib/prisma.ts`: singleton `PrismaClient` (cached on `globalThis` in dev). Import `prisma` from here.
- `prisma/schema.prisma`: single source of truth for the data model. `prisma/migrations/` holds migrations (`20261106172207_init`, currently untracked in git, so commit it).
- Path alias: `@/*` → `src/*`.
- Not yet built: Stripe, Upstash Redis, auth, API routes/Server Actions, seed script (`prisma/seed.ts` is referenced in package.json but does not exist). The `stripe` and Upstash packages are not installed yet.

## Environment
Copy `.env.example` to `.env.local` (Next.js) and `.env` (Prisma CLI). Vars: `DATABASE_URL` (Neon pooled), `DIRECT_URL` (Neon direct, for migrations), `UPSTASH_REDIS_REST_URL/TOKEN`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_APP_URL`.

## Data model (prisma/schema.prisma)
Outlet 1─* Merchant 1─* MenuItem; Merchant 1─* Order 1─* OrderItem; Order 1─* Payment 1─* PaymentEvent; User 0..1─* Order (guest checkout allowed via `Order.contactEmail/contactPhone`).
- Outlet has `OutletType` (FOOD_COURT with many merchants, STANDALONE with one) and an IANA `timezone`. Merchant `opensAt`/`closesAt` are "HH:mm" strings in the outlet's timezone.
- Enums: `OrderType` (DINE_IN, TAKEAWAY), `OrderStatus` (PENDING_PAYMENT → PAID → PREPARING → READY → COMPLETED; also CANCELLED, PAYMENT_FAILED), `PaymentStatus` (PENDING, SUCCEEDED, FAILED, CANCELLED).
- OrderItem stores name/unit price snapshots so menu edits never rewrite history. `menuItemId` is SetNull on delete; Order→Merchant and Payment→Order are Restrict.
- `Order.pickupTime` is required for TAKEAWAY, enforced in app logic, not the DB.
- Payment holds `stripeCheckoutSessionId` / `stripePaymentIntentId` (unique). PaymentEvent has unique `stripeEventId` for webhook idempotency.

## Rules
- No separate backend: Server Actions and API Routes only.
- Money is stored as integer cents. Totals are recalculated on the server from DB prices.
- Only the Stripe webhook can mark an order PAID.
- One merchant per order.
- Secrets only in .env / .env.local; never commit them.

## Git
- Branches: feature/* → PR into staging (squash) → PR staging → main (merge commit).
- main and staging are protected; never push to them directly or force-push.
- Commit messages: imperative summary. A `Co-Authored-By: Claude` trailer is fine.

## Notes
Design notes live in Obsidian: G:\My Drive\Obsidian Vault\SITnSavour\ (one .md per topic, link with [[...]]).
Never edit the .obsidian folder

## Current task: schema (on feature/schema)
- Tables mapped to snake_case plurals with @@map.
- Models: User, Outlet, Merchant, MenuItem, Order, OrderItem, Payment, PaymentEvent.
- Outlet: drop slug, city, country; keep address, lat/lng, timezone.
- Merchant: drop slug, currency, ownerId. App uses one currency (SGD) from config; currency is still stored on Order and Payment.
- User: firstName, lastName, email, phone (drop name). No Role enum or owners yet.
- Move Stripe fields from Order to Payment (one order → many payment attempts; card brand and last4, never the full card number).
- PaymentEvent: unique Stripe event id (webhook idempotency) and the raw payload as JSON.
- Open: confirm SGD; confirm MenuItem keeps description, imageUrl, category, isAvailable.