import { z } from "zod";

import { nullableString, numberish } from "./api";

/**
 * Astrologer domain model (customer-facing).
 * Intentionally lenient for Day 2 — the full profile/list contract is refined on Day 6.
 */
export const astrologerSchema = z.looseObject({
  id: z.coerce.number(),
  name: nullableString,
  profile: nullableString,
  experience: z.union([z.string(), numberish]).nullable().optional(),
  rating: numberish.nullable().optional(),
  price: numberish.nullable().optional(),
  isOnline: z.union([z.boolean(), numberish]).nullable().optional(),
});

export type Astrologer = z.infer<typeof astrologerSchema>;

/** Response of the customer astrologer list endpoints (`getAstrologerForCustomer`, `searchAstro`). */
export const astrologerListResponseSchema = z.looseObject({
  recordList: z.array(astrologerSchema).default([]),
  status: z.number().optional(),
});

export type AstrologerListResponse = z.infer<
  typeof astrologerListResponseSchema
>;
