"use server";

import { revalidatePath } from "next/cache";

import {
  createKnowledgeNoteSchema,
  knowledgeNoteIdSchema,
  knowledgeSearchSchema,
  updateKnowledgeNoteSchema,
  type CreateKnowledgeNoteInput,
  type KnowledgeSearchInput,
  type UpdateKnowledgeNoteInput,
} from "@/features/knowledge/schemas";
import type { KnowledgeData, KnowledgeNote } from "@/features/knowledge/types";
import { createClient } from "@/lib/supabase/server";
import { KnowledgeService } from "@/server/services/knowledge-service";
import { withDemoReadFallback } from "@/server/demo/demo-mode";
import { getDemoKnowledgeData } from "@/server/demo/demo-workspace";

function actionError(operation: string, error: unknown): never {
  console.error(`Knowledge ${operation} failed`, error);
  throw new Error(`Unable to ${operation} this note. Please try again.`);
}

async function getKnowledgeService() {
  return new KnowledgeService(await createClient());
}

export async function listKnowledgeDataAction(
  input: KnowledgeSearchInput,
): Promise<KnowledgeData> {
  const parsed = knowledgeSearchSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid search.");
  }

  try {
    return await withDemoReadFallback({
      label: "notes",
      live: async () => (await getKnowledgeService()).listKnowledgeData(parsed.data),
      demo: () => getDemoKnowledgeData(parsed.data.query),
      empty: (data) => !parsed.data.query && data.notes.length === 0,
    });
  } catch (error) {
    return actionError("load", error);
  }
}

export async function createKnowledgeNoteAction(
  input: CreateKnowledgeNoteInput,
): Promise<KnowledgeNote> {
  const parsed = createKnowledgeNoteSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid note data.");
  }

  try {
    const note = await (await getKnowledgeService()).createNote(parsed.data);
    revalidatePath("/");
    return note;
  } catch (error) {
    return actionError("create", error);
  }
}

export async function updateKnowledgeNoteAction(
  input: UpdateKnowledgeNoteInput,
): Promise<KnowledgeNote> {
  const parsed = updateKnowledgeNoteSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid note data.");
  }

  try {
    const note = await (await getKnowledgeService()).updateNote(parsed.data);
    revalidatePath("/");
    return note;
  } catch (error) {
    return actionError("update", error);
  }
}

export async function deleteKnowledgeNoteAction(input: {
  id: string;
}): Promise<void> {
  const parsed = knowledgeNoteIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid note identifier.",
    );
  }

  try {
    await (await getKnowledgeService()).deleteNote(parsed.data.id);
    revalidatePath("/");
  } catch (error) {
    return actionError("archive", error);
  }
}

export async function restoreKnowledgeNoteAction(input: {
  id: string;
}): Promise<KnowledgeNote> {
  const parsed = knowledgeNoteIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid note identifier.",
    );
  }

  try {
    const note = await (
      await getKnowledgeService()
    ).restoreNote(parsed.data.id);
    revalidatePath("/");
    return note;
  } catch (error) {
    return actionError("restore", error);
  }
}
