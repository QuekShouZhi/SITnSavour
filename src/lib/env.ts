import { z } from "zod";

const appEnvEnum = z.enum(["development", "uat", "production"]);
export type AppEnv = z.infer<typeof appEnvEnum>;

const envSchema = z.object({
  APP_ENV: appEnvEnum.default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL: z.string().min(1, "DIRECT_URL is required").optional(),
  NEXT_PUBLIC_APP_URL: z.string().url("NEXT_PUBLIC_APP_URL must be a valid URL").optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  NETS_API_BASE_URL: z.string().url().optional(),
  NETS_API_KEY: z.string().optional(),
  NETS_PROJECT_ID: z.string().optional(),
  NETS_TXN_ID: z.string().optional(),
});

let validatedOnce = false;

export function getAppEnv(): AppEnv {
  const raw = (process.env.APP_ENV || "development").toLowerCase();
  const parsed = appEnvEnum.safeParse(raw);
  return parsed.success ? parsed.data : "development";
}

/**
 * Validates required environment variables and enforces strict production guardrails.
 * Production refuses to start with Stripe test keys, NETS sandbox URLs, or localhost app URLs.
 */
export function validateEnv() {
  if (validatedOnce) return;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const env = parsed.data;

  if (env.APP_ENV === "production") {
    if (!env.NEXT_PUBLIC_APP_URL || /localhost|127\.0\.0\.1/i.test(env.NEXT_PUBLIC_APP_URL)) {
      throw new Error(
        "Production startup blocked: NEXT_PUBLIC_APP_URL must be a public non-localhost URL."
      );
    }
    if (env.STRIPE_SECRET_KEY && env.STRIPE_SECRET_KEY.startsWith("sk_test_")) {
      throw new Error(
        "Production startup blocked: STRIPE_SECRET_KEY cannot be a test key (sk_test_)."
      );
    }
    if (env.NETS_API_BASE_URL && /sandbox/i.test(env.NETS_API_BASE_URL)) {
      throw new Error(
        "Production startup blocked: NETS_API_BASE_URL cannot point to a sandbox server."
      );
    }
  }

  validatedOnce = true;
}

export function getAppUrl(): string {
  const appEnv = getAppEnv();
  const url = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  if (url) {
    if (appEnv !== "development" && /localhost|127\.0\.0\.1/i.test(url)) {
      throw new Error(`NEXT_PUBLIC_APP_URL cannot use localhost in APP_ENV="${appEnv}".`);
    }
    return url;
  }
  if (appEnv === "development") {
    return "http://localhost:3000";
  }
  throw new Error(`NEXT_PUBLIC_APP_URL is required when APP_ENV="${appEnv}".`);
}
