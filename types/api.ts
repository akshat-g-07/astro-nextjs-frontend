import { z } from "zod";

/**
 * Shared response envelope. Every Laravel endpoint returns a numeric `status`
 * plus a payload whose key varies by endpoint (`recordList` | `data` | `userDetails`).
 * Kept permissive on purpose — endpoint schemas narrow the payload.
 */
export const apiEnvelopeSchema = z.looseObject({
  status: z.number().optional(),
  message: z.string().optional(),
  success: z.boolean().optional(),
  error: z.unknown().optional(),
});

export type ApiEnvelope = z.infer<typeof apiEnvelopeSchema>;

/** Numbers arrive as either `123` or `"123"` from the API. */
export const numberish = z.union([z.number(), z.coerce.number()]);

/** Nullable/optional string helper (many columns are `null`). */
export const nullableString = z.string().nullable().optional();
