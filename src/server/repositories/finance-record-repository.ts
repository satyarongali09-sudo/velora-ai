import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateFinanceRecordInput,
  UpdateFinanceRecordInput,
} from "@/features/finance/schemas";
import type { FinanceRecord } from "@/features/finance/types";
import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database } from "@/types/supabase";

type FinanceRecordUpdate =
  Database["public"]["Tables"]["finance_records"]["Update"];

const financeRecordColumns =
  "id, user_id, record_type, amount, currency, category, occurred_at, note, metadata, created_at, updated_at, deleted_at";

function normalizeText(value: string | null | undefined) {
  return value?.trim() || null;
}

export class FinanceRecordRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async listForUser(userId: string, limit?: number): Promise<FinanceRecord[]> {
    let query = this.client
      .from("finance_records")
      .select(financeRecordColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("occurred_at", { ascending: false })
      .order("created_at", { ascending: false });

    if (limit !== undefined) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    return throwIfSupabaseError((data ?? []) as FinanceRecord[], error);
  }

  async createForUser(
    userId: string,
    input: CreateFinanceRecordInput,
  ): Promise<FinanceRecord> {
    const { data, error } = await this.client
      .from("finance_records")
      .insert({
        user_id: userId,
        record_type: input.recordType,
        amount: input.amount,
        currency: input.currency,
        category: normalizeText(input.category),
        occurred_at: input.occurredAt,
        note: normalizeText(input.note),
      })
      .select(financeRecordColumns)
      .single();

    return throwIfSupabaseError(data as FinanceRecord, error);
  }

  async updateForUser(
    userId: string,
    input: UpdateFinanceRecordInput,
  ): Promise<FinanceRecord> {
    const update: FinanceRecordUpdate = {};

    if (input.recordType !== undefined) update.record_type = input.recordType;
    if (input.amount !== undefined) update.amount = input.amount;
    if (input.currency !== undefined) update.currency = input.currency;
    if (input.category !== undefined) {
      update.category = normalizeText(input.category);
    }
    if (input.occurredAt !== undefined) update.occurred_at = input.occurredAt;
    if (input.note !== undefined) update.note = normalizeText(input.note);

    const { data, error } = await this.client
      .from("finance_records")
      .update(update)
      .eq("id", input.id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select(financeRecordColumns)
      .maybeSingle();

    const record = throwIfSupabaseError(data as FinanceRecord | null, error);

    if (!record) {
      throw new Error("Transaction not found or no longer available.");
    }

    return record;
  }

  async softDeleteForUser(userId: string, id: string): Promise<void> {
    const { data, error } = await this.client
      .from("finance_records")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    throwIfSupabaseError(data, error);

    if (!data) {
      throw new Error("Transaction not found or no longer available.");
    }
  }

  async restoreForUser(userId: string, id: string): Promise<FinanceRecord> {
    const { data, error } = await this.client
      .from("finance_records")
      .update({ deleted_at: null })
      .eq("id", id)
      .eq("user_id", userId)
      .not("deleted_at", "is", null)
      .select(financeRecordColumns)
      .maybeSingle();

    const record = throwIfSupabaseError(data as FinanceRecord | null, error);

    if (!record) {
      throw new Error("Transaction not found or no longer available.");
    }

    return record;
  }
}
