"use server";

import { revalidatePath } from "next/cache";

import {
  createHealthRecordSchema,
  healthRecordIdSchema,
  updateHealthRecordSchema,
  type CreateHealthRecordInput,
  type UpdateHealthRecordInput,
} from "@/features/health/schemas";
import type { HealthData, HealthRecord } from "@/features/health/types";
import { createClient } from "@/lib/supabase/server";
import { HealthService } from "@/server/services/health-service";
import { withDemoReadFallback } from "@/server/demo/demo-mode";
import { getDemoHealthData } from "@/server/demo/demo-workspace";

function actionError(operation: string, error: unknown): never {
  console.error(`Health ${operation} failed`, error);
  throw new Error(
    `Unable to ${operation} this health record. Please try again.`,
  );
}

async function getHealthService() {
  return new HealthService(await createClient());
}

export async function listHealthDataAction(): Promise<HealthData> {
  try {
    return await withDemoReadFallback({
      label: "health",
      live: async () => (await getHealthService()).listHealthData(),
      demo: getDemoHealthData,
      empty: (data) => data.records.length === 0,
    });
  } catch (error) {
    return actionError("load", error);
  }
}

export async function createHealthRecordAction(
  input: CreateHealthRecordInput,
): Promise<HealthRecord> {
  const parsed = createHealthRecordSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid health data.");
  }

  try {
    const record = await (await getHealthService()).createRecord(parsed.data);
    revalidatePath("/");
    return record;
  } catch (error) {
    return actionError("create", error);
  }
}

export async function updateHealthRecordAction(
  input: UpdateHealthRecordInput,
): Promise<HealthRecord> {
  const parsed = updateHealthRecordSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid health data.");
  }

  try {
    const record = await (await getHealthService()).updateRecord(parsed.data);
    revalidatePath("/");
    return record;
  } catch (error) {
    return actionError("update", error);
  }
}

export async function deleteHealthRecordAction(input: {
  id: string;
}): Promise<void> {
  const parsed = healthRecordIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid health record identifier.",
    );
  }

  try {
    await (await getHealthService()).deleteRecord(parsed.data.id);
    revalidatePath("/");
  } catch (error) {
    return actionError("archive", error);
  }
}

export async function restoreHealthRecordAction(input: {
  id: string;
}): Promise<HealthRecord> {
  const parsed = healthRecordIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid health record identifier.",
    );
  }

  try {
    const record = await (
      await getHealthService()
    ).restoreRecord(parsed.data.id);
    revalidatePath("/");
    return record;
  } catch (error) {
    return actionError("restore", error);
  }
}
