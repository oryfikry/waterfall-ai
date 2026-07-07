import { Elysia } from "elysia";

// ----------------------------------------------------------------------
// Security headers (Helmet-style)
// ----------------------------------------------------------------------
export const securityHeaders = new Elysia({ name: "security-headers" }).onAfterHandle(
  ({ set }) => {
    set.headers["X-Content-Type-Options"] = "nosniff";
    set.headers["X-Frame-Options"] = "DENY";
    set.headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    set.headers["Permissions-Policy"] =
      "camera=(), microphone=(), geolocation=(), interest-cohort=()";
    if (process.env.NODE_ENV === "production") {
      set.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains; preload";
    }
  },
);

// ----------------------------------------------------------------------
// In-memory rate limiter for auth endpoints
// ----------------------------------------------------------------------
interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const AUTH_WINDOW_MS = 60_000;
const AUTH_MAX_REQUESTS = 10;
const rateLimitStore = new Map<string, RateLimitEntry>();

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  // Elysia's request object doesn't expose socket remoteAddress directly;
  // fallback to a placeholder for local development.
  return "unknown";
}

export function isRateLimited(key: string): boolean {
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > AUTH_MAX_REQUESTS;
}

export const authRateLimit = new Elysia({ name: "auth-rate-limit" }).onRequest(
  ({ request, set }) => {
    if (request.method !== "POST") return;
    const path = new URL(request.url).pathname;
    if (!path.startsWith("/api/auth/")) return;

    const ip = getClientIp(request);
    const key = `${ip}:${path}`;
    if (isRateLimited(key)) {
      set.status = 429;
      set.headers["Retry-After"] = String(Math.ceil(AUTH_WINDOW_MS / 1000));
      return new Response(
        JSON.stringify({
          error: "too_many_requests",
          message: "Please slow down and try again.",
        }),
        { status: 429, headers: { "Content-Type": "application/json" } },
      );
    }
  },
);
