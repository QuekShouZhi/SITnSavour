import { createHash } from "crypto";

// Fixed RFC-4122 DNS namespace UUID for deterministic SITnSavour catalogue UUID v5 generation
const NAMESPACE_BYTES = Buffer.from("6ba7b8109dad11d180b400c04fd430c8", "hex");

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

/**
 * Generates a deterministic RFC-4122 UUID v5 from a stable string key
 * so catalogue seeds remain idempotent while using valid UUIDs.
 */
export function deterministicUuid(key: string): string {
  const hash = createHash("sha1")
    .update(NAMESPACE_BYTES)
    .update(Buffer.from(`sitnsavour:${key}`, "utf8"))
    .digest();

  // Set version 5 (0101) and RFC-4122 variant (10xx)
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;

  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const outletUuid = (legacyOutletId: string) =>
  deterministicUuid(`outlet:${legacyOutletId}`);

export const merchantUuid = (legacyMerchantId: string) =>
  deterministicUuid(`merchant:${legacyMerchantId}`);

export const menuItemUuid = (legacyMerchantId: string, itemName: string) =>
  deterministicUuid(`item:${legacyMerchantId}--${slug(itemName)}`);
