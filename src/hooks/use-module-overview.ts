"use client";

import { useMemo } from "react";

import { getModuleOverview } from "@/services/modules.service";
import type { AppModule } from "@/stores/use-app-store";

export function useModuleOverview(module: AppModule) {
  return useMemo(() => getModuleOverview(module), [module]);
}
