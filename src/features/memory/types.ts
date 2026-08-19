import type { Database } from "@/types/supabase";

export type Memory = Database["public"]["Tables"]["memories"]["Row"];

export type MemorySummary = {
  latestMemory: Memory | null;
  memoryCount: number;
};

export type MemoryData = {
  memories: Memory[];
  summary: MemorySummary;
};

export type MemoryDashboardSummary = MemorySummary;
