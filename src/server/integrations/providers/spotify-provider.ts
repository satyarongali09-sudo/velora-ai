import type {
  IntegrationProvider,
  IntegrationProviderAvailability,
} from "./types";
import type { OAuthIntegrationProvider } from "../oauth/types";

const spotifyScopes = [
  "user-read-private",
  "user-read-currently-playing",
  "user-read-recently-played",
  "playlist-read-private",
] as const;

export class SpotifyIntegrationProvider
  implements IntegrationProvider, OAuthIntegrationProvider
{
  getAvailability(): IntegrationProviderAvailability {
    const configured = Boolean(
      process.env.SPOTIFY_CLIENT_ID?.trim() &&
        process.env.SPOTIFY_CLIENT_SECRET?.trim(),
    );

    return {
      configured,
      provider: "spotify",
      // Credentials alone are not a connection flow. Keep this provider honest
      // until its OAuth callback and encrypted token storage are implemented.
      status: "coming_soon",
    };
  }

  getConnectionPlan() {
    return {
      provider: "spotify" as const,
      requestedScopes: [...spotifyScopes],
    };
  }
}
