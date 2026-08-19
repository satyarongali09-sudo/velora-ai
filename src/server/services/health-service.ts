import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateHealthRecordInput,
  UpdateHealthRecordInput,
} from "@/features/health/schemas";
import type {
  HealthDashboardSummary,
  HealthData,
  HealthRecord,
} from "@/features/health/types";
import { HealthRecordRepository } from "@/server/repositories/health-record-repository";
import type { Database } from "@/types/supabase";

function createSummary(records: HealthRecord[]): HealthDashboardSummary {
  return {
    latestRecord: records[0] ?? null,
    recordCount: records.length,
  };
}

export class HealthService {
  private readonly repository: HealthRecordRepository;

  constructor(private readonly client: SupabaseClient<Database>) {
    this.repository = new HealthRecordRepository(client);
  }

  async listHealthData(): Promise<HealthData> {
    const records = await this.repository.listForUser(
      await this.getCurrentUserId(),
    );

    return { records, summary: createSummary(records) };
  }

  async getDashboardSummary(): Promise<HealthDashboardSummary> {
    const records = await this.repository.listForUser(
      await this.getCurrentUserId(),
    );

    return createSummary(records);
  }

  async createRecord(input: CreateHealthRecordInput) {
    return this.repository.createForUser(await this.getCurrentUserId(), input);
  }

  async updateRecord(input: UpdateHealthRecordInput) {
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
