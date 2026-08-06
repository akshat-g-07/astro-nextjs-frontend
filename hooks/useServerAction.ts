"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { API_CONFIG } from "@/config/constants";

import type { ActionResult, ApiErrorShape } from "@/lib/api/errors";

type Status = "idle" | "pending" | "success" | "error";

export type UseServerActionOptions<TData> = {
  onSuccess?: (data: TData) => void;
  onError?: (error: ApiErrorShape) => void;
};

export type UseServerActionReturn<TArgs extends unknown[], TData> = {
  data: TData | null;
  error: ApiErrorShape | null;
  status: Status;
  isPending: boolean;
  isError: boolean;
  isSuccess: boolean;
  execute: (...args: TArgs) => Promise<ActionResult<TData>>;
  reset: () => void;
};

const NETWORK_ERROR: ApiErrorShape = {
  message: "A network error occurred. Please try again.",
  status: 0,
  code: "network",
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function backoffDelay(attemptIndex: number): number {
  const { baseDelayMs, maxDelayMs } = API_CONFIG.retry;
  const exponential = baseDelayMs * 2 ** attemptIndex;
  const jitter = Math.random() * baseDelayMs; // NOSONAR non-crypto jitter for retry backoff
  return Math.min(exponential + jitter, maxDelayMs);
}

/**
 * Common client hook for invoking a server action that returns an `ActionResult`.
 *
 * Two non-overlapping retry layers, both driven by `API_CONFIG.retry`:
 *  - server-side: `apiFetch` retries transient Laravel API failures.
 *  - client-side (here): retries only the client -> server RPC transport if it throws.
 */
export function useServerAction<TArgs extends unknown[], TData>(
  action: (...args: TArgs) => Promise<ActionResult<TData>>,
  options: UseServerActionOptions<TData> = {}
): UseServerActionReturn<TArgs, TData> {
  const [data, setData] = useState<TData | null>(null);
  const [error, setError] = useState<ApiErrorShape | null>(null);
  const [status, setStatus] = useState<Status>("idle");

  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });

  // Guards against out-of-order results when execute is called repeatedly.
  const callIdRef = useRef(0);

  const execute = useCallback(
    async (...args: TArgs): Promise<ActionResult<TData>> => {
      const callId = ++callIdRef.current;
      setStatus("pending");
      setError(null);

      let result: ActionResult<TData>;
      for (let attempt = 0; ; attempt++) {
        try {
          result = await action(...args);
          break;
        } catch {
          if (attempt < API_CONFIG.retry.attempts - 1) {
            await sleep(backoffDelay(attempt));
            continue;
          }
          result = { ok: false, error: NETWORK_ERROR };
          break;
        }
      }

      if (callId !== callIdRef.current) return result; // superseded by a newer call

      if (result.ok) {
        setData(result.data);
        setStatus("success");
        optionsRef.current.onSuccess?.(result.data);
      } else {
        setError(result.error);
        setStatus("error");
        optionsRef.current.onError?.(result.error);
      }
      return result;
    },
    [action]
  );

  const reset = useCallback(() => {
    callIdRef.current++;
    setData(null);
    setError(null);
    setStatus("idle");
  }, []);

  return {
    data,
    error,
    status,
    isPending: status === "pending",
    isError: status === "error",
    isSuccess: status === "success",
    execute,
    reset,
  };
}
