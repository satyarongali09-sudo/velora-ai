"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { globalSearchAction } from "@/server/actions/global-search-actions";
import type { SearchItem } from "@/services/search.service";
import { searchVelora } from "@/services/search.service";

export function useVeloraSearch(query: string) {
  const normalizedQuery = query.trim();
  const remote = useQuery({
    queryKey: ["global-search", normalizedQuery],
    queryFn: () => globalSearchAction({ query: normalizedQuery }),
    enabled: normalizedQuery.length >= 2,
    staleTime: 15_000,
  });
  const workspaceResults = useMemo(
    () => searchVelora(normalizedQuery),
    [normalizedQuery],
  );
  const results = useMemo<SearchItem[]>(() => {
    if (normalizedQuery.length < 2) return workspaceResults;

    return (remote.data ?? []).map((result) => ({
      ...result,
      type: result.source,
    }));
  }, [normalizedQuery.length, remote.data, workspaceResults]);

  return { error: remote.error, isLoading: remote.isFetching, results };
}
