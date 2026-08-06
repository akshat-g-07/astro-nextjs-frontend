import { z } from "zod";

/** Version-proof URL check (avoids relying on zod's evolving `.url()` API). */
const httpUrl = z
  .string()
  .min(1, "is required")
  .refine((v) => /^https?:\/\//.test(v), "must be an http(s) URL");

const envSchema = z.object({
  /** Public base URL of the Laravel REST API (safe to inline in the browser bundle). */
  NEXT_PUBLIC_API_BASE_URL: httpUrl,
  /** Optional server-only base URL (e.g. an internal network host); falls back to the public URL. */
  API_BASE_URL: httpUrl.optional(),
});

function parseEnv() {
  const parsed = envSchema.safeParse({
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
    API_BASE_URL: process.env.API_BASE_URL,
  });

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Invalid or missing environment variables:\n${issues}\n\n` +
        "Copy .env.example to .env.local and fill in the values."
    );
  }

  return parsed.data;
}

export const env = parseEnv();

/** Base URL for API calls — prefers the server-only URL when running on the server. */
export function resolveApiBaseUrl(): string {
  const isServer = typeof window === "undefined";
  return (isServer && env.API_BASE_URL) || env.NEXT_PUBLIC_API_BASE_URL;
}
