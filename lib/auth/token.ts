import "server-only";

import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME } from "@/config/constants";

/**
 * Read the JWT from the httpOnly session cookie (server-only).
 * Day 4 expands this into full session load/refresh helpers.
 */
export async function getServerToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(AUTH_COOKIE_NAME)?.value ?? null;
}
