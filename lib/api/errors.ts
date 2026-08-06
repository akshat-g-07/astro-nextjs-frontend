/**
 * Normalized error + result types for the API layer.
 *
 * - Server Components call the typed read functions directly; on failure they THROW `ApiError`
 *   (caught by the nearest `error.tsx`).
 * - Client components call **server actions** via `useServerAction`; those actions RETURN an
 *   `ActionResult` (never throw across the boundary) so the real error reaches the browser.
 */

export type ApiErrorShape = {
  message: string;
  status: number;
  /** Machine-readable code: HTTP status name, "network", "timeout", or "unknown". */
  code: string;
  /** Laravel validator errors, keyed by field. */
  fieldErrors?: Record<string, string[]>;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(shape: ApiErrorShape, options?: { cause?: unknown }) {
    super(shape.message, options);
    this.name = "ApiError";
    this.status = shape.status;
    this.code = shape.code;
    this.fieldErrors = shape.fieldErrors;
  }

  /** Plain, serializable shape safe to send from a server action to the client. */
  toShape(): ApiErrorShape {
    return {
      message: this.message,
      status: this.status,
      code: this.code,
      fieldErrors: this.fieldErrors,
    };
  }

  /** Build from a non-OK HTTP response body (the Laravel error envelope). */
  static fromResponse(status: number, body: unknown): ApiError {
    const envelope = (body ?? {}) as Record<string, unknown>;
    const message =
      (typeof envelope.message === "string" && envelope.message) ||
      firstFieldError(envelope.error) ||
      `Request failed with status ${status}`;

    return new ApiError({
      message,
      status,
      code: statusToCode(status),
      fieldErrors: toFieldErrors(envelope.error),
    });
  }

  /** Build from a thrown value (network failure, timeout, JSON parse error, …). */
  static fromUnknown(error: unknown): ApiError {
    if (error instanceof ApiError) return error;

    const isAbort =
      error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError");

    return new ApiError(
      {
        message: isAbort
          ? "The request timed out. Please try again."
          : "A network error occurred. Please check your connection.",
        status: 0,
        code: isAbort ? "timeout" : "network",
      },
      { cause: error }
    );
  }
}

/** Convert Laravel validator errors (`{ field: string[] }`) into a typed map. */
export function toFieldErrors(
  error: unknown
): Record<string, string[]> | undefined {
  if (!error || typeof error !== "object" || Array.isArray(error)) {
    return undefined;
  }

  const out: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(error as Record<string, unknown>)) {
    if (Array.isArray(value)) out[key] = value.map(String);
    else if (typeof value === "string") out[key] = [value];
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function firstFieldError(error: unknown): string | undefined {
  const fields = toFieldErrors(error);
  if (!fields) return undefined;
  const first = Object.values(fields)[0];
  return first?.[0];
}

function statusToCode(status: number): string {
  const map: Record<number, string> = {
    400: "bad_request",
    401: "unauthorized",
    403: "forbidden",
    404: "not_found",
    422: "unprocessable_entity",
    429: "too_many_requests",
    500: "server_error",
  };
  return map[status] ?? `http_${status}`;
}

/** Discriminated result returned by every server action. */
export type ActionResult<T> =
  { ok: true; data: T } | { ok: false; error: ApiErrorShape };

/** Run a server-action body, normalizing any thrown `ApiError` into an `ActionResult`. */
export async function runAction<T>(
  fn: () => Promise<T>
): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    return { ok: false, error: ApiError.fromUnknown(error).toShape() };
  }
}
