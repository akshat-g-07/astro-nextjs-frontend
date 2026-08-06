import "server-only";

import { cache } from "react";
import { API_CONFIG, PUBLIC_SYSTEM_FLAG_KEYS } from "@/config/constants";
import {
  getSystemFlagResponseSchema,
  type PublicSiteConfig,
  type SystemFlagRow,
} from "@/types/system-flag";

import { apiFetch } from "./http";

const SYSTEM_FLAG_TAG = "system-flag";

/**
 * Raw `systemflag` rows (server-only). Includes SECRET flags
 * (`AgoraAppCertificate`, `AgoraSecret`, …) — never pass the raw list to a client component.
 * Wrapped in `cache()` so repeated reads in one request hit the API once.
 */
export const getSystemFlag = cache(async (): Promise<SystemFlagRow[]> => {
  const res = await apiFetch("getSystemFlag", {
    body: {},
    schema: getSystemFlagResponseSchema,
    cache: {
      revalidate: API_CONFIG.defaultRevalidateSeconds,
      tags: [SYSTEM_FLAG_TAG],
    },
  });
  return res.recordList;
});

const flagMap = cache(async (): Promise<Map<string, string>> => {
  const rows = await getSystemFlag();
  return new Map(rows.map((row) => [row.name, row.value ?? ""]));
});

/** Read a single flag by name (server-only — use for secrets in route handlers). */
export async function getServerFlag(name: string): Promise<string> {
  return (await flagMap()).get(name) ?? "";
}

/**
 * Curated, client-safe runtime config.
 * Only `PUBLIC_SYSTEM_FLAG_KEYS` are sourced here, so this object is safe to pass
 * to client components. Firebase config is server-side (`config/services.php`) and
 * will be brokered via a route handler on Day 14.
 */
export const getPublicSiteConfig = cache(
  async (): Promise<PublicSiteConfig> => {
    const map = await flagMap();
    const get = (key: (typeof PUBLIC_SYSTEM_FLAG_KEYS)[number]) =>
      map.get(key) ?? "";

    return {
      appName: get("AppName"),
      logo: get("AdminLogo"),
      currencySymbol: get("currencySymbol") || "₹",
      agoraAppId: get("AgoraAppId"),
      googleMapApiKey: get("googleMapApiKey"),
      firstFreeChat: get("FirstFreeChat"),
      commissions: {
        chat: get("ChatCommission"),
        call: get("CallCommission"),
        gift: get("GiftCommission"),
        report: get("ReportCommission"),
      },
    };
  }
);
