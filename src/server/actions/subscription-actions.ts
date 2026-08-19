"use server";

import { revalidatePath } from "next/cache";

import {
  createSubscriptionSchema,
  subscriptionIdSchema,
  updateSubscriptionSchema,
  type CreateSubscriptionInput,
  type UpdateSubscriptionInput,
} from "@/features/subscriptions/schemas";
import type {
  Subscription,
  SubscriptionsData,
} from "@/features/subscriptions/types";
import { createClient } from "@/lib/supabase/server";
import { SubscriptionService } from "@/server/services/subscription-service";
import { withDemoReadFallback } from "@/server/demo/demo-mode";
import { getDemoSubscriptionsData } from "@/server/demo/demo-workspace";

function actionError(operation: string, error: unknown): never {
  console.error(`Subscription ${operation} failed`, {
    kind: error instanceof Error ? error.name : "unknown",
  });
  throw new Error(`Unable to ${operation} this subscription. Please try again.`);
}

async function getSubscriptionService() {
  return new SubscriptionService(await createClient());
}

export async function listSubscriptionsAction(): Promise<SubscriptionsData> {
  try {
    return await withDemoReadFallback({
      label: "subscriptions",
      live: async () => (await getSubscriptionService()).listSubscriptions(),
      demo: getDemoSubscriptionsData,
      empty: (data) => data.subscriptions.length === 0,
    });
  } catch (error) {
    return actionError("load", error);
  }
}

export async function createSubscriptionAction(
  input: CreateSubscriptionInput,
): Promise<Subscription> {
  const parsed = createSubscriptionSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid subscription data.",
    );
  }

  try {
    const subscription = await (
      await getSubscriptionService()
    ).createSubscription(parsed.data);
    revalidatePath("/");
    return subscription;
  } catch (error) {
    return actionError("create", error);
  }
}

export async function updateSubscriptionAction(
  input: UpdateSubscriptionInput,
): Promise<Subscription> {
  const parsed = updateSubscriptionSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid subscription data.",
    );
  }

  try {
    const subscription = await (
      await getSubscriptionService()
    ).updateSubscription(parsed.data);
    revalidatePath("/");
    return subscription;
  } catch (error) {
    return actionError("update", error);
  }
}

export async function deleteSubscriptionAction(input: {
  id: string;
}): Promise<void> {
  const parsed = subscriptionIdSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Invalid subscription identifier.",
    );
  }

  try {
    await (await getSubscriptionService()).deleteSubscription(parsed.data.id);
    revalidatePath("/");
  } catch (error) {
    return actionError("archive", error);
  }
}
