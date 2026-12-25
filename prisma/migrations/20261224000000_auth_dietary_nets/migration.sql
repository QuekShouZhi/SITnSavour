-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('STRIPE', 'NETS_QR');

-- AlterTable
ALTER TABLE "users" ADD COLUMN "passwordHash" TEXT;

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "menu_items" ADD COLUMN "dietaryTags" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "payments" ADD COLUMN "method" "PaymentMethod" NOT NULL DEFAULT 'STRIPE',
ADD COLUMN "netsRetrievalRef" TEXT;

-- AlterTable
DROP INDEX "payment_events_stripeEventId_key";
ALTER TABLE "payment_events" RENAME COLUMN "stripeEventId" TO "externalEventId";
ALTER TABLE "payment_events" ADD COLUMN "provider" "PaymentMethod" NOT NULL DEFAULT 'STRIPE';

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_key" ON "sessions"("token");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "payments_netsRetrievalRef_key" ON "payments"("netsRetrievalRef");

-- CreateIndex
CREATE UNIQUE INDEX "payment_events_externalEventId_key" ON "payment_events"("externalEventId");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
