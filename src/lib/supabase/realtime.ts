import type {
  RealtimeChannel,
  RealtimePostgresChangesPayload,
  SupabaseClient,
} from "@supabase/supabase-js";

import type { Database } from "@/types/supabase";

type SupabaseAppClient = SupabaseClient<Database>;

export type RealtimeEvent = "INSERT" | "UPDATE" | "DELETE" | "*";

export type RealtimeSubscriptionOptions = {
  schema?: string;
  table: string;
  event?: RealtimeEvent;
  filter?: string;
};

export function subscribeToTable<Row extends Record<string, unknown>>(
  client: SupabaseAppClient,
  channelName: string,
  options: RealtimeSubscriptionOptions,
  onChange: (payload: RealtimePostgresChangesPayload<Row>) => void,
): RealtimeChannel {
  return client
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: options.event ?? "*",
        schema: options.schema ?? "public",
        table: options.table,
        filter: options.filter,
      },
      onChange,
    )
    .subscribe();
}

export async function unsubscribeFromChannel(
  client: SupabaseAppClient,
  channel: RealtimeChannel,
) {
  return client.removeChannel(channel);
}
