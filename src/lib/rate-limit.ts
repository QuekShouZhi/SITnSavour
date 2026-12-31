import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

type BucketKey =
  | "login"
  | "register"
  | "change_password"
  | "order_lookup"
  | "order_create"
  | "chat"
  | "chat_daily";

const LIMITS: Record<BucketKey, { requests: number; windowSeconds: number }> = {
  login: { requests: 10, windowSeconds: 60 },
  register: { requests: 5, windowSeconds: 60 },
  change_password: { requests: 10, windowSeconds: 60 },
  order_lookup: { requests: 20, windowSeconds: 60 },
  order_create: { requests: 15, windowSeconds: 60 },
  chat: { requests: 20, windowSeconds: 60 },
  chat_daily: { requests: 100, windowSeconds: 86400 },
};

const upstashLimiters = new Map<BucketKey, Ratelimit>();
const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

function getUpstashLimiter(bucket: BucketKey): Ratelimit | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  let limiter = upstashLimiters.get(bucket);
  if (!limiter) {
    const redis = new Redis({ url, token });
    const cfg = LIMITS[bucket];
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(cfg.requests, `${cfg.windowSeconds} s`),
      prefix: `sitnsavour:rl:${bucket}`,
    });
    upstashLimiters.set(bucket, limiter);
  }
  return limiter;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "127.0.0.1";
}

export async function enforceRateLimit(
  req: Request,
  bucket: BucketKey,
  identifier?: string
): Promise<NextResponse | null> {
  const key = identifier || getClientIp(req);
  const limiter = getUpstashLimiter(bucket);

  if (limiter) {
    try {
      const { success, reset } = await limiter.limit(key);
      if (!success) {
        const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
        return NextResponse.json(
          { error: "Too many requests. Please try again shortly." },
          {
            status: 429,
            headers: { "Retry-After": String(retryAfter) },
          }
        );
      }
      return null;
    } catch (err) {
      // Fail open if Upstash is temporarily unreachable so checkout/chat isn't broken
      console.error(`Rate limit error (${bucket}):`, err);
      return null;
    }
  }

  // Local dev fallback when Upstash env vars are not set
  const cfg = LIMITS[bucket];
  const now = Date.now();
  const memKey = `${bucket}:${key}`;
  const entry = memoryBuckets.get(memKey);

  if (!entry || entry.resetAt <= now) {
    memoryBuckets.set(memKey, { count: 1, resetAt: now + cfg.windowSeconds * 1000 });
    return null;
  }

  if (entry.count >= cfg.requests) {
    const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return NextResponse.json(
      { error: "Too many requests. Please try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfter) },
      }
    );
  }

  entry.count += 1;
  return null;
}
