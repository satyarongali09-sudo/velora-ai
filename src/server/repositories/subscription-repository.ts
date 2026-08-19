import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateSubscriptionInput,
  UpdateSubscriptionInput,
} from "@/features/subscriptions/schemas";
import type {
  Subscription,
  SubscriptionPriceHistory,
} from "@/features/subscriptions/types";
import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database } from "@/types/supabase";

type SubscriptionUpdate = Database["public"]["Tables"]["subscriptions"]["Update"];

const subscriptionColumns =
  "id, user_id, source_connection_id, service, plan, price, currency, billing_frequency, next_billing_date, start_date, status, category, notes, source, created_at, updated_at, deleted_at";
const priceHistoryColumns =
  "id, user_id, subscription_id, price, currency, effective_on, source, created_at, updated_at, deleted_at";

function optionalText(value: string | null | undefined) {
  return value?.trim() || null;
}

export class SubscriptionRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async listForUser(userId: string): Promise<Subscription[]> {
    const { data, error } = await this.client
      .from("subscriptions")
      .select(subscriptionColumns)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("next_billing_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });

    return throwIfSupabaseError((data ?? []) as Subscription[], error);
  }

  async listPriceHistoryForUser(
    userId: string,
    subscriptionIds: string[],
  ): Promise<SubscriptionPriceHistory[]> {
    if (!subscriptionIds.length) return [];

    const { data, error } = await this.client
      .from("subscription_price_history")
      .select(priceHistoryColumns)
      .eq("user_id", userId)
      .in("subscription_id", subscriptionIds)
      .is("deleted_at", null)
      .order("effective_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100);

    return throwIfSupabaseError(
      (data ?? []) as SubscriptionPriceHistory[],
      error,
    );
  }

  async createForUser(
    userId: string,
    input: CreateSubscriptionInput,
  ): Promise<Subscription> {
    const { data, error } = await this.client
      .from("subscriptions")
      .insert({
        user_id: userId,
        billing_frequency: input.billingFrequency,
        category: optionalText(input.category),
        currency: input.currency,
        next_billing_date: input.nextBillingDate ?? null,
        notes: optionalText(input.notes),
        plan: optionalText(input.plan),
        price: input.price,
        service: input.service.trim(),
        source: "manual",
        start_date: input.startDate ?? null,
        status: input.status,
      })
      .select(subscriptionColumns)
      .single();

    return throwIfSupabaseError(data as Subscription, error);
  }

  async updateForUser(
    userId: string,
    input: UpdateSubscriptionInput,
  ): Promise<Subscription> {
    const update: SubscriptionUpdate = {};

    if (input.billingFrequency !== undefined) {
      update.billing_frequency = input.billingFrequency;
    }
    if (input.category !== undefined) update.category = optionalText(input.category);
    if (input.currency !== undefined) update.currency = input.currency;
    if (input.nextBillingDate !== undefined) {
      update.next_billing_date = input.nextBillingDate;
    }
    if (input.notes !== undefined) update.notes = optionalText(input.notes);
    if (input.plan !== undefined) update.plan = optionalText(input.plan);
    if (input.price !== undefined) update.price = input.price;
    if (input.service !== undefined) update.service = input.service.trim();
    if (input.startDate !== undefined) update.start_date = input.startDate;
    if (input.status !== undefined) update.status = input.status;

    const { data, error } = await this.client
      .from("subscriptions")
      .update(update)
      .eq("id", input.id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select(subscriptionColumns)
      .maybeSingle();

    const subscription = throwIfSupabaseError(
      data as Subscription | null,
      error,
    );

    if (!subscription) {
      throw new Error("Subscription not found or no longer available.");
    }

    return subscription;
  }

  async softDeleteForUser(userId: string, id: string): Promise<void> {
    const { data, error } = await this.client
      .from("subscriptions")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    throwIfSupabaseError(data, error);

    if (!data) {
      throw new Error("Subscription not found or no longer available.");
    }
  }
}
