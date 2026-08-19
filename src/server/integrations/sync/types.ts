import type { IntegrationProviderId } from "@/features/integrations/definitions";

export type IntegrationSyncResult = {
  provider: IntegrationProviderId;
  status: "completed" | "skipped" | "failed";
  syncedAt: string;
};

export interface IntegrationSyncProvider {
  sync(connectionId: string): Promise<IntegrationSyncResult>;
}
