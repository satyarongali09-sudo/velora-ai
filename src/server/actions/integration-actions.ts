"use server";

import { revalidatePath } from "next/cache";

import { integrationConnectionIdSchema } from "@/features/integrations/schemas";
import type {
  IntegrationConnection,
  IntegrationsData,
} from "@/features/integrations/types";
import { createClient } from "@/lib/supabase/server";
import { IntegrationService } from "@/server/services/integration-service";

function actionError(operation: string, error: unknown): never {
  console.error(`Integration ${operation} failed`, {
    kind: error instanceof Error ? error.name : "unknown",
  });
  throw new Error(`Unable to ${operation} this integration. Please try again.`);
}

async function getIntegrationService() {
  return new IntegrationService(await createClient());
}

export async function listIntegrationsAction(): Promise<IntegrationsData> {
  try {
    return await (await getIntegrationService()).listIntegrations();
  } catch (error) {
    return actionError("load", error);
  }
}

export async function disconnectIntegrationAction(input: {
  id: string;
}): Promise<IntegrationConnection> {
  const parsed = integrationConnectionIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid integration connection.",
    );
  }

  try {
    const connection = await (
      await getIntegrationService()
    ).disconnect(parsed.data.id);
    revalidatePath("/");
    return connection;
  } catch (error) {
    return actionError("disconnect", error);
  }
}
