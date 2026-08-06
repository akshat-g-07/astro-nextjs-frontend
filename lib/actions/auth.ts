"use server";

import {
  sendOtp,
  verifyOtp,
  type SendOtpInput,
  type VerifyOtpInput,
} from "@/lib/api/auth";
import { runAction } from "@/lib/api/errors";

/** Client-invoked: send an OTP to the given number. */
export async function sendOtpAction(input: SendOtpInput) {
  return runAction(() => sendOtp(input));
}

/** Client-invoked: verify an OTP and return the JWT + user details. */
export async function verifyOtpAction(input: VerifyOtpInput) {
  return runAction(() => verifyOtp(input));
}
