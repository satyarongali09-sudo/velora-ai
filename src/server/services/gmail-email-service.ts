import type { SupabaseClient } from "@supabase/supabase-js";

import type { GmailSyncInput } from "@/features/email/schemas";
import type { EmailListInput } from "@/features/email/schemas";
import { GmailApiError, GmailClient } from "@/server/integrations/gmail/gmail-client";
import {
  GmailConnectionError,
  requireActiveGmailConnection,
  tokensNeedRefresh,
} from "@/server/integrations/gmail/gmail-connection-core";
import { unsealGmailTokens, sealGmailTokens } from "@/server/integrations/gmail/gmail-credentials";
import { GmailOAuthError } from "@/server/integrations/gmail/gmail-oauth";
import type { GmailEmailPage } from "@/server/integrations/gmail/types";
import type { EmailListData, EmailMessage } from "@/features/email/types";
import { ConnectionRepository } from "@/server/repositories/connection-repository";
import { EmailMessageRepository } from "@/server/repositories/email-message-repository";
import type { Database } from "@/types/supabase";

export class GmailEmailService {
  private readonly connections: ConnectionRepository;
  private readonly emails: EmailMessageRepository;
  private readonly gmail: GmailClient;

  constructor(
    private readonly client: SupabaseClient<Database>,
    gmail = new GmailClient(),
  ) {
    this.connections = new ConnectionRepository(client);
    this.emails = new EmailMessageRepository(client);
    this.gmail = gmail;
  }

  async syncRecentEmails(input: GmailSyncInput = {}): Promise<GmailEmailPage> {
    return this.syncRecentEmailsForUser(await this.getCurrentUserId(), input);
  }

  async listEmails(input: EmailListInput): Promise<EmailListData> {
    return this.emails.listForUser(await this.getCurrentUserId(), input);
  }

  async getEmail(id: string): Promise<EmailMessage> {
    return this.emails.findForUser(await this.getCurrentUserId(), id);
  }

  async syncRecentEmailsForUser(
    userId: string,
    input: GmailSyncInput = {},
  ): Promise<GmailEmailPage> {
    const connection = await this.connections.findGmailForUser(userId);
    if (!connection) {
      throw new GmailConnectionError(
        "NOT_CONNECTED",
        "Connect Gmail before syncing email context.",
      );
    }

    const credentialReference = requireActiveGmailConnection({
      credentialReference: connection.credential_reference,
      status: connection.status,
    });
    let tokens = unsealGmailTokens(credentialReference);

    try {
      if (tokensNeedRefresh(tokens)) {
        tokens = await this.gmail.refreshTokens(tokens);
        await this.connections.upsertGmailForUser({
          credentialReference: sealGmailTokens(tokens),
          emailAddress:
            connection.external_account_id ?? connection.display_name,
          historyId: null,
          scopes: tokens.scopes,
          userId,
        });
      }

      const page = await this.gmail.listRecentEmails(tokens.accessToken, input);
      await this.emails.upsertForConnection(userId, connection.id, page.emails);
      await this.connections.markGmailSyncedForUser(userId, connection.id);
      return page;
    } catch (error) {
      if (
        (error instanceof GmailApiError && error.code === "TOKEN_INVALID") ||
        (error instanceof GmailOAuthError &&
          error.code === "TOKEN_REFRESH_FAILED")
      ) {
        await this.connections.markGmailRevokedForUser(userId, connection.id);
        throw new GmailConnectionError(
          "CONNECTION_REVOKED",
          "Gmail authorization needs to be connected again.",
        );
      }

      if (error instanceof GmailApiError && error.code === "REQUEST_FAILED") {
        await this.connections.markGmailSyncErrorForUser(userId, connection.id);
      }

      throw error;
    }
  }

  async disconnectForUser(userId: string, connectionId: string) {
    const connection = await this.connections.findGmailForUser(userId, connectionId);
    if (!connection) {
      throw new GmailConnectionError("NOT_CONNECTED", "Gmail is not connected.");
    }

    if (connection.credential_reference) {
      try {
        await this.gmail.revoke(
          unsealGmailTokens(connection.credential_reference).refreshToken,
        );
      } catch {
        // Local revocation still removes Velora's access if Google cannot be reached.
      }
    }

    await this.emails.archiveForConnection(userId, connection.id);
    return this.connections.disconnectForUser(userId, connection.id);
  }

  private async getCurrentUserId() {
    const { data, error } = await this.client.auth.getClaims();
    const userId = data?.claims?.sub;
    if (error || typeof userId !== "string") {
      throw new Error("Your session has expired. Please sign in again.");
    }

    return userId;
  }
}
