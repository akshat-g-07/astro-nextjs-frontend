import "server-only";

import {
  getProfileResponseSchema,
  sendOtpResponseSchema,
  verifyOtpResponseSchema,
  type SendOtpResponse,
  type User,
  type VerifyOtpResponse,
} from "@/types/user";

import { getServerToken } from "@/lib/auth/token";

import { apiFetch } from "./http";

export type SendOtpInput = {
  countryCode: string;
  contactNo: string;
  /** `"P"` phone (default) or `"E"` email. */
  type?: "P" | "E";
};

export type VerifyOtpInput = {
  contactNo: string;
  otp: string;
  type?: "P" | "E";
};

/** `POST /api/sendOtp` — sends an OTP (creates the user if new). */
export async function sendOtp(input: SendOtpInput): Promise<SendOtpResponse> {
  return apiFetch("sendOtp", {
    body: { type: "P", ...input },
    schema: sendOtpResponseSchema,
    cache: { cache: "no-store" },
  });
}

/** `POST /api/verifyOtp` — verifies the OTP and returns a JWT + user details. */
export async function verifyOtp(
  input: VerifyOtpInput
): Promise<VerifyOtpResponse> {
  return apiFetch("verifyOtp", {
    body: { type: "P", ...input },
    schema: verifyOtpResponseSchema,
    cache: { cache: "no-store" },
  });
}

/** `POST /api/getProfile` (auth) — the currently authenticated user, or `null` if unauthenticated. */
export async function getProfile(): Promise<User | null> {
  const token = await getServerToken();
  if (!token) return null;

  const res = await apiFetch("getProfile", {
    body: {},
    token,
    schema: getProfileResponseSchema,
    cache: { cache: "no-store" },
  });
  return res.data ?? null;
}

/** `POST /api/logout` (auth) — revoke the current token server-side. */
export async function logout(): Promise<void> {
  const token = await getServerToken();
  if (!token) return;
  await apiFetch("logout", { body: {}, token, cache: { cache: "no-store" } });
}
