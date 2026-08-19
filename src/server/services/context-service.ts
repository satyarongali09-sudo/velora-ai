import type { SupabaseClient } from "@supabase/supabase-js";

import type { ContextRequestInput } from "@/features/context/schemas";
import type {
  ContextObservation,
  ContextResult,
} from "@/server/context/context-engine";
import {
  ContextEngine,
  ContextEngineError,
} from "@/server/context/context-engine";
import { VeloraContextCollector } from "@/server/context/velora-context-collector";
import { getStoredWeatherLocation } from "@/server/weather/weather-location-store";
import type { Database } from "@/types/supabase";

function observeContext({
  itemCount,
  scope,
  sourcesRequested,
  sourcesUsed,
  truncated,
}: ContextObservation) {
  if (process.env.NODE_ENV !== "development") return;

  console.info("Velora context assembled", {
    scope,
    sourcesRequested,
    sourcesUsed,
    itemCount,
    truncated,
  });
}

export class ContextService {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async buildContext(input: ContextRequestInput): Promise<ContextResult> {
    const { data, error } = await this.client.auth.getClaims();
    const userId = data?.claims?.sub;

    if (error || typeof userId !== "string") {
      throw new ContextEngineError(
        "UNAUTHENTICATED",
        "Sign in to request personal context.",
      );
    }

    const weatherLocation = await getStoredWeatherLocation(userId);
    const engine = new ContextEngine(
      new VeloraContextCollector(this.client, weatherLocation),
      { logger: observeContext },
    );

    return engine.build(userId, input);
  }
}
