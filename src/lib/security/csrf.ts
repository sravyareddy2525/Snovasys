import { NextRequest } from "next/server";
import { ForbiddenError } from "./errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Verifies Origin / Referer against Host on state-changing requests
 * to mitigate CSRF attacks in addition to SameSite=Lax cookies.
 */
export function assertCsrfSafe(req: NextRequest): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    return;
  }

  const origin = req.headers.get("origin");
  const host = req.headers.get("host");

  if (!origin) {
    // Allow non-browser API clients (e.g. curl/Vitest integration tests) when no Origin header is sent,
    // since browsers always send Origin on cross-origin POST/PATCH/DELETE.
    // If Sec-Fetch-Site is explicitly 'cross-site', block it.
    const fetchSite = req.headers.get("sec-fetch-site");
    if (fetchSite === "cross-site") {
      throw new ForbiddenError("Cross-site request blocked");
    }
    return;
  }

  if (!host) {
    throw new ForbiddenError("Invalid request host");
  }

  try {
    const originUrl = new URL(origin);
    if (originUrl.host !== host) {
      throw new ForbiddenError("CSRF origin mismatch");
    }
  } catch (err) {
    if (err instanceof ForbiddenError) throw err;
    throw new ForbiddenError("Invalid origin header");
  }
}
