"use client";

import { useQuery } from "@tanstack/react-query";

import type { HealthData } from "@/features/health/types";
import { listHealthDataAction } from "@/server/actions/health-actions";

export function getHealthQueryKey(userId: string) {
  return ["health", userId] as const;
}

export function useHealthQuery(userId: string) {
  return useQuery<HealthData, Error>({
    queryKey: getHealthQueryKey(userId),
    queryFn: listHealthDataAction,
    staleTime: 30_000,
  });
}
