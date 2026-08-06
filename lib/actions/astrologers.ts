"use server";

import {
  searchAstro,
  type SearchAstrologersParams,
} from "@/lib/api/astrologers";
import { runAction } from "@/lib/api/errors";

/** Client-invoked: search astrologers (used by debounced search on Day 6). */
export async function searchAstrologersAction(params: SearchAstrologersParams) {
  return runAction(() => searchAstro(params));
}
