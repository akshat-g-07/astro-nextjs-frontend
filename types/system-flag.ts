import { z } from "zod";

/** A single row of the `systemflag` key/value table. */
export const systemFlagRowSchema = z.looseObject({
  id: z.coerce.number().optional(),
  name: z.string(),
  value: z.string().nullable().optional(),
});

export type SystemFlagRow = z.infer<typeof systemFlagRowSchema>;

/** Response of `POST /api/getSystemFlag`. */
export const getSystemFlagResponseSchema = z.looseObject({
  recordList: z.array(systemFlagRowSchema).default([]),
  status: z.number().optional(),
});

export type GetSystemFlagResponse = z.infer<typeof getSystemFlagResponseSchema>;

/** Curated, client-safe runtime config derived from `systemflag`. */
export type PublicSiteConfig = {
  appName: string;
  logo: string;
  currencySymbol: string;
  agoraAppId: string;
  googleMapApiKey: string;
  firstFreeChat: string;
  commissions: {
    chat: string;
    call: string;
    gift: string;
    report: string;
  };
};
