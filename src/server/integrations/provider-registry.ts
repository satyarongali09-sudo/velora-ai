import { integrationDefinitions } from "@/features/integrations/definitions";
import { GmailIntegrationProvider } from "@/server/integrations/providers/gmail-provider";
import { SpotifyIntegrationProvider } from "@/server/integrations/providers/spotify-provider";
import type { IntegrationProviderAvailability } from "@/server/integrations/providers/types";

const spotifyProvider = new SpotifyIntegrationProvider();
const gmailProvider = new GmailIntegrationProvider();

export function listIntegrationProviderAvailability(): IntegrationProviderAvailability[] {
  const spotify = spotifyProvider.getAvailability();
  const gmail = gmailProvider.getAvailability();

  return integrationDefinitions.map((definition) => {
    if (definition.provider === "spotify") return spotify;
    if (definition.provider === "gmail") return gmail;

    return {
      configured: false,
      provider: definition.provider,
      status: "coming_soon",
    };
  });
}
