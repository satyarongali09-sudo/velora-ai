"use server";

import {
  globalSearchSchema,
  type GlobalSearchInput,
  type GlobalSearchResult,
} from "@/services/global-search-contract";
import { createClient } from "@/lib/supabase/server";
import { GlobalSearchService } from "@/server/services/global-search-service";

export async function globalSearchAction(
  input: GlobalSearchInput,
): Promise<GlobalSearchResult[]> {
  const parsed = globalSearchSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid search.");
  }

  try {
    return await new GlobalSearchService(await createClient()).search(parsed.data);
  } catch (error) {
    console.error("Global search failed", {
      kind: error instanceof Error ? error.name : "unknown",
    });
    throw new Error("Search is unavailable right now. Please try again.");
  }
}
