"use client";

import { motion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";

import { DashboardCard } from "@/features/dashboard/components/dashboard-card";
import { useModuleOverview } from "@/hooks/use-module-overview";
import { useAppStore, type AppModule } from "@/stores/use-app-store";

type ModuleWorkspaceProps = {
  module: AppModule;
};

export function ModuleWorkspace({ module }: ModuleWorkspaceProps) {
  const overview = useModuleOverview(module);
  const openModal = useAppStore((state) => state.openModal);
  const openPanel = useAppStore((state) => state.openPanel);

  function handleAction(action: string) {
    const normalized = action.toLowerCase();

    if (normalized.includes("focus") || normalized.includes("timer")) {
      openModal("focus");
      return;
    }

    if (
      normalized.includes("ask") ||
      normalized.includes("coach") ||
      normalized.includes("advisor") ||
      normalized.includes("conversation") ||
      normalized.includes("summarize") ||
      normalized.includes("recall")
    ) {
      openPanel("assistant");
      return;
    }

    if (
      normalized.includes("event") ||
      normalized.includes("week") ||
      normalized.includes("calendar")
    ) {
      openModal("calendar");
      return;
    }

    if (
      normalized.includes("note") ||
      normalized.includes("capture") ||
      normalized.includes("search")
    ) {
      openModal("capture");
      return;
    }

    openModal("create");
  }

  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0, y: 18, filter: "blur(10px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
    >
      <DashboardCard tier="hero" className="min-h-[420px] p-8 lg:p-10">
        <div className="grid gap-8 xl:grid-cols-[1fr_0.7fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {overview.eyebrow}
            </p>
            <h1 className="mt-4 max-w-4xl text-5xl font-extrabold leading-[1.02] tracking-tight text-foreground lg:text-6xl">
              {overview.title}
            </h1>
            <p className="mt-6 max-w-2xl text-[15px] leading-7 text-muted-foreground">
              {overview.description}
            </p>
          </div>

          <div className="rounded-[34px] bg-black p-6 text-white">
            <div className="flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-full bg-white text-black">
                <Sparkles aria-hidden="true" className="size-5" />
              </span>
              <div>
                <p className="text-lg font-extrabold">Workspace ready</p>
                <p className="text-sm text-white/60">Waiting for your data</p>
              </div>
            </div>
            <div className="mt-8 grid grid-cols-3 gap-3">
              {overview.stats.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-[24px] bg-white/10 p-4"
                >
                  <p className="text-xs text-white/55">{stat.label}</p>
                  <p className="mt-2 text-2xl font-extrabold">{stat.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </DashboardCard>

      <DashboardCard className="p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Actions
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight">
              Your workspace is ready for real data.
            </h2>
          </div>
        </div>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {overview.actions.map((action) => (
            <button
              key={action}
              type="button"
              onClick={() => handleAction(action)}
              className="group flex min-h-28 flex-col justify-between rounded-[30px] bg-velora-linen p-5 text-left font-bold transition hover:-translate-y-1 hover:bg-white hover:shadow-[0_18px_55px_rgba(15,15,16,0.07)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>{action}</span>
              <ArrowRight
                aria-hidden="true"
                className="size-5 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-foreground"
              />
            </button>
          ))}
        </div>
      </DashboardCard>
    </motion.div>
  );
}
