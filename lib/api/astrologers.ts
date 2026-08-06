import "server-only";

import {
  astrologerListResponseSchema,
  type Astrologer,
} from "@/types/astrologer";

import { getServerToken } from "@/lib/auth/token";

import { apiFetch } from "./http";

export type AstrologerListParams = {
  page?: number;
  limit?: number;
};

export type SearchAstrologersParams = AstrologerListParams & {
  search: string;
};

/** `POST /api/getAstrologerForCustomer` — customer-facing astrologer list. */
export async function getAstrologerForCustomer(
  params: AstrologerListParams = {}
): Promise<Astrologer[]> {
  const token = await getServerToken();
  const res = await apiFetch("getAstrologerForCustomer", {
    body: { ...params },
    token,
    schema: astrologerListResponseSchema,
    cache: { revalidate: 30, tags: ["astrologers"] },
  });
  return res.recordList;
}

/** `POST /api/searchAstro` — astrologer search (always fresh). */
export async function searchAstro(
  params: SearchAstrologersParams
): Promise<Astrologer[]> {
  const token = await getServerToken();
  const res = await apiFetch("searchAstro", {
    body: { ...params },
    token,
    schema: astrologerListResponseSchema,
    cache: { cache: "no-store" },
  });
  return res.recordList;
}
