# SITnSavour

Multi-location food ordering web app built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Prisma 6 + Neon PostgreSQL**, **Upstash Redis**, **Stripe Checkout**, **NETS QR**, and **SavourBot AI (Vercel AI SDK + Gemini)**.

## Features
- **Customer Storefront (`/`, `/merchants/[id]`, `/checkout`, `/orders`, `/account`)**: Multi-location food courts & standalone outlets, nearest-outlet GPS sort, dietary filters, Dine-In / Takeaway pickup slots, Stripe & NETS QR payments, live order tracking, guest order lookup, and SavourBot AI assistant.
- **Kitchen Display (`/kitchen`, `/kitchen/login`)**: Tablet-first 3-column order board (`New`, `Preparing`, `Ready`) with 6-second auto-refresh, muteable chime, stall-scoped menu price/description/sold-out editing, completed orders, and stall trends.
- **Admin Portal (`/admin`)**: Manage outlets, stalls, menu items, kitchen staff accounts (one-time temp passwords + stall assignments + deactivation), all orders, and platform-wide trends.

## Getting Started
```powershell
pnpm install
cp .env.example .env
cp .env.example .env.local
# Fill in Neon, Stripe, NETS, Upstash, and Gemini env vars

pnpm prisma migrate deploy
pnpm db:seed              # Catalogue only (create-if-missing; never overwrites edits)
pnpm db:create-admin      # Interactive CLI to create your first ADMIN user
pnpm dev
```

## Useful Scripts
- `pnpm dev` / `pnpm build` / `pnpm start` / `pnpm lint`
- `pnpm db:migrate` (`prisma migrate dev`) · `pnpm db:studio`
- `pnpm db:seed` (production-safe catalogue seed)
- `pnpm db:seed:dev` (development-only sample user/orders; blocked in `uat`/`production`)
- `pnpm db:cleanup-demo` (dry-run by default; pass `--confirm` to remove sample user/orders)
- `pnpm db:create-admin` (creates an `ADMIN` user interactively)
