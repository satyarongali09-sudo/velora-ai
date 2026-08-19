"use server";

import { revalidatePath } from "next/cache";

import {
  createHabitSchema,
  habitCheckinSchema,
  habitDataSchema,
  habitIdSchema,
  updateHabitSchema,
  type CreateHabitInput,
  type HabitCheckinInput,
  type HabitDataInput,
  type UpdateHabitInput,
} from "@/features/habits/schemas";
import type { Habit, HabitCheckin, HabitData } from "@/features/habits/types";
import { createClient } from "@/lib/supabase/server";
import { HabitService } from "@/server/services/habit-service";
import { withDemoReadFallback } from "@/server/demo/demo-mode";
import { getDemoHabitData } from "@/server/demo/demo-workspace";

function actionError(operation: string, error: unknown): never {
  console.error(`Habit ${operation} failed`, error);
  throw new Error(`Unable to ${operation} this habit. Please try again.`);
}

async function getHabitService() {
  return new HabitService(await createClient());
}

export async function listHabitDataAction(
  input: HabitDataInput,
): Promise<HabitData> {
  const parsed = habitDataSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid habit date.");
  }

  try {
    return await withDemoReadFallback({
      label: "habits",
      live: async () => (await getHabitService()).listHabitData(parsed.data),
      demo: () => getDemoHabitData(parsed.data.date),
      empty: (data) => data.habits.length === 0,
    });
  } catch (error) {
    return actionError("load", error);
  }
}

export async function createHabitAction(
  input: CreateHabitInput,
): Promise<Habit> {
  const parsed = createHabitSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid habit data.");
  }

  try {
    const habit = await (await getHabitService()).createHabit(parsed.data);
    revalidatePath("/");
    return habit;
  } catch (error) {
    return actionError("create", error);
  }
}

export async function updateHabitAction(
  input: UpdateHabitInput,
): Promise<Habit> {
  const parsed = updateHabitSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid habit data.");
  }

  try {
    const habit = await (await getHabitService()).updateHabit(parsed.data);
    revalidatePath("/");
    return habit;
  } catch (error) {
    return actionError("update", error);
  }
}

export async function deleteHabitAction(input: { id: string }): Promise<void> {
  const parsed = habitIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid habit identifier.",
    );
  }

  try {
    await (await getHabitService()).deleteHabit(parsed.data.id);
    revalidatePath("/");
  } catch (error) {
    return actionError("delete", error);
  }
}

export async function restoreHabitAction(input: {
  id: string;
}): Promise<Habit> {
  const parsed = habitIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid habit identifier.",
    );
  }

  try {
    const habit = await (await getHabitService()).restoreHabit(parsed.data.id);
    revalidatePath("/");
    return habit;
  } catch (error) {
    return actionError("restore", error);
  }
}

export async function checkInHabitAction(
  input: HabitCheckinInput,
): Promise<HabitCheckin> {
  const parsed = habitCheckinSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid habit check-in.",
    );
  }

  try {
    const checkin = await (await getHabitService()).checkInHabit(parsed.data);
    revalidatePath("/");
    return checkin;
  } catch (error) {
    return actionError("check in", error);
  }
}

export async function undoHabitCheckinAction(
  input: HabitCheckinInput,
): Promise<HabitCheckin | null> {
  const parsed = habitCheckinSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid habit check-in.",
    );
  }

  try {
    const checkin = await (
      await getHabitService()
    ).undoHabitCheckin(parsed.data);
    revalidatePath("/");
    return checkin;
  } catch (error) {
    return actionError("undo", error);
  }
}
