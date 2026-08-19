import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  GlobalSearchInput,
  GlobalSearchResult,
} from "@/services/global-search-contract";
import { CalendarEventRepository } from "@/server/repositories/calendar-event-repository";
import { EmailMessageRepository } from "@/server/repositories/email-message-repository";
import { KnowledgeNoteRepository } from "@/server/repositories/knowledge-note-repository";
import { MemoryRepository } from "@/server/repositories/memory-repository";
import { TaskRepository } from "@/server/repositories/task-repository";
import type { Database } from "@/types/supabase";

const RESULTS_PER_SOURCE = 6;

function clip(value: string | null, maximum = 160) {
  const normalized = value?.replace(/\s+/g, " ").trim() ?? "";
  return normalized.length > maximum
    ? `${normalized.slice(0, maximum - 3).trimEnd()}...`
    : normalized;
}

export class GlobalSearchService {
  private readonly calendar: CalendarEventRepository;
  private readonly emails: EmailMessageRepository;
  private readonly memories: MemoryRepository;
  private readonly notes: KnowledgeNoteRepository;
  private readonly tasks: TaskRepository;

  constructor(private readonly client: SupabaseClient<Database>) {
    this.calendar = new CalendarEventRepository(client);
    this.emails = new EmailMessageRepository(client);
    this.memories = new MemoryRepository(client);
    this.notes = new KnowledgeNoteRepository(client);
    this.tasks = new TaskRepository(client);
  }

  async search(input: GlobalSearchInput): Promise<GlobalSearchResult[]> {
    const userId = await this.getCurrentUserId();
    const [tasks, notes, memories, events, emails] = await Promise.all([
      this.tasks.searchForUser(userId, input.query, RESULTS_PER_SOURCE),
      this.notes.searchForUser(userId, input.query, RESULTS_PER_SOURCE),
      this.memories.searchForUser(userId, input.query, RESULTS_PER_SOURCE),
      this.calendar.searchForUser(userId, input.query, RESULTS_PER_SOURCE),
      this.emails.searchForContext(userId, input.query, RESULTS_PER_SOURCE),
    ]);

    return [
      ...tasks.map((task) => ({
        id: task.id,
        source: "task" as const,
        module: "tasks" as const,
        title: task.title,
        description: clip(task.description) || `${task.priority} priority task`,
        occurredAt: task.due_at ?? task.updated_at,
      })),
      ...notes.map((note) => ({
        id: note.id,
        source: "note" as const,
        module: "knowledge" as const,
        title: note.title,
        description: clip(note.content),
        occurredAt: note.updated_at,
      })),
      ...memories.map((memory) => ({
        id: memory.id,
        source: "memory" as const,
        module: "memory" as const,
        title: memory.summary,
        description: clip(memory.details) || "Saved personal memory",
        occurredAt: memory.occurred_at ?? memory.updated_at,
      })),
      ...events.map((event) => ({
        id: event.id,
        source: "calendar" as const,
        module: "calendar" as const,
        title: event.title,
        description: clip(event.description) || event.location || "Calendar event",
        occurredAt: event.starts_at,
      })),
      ...emails.map((email) => ({
        id: email.id,
        source: "email" as const,
        module: "email" as const,
        title: email.subject || "(No subject)",
        description: `${clip(email.sender, 80) || "Unknown sender"}${email.snippet ? ` - ${clip(email.snippet)}` : ""}`,
        occurredAt: email.received_at,
      })),
    ].sort(
      (left, right) =>
        new Date(right.occurredAt ?? 0).getTime() -
        new Date(left.occurredAt ?? 0).getTime(),
    );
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
