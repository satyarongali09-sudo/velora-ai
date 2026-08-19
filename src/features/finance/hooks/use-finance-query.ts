"use client";

import { useQuery } from "@tanstack/react-query";

import type { FinanceData } from "@/features/finance/types";
import { listFinanceDataAction } from "@/server/actions/finance-actions";

export function getFinanceQueryKey(userId: string) {
  return ["finance", userId] as const;
}

export function useFinanceQuery(userId: string) {
  return useQuery<FinanceData, Error>({
    queryKey: getFinanceQueryKey(userId),
    queryFn: listFinanceDataAction,
    staleTime: 30_000,
  });
}
