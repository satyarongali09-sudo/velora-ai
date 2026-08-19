"use client";

import { useQuery } from "@tanstack/react-query";

import type { IntegrationsData } from "@/features/integrations/types";
import { listIntegrationsAction } from "@/server/actions/integration-actions";

export function getIntegrationsQueryKey(userId: string) {
  return ["integrations", userId] as const;
}

export function useIntegrationsQuery(userId: string) {
  return useQuery<IntegrationsData, Error>({
    queryKey: getIntegrationsQueryKey(userId),
    queryFn: listIntegrationsAction,
    staleTime: 30_000,
  });
}
