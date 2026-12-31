import { z } from "zod";

/**
 * Strict email regex:
 * - No whitespace, quotes, semicolons, angle brackets, or control chars
 * - Standard local@domain.tld format with 2+ char TLD
 */
export const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

/**
 * Singapore 8-digit mobile number starting with 8 or 9.
 */
export const SG_MOBILE_REGEX = /^[89]\d{7}$/;

/**
 * Strip NUL bytes and non-printable ASCII control characters (except newline/tab).
 */
export function sanitizeText(value: string): string {
  return value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").trim();
}

export const emailSchema = z
  .string()
  .transform((v) => sanitizeText(v).toLowerCase())
  .pipe(
    z
      .string()
      .min(5, "Please enter a valid email address")
      .max(254, "Email address is too long")
      .regex(STRICT_EMAIL_REGEX, "Please enter a valid email address")
      .refine((v) => !v.includes(".."), "Email address cannot contain consecutive dots")
  );

export const optionalEmailSchema = z
  .string()
  .transform((v) => sanitizeText(v).toLowerCase())
  .pipe(
    z.union([
      z.literal(""),
      z
        .string()
        .min(5, "Please enter a valid email address")
        .max(254, "Email address is too long")
        .regex(STRICT_EMAIL_REGEX, "Please enter a valid email address")
        .refine((v) => !v.includes(".."), "Email address cannot contain consecutive dots"),
    ])
  )
  .optional();

export const sgMobileSchema = z
  .string()
  .transform((v) => v.replace(/\s+/g, "").trim())
  .pipe(
    z
      .string()
      .regex(SG_MOBILE_REGEX, "Enter an 8-digit SG mobile number starting with 8 or 9")
  );

export const optionalSgMobileSchema = z
  .string()
  .transform((v) => v.replace(/\s+/g, "").trim())
  .pipe(
    z.union([
      z.literal(""),
      z
        .string()
        .regex(SG_MOBILE_REGEX, "Enter an 8-digit SG mobile number starting with 8 or 9"),
    ])
  )
  .optional();

/**
 * Safe image URL: ONLY allows http:// or https:// URLs (blocks javascript:, data:, vbscript:, file:).
 */
export const safeImageUrlSchema = z
  .string()
  .transform((v) => sanitizeText(v))
  .pipe(
    z.union([
      z.literal(""),
      z
        .string()
        .max(500, "Image URL is too long")
        .url("Image URL must be a valid URL")
        .refine(
          (val) => {
            try {
              const parsed = new URL(val);
              return parsed.protocol === "https:" || parsed.protocol === "http:";
            } catch {
              return false;
            }
          },
          "Image URL must start with https:// or http://"
        ),
    ])
  )
  .nullable()
  .optional();

export const orderNumberSchema = z
  .string()
  .transform((v) => sanitizeText(v).toUpperCase())
  .pipe(
    z
      .string()
      .regex(/^SIT-(?:\d{8}-\d{3,}|\d{4}[A-Z]?)$/, "Invalid order number format")
  );
