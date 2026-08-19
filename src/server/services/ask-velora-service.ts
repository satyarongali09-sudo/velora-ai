import type { SupabaseClient } from "@supabase/supabase-js";

import type { AskVeloraRequestInput } from "@/features/ai/schemas";
import {
  AskVeloraCoordinator,
  type AskVeloraResponse,
} from "@/server/ai/ask-velora-core";
import {
  DeterministicVeloraProvider,
  ResilientAiProvider,
} from "@/server/ai/deterministic-provider";
import { GeminiProvider } from "@/server/ai/gemini-provider";
import { isDemoModeEnabled } from "@/server/demo/demo-mode";
import { DemoResilientContextBuilder } from "@/server/demo/demo-context";
import { ActionProposalService } from "@/server/services/action-proposal-service";
import { ContextService } from "@/server/services/context-service";
import type { Database } from "@/types/supabase";

export class AskVeloraService {
  private readonly coordinator: AskVeloraCoordinator;

  constructor(client: SupabaseClient<Database>) {
    const gemini = new GeminiProvider();
    const provider = isDemoModeEnabled()
      ? new ResilientAiProvider(gemini, new DeterministicVeloraProvider())
      : gemini;

    const context = new ContextService(client);

    this.coordinator = new AskVeloraCoordinator(
      isDemoModeEnabled() ? new DemoResilientContextBuilder(context) : context,
      provider,
      undefined,
      new ActionProposalService(client),
    );
  }

  async ask(input: AskVeloraRequestInput): Promise<AskVeloraResponse> {
    return this.coordinator.ask(input);
  }
}
