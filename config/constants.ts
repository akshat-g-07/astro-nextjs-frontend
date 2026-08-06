/**
 * Global runtime constants for the typed API layer.
 * Tune retry/timeout/caching behaviour here — every request in `lib/api` reads from this file.
 */

/** Cookie holding the JWT issued by `verifyOtp` (httpOnly, set server-side in Day 4). */
export const AUTH_COOKIE_NAME = "hma_session";

/** HTTP statuses that are safe to retry (transient / server-side). */
export const RETRYABLE_STATUS_CODES: readonly number[] = [
  408, 425, 429, 500, 502, 503, 504,
];

/** Central API behaviour config consumed by `lib/api/http.ts`. */
export const API_CONFIG = {
  /** Per-request timeout (ms) before the request is aborted. */
  timeoutMs: 15_000,
  retry: {
    /** Total attempts including the first try (3 = 1 initial + 2 retries). */
    attempts: 3,
    /** Base backoff delay (ms); grows exponentially per attempt. */
    baseDelayMs: 300,
    /** Upper bound for a single backoff wait (ms). */
    maxDelayMs: 3_000,
    retryableStatusCodes: RETRYABLE_STATUS_CODES,
  },
  /** Default revalidate window (seconds) for cacheable reads; endpoints can override. */
  defaultRevalidateSeconds: 60,
} as const;

/**
 * `systemflag` names that are safe to expose to the browser.
 * NOTE: `getSystemFlag` returns the ENTIRE table including secrets
 * (`AgoraAppCertificate`, `AgoraSecret`, …) — only these keys may reach the client.
 */
export const PUBLIC_SYSTEM_FLAG_KEYS = [
  "AppName",
  "AdminLogo",
  "currencySymbol",
  "AgoraAppId",
  "googleMapApiKey",
  "FirstFreeChat",
  "ChatCommission",
  "CallCommission",
  "GiftCommission",
  "ReportCommission",
] as const;
