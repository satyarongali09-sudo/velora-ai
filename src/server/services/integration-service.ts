import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  GmailIntegrationDiagnostics,
  IntegrationsData,
} from "@/features/integrations/types";
import { getGmailConfigurationStatus } from "@/server/integrations/gmail/gmail-oauth";
import { listIntegrationProviderAvailability } from "@/server/integrations/provider-registry";
import { ConnectionRepository } from "@/server/repositories/connection-repository";
import { EmailMessageRepository } from "@/server/repositories/email-message-repository";
import { GmailEmailService } from "@/server/services/gmail-email-service";
import type { Database } from "@/types/supabase";

export class IntegrationService {
  private readonly repository: ConnectionRepository;

  constructor(private readonly client: SupabaseClient<Database>) {
    this.repository = new ConnectionRepository(client);
  }

  async listIntegrations(): Promise<IntegrationsData> {
    const userId = await this.getCurrentUserId();
    const connections = await this.repository.listForUser(userId);
    const gmailConnection = connections.find(
      (connection) => connection.provider === "gmail",
    );
    const configuration = getGmailConfigurationStatus();
    const emailRepository = new EmailMessageRepository(this.client);
    const migration = await emailRepository.getMigrationStatus();
    let emailCount: number | null = null;
    if (gmailConnection && migration === "present") {
      try {
        emailCount = await emailRepository.countForConnection(
          userId,
          gmailConnection.id,
        );
      } catch {
        emailCount = null;
      }
    }
    const gmailSyncStatus = !gmailConnection
      ? "not_connected"
      : gmailConnection.status === "revoked"
        ? "reconnect_required"
        : gmailConnection.sync_error
          ? "sync_failed"
          : gmailConnection.last_synced_at
            ? "synced"
            : "ready_to_sync";
    const gmailDiagnostics: GmailIntegrationDiagnostics = {
      configuration: configuration.configured ? "configured" : "missing",
      connection:
        gmailConnection && gmailConnection.status !== "revoked"
          ? "connected"
          : "disconnected",
      emailCount,
      lastSyncedAt: gmailConnection?.last_synced_at ?? null,
      migration,
      missingEnvironmentVariables: [...configuration.missingEnvironmentVariables],
      syncStatus: gmailSyncStatus,
    };

    return {
      connections,
      gmailDiagnostics,
      providers: listIntegrationProviderAvailability(),
    };
  }

  async disconnect(id: string) {
    const userId = await this.getCurrentUserId();
    const gmailConnection = await this.repository.findGmailForUser(userId, id);

    if (gmailConnection) {
      return new GmailEmailService(this.client).disconnectForUser(userId, id);
    }

    return this.repository.disconnectForUser(userId, id);
  }

  private async getCurrentUserId(): Promise<string> {
    const { data, error } = await this.client.auth.getClaims();
    const userId = data?.claims?.sub;

    if (error || typeof userId !== "string") {
      throw new Error("Your session has expired. Please sign in again.");
    }

    return userId;
  }
}
