"use server";

import { revalidatePath } from "next/cache";

import {
  createFinanceRecordSchema,
  financeRecordIdSchema,
  updateFinanceRecordSchema,
  type CreateFinanceRecordInput,
  type UpdateFinanceRecordInput,
} from "@/features/finance/schemas";
import type { FinanceData, FinanceRecord } from "@/features/finance/types";
import { createClient } from "@/lib/supabase/server";
import { FinanceService } from "@/server/services/finance-service";
import { withDemoReadFallback } from "@/server/demo/demo-mode";
import { getDemoFinanceData } from "@/server/demo/demo-workspace";

function actionError(operation: string, error: unknown): never {
  console.error(`Finance ${operation} failed`, error);
  throw new Error(`Unable to ${operation} this transaction. Please try again.`);
}

async function getFinanceService() {
  return new FinanceService(await createClient());
}

export async function listFinanceDataAction(): Promise<FinanceData> {
  try {
    return await withDemoReadFallback({
      label: "finance",
      live: async () => (await getFinanceService()).listFinanceData(),
      demo: getDemoFinanceData,
      empty: (data) => data.transactions.length === 0,
    });
  } catch (error) {
    return actionError("load", error);
  }
}

export async function createFinanceRecordAction(
  input: CreateFinanceRecordInput,
): Promise<FinanceRecord> {
  const parsed = createFinanceRecordSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid transaction data.",
    );
  }

  try {
    const record = await (await getFinanceService()).createRecord(parsed.data);
    revalidatePath("/");
    return record;
  } catch (error) {
    return actionError("create", error);
  }
}

export async function updateFinanceRecordAction(
  input: UpdateFinanceRecordInput,
): Promise<FinanceRecord> {
  const parsed = updateFinanceRecordSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid transaction data.",
    );
  }

  try {
    const record = await (await getFinanceService()).updateRecord(parsed.data);
    revalidatePath("/");
    return record;
  } catch (error) {
    return actionError("update", error);
  }
}

export async function deleteFinanceRecordAction(input: {
  id: string;
}): Promise<void> {
  const parsed = financeRecordIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid transaction identifier.",
    );
  }

  try {
    await (await getFinanceService()).deleteRecord(parsed.data.id);
    revalidatePath("/");
  } catch (error) {
    return actionError("archive", error);
  }
}

export async function restoreFinanceRecordAction(input: {
  id: string;
}): Promise<FinanceRecord> {
  const parsed = financeRecordIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid transaction identifier.",
    );
  }

  try {
    const record = await (
      await getFinanceService()
    ).restoreRecord(parsed.data.id);
    revalidatePath("/");
    return record;
  } catch (error) {
    return actionError("restore", error);
  }
}
