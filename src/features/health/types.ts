import type { Database } from "@/types/supabase";

export type HealthRecord =
  Database["public"]["Tables"]["health_records"]["Row"];

export type HealthSummary = {
  latestRecord: HealthRecord | null;
  recordCount: number;
};

export type HealthData = {
  records: HealthRecord[];
  summary: HealthSummary;
};

export type HealthDashboardSummary = HealthSummary;
