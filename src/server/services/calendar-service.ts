import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CalendarRangeInput,
  CreateCalendarEventInput,
  UpdateCalendarEventInput,
} from "@/features/calendar/schemas";
import type { CalendarData } from "@/features/calendar/types";
import { CalendarEventRepository } from "@/server/repositories/calendar-event-repository";
import { TaskRepository } from "@/server/repositories/task-repository";
import type { Database } from "@/types/supabase";

export class CalendarService {
  private readonly events: CalendarEventRepository;
  private readonly tasks: TaskRepository;

  constructor(private readonly client: SupabaseClient<Database>) {
    this.events = new CalendarEventRepository(client);
    this.tasks = new TaskRepository(client);
  }

  async listCalendarData(range: CalendarRangeInput): Promise<CalendarData> {
    const userId = await this.getCurrentUserId();
    const [events, dueTasks] = await Promise.all([
      this.events.listForUserInRange(userId, range),
      this.tasks.listDueForUserInRange(userId, range.startsAt, range.endsAt),
    ]);

    return { events, dueTasks };
  }

  async createEvent(input: CreateCalendarEventInput) {
    return this.events.createForUser(await this.getCurrentUserId(), input);
  }

  async updateEvent(input: UpdateCalendarEventInput) {
    return this.events.updateForUser(await this.getCurrentUserId(), input);
  }

  async deleteEvent(id: string): Promise<void> {
    await this.events.softDeleteForUser(await this.getCurrentUserId(), id);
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
