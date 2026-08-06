import "server-only";

import { API_CONFIG } from "@/config/constants";
import { resolveApiBaseUrl } from "@/config/env";
import type { ZodType } from "zod";

import { ApiError } from "./errors";

/** Native Next.js caching controls, passed straight through to `fetch`. */
type CacheOptions = {
  /** `"no-store"` | `"force-cache"` | … Leave unset to use Next.js defaults. */
  cache?: RequestCache;
  /** Revalidate window (seconds) or `false` to cache indefinitely. */
  revalidate?: number | false;
  /** Cache tags for on-demand revalidation (`revalidateTag`). */
  tags?: string[];
};

export type ApiFetchOptions<T> = {
  /** Request body — all Laravel endpoints are POST + JSON. */
  body?: Record<string, unknown>;
  /** JWT to attach as `Authorization: Bearer`. Server modules read it from the cookie. */
  token?: string | null;
  /** Zod schema used to validate the JSON response at the boundary; also infers `T`. */
  schema?: ZodType<T>;
  /** Native Next.js caching options. */
  cache?: CacheOptions;
  /** Optional external abort signal (combined with the internal timeout). */
  signal?: AbortSignal;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function backoffDelay(attemptIndex: number): number {
  const { baseDelayMs, maxDelayMs } = API_CONFIG.retry;
  const exponential = baseDelayMs * 2 ** attemptIndex;
  const jitter = Math.random() * baseDelayMs; // NOSONAR non-crypto jitter for retry backoff
  return Math.min(exponential + jitter, maxDelayMs);
}

function buildNextOptions(cache?: CacheOptions) {
  if (!cache || (cache.revalidate === undefined && !cache.tags))
    return undefined;
  return { revalidate: cache.revalidate, tags: cache.tags };
}

/** Perform a single POST with an internal timeout; throws on network/abort failures. */
async function sendRequest<T>(
  url: string,
  { body, token, cache, signal }: ApiFetchOptions<T>
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_CONFIG.timeoutMs);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener("abort", onExternalAbort, { once: true });

  try {
    return await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body ?? {}),
      signal: controller.signal,
      cache: cache?.cache,
      next: buildNextOptions(cache),
    });
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", onExternalAbort);
  }
}

/** Read + validate a successful response; throws `ApiError` for non-OK statuses. */
async function readResponse<T>(
  response: Response,
  endpoint: string,
  schema?: ZodType<T>
): Promise<T> {
  const json = (await response.json().catch(() => null)) as unknown;

  if (!response.ok) throw ApiError.fromResponse(response.status, json);
  if (!schema) return json as T;

  const parsed = schema.safeParse(json);
  if (parsed.success) return parsed.data;

  // Contract mismatch: log and pass through rather than trusting `any`.
  console.error(
    `[api] response contract mismatch for "${endpoint}":`,
    parsed.error.issues
  );
  return json as T;
}

function isTransientError(error: unknown): boolean {
  if (error instanceof Error && error.name === "AbortError") return true;
  return error instanceof TypeError; // fetch network failure
}

/**
 * Single typed gateway to the Laravel REST API.
 *
 * Retries transient failures (network errors, timeouts, and `RETRYABLE_STATUS_CODES`)
 * with exponential backoff, all driven by `API_CONFIG.retry` in `config/constants.ts`.
 * Validates the response with `schema` when provided; a contract mismatch is logged
 * (not thrown) and the raw payload is passed through.
 */
export async function apiFetch<T = unknown>(
  endpoint: string,
  options: ApiFetchOptions<T> = {}
): Promise<T> {
  const base = resolveApiBaseUrl().replace(/\/$/, "");
  const url = `${base}/${endpoint.replace(/^\//, "")}`;
  const { attempts, retryableStatusCodes } = API_CONFIG.retry;

  let lastError: unknown;

  for (let attempt = 0; attempt < attempts; attempt++) {
    const hasRetriesLeft = attempt < attempts - 1;
    try {
      const response = await sendRequest(url, options);

      if (
        !response.ok &&
        retryableStatusCodes.includes(response.status) &&
        hasRetriesLeft
      ) {
        lastError = ApiError.fromResponse(response.status, null);
        await sleep(backoffDelay(attempt));
        continue;
      }

      return await readResponse(response, endpoint, options.schema);
    } catch (error) {
      lastError = error;
      if (error instanceof ApiError) throw error;

      if (isTransientError(error) && hasRetriesLeft) {
        await sleep(backoffDelay(attempt));
        continue;
      }
      throw ApiError.fromUnknown(error);
    }
  }

  throw ApiError.fromUnknown(lastError);
}
