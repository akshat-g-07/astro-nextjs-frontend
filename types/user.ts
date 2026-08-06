import { z } from "zod";

import { nullableString } from "./api";

/**
 * User (customer) domain model.
 * Fields mirror the `users` table returned by `verifyOtp.userDetails` and `getProfile.data`.
 * Kept lenient (`passthrough`, optional) because the API returns loosely-typed rows.
 */
export const userSchema = z.looseObject({
  id: z.coerce.number(),
  name: nullableString,
  email: nullableString,
  contactNo: nullableString,
  countryCode: nullableString,
  profile: nullableString,
  gender: nullableString,
  birthDate: nullableString,
  birthTime: nullableString,
  birthPlace: nullableString,
  totalWalletAmount: z.coerce.number().nullable().optional(),
});

export type User = z.infer<typeof userSchema>;

/** Response of `POST /api/sendOtp`. Returns the OTP in the body (dev/provider fallback). */
export const sendOtpResponseSchema = z.looseObject({
  status: z.number().optional(),
  message: z.string().optional(),
  success: z.boolean().optional(),
  otp: z.union([z.string(), z.number()]).optional(),
  error: z.unknown().optional(),
});

export type SendOtpResponse = z.infer<typeof sendOtpResponseSchema>;

/** Response of `POST /api/verifyOtp`. */
export const verifyOtpResponseSchema = z.looseObject({
  success: z.boolean().optional(),
  token: z.string().optional(),
  token_type: z.string().optional(),
  status: z.number().optional(),
  recordList: z.unknown().optional(),
  userDetails: userSchema.optional(),
  message: z.string().optional(),
  error: z.unknown().optional(),
});

export type VerifyOtpResponse = z.infer<typeof verifyOtpResponseSchema>;

/** Response of `POST /api/getProfile` (auth). */
export const getProfileResponseSchema = z.looseObject({
  success: z.boolean().optional(),
  data: userSchema.optional(),
  status: z.number().optional(),
});

export type GetProfileResponse = z.infer<typeof getProfileResponseSchema>;
