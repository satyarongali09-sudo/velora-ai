import type { Database } from "@/types/supabase";

export type FinanceRecord =
  Database["public"]["Tables"]["finance_records"]["Row"];
export type FinanceRecordType = FinanceRecord["record_type"];

export type FinanceCurrencyTotal = {
  currency: string;
  expenses: number;
  income: number;
  net: number;
};

export type FinanceData = {
  totals: FinanceCurrencyTotal[];
  transactions: FinanceRecord[];
};

export type FinanceDashboardSummary = {
  transactionCount: number;
};
