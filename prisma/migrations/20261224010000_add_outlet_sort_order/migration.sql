-- AlterTable
ALTER TABLE "outlets" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "outlets_sortOrder_idx" ON "outlets"("sortOrder");

-- Backfill display order for existing catalogue outlets ("SIT @ Punggol (Foodgle Hub)" first)
UPDATE "outlets" SET "sortOrder" = 1 WHERE "id" = 'outlet-sit-punggol';
UPDATE "outlets" SET "sortOrder" = 2 WHERE "id" = 'outlet-punggol-coast-hc';
UPDATE "outlets" SET "sortOrder" = 3 WHERE "id" = 'outlet-ya-kun-pcm';
UPDATE "outlets" SET "sortOrder" = 4 WHERE "id" = 'outlet-jollibee-pcm';
UPDATE "outlets" SET "sortOrder" = 5 WHERE "id" = 'outlet-sukiya-pcm';
UPDATE "outlets" SET "sortOrder" = 6 WHERE "id" = 'outlet-maxwell';
UPDATE "outlets" SET "sortOrder" = 7 WHERE "id" = 'outlet-old-airport-road';
UPDATE "outlets" SET "sortOrder" = 8 WHERE "id" = 'outlet-lau-pa-sat';
UPDATE "outlets" SET "sortOrder" = 9 WHERE "id" = 'outlet-tekka';
UPDATE "outlets" SET "sortOrder" = 99 WHERE "sortOrder" = 0;
