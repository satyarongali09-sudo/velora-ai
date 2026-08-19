import type { Database } from "@/types/supabase";

export type KnowledgeNote = Database["public"]["Tables"]["notes"]["Row"];

export type KnowledgeSummary = {
  latestNote: KnowledgeNote | null;
  noteCount: number;
};

export type KnowledgeData = {
  notes: KnowledgeNote[];
  summary: KnowledgeSummary;
};

export type KnowledgeDashboardSummary = KnowledgeSummary;
