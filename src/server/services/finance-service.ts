import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateFinanceRecordInput,
  UpdateFinanceRecordInput,
} from "@/features/finance/schemas";
import type {
  FinanceCurrencyTotal,
  FinanceDashboardSummary,
  FinanceData,
  FinanceRecord,
} from "@/features/finance/types";
import { FinanceRecordRepository } from "@/server/repositories/finance-record-repository";
import type { Database } from "@/types/supabase";

function calculateTotals(records: FinanceRecord[]): FinanceCurrencyTotal[] {
  const totals = new Map<string, FinanceCurrencyTotal>();

  for (const record of records) {
    const current = totals.get(record.currency) ?? {
      currency: record.currency,
      expenses: 0,
      income: 0,
      net: 0,
    };
    const amount = Number(record.amount);

    if (record.record_type === "income") {
      current.income += amount;
      current.net += amount;
    } else if (record.record_type === "expense") {
      current.expenses += amount;
      current.net -= amount;
    }

    totals.set(record.currency, current);
  }

  return [...totals.values()].sort((left, right) =>
    left.currency.localeCompare(right.currency),
  );
}

export class FinanceService {
  private readonly repository: FinanceRecordRepository;

  constructor(private readonly client: SupabaseClient<Database>) {
    this.repository = new FinanceRecordRepository(client);
  }

  async listFinanceData(): Promise<FinanceData> {
    const transactions = await this.repository.listForUser(
      await this.getCurrentUserId(),
    );

    return { transactions, totals: calculateTotals(transactions) };
  }

  async getDashboardSummary(): Promise<FinanceDashboardSummary> {
    const transactions = await this.repository.listForUser(
      await this.getCurrentUserId(),
    );

    return { transactionCount: transactions.length };
  }

  async createRecord(input: CreateFinanceRecordInput) {
    return this.repository.createForUser(await this.getCurrentUserId(), input);
  }

  async updateRecord(input: UpdateFinanceRecordInput) {
    return this.repository.updateForUser(await this.getCurrentUserId(), input);
  }

  async deleteRecord(id: string): Promise<void> {
    await this.repository.softDeleteForUser(await this.getCurrentUserId(), id);
  }

  async restoreRecord(id: string) {
    return this.repository.restoreForUser(await this.getCurrentUserId(), id);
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
