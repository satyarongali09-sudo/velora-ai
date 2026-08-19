export type IntegrationProviderAvailability = {
  configured: boolean;
  provider: string;
  status: "available" | "coming_soon";
};

export interface IntegrationProvider {
  getAvailability(): IntegrationProviderAvailability;
}
