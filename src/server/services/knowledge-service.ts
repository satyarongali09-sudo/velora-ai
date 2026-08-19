import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateKnowledgeNoteInput,
  KnowledgeSearchInput,
  UpdateKnowledgeNoteInput,
} from "@/features/knowledge/schemas";
import type {
  KnowledgeDashboardSummary,
  KnowledgeData,
  KnowledgeNote,
} from "@/features/knowledge/types";
import { KnowledgeNoteRepository } from "@/server/repositories/knowledge-note-repository";
import type { Database } from "@/types/supabase";

function createSummary(notes: KnowledgeNote[]): KnowledgeDashboardSummary {
  const latestNote = notes.reduce<KnowledgeNote | null>((latest, note) => {
    if (!latest) return note;

    return new Date(note.updated_at).getTime() >
      new Date(latest.updated_at).getTime()
      ? note
      : latest;
  }, null);

  return {
    latestNote,
    noteCount: notes.length,
  };
}

export class KnowledgeService {
  private readonly repository: KnowledgeNoteRepository;

  constructor(private readonly client: SupabaseClient<Database>) {
    this.repository = new KnowledgeNoteRepository(client);
  }

  async listKnowledgeData(input: KnowledgeSearchInput): Promise<KnowledgeData> {
    const userId = await this.getCurrentUserId();
    const notes = input.query
      ? await this.repository.searchForUser(userId, input.query)
      : await this.repository.listForUser(userId);

    return { notes, summary: createSummary(notes) };
  }

  async getDashboardSummary(): Promise<KnowledgeDashboardSummary> {
    const notes = await this.repository.listForUser(
      await this.getCurrentUserId(),
    );

    return createSummary(notes);
  }

  async createNote(input: CreateKnowledgeNoteInput) {
    return this.repository.createForUser(await this.getCurrentUserId(), input);
  }

  async updateNote(input: UpdateKnowledgeNoteInput) {
    return this.repository.updateForUser(await this.getCurrentUserId(), input);
  }

  async deleteNote(id: string): Promise<void> {
    await this.repository.softDeleteForUser(await this.getCurrentUserId(), id);
  }

  async restoreNote(id: string) {
    return this.repository.restoreForUser(await this.getCurrentUserId(), id);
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
