import { Clock3 } from "lucide-react";

import { CardShell } from "@/features/today/components/card-shell";
import type { ScheduleItem } from "@/features/today/types";
import { cn } from "@/lib/utils";

type ScheduleProps = {
  schedule: ScheduleItem[];
};

export function Schedule({ schedule }: ScheduleProps) {
  return (
    <CardShell className="min-h-[360px] p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-medium text-foreground">
            Today&apos;s Schedule
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Time constraints and open windows for focused work.
          </p>
        </div>
        <div className="hidden items-center gap-2 rounded-md border border-border bg-secondary/50 px-3 py-2 text-xs text-muted-foreground sm:flex">
          <Clock3 aria-hidden="true" className="size-3.5" />
          Current time
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {schedule.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cn(
              "group grid w-full grid-cols-[4.5rem_1fr] gap-4 rounded-lg border border-transparent p-3 text-left transition duration-200 ease-out",
              "hover:border-border hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            )}
          >
            <span className="pt-1 text-xs tabular-nums text-neutral-500">
              {item.time}
            </span>
            <span
              className={cn(
                "rounded-md border px-4 py-3 transition duration-200 ease-out group-hover:translate-x-0.5",
                item.type === "focus"
                  ? "border-primary/25 bg-primary/10"
                  : "border-border bg-secondary/60",
              )}
            >
              <span className="block text-sm font-medium text-foreground">
                {item.title}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                {item.detail}
              </span>
            </span>
          </button>
        ))}
      </div>
    </CardShell>
  );
}
