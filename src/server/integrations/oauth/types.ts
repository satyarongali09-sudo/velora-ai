import type { IntegrationProviderId } from "@/features/integrations/definitions";

export type OAuthConnectionPlan = {
  provider: IntegrationProviderId;
  requestedScopes: string[];
};

export interface OAuthIntegrationProvider {
  getConnectionPlan(): OAuthConnectionPlan;
}
