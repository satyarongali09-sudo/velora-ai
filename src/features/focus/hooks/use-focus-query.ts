"use client";

import { useQuery } from "@tanstack/react-query";

import type { FocusData } from "@/features/focus/types";
import { listFocusDataAction } from "@/server/actions/focus-actions";

export function getFocusQueryKey(userId: string) {
  return ["focus", userId] as const;
}

export function useFocusQuery(userId: string) {
  return useQuery<FocusData, Error>({
    queryKey: getFocusQueryKey(userId),
    queryFn: listFocusDataAction,
    staleTime: 15_000,
  });
}
