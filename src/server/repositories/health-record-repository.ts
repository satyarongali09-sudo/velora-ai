import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateHealthRecordInput,
  UpdateHealthRecordInput,
} from "@/features/health/schemas";
import type { HealthRecord } from "@/features/health/types";
import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database } from "@/types/supabase";

type HealthRecordUpdate =
  Database["public"]["Tables"]["health_records"]["Update"];

const healthRecordColumns =
  "id, user_id, record_type, value, unit, recorded_at, note, source, metadata, created_at, updated_at, deleted_at";

function normalizeText(value: string | null | undefined) {
  return value?.trim() || null;
}

export class HealthRecordRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async listForUser(userId: string, limit?: number): Promise<HealthRecord[]> {
    let query = this.client
      .from("health_records")
      .select(healthRecordColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("recorded_at", { ascending: false })
      .order("created_at", { ascending: false });

    if (limit !== undefined) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    return throwIfSupabaseError((data ?? []) as HealthRecord[], error);
  }

  async createForUser(
    userId: string,
    input: CreateHealthRecordInput,
  ): Promise<HealthRecord> {
    const { data, error } = await this.client
      .from("health_records")
      .insert({
        user_id: userId,
        record_type: input.recordType,
        value: input.value ?? null,
        unit: normalizeText(input.unit),
        recorded_at: input.recordedAt,
        note: normalizeText(input.note),
        source: normalizeText(input.source),
      })
      .select(healthRecordColumns)
      .single();

    return throwIfSupabaseError(data as HealthRecord, error);
  }

  async updateForUser(
    userId: string,
    input: UpdateHealthRecordInput,
  ): Promise<HealthRecord> {
    const update: HealthRecordUpdate = {};

    if (input.recordType !== undefined) update.record_type = input.recordType;
    if (input.value !== undefined) update.value = input.value;
    if (input.unit !== undefined) update.unit = normalizeText(input.unit);
    if (input.recordedAt !== undefined) update.recorded_at = input.recordedAt;
    if (input.note !== undefined) update.note = normalizeText(input.note);
    if (input.source !== undefined) update.source = normalizeText(input.source);

    const { data, error } = await this.client
      .from("health_records")
      .update(update)
      .eq("id", input.id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select(healthRecordColumns)
      .maybeSingle();

    const record = throwIfSupabaseError(data as HealthRecord | null, error);

    if (!record) {
      throw new Error("Health record not found or no longer available.");
    }

    return record;
  }

  async softDeleteForUser(userId: string, id: string): Promise<void> {
    const { data, error } = await this.client
      .from("health_records")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    throwIfSupabaseError(data, error);

    if (!data) {
      throw new Error("Health record not found or no longer available.");
    }
  }

  async restoreForUser(userId: string, id: string): Promise<HealthRecord> {
    const { data, error } = await this.client
      .from("health_records")
      .update({ deleted_at: null })
      .eq("id", id)
      .eq("user_id", userId)
      .not("deleted_at", "is", null)
      .select(healthRecordColumns)
      .maybeSingle();

    const record = throwIfSupabaseError(data as HealthRecord | null, error);

    if (!record) {
      throw new Error("Health record not found or no longer available.");
    }

    return record;
  }
}
