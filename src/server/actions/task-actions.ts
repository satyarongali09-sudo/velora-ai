"use server";

import { revalidatePath } from "next/cache";

import {
  createTaskSchema,
  taskIdSchema,
  updateTaskSchema,
  type CreateTaskInput,
  type UpdateTaskInput,
} from "@/features/tasks/schemas";
import type { Task } from "@/features/tasks/types";
import { createClient } from "@/lib/supabase/server";
import { TaskService } from "@/server/services/task-service";
import { isDemoModeEnabled, withDemoReadFallback } from "@/server/demo/demo-mode";
import {
  completeDemoTask,
  createDemoTask,
  deleteDemoTask,
  getDemoTasks,
  isDemoTaskId,
  mergeDemoTasks,
  restoreDemoTask,
  updateDemoTask,
} from "@/server/demo/demo-workspace";

function actionError(operation: string, error: unknown): never {
  console.error(`Task ${operation} failed`, error);
  throw new Error(`Unable to ${operation} this task. Please try again.`);
}

async function getTaskService() {
  return new TaskService(await createClient());
}

export async function listTasksAction(): Promise<Task[]> {
  try {
    const tasks = await withDemoReadFallback({
      label: "tasks",
      live: async () => (await getTaskService()).listTasks(),
      demo: getDemoTasks,
      empty: (tasks) => tasks.length === 0,
    });

    return isDemoModeEnabled() ? mergeDemoTasks(tasks) : tasks;
  } catch (error) {
    return actionError("load", error);
  }
}

export async function createTaskAction(input: CreateTaskInput): Promise<Task> {
  const parsed = createTaskSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid task data.");
  }

  try {
    const task = await (await getTaskService()).createTask(parsed.data);
    revalidatePath("/");
    return task;
  } catch (error) {
    if (isDemoModeEnabled()) return createDemoTask(parsed.data);
    return actionError("create", error);
  }
}

export async function updateTaskAction(input: UpdateTaskInput): Promise<Task> {
  const parsed = updateTaskSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid task data.");
  }

  if (isDemoModeEnabled() && isDemoTaskId(parsed.data.id)) {
    return updateDemoTask(parsed.data);
  }

  try {
    const task = await (await getTaskService()).updateTask(parsed.data);
    revalidatePath("/");
    return task;
  } catch (error) {
    return actionError("update", error);
  }
}

export async function completeTaskAction(input: { id: string }): Promise<Task> {
  const parsed = taskIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid task identifier.",
    );
  }

  if (isDemoModeEnabled() && isDemoTaskId(parsed.data.id)) {
    return completeDemoTask(parsed.data.id);
  }

  try {
    const task = await (await getTaskService()).completeTask(parsed.data.id);
    revalidatePath("/");
    return task;
  } catch (error) {
    return actionError("complete", error);
  }
}

export async function deleteTaskAction(input: { id: string }): Promise<void> {
  const parsed = taskIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid task identifier.",
    );
  }

  if (isDemoModeEnabled() && isDemoTaskId(parsed.data.id)) {
    deleteDemoTask(parsed.data.id);
    return;
  }

  try {
    await (await getTaskService()).deleteTask(parsed.data.id);
    revalidatePath("/");
  } catch (error) {
    return actionError("delete", error);
  }
}

export async function restoreTaskAction(input: { id: string }): Promise<Task> {
  const parsed = taskIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid task identifier.",
    );
  }

  if (isDemoModeEnabled() && isDemoTaskId(parsed.data.id)) {
    return restoreDemoTask(parsed.data.id);
  }

  try {
    const task = await (await getTaskService()).restoreTask(parsed.data.id);
    revalidatePath("/");
    return task;
  } catch (error) {
    return actionError("restore", error);
  }
}
