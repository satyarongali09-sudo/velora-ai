import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateSubscriptionInput,
  UpdateSubscriptionInput,
} from "@/features/subscriptions/schemas";
import type {
  Subscription,
  SubscriptionCurrencyTotal,
  SubscriptionPriceChange,
  SubscriptionsData,
} from "@/features/subscriptions/types";
import { SubscriptionRepository } from "@/server/repositories/subscription-repository";
import type { Database } from "@/types/supabase";

function annualMultiplier(frequency: Subscription["billing_frequency"]) {
  switch (frequency) {
    case "weekly":
      return 52;
    case "monthly":
      return 12;
    case "quarterly":
      return 4;
    case "yearly":
      return 1;
    case "custom":
      return 0;
  }
}

function calculateTotals(subscriptions: Subscription[]): SubscriptionCurrencyTotal[] {
  const totals = new Map<string, SubscriptionCurrencyTotal>();

  for (const subscription of subscriptions) {
    if (subscription.status !== "active") continue;

    const annualEstimate = Number(subscription.price) * annualMultiplier(subscription.billing_frequency);
    const current = totals.get(subscription.currency) ?? {
      annualEstimate: 0,
      currency: subscription.currency,
      monthlyTotal: 0,
    };

    current.annualEstimate += annualEstimate;
    current.monthlyTotal += annualEstimate / 12;
    totals.set(subscription.currency, current);
  }

  return [...totals.values()].sort((left, right) =>
    left.currency.localeCompare(right.currency),
  );
}

function upcomingRenewals(subscriptions: Subscription[]) {
  const today = new Date().toISOString().slice(0, 10);

  return subscriptions
    .filter(
      (subscription) =>
        subscription.status === "active" &&
        subscription.next_billing_date !== null &&
        subscription.next_billing_date >= today,
    )
    .sort((left, right) =>
      (left.next_billing_date ?? "").localeCompare(
        right.next_billing_date ?? "",
      ),
    )
    .slice(0, 5);
}

function priceChanges(
  subscriptions: Subscription[],
  history: Awaited<ReturnType<SubscriptionRepository["listPriceHistoryForUser"]>>,
): SubscriptionPriceChange[] {
  const bySubscription = new Map<string, typeof history>();
  const subscriptionsById = new Map(
    subscriptions.map((subscription) => [subscription.id, subscription]),
  );

  for (const entry of history) {
    const entries = bySubscription.get(entry.subscription_id) ?? [];
    entries.push(entry);
    bySubscription.set(entry.subscription_id, entries);
  }

  return [...bySubscription.entries()]
    .flatMap(([subscriptionId, entries]) => {
      const [current, previous] = entries;
      const subscription = subscriptionsById.get(subscriptionId);

      if (
        !subscription ||
        !current ||
        !previous ||
        (Number(current.price) === Number(previous.price) &&
          current.currency === previous.currency)
      ) {
        return [];
      }

      return [
        {
          currency: current.currency,
          currentPrice: Number(current.price),
          previousCurrency: previous.currency,
          previousPrice: Number(previous.price),
          service: subscription.service,
          subscriptionId,
        },
      ];
    })
    .slice(0, 5);
}

export class SubscriptionService {
  private readonly repository: SubscriptionRepository;

  constructor(private readonly client: SupabaseClient<Database>) {
    this.repository = new SubscriptionRepository(client);
  }

  async listSubscriptions(): Promise<SubscriptionsData> {
    const userId = await this.getCurrentUserId();
    const subscriptions = await this.repository.listForUser(userId);
    const history = await this.repository.listPriceHistoryForUser(
      userId,
      subscriptions.map((subscription) => subscription.id),
    );

    return {
      priceChanges: priceChanges(subscriptions, history),
      subscriptions,
      totals: calculateTotals(subscriptions),
      upcomingRenewals: upcomingRenewals(subscriptions),
    };
  }

  async createSubscription(input: CreateSubscriptionInput) {
    return this.repository.createForUser(await this.getCurrentUserId(), input);
  }

  async updateSubscription(input: UpdateSubscriptionInput) {
    return this.repository.updateForUser(await this.getCurrentUserId(), input);
  }

  async deleteSubscription(id: string) {
    await this.repository.softDeleteForUser(await this.getCurrentUserId(), id);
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
