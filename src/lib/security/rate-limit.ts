import { query } from "@/lib/database/pool";
import { RateLimitError } from "./errors";

export interface RateLimitOptions {
  key: string;
  maxAttempts: number;
  windowSeconds: number;
}

/**
 * Persistent PostgreSQL-backed rate limiter safe for serverless environments.
 */
export async function checkRateLimit({
  key,
  maxAttempts,
  windowSeconds,
}: RateLimitOptions): Promise<void> {
  const res = await query<{ count: number; expires_at: Date }>(
    `
    INSERT INTO rate_limits (key, count, window_start, expires_at)
    VALUES ($1, 1, NOW() AT TIME ZONE 'UTC', (NOW() AT TIME ZONE 'UTC') + ($2 || ' seconds')::interval)
    ON CONFLICT (key) DO UPDATE
    SET
      count = CASE
        WHEN rate_limits.expires_at < (NOW() AT TIME ZONE 'UTC') THEN 1
        ELSE rate_limits.count + 1
      END,
      window_start = CASE
        WHEN rate_limits.expires_at < (NOW() AT TIME ZONE 'UTC') THEN (NOW() AT TIME ZONE 'UTC')
        ELSE rate_limits.window_start
      END,
      expires_at = CASE
        WHEN rate_limits.expires_at < (NOW() AT TIME ZONE 'UTC')
          THEN (NOW() AT TIME ZONE 'UTC') + ($2 || ' seconds')::interval
        ELSE rate_limits.expires_at
      END
    RETURNING count, expires_at
    `,
    [key, String(windowSeconds)]
  );

  const row = res.rows[0];
  if (row && row.count > maxAttempts) {
    const retryAfter = Math.max(
      1,
      Math.ceil((new Date(row.expires_at).getTime() - Date.now()) / 1000)
    );
    throw new RateLimitError(retryAfter);
  }
}

export async function resetRateLimit(key: string): Promise<void> {
  await query("DELETE FROM rate_limits WHERE key = $1", [key]);
}
