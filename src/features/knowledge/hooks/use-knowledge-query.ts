"use client";

import { useQuery } from "@tanstack/react-query";

import type { KnowledgeData } from "@/features/knowledge/types";
import { listKnowledgeDataAction } from "@/server/actions/knowledge-actions";

export function getKnowledgeQueryKey(userId: string, query: string) {
  return ["knowledge", userId, query] as const;
}

export function useKnowledgeQuery(userId: string, query: string) {
  return useQuery<KnowledgeData, Error>({
    queryKey: getKnowledgeQueryKey(userId, query),
    queryFn: () => listKnowledgeDataAction({ query }),
    staleTime: 15_000,
  });
}
