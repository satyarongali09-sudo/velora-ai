"use client";

import { useQuery } from "@tanstack/react-query";

import type { SubscriptionsData } from "@/features/subscriptions/types";
import { listSubscriptionsAction } from "@/server/actions/subscription-actions";

export function getSubscriptionsQueryKey(userId: string) {
  return ["subscriptions", userId] as const;
}

export function useSubscriptionsQuery(userId: string) {
  return useQuery<SubscriptionsData, Error>({
    queryKey: getSubscriptionsQueryKey(userId),
    queryFn: listSubscriptionsAction,
    staleTime: 30_000,
  });
}
