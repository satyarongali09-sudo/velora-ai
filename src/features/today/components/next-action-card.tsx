"use client";

import { motion } from "framer-motion";
import { ArrowRight, Clock3, HelpCircle, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CardShell } from "@/features/today/components/card-shell";
import type { NextAction } from "@/features/today/types";

type NextActionCardProps = {
  action: NextAction;
};

export function NextActionCard({ action }: NextActionCardProps) {
  return (
    <CardShell className="group relative min-h-[248px] overflow-hidden rounded-xl p-6 hover:-translate-y-0.5 sm:min-h-[260px] sm:p-7">
      <div
        className="absolute inset-y-6 left-0 w-px bg-primary/60"
        aria-hidden="true"
      />
      <div
        className="absolute right-5 top-5 size-24 rounded-full bg-primary/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative flex h-full flex-col justify-between gap-8">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
            Next Action
          </p>
          <h2 className="mt-5 max-w-2xl text-2xl font-semibold leading-tight tracking-normal text-foreground sm:text-4xl">
            {action.title}
          </h2>
          <p className="mt-4 max-w-2xl text-[15px] leading-7 text-muted-foreground sm:text-base">
            {action.reason}
          </p>
        </div>

        <div>
          <div className="mb-5 flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-2.5 py-1.5">
              <Clock3 aria-hidden="true" className="size-3.5" />
              {action.duration}
            </span>
            <span className="rounded-md border border-border bg-secondary/60 px-2.5 py-1.5">
              {action.impact}
            </span>
            <span className="rounded-md border border-border bg-secondary/60 px-2.5 py-1.5">
              {action.window}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" className="gap-2">
              Start Focus
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
            <Button type="button" variant="ghost" size="sm">
              Defer
            </Button>
            <Button type="button" variant="ghost" size="sm" className="gap-2">
              <RotateCcw aria-hidden="true" className="size-3.5" />
              Replace
            </Button>
            <Button type="button" variant="ghost" size="sm" className="gap-2">
              <HelpCircle aria-hidden="true" className="size-3.5" />
              Why this?
            </Button>
          </div>
        </div>
      </div>

      <motion.div
        aria-hidden="true"
        className="absolute inset-x-8 bottom-0 h-px bg-primary/40 opacity-0 group-hover:opacity-100"
        transition={{ duration: 0.18, ease: "easeOut" }}
      />
    </CardShell>
  );
}
