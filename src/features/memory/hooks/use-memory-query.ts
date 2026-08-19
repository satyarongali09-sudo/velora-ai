"use client";

import { useQuery } from "@tanstack/react-query";

import type { MemoryData } from "@/features/memory/types";
import { listMemoryDataAction } from "@/server/actions/memory-actions";

export function getMemoryQueryKey(userId: string, query: string) {
  return ["memory", userId, query] as const;
}

export function useMemoryQuery(userId: string, query: string) {
  return useQuery<MemoryData, Error>({
    queryKey: getMemoryQueryKey(userId, query),
    queryFn: () => listMemoryDataAction({ query }),
    staleTime: 15_000,
  });
}
