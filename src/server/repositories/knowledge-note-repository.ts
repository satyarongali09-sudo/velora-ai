import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateKnowledgeNoteInput,
  UpdateKnowledgeNoteInput,
} from "@/features/knowledge/schemas";
import type { KnowledgeNote } from "@/features/knowledge/types";
import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database } from "@/types/supabase";

type NoteUpdate = Database["public"]["Tables"]["notes"]["Update"];

const noteColumns =
  "id, user_id, project_id, title, content, is_pinned, metadata, created_at, updated_at, deleted_at";

function searchPattern(value: string) {
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}

function sortNotes(notes: KnowledgeNote[]) {
  return [...notes].sort((left, right) => {
    if (left.is_pinned !== right.is_pinned) {
      return Number(right.is_pinned) - Number(left.is_pinned);
    }

    return (
      new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime()
    );
  });
}

export class KnowledgeNoteRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async listForUser(userId: string): Promise<KnowledgeNote[]> {
    const { data, error } = await this.client
      .from("notes")
      .select(noteColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("is_pinned", { ascending: false })
      .order("updated_at", { ascending: false });

    return throwIfSupabaseError((data ?? []) as KnowledgeNote[], error);
  }

  async searchForUser(
    userId: string,
    query: string,
    limit?: number,
  ): Promise<KnowledgeNote[]> {
    const pattern = searchPattern(query);
    const titleQuery = this.client
      .from("notes")
      .select(noteColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .ilike("title", pattern);
    const contentQuery = this.client
      .from("notes")
      .select(noteColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .ilike("content", pattern);
    const [titleResult, contentResult] = await Promise.all([
      limit === undefined ? titleQuery : titleQuery.limit(limit),
      limit === undefined ? contentQuery : contentQuery.limit(limit),
    ]);
    const titleMatches = throwIfSupabaseError(
      (titleResult.data ?? []) as KnowledgeNote[],
      titleResult.error,
    );
    const contentMatches = throwIfSupabaseError(
      (contentResult.data ?? []) as KnowledgeNote[],
      contentResult.error,
    );
    const matches = new Map<string, KnowledgeNote>();

    for (const note of [...titleMatches, ...contentMatches]) {
      matches.set(note.id, note);
    }

    return sortNotes([...matches.values()]);
  }

  async createForUser(
    userId: string,
    input: CreateKnowledgeNoteInput,
  ): Promise<KnowledgeNote> {
    const { data, error } = await this.client
      .from("notes")
      .insert({
        user_id: userId,
        title: input.title,
        content: input.content,
        is_pinned: input.isPinned,
      })
      .select(noteColumns)
      .single();

    return throwIfSupabaseError(data as KnowledgeNote, error);
  }

  async updateForUser(
    userId: string,
    input: UpdateKnowledgeNoteInput,
  ): Promise<KnowledgeNote> {
    const update: NoteUpdate = {};

    if (input.title !== undefined) update.title = input.title;
    if (input.content !== undefined) update.content = input.content;
    if (input.isPinned !== undefined) update.is_pinned = input.isPinned;

    const { data, error } = await this.client
      .from("notes")
      .update(update)
      .eq("id", input.id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select(noteColumns)
      .maybeSingle();
    const note = throwIfSupabaseError(data as KnowledgeNote | null, error);

    if (!note) {
      throw new Error("Note not found or no longer available.");
    }

    return note;
  }

  async softDeleteForUser(userId: string, id: string): Promise<void> {
    const { data, error } = await this.client
      .from("notes")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    throwIfSupabaseError(data, error);

    if (!data) {
      throw new Error("Note not found or no longer available.");
    }
  }

  async restoreForUser(userId: string, id: string): Promise<KnowledgeNote> {
    const { data, error } = await this.client
      .from("notes")
      .update({ deleted_at: null })
      .eq("id", id)
      .eq("user_id", userId)
      .not("deleted_at", "is", null)
      .select(noteColumns)
      .maybeSingle();
    const note = throwIfSupabaseError(data as KnowledgeNote | null, error);

    if (!note) {
      throw new Error("Note not found or no longer available.");
    }

    return note;
  }
}
