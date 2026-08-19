import { PriorityCard } from "@/features/today/components/priority-card";
import type { Priority } from "@/features/today/types";

type PriorityGridProps = {
  priorities: Priority[];
};

export function PriorityGrid({ priorities }: PriorityGridProps) {
  return (
    <section aria-labelledby="priorities-heading" className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2
            id="priorities-heading"
            className="text-base font-medium text-foreground"
          >
            Top 3 Priorities
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The three outcomes that make today successful.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {priorities.map((priority, index) => (
          <PriorityCard key={priority.id} priority={priority} index={index} />
        ))}
      </div>
    </section>
  );
}
