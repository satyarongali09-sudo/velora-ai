import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateTaskInput,
  UpdateTaskInput,
} from "@/features/tasks/schemas";
import type { Task } from "@/features/tasks/types";
import { TaskRepository } from "@/server/repositories/task-repository";
import type { Database } from "@/types/supabase";

export class TaskService {
  private readonly repository: TaskRepository;

  constructor(private readonly client: SupabaseClient<Database>) {
    this.repository = new TaskRepository(client);
  }

  async listTasks(): Promise<Task[]> {
    return this.repository.listForUser(await this.getCurrentUserId());
  }

  async createTask(input: CreateTaskInput): Promise<Task> {
    return this.repository.createForUser(await this.getCurrentUserId(), input);
  }

  async updateTask(input: UpdateTaskInput): Promise<Task> {
    return this.repository.updateForUser(await this.getCurrentUserId(), input);
  }

  async completeTask(id: string): Promise<Task> {
    return this.repository.completeForUser(await this.getCurrentUserId(), id);
  }

  async deleteTask(id: string): Promise<void> {
    await this.repository.softDeleteForUser(await this.getCurrentUserId(), id);
  }

  async restoreTask(id: string): Promise<Task> {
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
