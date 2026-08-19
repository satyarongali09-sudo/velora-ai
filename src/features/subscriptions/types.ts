import type { Database } from "@/types/supabase";

export type Subscription = Database["public"]["Tables"]["subscriptions"]["Row"];
export type SubscriptionPriceHistory =
  Database["public"]["Tables"]["subscription_price_history"]["Row"];
export type SubscriptionBillingFrequency = Subscription["billing_frequency"];
export type SubscriptionStatus = Subscription["status"];

export type SubscriptionCurrencyTotal = {
  annualEstimate: number;
  currency: string;
  monthlyTotal: number;
};

export type SubscriptionPriceChange = {
  currency: string;
  currentPrice: number;
  previousCurrency: string;
  previousPrice: number;
  service: string;
  subscriptionId: string;
};

export type SubscriptionsData = {
  priceChanges: SubscriptionPriceChange[];
  subscriptions: Subscription[];
  totals: SubscriptionCurrencyTotal[];
  upcomingRenewals: Subscription[];
};
