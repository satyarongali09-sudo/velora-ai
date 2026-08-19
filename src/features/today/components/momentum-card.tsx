import { TrendingUp } from "lucide-react";

import { CardShell } from "@/features/today/components/card-shell";
import type { Momentum } from "@/features/today/types";

type MomentumCardProps = {
  momentum: Momentum;
};

export function MomentumCard({ momentum }: MomentumCardProps) {
  return (
    <CardShell className="p-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-medium text-foreground">Momentum</h2>
        <TrendingUp aria-hidden="true" className="size-4 text-primary" />
      </div>
      <p className="mt-4 text-2xl font-medium text-foreground">
        {momentum.summary}
      </p>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {momentum.note}
      </p>
      <div className="mt-5 h-2 rounded-full bg-secondary">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${momentum.progress}%` }}
          aria-hidden="true"
        />
      </div>
      <p className="mt-2 text-xs text-neutral-500">
        {momentum.progress}% of today&apos;s plan
      </p>
    </CardShell>
  );
}
