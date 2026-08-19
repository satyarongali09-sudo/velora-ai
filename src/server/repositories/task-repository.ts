import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateTaskInput,
  UpdateTaskInput,
} from "@/features/tasks/schemas";
import type { Task } from "@/features/tasks/types";
import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database } from "@/types/supabase";

type TaskUpdate = Database["public"]["Tables"]["tasks"]["Update"];

const taskColumns =
  "id, user_id, project_id, parent_task_id, title, description, status, priority, due_at, scheduled_start_at, scheduled_end_at, estimated_minutes, completed_at, sort_order, created_at, updated_at, deleted_at";

function normalizeDescription(description: string | null | undefined) {
  return description?.trim() || null;
}

function searchPattern(value: string) {
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}

export class TaskRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async listForUser(userId: string): Promise<Task[]> {
    const { data, error } = await this.client
      .from("tasks")
      .select(taskColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("status", { ascending: true })
      .order("created_at", { ascending: false });

    return throwIfSupabaseError((data ?? []) as Task[], error);
  }

  async listOpenForContext(userId: string, limit: number): Promise<Task[]> {
    const { data, error } = await this.client
      .from("tasks")
      .select(taskColumns)
      .eq("user_id", userId)
      .in("status", ["inbox", "planned", "in_progress"])
      .is("deleted_at", null)
      .order("scheduled_start_at", { ascending: true, nullsFirst: false })
      .order("due_at", { ascending: true, nullsFirst: false })
      .order("updated_at", { ascending: false })
      .limit(limit);

    return throwIfSupabaseError((data ?? []) as Task[], error);
  }

  async searchForUser(userId: string, query: string, limit: number): Promise<Task[]> {
    const pattern = searchPattern(query);
    const { data, error } = await this.client
      .from("tasks")
      .select(taskColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .or(`title.ilike.${pattern},description.ilike.${pattern}`)
      .order("updated_at", { ascending: false })
      .limit(limit);

    return throwIfSupabaseError((data ?? []) as Task[], error);
  }

  async listForProjectForUser(
    userId: string,
    projectId: string,
    limit?: number,
  ): Promise<Task[]> {
    let query = this.client
      .from("tasks")
      .select(taskColumns)
      .eq("user_id", userId)
      .eq("project_id", projectId)
      .is("deleted_at", null)
      .order("status", { ascending: true })
      .order("created_at", { ascending: false });

    if (limit !== undefined) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    return throwIfSupabaseError((data ?? []) as Task[], error);
  }

  async findForUser(userId: string, id: string): Promise<Task> {
    const { data, error } = await this.client
      .from("tasks")
      .select(taskColumns)
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .maybeSingle();

    const task = throwIfSupabaseError(data as Task | null, error);

    if (!task) {
      throw new Error("Task not found or no longer available.");
    }

    return task;
  }

  async listProjectTaskStatusesForUser(
    userId: string,
  ): Promise<Array<Pick<Task, "project_id" | "status">>> {
    const { data, error } = await this.client
      .from("tasks")
      .select("project_id, status")
      .eq("user_id", userId)
      .not("project_id", "is", null)
      .is("deleted_at", null);

    return throwIfSupabaseError(
      (data ?? []) as Array<Pick<Task, "project_id" | "status">>,
      error,
    );
  }

  async listDueForUserInRange(
    userId: string,
    startsAt: string,
    endsAt: string,
  ): Promise<Task[]> {
    const { data, error } = await this.client
      .from("tasks")
      .select(taskColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .not("due_at", "is", null)
      .gte("due_at", startsAt)
      .lt("due_at", endsAt)
      .order("due_at", { ascending: true });

    return throwIfSupabaseError((data ?? []) as Task[], error);
  }

  async createForUser(userId: string, input: CreateTaskInput): Promise<Task> {
    const { data, error } = await this.client
      .from("tasks")
      .insert({
        user_id: userId,
        project_id: input.projectId ?? null,
        title: input.title,
        description: normalizeDescription(input.description),
        priority: input.priority,
        status: input.status,
        due_at: input.dueAt ?? null,
        estimated_minutes: input.estimatedMinutes ?? null,
      })
      .select(taskColumns)
      .single();

    return throwIfSupabaseError(data as Task, error);
  }

  async updateForUser(userId: string, input: UpdateTaskInput): Promise<Task> {
    const update: TaskUpdate = {};

    if (input.title !== undefined) update.title = input.title;
    if (input.description !== undefined) {
      update.description = normalizeDescription(input.description);
    }
    if (input.priority !== undefined) update.priority = input.priority;
    if (input.status !== undefined) {
      update.status = input.status;
      update.completed_at =
        input.status === "completed" ? new Date().toISOString() : null;
    }
    if (input.dueAt !== undefined) update.due_at = input.dueAt;
    if (input.estimatedMinutes !== undefined) {
      update.estimated_minutes = input.estimatedMinutes;
    }

    const { data, error } = await this.client
      .from("tasks")
      .update(update)
      .eq("id", input.id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select(taskColumns)
      .single();

    return throwIfSupabaseError(data as Task, error);
  }

  async completeForUser(userId: string, id: string): Promise<Task> {
    return this.updateForUser(userId, { id, status: "completed" });
  }

  async softDeleteForUser(userId: string, id: string): Promise<void> {
    const { data, error } = await this.client
      .from("tasks")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    throwIfSupabaseError(data, error);

    if (!data) {
      throw new Error("Task not found or no longer available.");
    }
  }

  async restoreForUser(userId: string, id: string): Promise<Task> {
    const { data, error } = await this.client
      .from("tasks")
      .update({ deleted_at: null })
      .eq("id", id)
      .eq("user_id", userId)
      .not("deleted_at", "is", null)
      .select(taskColumns)
      .maybeSingle();

    const task = throwIfSupabaseError(data as Task | null, error);

    if (!task) {
      throw new Error("Task not found or no longer available.");
    }

    return task;
  }
}
