"use server";

import { revalidatePath } from "next/cache";

import {
  createMemorySchema,
  memoryIdSchema,
  memorySearchSchema,
  updateMemorySchema,
  type CreateMemoryInput,
  type MemorySearchInput,
  type UpdateMemoryInput,
} from "@/features/memory/schemas";
import type { Memory, MemoryData } from "@/features/memory/types";
import { createClient } from "@/lib/supabase/server";
import { MemoryService } from "@/server/services/memory-service";
import { withDemoReadFallback } from "@/server/demo/demo-mode";
import { getDemoMemoryData } from "@/server/demo/demo-workspace";

function actionError(operation: string, error: unknown): never {
  console.error(`Memory ${operation} failed`, error);
  throw new Error(`Unable to ${operation} this memory. Please try again.`);
}

async function getMemoryService() {
  return new MemoryService(await createClient());
}

export async function listMemoryDataAction(
  input: MemorySearchInput,
): Promise<MemoryData> {
  const parsed = memorySearchSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid search.");
  }

  try {
    return await withDemoReadFallback({
      label: "memories",
      live: async () => (await getMemoryService()).listMemoryData(parsed.data),
      demo: () => getDemoMemoryData(parsed.data.query),
      empty: (data) => !parsed.data.query && data.memories.length === 0,
    });
  } catch (error) {
    return actionError("load", error);
  }
}

export async function createMemoryAction(
  input: CreateMemoryInput,
): Promise<Memory> {
  const parsed = createMemorySchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid memory data.");
  }

  try {
    const memory = await (await getMemoryService()).createMemory(parsed.data);
    revalidatePath("/");
    return memory;
  } catch (error) {
    return actionError("create", error);
  }
}

export async function updateMemoryAction(
  input: UpdateMemoryInput,
): Promise<Memory> {
  const parsed = updateMemorySchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid memory data.");
  }

  try {
    const memory = await (await getMemoryService()).updateMemory(parsed.data);
    revalidatePath("/");
    return memory;
  } catch (error) {
    return actionError("update", error);
  }
}

export async function deleteMemoryAction(input: { id: string }): Promise<void> {
  const parsed = memoryIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid memory identifier.",
    );
  }

  try {
    await (await getMemoryService()).deleteMemory(parsed.data.id);
    revalidatePath("/");
  } catch (error) {
    return actionError("archive", error);
  }
}

export async function restoreMemoryAction(input: {
  id: string;
}): Promise<Memory> {
  const parsed = memoryIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid memory identifier.",
    );
  }

  try {
    const memory = await (
      await getMemoryService()
    ).restoreMemory(parsed.data.id);
    revalidatePath("/");
    return memory;
  } catch (error) {
    return actionError("restore", error);
  }
}
