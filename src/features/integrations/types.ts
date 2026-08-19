import type { Database } from "@/types/supabase";

export type IntegrationConnection = Pick<
  Database["public"]["Tables"]["connections"]["Row"],
  | "created_at"
  | "display_name"
  | "id"
  | "last_synced_at"
  | "provider"
  | "status"
  | "sync_error"
  | "updated_at"
>;

export type IntegrationProviderAvailability = {
  configured: boolean;
  provider: string;
  status: "available" | "coming_soon";
};

export type GmailIntegrationDiagnostics = {
  configuration: "configured" | "missing";
  connection: "connected" | "disconnected";
  emailCount: number | null;
  lastSyncedAt: string | null;
  migration: "missing" | "present" | "unknown";
  missingEnvironmentVariables: string[];
  syncStatus:
    | "not_connected"
    | "ready_to_sync"
    | "reconnect_required"
    | "sync_failed"
    | "synced";
};

export type IntegrationsData = {
  connections: IntegrationConnection[];
  gmailDiagnostics: GmailIntegrationDiagnostics;
  providers: IntegrationProviderAvailability[];
};
