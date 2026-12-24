# SITnSavour

Multi-location food-ordering web app with separate Customer, Kitchen, and Admin portals.

## Stack
Next.js 15 (App Router, `src/`) · TypeScript strict · Tailwind v4 · Prisma 6 + Neon Postgres · Upstash Redis (rate limiting) · Stripe Checkout + webhooks · NETS QR (Release 4.1) · Vercel AI SDK (Gemini) · Vercel

## Commands
Package manager is **pnpm** (not npm).
- `pnpm dev` / `pnpm build` / `pnpm start` / `pnpm lint`
- `pnpm db:migrate` (`prisma migrate dev`) · `pnpm db:studio`
- `pnpm db:seed` (catalogue only — create-if-missing, never overwrites existing rows)
- `pnpm db:seed:dev` (dev-only demo data; refuses to run when `APP_ENV` is `uat` or `production`)
- `pnpm db:cleanup-demo` (dry-run by default; requires `--confirm`)
- `pnpm db:create-admin` (interactive CLI for first ADMIN user)

## Layout
- `src/app/`: Customer routes (`/`, `/merchants/[id]`, `/checkout`, `/orders`, `/orders/[orderNumber]`, `/account`, `/privacy`, `/terms`), Kitchen portal (`/kitchen`, `/kitchen/login`), Admin portal (`/admin`), and API routes (`/api/*`).
- `src/lib/prisma.ts`: singleton `PrismaClient`.
- `src/lib/auth.ts`: HttpOnly session auth + `requireUser`, `requireRole`, `requireMerchantAccess`, `canAccessOrder`, `revokeAllUserSessions`.
- `src/lib/payments.ts`: shared idempotent `markOrderPaid` & `markPaymentFailed`.
- `src/lib/env.ts`: `APP_ENV` (`development | uat | production`) zod validation and production guardrails.
- `src/lib/rate-limit.ts`: Upstash Redis sliding-window rate limiting.
- `prisma/schema.prisma`: single source of truth; `prisma/migrations/` holds all migrations.

## Rules
- No separate backend: Server Actions and Route Handlers only.
- Money is stored as integer cents (SGD). Totals are recalculated on the server from DB prices.
- Both **Stripe** (webhook + verified server-side session check) and **NETS QR** (S2S webhook stream + verified server-side query) can mark an order `PAID` via the shared `markOrderPaid` helper after server verification of status, amount, and currency.
- Payment events may only move an order from `PENDING_PAYMENT` or `PAYMENT_FAILED` → `PAID`, never backwards from `PREPARING`, `READY`, or `COMPLETED`.
- Enforce all permissions (`CUSTOMER`, `KITCHEN`, `ADMIN`, stall assignment, guest order access tokens) on the server, never only in the UI.
- One merchant per order. Reject orders when a stall is inactive, closed, or items are sold out.
- Secrets only in `.env` / `.env.local`; never commit them.

## Git
- Branches: `feature/*` → PR into `staging` (squash) → PR `staging` → `main` (merge commit).
- `main` and `staging` are protected; never push to them directly or force-push.
