import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CreateMemoryInput,
  MemorySearchInput,
  UpdateMemoryInput,
} from "@/features/memory/schemas";
import type {
  Memory,
  MemoryDashboardSummary,
  MemoryData,
} from "@/features/memory/types";
import { MemoryRepository } from "@/server/repositories/memory-repository";
import type { Database } from "@/types/supabase";

function createSummary(memories: Memory[]): MemoryDashboardSummary {
  const latestMemory = memories.reduce<Memory | null>((latest, memory) => {
    if (!latest) return memory;

    return new Date(memory.updated_at).getTime() >
      new Date(latest.updated_at).getTime()
      ? memory
      : latest;
  }, null);

  return { latestMemory, memoryCount: memories.length };
}

export class MemoryService {
  private readonly repository: MemoryRepository;

  constructor(private readonly client: SupabaseClient<Database>) {
    this.repository = new MemoryRepository(client);
  }

  async listMemoryData(input: MemorySearchInput): Promise<MemoryData> {
    const userId = await this.getCurrentUserId();
    const memories = input.query
      ? await this.repository.searchForUser(userId, input.query)
      : await this.repository.listForUser(userId);

    return { memories, summary: createSummary(memories) };
  }

  async getDashboardSummary(): Promise<MemoryDashboardSummary> {
    return createSummary(
      await this.repository.listForUser(await this.getCurrentUserId()),
    );
  }

  async createMemory(input: CreateMemoryInput) {
    return this.repository.createForUser(await this.getCurrentUserId(), input);
  }

  async updateMemory(input: UpdateMemoryInput) {
    return this.repository.updateForUser(await this.getCurrentUserId(), input);
  }

  async deleteMemory(id: string): Promise<void> {
    await this.repository.softDeleteForUser(await this.getCurrentUserId(), id);
  }

  async restoreMemory(id: string) {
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
