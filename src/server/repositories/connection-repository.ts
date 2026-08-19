import type { SupabaseClient } from "@supabase/supabase-js";

import type { IntegrationConnection } from "@/features/integrations/types";
import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database } from "@/types/supabase";

const connectionColumns =
  "id, provider, display_name, status, last_synced_at, sync_error, created_at, updated_at";
const privateConnectionColumns =
  "id, user_id, provider, display_name, external_account_id, status, credential_reference, last_synced_at, sync_error, metadata, created_at, updated_at, deleted_at";

export type GmailConnection = Pick<
  Database["public"]["Tables"]["connections"]["Row"],
  | "credential_reference"
  | "display_name"
  | "external_account_id"
  | "id"
  | "metadata"
  | "status"
  | "user_id"
>;

export class ConnectionRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async listForUser(userId: string): Promise<IntegrationConnection[]> {
    const { data, error } = await this.client
      .from("connections")
      .select(connectionColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false });

    return throwIfSupabaseError(
      (data ?? []) as IntegrationConnection[],
      error,
    );
  }

  async disconnectForUser(
    userId: string,
    id: string,
  ): Promise<IntegrationConnection> {
    const { data, error } = await this.client
      .from("connections")
      .update({
        credential_reference: null,
        deleted_at: new Date().toISOString(),
        status: "revoked",
      })
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select(connectionColumns)
      .maybeSingle();

    const connection = throwIfSupabaseError(
      data as IntegrationConnection | null,
      error,
    );

    if (!connection) {
      throw new Error("Integration connection not found or already disconnected.");
    }

    return connection;
  }

  async findGmailForUser(
    userId: string,
    connectionId?: string,
  ): Promise<GmailConnection | null> {
    let query = this.client
      .from("connections")
      .select(privateConnectionColumns)
      .eq("user_id", userId)
      .eq("provider", "gmail")
      .is("deleted_at", null);

    if (connectionId) {
      query = query.eq("id", connectionId);
    }

    const { data, error } = await query
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    return throwIfSupabaseError(data as GmailConnection | null, error);
  }

  async upsertGmailForUser(input: {
    credentialReference: string;
    emailAddress: string;
    historyId: string | null;
    scopes: string[];
    userId: string;
  }): Promise<GmailConnection> {
    const { data: existingData, error: existingError } = await this.client
      .from("connections")
      .select(privateConnectionColumns)
      .eq("user_id", input.userId)
      .eq("provider", "gmail")
      .eq("external_account_id", input.emailAddress)
      .maybeSingle();
    const existing = throwIfSupabaseError(
      existingData as GmailConnection | null,
      existingError,
    );
    const metadata = {
      historyId: input.historyId,
      scopes: input.scopes,
    };

    if (existing) {
      const { data, error } = await this.client
        .from("connections")
        .update({
          credential_reference: input.credentialReference,
          deleted_at: null,
          display_name: input.emailAddress,
          metadata,
          status: "active",
          sync_error: null,
        })
        .eq("id", existing.id)
        .eq("user_id", input.userId)
        .select(privateConnectionColumns)
        .single();

      return throwIfSupabaseError(data as GmailConnection, error);
    }

    const { data, error } = await this.client
      .from("connections")
      .insert({
        user_id: input.userId,
        provider: "gmail",
        display_name: input.emailAddress,
        external_account_id: input.emailAddress,
        credential_reference: input.credentialReference,
        metadata,
        status: "active",
      })
      .select(privateConnectionColumns)
      .single();

    return throwIfSupabaseError(data as GmailConnection, error);
  }

  async markGmailSyncedForUser(userId: string, connectionId: string) {
    const { error } = await this.client
      .from("connections")
      .update({
        last_synced_at: new Date().toISOString(),
        status: "active",
        sync_error: null,
      })
      .eq("id", connectionId)
      .eq("user_id", userId)
      .eq("provider", "gmail")
      .is("deleted_at", null);

    throwIfSupabaseError(undefined, error);
  }

  async markGmailSyncErrorForUser(userId: string, connectionId: string) {
    const { error } = await this.client
      .from("connections")
      .update({
        sync_error: "Gmail could not be synced right now.",
      })
      .eq("id", connectionId)
      .eq("user_id", userId)
      .eq("provider", "gmail")
      .is("deleted_at", null);

    throwIfSupabaseError(undefined, error);
  }

  async markGmailRevokedForUser(
    userId: string,
    connectionId: string,
  ) {
    const { error } = await this.client
      .from("connections")
      .update({
        credential_reference: null,
        status: "revoked",
        sync_error: "Gmail authorization is no longer valid.",
      })
      .eq("id", connectionId)
      .eq("user_id", userId)
      .eq("provider", "gmail")
      .is("deleted_at", null);

    throwIfSupabaseError(undefined, error);
  }
}
