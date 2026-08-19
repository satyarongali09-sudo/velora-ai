import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateMemoryInput,
  UpdateMemoryInput,
} from "@/features/memory/schemas";
import type { Memory } from "@/features/memory/types";
import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database } from "@/types/supabase";

type MemoryUpdate = Database["public"]["Tables"]["memories"]["Update"];

const memoryColumns =
  "id, user_id, summary, details, origin, source_reference, occurred_at, importance, metadata, created_at, updated_at, deleted_at";

function searchPattern(value: string) {
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}

function sortMemories(memories: Memory[]) {
  return [...memories].sort((left, right) => {
    if (left.importance !== right.importance) {
      return right.importance - left.importance;
    }

    return (
      new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime()
    );
  });
}

export class MemoryRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async listForUser(userId: string): Promise<Memory[]> {
    const { data, error } = await this.client
      .from("memories")
      .select(memoryColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("importance", { ascending: false })
      .order("updated_at", { ascending: false });

    return throwIfSupabaseError((data ?? []) as Memory[], error);
  }

  async searchForUser(
    userId: string,
    query: string,
    limit?: number,
  ): Promise<Memory[]> {
    const pattern = searchPattern(query);
    const summaryQuery = this.client
      .from("memories")
      .select(memoryColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .ilike("summary", pattern);
    const detailsQuery = this.client
      .from("memories")
      .select(memoryColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .ilike("details", pattern);
    const sourceQuery = this.client
      .from("memories")
      .select(memoryColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .ilike("source_reference", pattern);
    const [summaryResult, detailsResult, sourceResult] = await Promise.all([
      limit === undefined ? summaryQuery : summaryQuery.limit(limit),
      limit === undefined ? detailsQuery : detailsQuery.limit(limit),
      limit === undefined ? sourceQuery : sourceQuery.limit(limit),
    ]);
    const matches = new Map<string, Memory>();

    for (const result of [summaryResult, detailsResult, sourceResult]) {
      const memories = throwIfSupabaseError(
        (result.data ?? []) as Memory[],
        result.error,
      );

      for (const memory of memories) {
        matches.set(memory.id, memory);
      }
    }

    return sortMemories([...matches.values()]);
  }

  async createForUser(
    userId: string,
    input: CreateMemoryInput,
  ): Promise<Memory> {
    const { data, error } = await this.client
      .from("memories")
      .insert({
        user_id: userId,
        summary: input.summary,
        details: input.details,
        source_reference: input.sourceReference,
        occurred_at: input.occurredAt ?? null,
        importance: input.importance,
        origin: "user",
      })
      .select(memoryColumns)
      .single();

    return throwIfSupabaseError(data as Memory, error);
  }

  async updateForUser(
    userId: string,
    input: UpdateMemoryInput,
  ): Promise<Memory> {
    const update: MemoryUpdate = {};

    if (input.summary !== undefined) update.summary = input.summary;
    if (input.details !== undefined) update.details = input.details;
    if (input.sourceReference !== undefined) {
      update.source_reference = input.sourceReference;
    }
    if (input.occurredAt !== undefined) update.occurred_at = input.occurredAt;
    if (input.importance !== undefined) update.importance = input.importance;

    const { data, error } = await this.client
      .from("memories")
      .update(update)
      .eq("id", input.id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select(memoryColumns)
      .maybeSingle();
    const memory = throwIfSupabaseError(data as Memory | null, error);

    if (!memory) {
      throw new Error("Memory not found or no longer available.");
    }

    return memory;
  }

  async softDeleteForUser(userId: string, id: string): Promise<void> {
    const { data, error } = await this.client
      .from("memories")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    throwIfSupabaseError(data, error);

    if (!data) {
      throw new Error("Memory not found or no longer available.");
    }
  }

  async restoreForUser(userId: string, id: string): Promise<Memory> {
    const { data, error } = await this.client
      .from("memories")
      .update({ deleted_at: null })
      .eq("id", id)
      .eq("user_id", userId)
      .not("deleted_at", "is", null)
      .select(memoryColumns)
      .maybeSingle();
    const memory = throwIfSupabaseError(data as Memory | null, error);

    if (!memory) {
      throw new Error("Memory not found or no longer available.");
    }

    return memory;
  }
}
