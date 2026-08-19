import type { IntegrationProvider, IntegrationProviderAvailability } from "./types";
import type { OAuthIntegrationProvider } from "../oauth/types";
import { isGmailOAuthConfigured } from "../gmail/gmail-oauth";

const gmailScopes = ["https://www.googleapis.com/auth/gmail.readonly"] as const;

export class GmailIntegrationProvider
  implements IntegrationProvider, OAuthIntegrationProvider
{
  getAvailability(): IntegrationProviderAvailability {
    return {
      configured: isGmailOAuthConfigured(),
      provider: "gmail",
      status: isGmailOAuthConfigured() ? "available" : "coming_soon",
    };
  }

  getConnectionPlan() {
    return {
      provider: "gmail" as const,
      requestedScopes: [...gmailScopes],
    };
  }
}
