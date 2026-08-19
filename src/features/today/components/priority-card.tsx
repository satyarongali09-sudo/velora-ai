"use client";

import { Check, Clock3, Play } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CardShell } from "@/features/today/components/card-shell";
import type { Priority } from "@/features/today/types";

type PriorityCardProps = {
  priority: Priority;
  index: number;
};

export function PriorityCard({ priority, index }: PriorityCardProps) {
  return (
    <CardShell className="group min-h-28 p-4 hover:-translate-y-0.5 sm:min-h-[132px] sm:p-[18px]">
      <div className="flex h-full flex-col justify-between gap-5">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-neutral-500">
              Priority {index + 1}
            </span>
            <span className="rounded-md border border-border bg-secondary/60 px-2 py-1 text-xs text-muted-foreground">
              {priority.estimate}
            </span>
          </div>
          <h3 className="mt-3 text-[15px] font-medium leading-6 text-foreground sm:text-base">
            {priority.title}
          </h3>
          <p className="mt-2 text-xs text-muted-foreground">
            {priority.source}
          </p>
        </div>

        <div className="flex gap-2 opacity-100 transition duration-200 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-8 gap-1.5 px-2.5"
          >
            <Play aria-hidden="true" className="size-3.5" />
            Start
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={`Complete ${priority.title}`}
            className="size-8"
          >
            <Check aria-hidden="true" className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={`Defer ${priority.title}`}
            className="size-8"
          >
            <Clock3 aria-hidden="true" className="size-3.5" />
          </Button>
        </div>
      </div>
    </CardShell>
  );
}
